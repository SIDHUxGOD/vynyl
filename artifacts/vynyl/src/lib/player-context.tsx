import { createContext, useContext, useState, useRef, useEffect, ReactNode } from 'react';
import { Track, setApiBaseUrl } from '@workspace/api-client-react';
import {
  initYTPlayer, setYTCallbacks,
  ytLoad, ytPlay, ytPause, ytSeek, ytSetVolume, ytGetCurrentTime, ytGetDuration, ytGetPlayerState,
} from './yt-player';
import { getPrefs } from './user-prefs';
import { trackPlay, incrementSessionPlays } from '@/lib/analytics';
import { usGet, usSet, usGetRaw } from '@/lib/user-storage';
import { syncLikedYt, syncPlayCount, syncPlayHistory, syncRecentlyPlayed, syncSettings } from '@/lib/user-data-sync';
import { getServerUrl } from '@/lib/server-config';

const LIKED_YT_KEY = 'vynyl_liked_yt';
const LIKED_YT_META_KEY = 'vynyl_liked_yt_meta';
const PLAY_COUNT_KEY = 'vynyl_total_plays';
const PLAY_HISTORY_KEY = 'vynyl_play_history';
const RECENTLY_PLAYED_KEY = 'vynyl_recently_played';

export type SleepTimerOption = 15 | 30 | 45 | 60 | null;

export interface YtTrackMeta {
  videoId: string;
  title: string;
  artistName: string;
  artistBrowseId?: string | null;
  albumTitle?: string | null;
  artworkUrl?: string | null;
  durationMs?: number;
}

type MixedTrackItem =
  | { type: "db"; track: Track }
  | { type: "yt"; meta: YtTrackMeta };

interface PlayerState {
  currentTrack: Track | null;
  isPlaying: boolean;
  progress: number;
  volume: number;
  isShuffle: boolean;
  isRepeat: boolean;
  queue: Track[];
  isExpanded: boolean;
  isQueueOpen: boolean;
  recentlyPlayed: Track[];
  sleepTimer: SleepTimerOption;
  sleepRemainingMs: number | null;
  isPlayerVisible: boolean;
  autoplayEnabled: boolean;
  isStreamLoading: boolean;
  likedYtTracks: Set<string>;
  totalLocalPlays: number;
}

interface PlayerActions {
  playTrack: (track: Track, queue?: Track[]) => void;
  playYtTrack: (meta: YtTrackMeta, ytQueue?: YtTrackMeta[]) => void;
  playMixedQueue: (items: MixedTrackItem[]) => void;
  addToQueue: (meta: YtTrackMeta | Track) => void;
  playNext: (meta: YtTrackMeta | Track) => void;
  removeFromQueue: (trackId: number) => void;
  reorderQueue: (fromIdx: number, toIdx: number) => void;
  setQueue: (queue: Track[]) => void;
  clearQueue: () => void;
  playFromQueue: (trackId: number) => void;
  pause: () => void;
  resume: () => void;
  togglePlay: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seek: (progress: number) => void;
  setVolume: (volume: number) => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  toggleExpanded: () => void;
  toggleQueue: () => void;
  setSleepTimer: (minutes: SleepTimerOption) => void;
  dismissPlayer: () => void;
  setAutoplayEnabled: (val: boolean) => void;
  loadSimilarTracks: () => void;
  toggleLikeYt: (videoId: string, meta?: YtTrackMeta) => void;
  updatePrivateMode: (enabled: boolean) => void;
  updateQuality: (quality: string) => void;
}

const PlayerContext = createContext<(PlayerState & PlayerActions) | null>(null);

const VOLUME_KEY = 'vynyl_volume';
const AUTOPLAY_KEY = 'vynyl_autoplay';
const QUALITY_KEY = 'vynyl-quality';
const PRIVATE_MODE_KEY = 'vynyl-private-mode';

let ytIdCounter = -1;
function nextYtId() { return ytIdCounter--; }

function makeSyntheticTrack(meta: YtTrackMeta, id: number): Track {
  return {
    id,
    title: meta.title,
    artistId: 0,
    artistName: meta.artistName,
    albumId: null,
    albumTitle: meta.albumTitle ?? null,
    artworkUrl: meta.artworkUrl ?? null,
    audioUrl: null,
    durationMs: meta.durationMs ?? 0,
    genre: null,
    year: null,
    playCount: 0,
    liked: false,
    createdAt: new Date().toISOString(),
    _ytVideoId: meta.videoId,
    _artistBrowseId: meta.artistBrowseId ?? null,
  } as Track;
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [volume, setVolumeState] = useState(() => {
    const saved = usGet<string>(VOLUME_KEY);
    return saved ? Number(saved) : 100;
  });
  const [isShuffle, setIsShuffle] = useState(false);
  const [isRepeat, setIsRepeat] = useState(false);
  const [queue, setQueue] = useState<Track[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [recentlyPlayed, setRecentlyPlayed] = useState<Track[]>(() => {
    try {
      const raw = usGet<Track[]>(RECENTLY_PLAYED_KEY) ?? [];
      const seen = new Set<string>();
      return raw.filter(t => {
        const vid = (t as any)._ytVideoId as string | undefined;
        const key = vid || String(t.id);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    } catch { return []; }
  });
  const [sleepTimer, setSleepTimerState] = useState<SleepTimerOption>(null);
  const [sleepRemainingMs, setSleepRemainingMs] = useState<number | null>(null);
  const [isPlayerVisible, setIsPlayerVisible] = useState(false);
  const [autoplayEnabled, setAutoplayEnabledState] = useState(() => {
    const saved = usGet<string>(AUTOPLAY_KEY);
    return saved !== null ? saved === 'true' : true;
  });
  const [isStreamLoading, setIsStreamLoading] = useState(false);
  const [likedYtTracks, setLikedYtTracks] = useState<Set<string>>(() => {
    try {
      const raw = usGetRaw(LIKED_YT_KEY);
      return new Set(raw ? JSON.parse(raw) : []);
    } catch { return new Set(); }
  });
  const [totalLocalPlays, setTotalLocalPlays] = useState(() => {
    try { return Number(usGet<string>(PLAY_COUNT_KEY) || "0"); } catch { return 0; }
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const sleepRef = useRef<NodeJS.Timeout | null>(null);
  const currentTrackRef = useRef<Track | null>(null);
  const isRepeatRef = useRef(false);
  const queueRef = useRef<Track[]>([]);
  const autoplayRef = useRef(autoplayEnabled);
  const isLoadingTrackRef = useRef(false);
  const isFetchingSimilarRef = useRef(false);
  const volumeRef = useRef(volume);
  const isYtModeRef = useRef(false);
  const ytProgressIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastSkipTimeRef = useRef(0);
  const streamFallbackRef = useRef<number | null>(null);
  const dismissedRef = useRef(false); // true after dismiss â€” blocks all auto-resume

  // Playback settings from localStorage
  const qualityRef = useRef(usGet<string>(QUALITY_KEY) || "high");
  const privateModeRef = useRef(usGet<string>(PRIVATE_MODE_KEY) === "true");

  // â”€â”€ Recently played persistence â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    try { usSet(RECENTLY_PLAYED_KEY, recentlyPlayed); } catch {}
    syncRecentlyPlayed(recentlyPlayed);
  }, [recentlyPlayed]);

  isRepeatRef.current = isRepeat;
  queueRef.current = queue;
  currentTrackRef.current = currentTrack;
  autoplayRef.current = autoplayEnabled;
  volumeRef.current = volume;

  // YT streaming: map synthetic id -> videoId
  const ytVideoIdMap = useRef<Map<number, string>>(new Map());

  // â”€â”€ HTML Audio element setup â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audioRef.current = audio;
    audio.volume = volumeRef.current / 100;
    // NOTE: Audio plays directly to the speakers (no Web Audio graph routing).
    // EQ/normalization/crossfade are intentionally not wired through the graph
    // anymore â€” routing through createMediaElementSource can silently swallow
    // audio (suspended AudioContext / autoplay policy), which caused
    // "playing but no sound". Direct output guarantees audibility.

    const handleEnded = () => {
      if (!isYtModeRef.current) {
        advanceToNext(true);
      }
    };
    const handlePlay = () => { if (!isLoadingTrackRef.current && !isYtModeRef.current) setIsPlaying(true); };
    const handlePause = () => {
      if (!isLoadingTrackRef.current && !isYtModeRef.current) {
        // Don't desync when browser pauses audio in background — visibilitychange/periodic-resume handles it
        if (document.visibilityState === 'visible') setIsPlaying(false);
      }
    };
    const handleTimeUpdate = () => {
      if (!isLoadingTrackRef.current && !isYtModeRef.current) {
        const currentTime = audio.currentTime;
        setProgress(Math.floor(currentTime * 1000));
      }
    };
    const handleError = () => {
      if (!isLoadingTrackRef.current && !isYtModeRef.current) {
        setIsStreamLoading(false);
        // Don't desync isPlaying on transient errors — periodic resume will retry
        if (document.visibilityState === 'visible') setIsPlaying(false);
      }
    };
    const handleCanPlay = () => {
      if (!isYtModeRef.current) {
        setIsStreamLoading(false);
        isLoadingTrackRef.current = false;
      }
    };

    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('error', handleError);
    audio.addEventListener('canplay', handleCanPlay);

    return () => {
      audio.pause();
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('error', handleError);
      audio.removeEventListener('canplay', handleCanPlay);
    };
  }, []);

  // â”€â”€ YouTube IFrame Player setup â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    initYTPlayer('yt-player-embed', {
      onReady: () => {
        ytSetVolume(volumeRef.current);
        const dur = ytGetDuration();
        if (dur > 0) {
          setCurrentTrack(prev => {
            if (!prev || (prev.durationMs && prev.durationMs > 0)) return prev;
            return { ...prev, durationMs: Math.floor(dur * 1000) };
          });
        }
      },
      onPlay: () => {
        if (!isYtModeRef.current) return;
        if (streamFallbackRef.current) { clearTimeout(streamFallbackRef.current); streamFallbackRef.current = null; }
        setIsStreamLoading(false);
        isLoadingTrackRef.current = false;

        setIsPlaying(true);
        ytProgressIntervalRef.current = setInterval(() => {
          if (isYtModeRef.current) {
            setProgress(Math.floor(ytGetCurrentTime() * 1000));
            const dur = ytGetDuration();
            if (dur > 0) {
              setCurrentTrack(prev => {
                if (!prev || (prev.durationMs && prev.durationMs > 0)) return prev;
                return { ...prev, durationMs: Math.floor(dur * 1000) };
              });
            }
          }
        }, 500);
      },
      onPause: () => {
        if (!isYtModeRef.current) return;
        // Don't desync isPlaying when browser pauses iframe in background
        if (!isLoadingTrackRef.current && document.visibilityState === 'visible') setIsPlaying(false);
        if (ytProgressIntervalRef.current) { clearInterval(ytProgressIntervalRef.current); ytProgressIntervalRef.current = null; }
      },
      onEnded: () => {
        if (!isYtModeRef.current || dismissedRef.current) return;
        if (ytProgressIntervalRef.current) { clearInterval(ytProgressIntervalRef.current); ytProgressIntervalRef.current = null; }
        advanceToNext(true);
      },
      onBuffering: () => {
        if (!isYtModeRef.current) return;
        setIsStreamLoading(true);
      },
      onError: (code) => {
        if (!isYtModeRef.current) return;
        const vid = currentTrackRef.current?._ytVideoId;
        if (import.meta.env.DEV) console.error(`[Vynyl] YT error code=${code} videoId=${vid}`);
        setIsStreamLoading(false);
        setIsPlaying(false);
        if (ytProgressIntervalRef.current) { clearInterval(ytProgressIntervalRef.current); ytProgressIntervalRef.current = null; }

        // Fall back to server-resolved stream for this track
        if (typeof vid === "string" && vid !== "unknown") playYtViaStream(vid);
      },
    });

    return () => {
      if (ytProgressIntervalRef.current) clearInterval(ytProgressIntervalRef.current);
    };
  }, []);

  // Keep YT callbacks fresh (they close over state via refs, so just refresh)
  useEffect(() => {
    setYTCallbacks({
      onReady: () => {
        ytSetVolume(volumeRef.current);
        const dur = ytGetDuration();
        if (dur > 0) {
          setCurrentTrack(prev => {
            if (!prev || (prev.durationMs && prev.durationMs > 0)) return prev;
            return { ...prev, durationMs: Math.floor(dur * 1000) };
          });
        }
      },
      onPlay: () => {
        if (!isYtModeRef.current) return;
        if (streamFallbackRef.current) { clearTimeout(streamFallbackRef.current); streamFallbackRef.current = null; }
        setIsStreamLoading(false);
        isLoadingTrackRef.current = false;

        setIsPlaying(true);
        if (ytProgressIntervalRef.current) clearInterval(ytProgressIntervalRef.current);
        ytProgressIntervalRef.current = setInterval(() => {
          if (isYtModeRef.current) {
            setProgress(Math.floor(ytGetCurrentTime() * 1000));
            const dur = ytGetDuration();
            if (dur > 0) {
              setCurrentTrack(prev => {
                if (!prev || (prev.durationMs && prev.durationMs > 0)) return prev;
                return { ...prev, durationMs: Math.floor(dur * 1000) };
              });
            }
          }
        }, 500);
      },
      onPause: () => {
        if (!isYtModeRef.current) return;
        // Don't desync isPlaying when browser pauses iframe in background
        if (!isLoadingTrackRef.current && document.visibilityState === 'visible') setIsPlaying(false);
        if (ytProgressIntervalRef.current) { clearInterval(ytProgressIntervalRef.current); ytProgressIntervalRef.current = null; }
      },
      onEnded: () => {
        if (!isYtModeRef.current || dismissedRef.current) return;
        if (ytProgressIntervalRef.current) { clearInterval(ytProgressIntervalRef.current); ytProgressIntervalRef.current = null; }
        advanceToNext(true);
      },
      onBuffering: () => {
        if (!isYtModeRef.current) return;
        setIsStreamLoading(true);
      },
      onError: (code) => {
        if (!isYtModeRef.current) return;
        if (import.meta.env.DEV) console.error(`[Vynyl] YT error code=${code}`);
        setIsStreamLoading(false);
        setIsPlaying(false);
        if (ytProgressIntervalRef.current) { clearInterval(ytProgressIntervalRef.current); ytProgressIntervalRef.current = null; }

        const vid = currentTrackRef.current?._ytVideoId;
        if (typeof vid === "string") playYtViaStream(vid);
      },
    });
  });

  // â”€â”€ Volume sync â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume / 100;
    ytSetVolume(volume);
  }, [volume]);

  // â”€â”€ Media Session API â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    if (!currentTrack || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artistName ?? '',
        album: currentTrack.albumTitle ?? '',
        artwork: currentTrack.artworkUrl
          ? [{ src: currentTrack.artworkUrl, sizes: '512x512', type: 'image/jpeg' }]
          : [],
      });
      navigator.mediaSession.setActionHandler('play', () => {
        resume();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        pause();
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => advanceToNext(false));
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        const q = queueRef.current;
        const ct = currentTrackRef.current;
        if (!ct) return;
        const idx = q.findIndex(t => t.id === ct.id);
        const prev = idx <= 0 ? q.length - 1 : idx - 1;
        if (q[prev]) playTrackInternal(q[prev]);
      });
    } catch (_) {}
  }, [currentTrack?.id]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    try { navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused'; } catch (_) {}
  }, [isPlaying]);

  // Listen for service worker audio-check messages — resume if browser paused audio
  useEffect(() => {
    if (!navigator.serviceWorker) return;
    const handler = (e: MessageEvent) => {
      if (e.data?.type !== 'audio-check') return;
      if (dismissedRef.current || !currentTrackRef.current) return;

      // HTML Audio: check if browser paused it
      if (!isYtModeRef.current) {
        const audio = audioRef.current;
        if (audio && audio.paused && !audio.ended && audio.readyState >= 2 && audio.src) {
          audio.play().then(() => setIsPlaying(true)).catch(() => {});
        }
      }

      // YT IFrame: check if browser paused it
      if (isYtModeRef.current) {
        const ytState = ytGetPlayerState();
        if (ytState === 2) {
          ytPlay();
        } else if (ytState === 1) {
          setIsPlaying(true);
        }
      }

      // Re-request wake lock if released
      if (!wakeLockRef.current) requestWakeLock();
    };
    navigator.serviceWorker.addEventListener('message', handler);
    return () => navigator.serviceWorker.removeEventListener('message', handler);
  }, []);

  // â”€â”€ Wake Lock: keep audio playing when screen off / tab backgrounded â”€â”€â”€â”€â”€
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator) {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
        wakeLockRef.current?.addEventListener('release', () => { wakeLockRef.current = null; });
      }
    } catch {}
  }

  function releaseWakeLock() {
    try { wakeLockRef.current?.release(); } catch {}
    wakeLockRef.current = null;
  }

  useEffect(() => {
    if (isPlaying) requestWakeLock(); else releaseWakeLock();
    return () => releaseWakeLock();
  }, [isPlaying]);

  // â”€â”€ Service Worker keepalive: ping every 30s to prevent browser killing it â”€â”€
  useEffect(() => {
    if (!isPlaying || !navigator.serviceWorker?.controller) return;
    navigator.serviceWorker.controller?.postMessage({ type: "keepalive" });
    navigator.serviceWorker.controller?.postMessage({ type: "start-audio-keepalive" });
    const interval = setInterval(() => {
      navigator.serviceWorker.controller?.postMessage({ type: "keepalive" });
    }, 20000);
    return () => {
      clearInterval(interval);
      navigator.serviceWorker.controller?.postMessage({ type: "stop-audio-keepalive" });
    };
  }, [isPlaying]);

  // Web Audio API: silent oscillator keeps AudioContext alive in background
  const audioCtxRef = useRef<AudioContext | null>(null);
  const silentNodeRef = useRef<OscillatorNode | null>(null);

  useEffect(() => {
    if (isPlaying) {
      try {
        if (!audioCtxRef.current) {
          const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
          audioCtxRef.current = ctx;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          gain.gain.value = 0;
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          silentNodeRef.current = osc;
        }
        if (audioCtxRef.current.state === 'suspended') {
          audioCtxRef.current.resume();
        }
      } catch {}
    } else {
      try {
        if (audioCtxRef.current && audioCtxRef.current.state === 'running') {
          audioCtxRef.current.suspend();
        }
      } catch {}
    }
  }, [isPlaying]);

  // Resume AudioContext when tab becomes visible
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && isPlaying && audioCtxRef.current?.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isPlaying]);

  // Cleanup AudioContext on unmount
  useEffect(() => {
    return () => {
      try {
        silentNodeRef.current?.stop();
        audioCtxRef.current?.close();
      } catch {}
    };
  }, []);

  // Resume audio if browser suspended it when tab became visible again
  useEffect(() => {
    const handleVisibility = () => {
      if (dismissedRef.current) return;
      if (!currentTrackRef.current) return;

      // When going HIDDEN: switch YT iframe to HTML Audio stream (iframe gets killed)
      if (document.visibilityState === 'hidden' && isYtModeRef.current) {
        const vid = currentTrackRef.current._ytVideoId || '';
        if (vid) playYtViaStream(vid);
        return;
      }

      if (document.visibilityState !== 'visible') return;

      // HTML Audio: check actual element state and sync
      if (!isYtModeRef.current) {
        const audio = audioRef.current;
        if (audio && !audio.ended && audio.readyState >= 2) {
          if (!audio.paused) {
            setIsPlaying(true);
          } else if (autoplayRef.current) {
            audio.play().then(() => setIsPlaying(true)).catch(() => {});
          }
        }
      }

      // YT IFrame: check player state
      if (isYtModeRef.current) {
        const ytState = ytGetPlayerState();
        if (ytState === 2) {
          ytPlay();
        } else if (ytState === 1) {
          setIsPlaying(true);
        }
      }

      requestWakeLock();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Periodic resume: force-resume audio every 3s if browser paused it
  useEffect(() => {
    if (!isPlaying) return;
    const keepAlive = setInterval(() => {
      if (dismissedRef.current) return;
      if (document.visibilityState !== 'hidden') return;

      // HTML Audio: resume if paused
      if (!isYtModeRef.current) {
        const audio = audioRef.current;
        if (audio && !audio.paused && !audio.ended) return;
        if (audio && audio.paused && !audio.ended && audio.readyState >= 2) {
          audio.play().then(() => setIsPlaying(true)).catch(() => {});
        }
      }

      // YT IFrame: if paused/killed, switch to HTML Audio stream
      if (isYtModeRef.current) {
        const ytState = ytGetPlayerState();
        if (ytState === 1) return; // Still playing
        const vid = currentTrackRef.current?._ytVideoId || '';
        if (vid) playYtViaStream(vid);
      }

      if (!wakeLockRef.current) requestWakeLock();
    }, 3000);
    return () => clearInterval(keepAlive);
  }, [isPlaying]);


  function playAudioWithFallback(): Promise<void> {
    const audio = audioRef.current;
    if (!audio) return Promise.resolve();

    // Only play if audio has a valid source different from current page
    if (!audio.src || audio.src === window.location.href) return Promise.resolve();

    return audio.play().then(() => {
      setIsPlaying(true);
    }).catch((err) => {
      // Don't set isPlaying=false here — the error may be transient (e.g. autoplay policy).
      // The periodic resume and visibilitychange handler will retry.
      if (import.meta.env.DEV) console.error('[Vynyl] Audio play failed:', err.message);
    });
  }

  function advanceToNext(autoComplete: boolean = false) {
    // Guard: prevent rapid successive skips (debounce 2s)
    const now = Date.now();
    if (now - lastSkipTimeRef.current < 2000) return;
    lastSkipTimeRef.current = now;

    const q = queueRef.current;
    const ct = currentTrackRef.current;
    const currentIndex = q.findIndex(t => t.id === ct?.id);

    if (autoComplete && isRepeatRef.current && ct) {
      setProgress(0);
      if (isYtModeRef.current) {
        ytSeek(0);
        ytPlay();
      } else {
playAudioWithFallback().then(() => {
      const audio = audioRef.current;
      if (audio) audio.currentTime = 0;
    });
      }
      setIsPlaying(true);
      return;
    }

    let nextIndex = currentIndex + 1;

    if (nextIndex >= q.length) {
      if (autoplayRef.current && ct && !isFetchingSimilarRef.current) {
        fetchAndQueueSimilar(ct, true);
        return;
      } else {
        setIsPlaying(false);
        setProgress(0);
        return;
      }
    }

    if (q[nextIndex]) playTrackInternal(q[nextIndex]);
  }

  function appendSimilarToQueue(results: any[], autoplayNext: boolean = false, replaceUpNext: boolean = false) {
    const ct = currentTrackRef.current;
    const ctIdx = ct ? queueRef.current.findIndex(t => t.id === ct.id) : -1;
    const retainedQueue = replaceUpNext && ctIdx >= 0 
      ? queueRef.current.slice(0, ctIdx + 1) 
      : queueRef.current;

    const newTracks = results
      .map((r: any) => buildYtTrack({ videoId: r.videoId, title: r.title, artistName: r.artistName, albumTitle: r.albumTitle, artworkUrl: r.artworkUrl, durationMs: r.durationMs }))
      .filter(t => !retainedQueue.find(q => q.id === t.id));

    if (newTracks.length > 0) {
      const newQueue = [...retainedQueue, ...newTracks];
      setQueue(newQueue); queueRef.current = newQueue;
      if (autoplayNext) {
        const idx = newQueue.findIndex(t => t.id === ct?.id);
        if (newQueue[idx + 1]) playTrackInternal(newQueue[idx + 1]);
      }
    } else { 
      if (autoplayNext) { setIsPlaying(false); setProgress(0); }
    }
  }

  function fetchAndQueueSimilar(track: Track, autoplayNext: boolean = false, replaceUpNext: boolean = false) {
    isFetchingSimilarRef.current = true;
    const isYtTrack = track.id < 0;

    if (isYtTrack) {
      // Step 1: try YTM's own watch-playlist ("Up Next") â€” most accurate similarity
      const videoId = ytVideoIdMap.current.get(track.id) ?? (track as any)._ytVideoId ?? '';
      const exclude = Array.from(ytVideoIdMap.current.values()).join(',');

      const tryRadio = videoId
        ? fetch(`/api/ytmusic/radio?videoId=${encodeURIComponent(videoId)}&exclude=${encodeURIComponent(exclude)}&limit=25`)
            .then(r => r.ok ? r.json() : [])
            .catch(() => [])
        : Promise.resolve([]);

      tryRadio.then((radioResults: any[]) => {
        if (Array.isArray(radioResults) && radioResults.length >= 3) {
          isFetchingSimilarRef.current = false;
          appendSimilarToQueue(radioResults, autoplayNext, replaceUpNext);
          return;
        }
        // Step 2: fall back to discover (artist-based + language)
        const prefs = getPrefs();
        const params = new URLSearchParams({
          seed: track.artistName ?? '',
          languages: (prefs?.languages ?? []).join(','),
          exclude,
          limit: '20',
        });
        return fetch(`/api/ytmusic/discover?${params}`)
          .then(r => r.ok ? r.json() : [])
          .then((results: any[]) => {
            isFetchingSimilarRef.current = false;
            if (!Array.isArray(results) || results.length === 0) { 
              if (autoplayNext) { setIsPlaying(false); setProgress(0); }
              return; 
            }
            appendSimilarToQueue(results, autoplayNext, replaceUpNext);
          })
          .catch(() => { isFetchingSimilarRef.current = false; if (autoplayNext) { setIsPlaying(false); setProgress(0); } });
      }).catch(() => { isFetchingSimilarRef.current = false; if (autoplayNext) { setIsPlaying(false); setProgress(0); } });
    } else {
      fetch(`/api/discovery/similar/${track.id}`)
        .then(r => { if (!r.ok) throw new Error('fetch failed'); return r.json(); })
        .then((similar: Track[]) => {
          isFetchingSimilarRef.current = false;
          if (similar?.length > 0) {
            const ct = currentTrackRef.current;
            const ctIdx = ct ? queueRef.current.findIndex(t => t.id === ct.id) : -1;
            const retainedQueue = replaceUpNext && ctIdx >= 0 
              ? queueRef.current.slice(0, ctIdx + 1) 
              : queueRef.current;
              
            const filtered = similar.filter(s => !retainedQueue.find(q => q.id === s.id));
            const newQueue = [...retainedQueue, ...filtered];
            setQueue(newQueue); queueRef.current = newQueue;
            if (autoplayNext) {
              const currentIndex = newQueue.findIndex(t => t.id === ct?.id);
              if (newQueue[currentIndex + 1]) playTrackInternal(newQueue[currentIndex + 1]);
            }
          } else { 
            if (autoplayNext) { setIsPlaying(false); setProgress(0); } 
          }
        })
        .catch(() => { isFetchingSimilarRef.current = false; if (autoplayNext) { setIsPlaying(false); setProgress(0); } });
    }
  }

  function buildYtTrack(meta: YtTrackMeta): Track {
    for (const [id, vid] of ytVideoIdMap.current.entries()) {
      if (vid === meta.videoId) {
        const existing = queueRef.current.find(t => t.id === id);
        if (existing) return existing;
      }
    }
    const id = nextYtId();
    ytVideoIdMap.current.set(id, meta.videoId);
    return makeSyntheticTrack(meta, id);
  }

  function stopAudio() {
    const audio = audioRef.current;
    if (audio) { audio.pause(); audio.src = ''; audio.removeAttribute('src'); }
  }

  // Play via server-resolved stream URL (HTML Audio)
  function playYtViaStream(videoId: string) {
    if (streamFallbackRef.current) { clearTimeout(streamFallbackRef.current); streamFallbackRef.current = null; }
    isYtModeRef.current = false;
    const audio = audioRef.current;
    if (!audio) { setIsStreamLoading(false); setIsPlaying(false); return; }
    audio.pause();
    audio.removeAttribute('src');
    setIsStreamLoading(true);
    const quality = qualityRef.current || "high";
    const baseUrl = getServerUrl();
    const streamPath = `/api/ytmusic/stream/${videoId}?quality=${encodeURIComponent(quality)}`;
    const play = (u: string) => {
      const ct = currentTrackRef.current;
      if (!ct || (ct._ytVideoId !== videoId && ct.audioUrl !== `yt:${videoId}`)) return;
      audio.src = u;
      audio.volume = volumeRef.current / 100;
      audio.play().then(() => setIsPlaying(true)).catch(() => {
        // Retry once after short delay (browser may block autoplay on first attempt)
        setTimeout(() => {
          const ct2 = currentTrackRef.current;
          if (!ct2 || (ct2._ytVideoId !== videoId && ct2.audioUrl !== `yt:${videoId}`)) return;
          audio.play().then(() => setIsPlaying(true)).catch(() => { setIsStreamLoading(false); });
        }, 500);
      });
    };
    fetch(`${baseUrl}${streamPath}`)
      .then(r => (r.ok ? r.json() : Promise.reject(new Error("stream fetch failed"))))
      .then(({ streamUrl }: { streamUrl: string }) => play(streamUrl))
      .catch(() => fetch(`${baseUrl}${streamPath}&t=${Date.now()}`)
        .then(r => (r.ok ? r.json() : Promise.reject(new Error("stream retry failed"))))
        .then(({ streamUrl }: { streamUrl: string }) => play(streamUrl))
        .catch(() => { setIsStreamLoading(false); }));
  }

  function playTrackInternal(track: Track) {
    dismissedRef.current = false; // Clear dismiss flag when user explicitly plays
    isLoadingTrackRef.current = true;
    setCurrentTrack(track);
    setProgress(0);
    setIsPlaying(false);
    setIsStreamLoading(true);
    setIsPlayerVisible(true);
    const ytVid = (track as any)._ytVideoId as string | undefined;
    setRecentlyPlayed(prev => [track, ...prev.filter(t => t.id !== track.id && (!ytVid || (t as any)._ytVideoId !== ytVid))].slice(0, 20));
    // Track analytics
    trackPlay({
      trackId: String(track.id),
      title: track.title,
      artist: String(track.artistName || track.artistId || "Unknown"),
      genre: undefined,
    });
    incrementSessionPlays();
    // Increment local play count
    setTotalLocalPlays(prev => {
      const next = prev + 1;
      try { usSet(PLAY_COUNT_KEY, String(next)); } catch {}
      syncPlayCount(next);
      return next;
    });
    // Record play history with timestamp (skip if private mode)
    if (!privateModeRef.current) {
      try {
        const raw = usGetRaw(PLAY_HISTORY_KEY);
        const history: { ts: number; artist?: string }[] = raw ? JSON.parse(raw) : [];
        history.push({ ts: Date.now(), artist: track.artistName || undefined });
        if (history.length > 1000) history.splice(0, history.length - 1000);
        usSet(PLAY_HISTORY_KEY, history);
        syncPlayHistory(history);
      } catch {}
    }

    const cachedVideoId = ytVideoIdMap.current.get(track.id);
    const ytVideoId = cachedVideoId ?? (track.id < 0 ? (track as any)._ytVideoId : (track.audioUrl?.startsWith('yt:') ? track.audioUrl.substring(3) : null));

    if (ytVideoId) {
      stopAudio();
      if (!cachedVideoId) ytVideoIdMap.current.set(track.id, ytVideoId);
      isYtModeRef.current = true;
      isLoadingTrackRef.current = false;
      if (streamFallbackRef.current) { clearTimeout(streamFallbackRef.current); streamFallbackRef.current = null; }
      // If iframe can't start in 8s, fall back to server-resolved stream
      streamFallbackRef.current = window.setTimeout(() => {
        if (isYtModeRef.current) playYtViaStream(ytVideoId);
      }, 8000);
      ytLoad(ytVideoId);
    } else if (track.audioUrl) {
      // â”€â”€ Direct audio URL path â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
      isYtModeRef.current = false;
      const audio = audioRef.current;
      if (!audio) { isLoadingTrackRef.current = false; return; }
      audio.pause();
      // Append quality parameter if present
      const quality = qualityRef.current;
      const baseUrl = track.audioUrl.split('?')[0];
      const qs = quality && quality !== 'normal' ? `?quality=${quality}` : '';
      audio.src = `${baseUrl}${qs}`;
      audio.currentTime = 0;
      audio.volume = volumeRef.current / 100;
      isLoadingTrackRef.current = false;
      const playPromise = audio.play();
playPromise.then(() => setIsPlaying(true));
playPromise.catch((err) => {
  setIsPlaying(false);
  if (import.meta.env.DEV) console.error('[Vynyl] Audio play failed:', err.message);
});
    } else {
      // â”€â”€ YT search fallback for DB tracks with no audioUrl â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
      isYtModeRef.current = false;
      stopAudio();
      isLoadingTrackRef.current = false;
      setIsStreamLoading(true);
      const q = encodeURIComponent(`${track.title} ${track.artistName ?? ''}`);
      fetch(`/api/ytmusic/search?q=${q}`)
        .then(r => r.ok ? r.json() : [])
        .then((data: any) => {
          const results: any[] = Array.isArray(data) ? data : (data?.songs ?? []);
          const ct = currentTrackRef.current;
          if (!ct || ct.id !== track.id) return;
          if (results?.length > 0) {
            const vidId: string = results[0].videoId;
            ytVideoIdMap.current.set(track.id, vidId);
            (ct as any)._ytVideoId = vidId;
            isYtModeRef.current = true;
            if (streamFallbackRef.current) { clearTimeout(streamFallbackRef.current); streamFallbackRef.current = null; }
            streamFallbackRef.current = window.setTimeout(() => {
              if (isYtModeRef.current) playYtViaStream(vidId);
            }, 8000);
            ytLoad(vidId);
          } else {
            setIsStreamLoading(false);
            setIsPlaying(false);
          }
        })
        .catch(() => { setIsStreamLoading(false); setIsPlaying(false); });

      // Resolve video IDs for remaining queue tracks in parallel so next plays are instant
      try {
        const queue = queueRef.current;
        const unresolved = queue.filter(t => {
          if (t.id === track.id) return false;
          const existing = ytVideoIdMap.current.get(t.id);
          if (existing) return false;
          if ((t as any)._ytVideoId) return false;
          if (t.audioUrl?.startsWith('yt:')) return false;
          return true;
        });
        if (unresolved.length > 0) {
          Promise.allSettled(unresolved.map(t =>
            fetch(`/api/ytmusic/search?q=${encodeURIComponent(`${t.title} ${t.artistName ?? ''}`)}`)
              .then(r => r.ok ? r.json() : [])
              .then((d: any) => {
                const res: any[] = Array.isArray(d) ? d : (d?.songs ?? []);
                if (res?.length > 0) {
                  ytVideoIdMap.current.set(t.id, res[0].videoId);
                  (t as any)._ytVideoId = res[0].videoId;
                }
              })
          )).catch(() => {});
        }
      } catch {}
    }

    if (track.id > 0) {
      fetch(`/api/tracks/${track.id}/play`, { method: 'POST' }).catch(() => {});
    }

    // â”€â”€ Prefetch next tracks' stream URLs in background â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    try {
      const q = queueRef.current;
      const idx = q.findIndex(t => t.id === track.id);
      if (idx >= 0) {
        const nextIds: string[] = [];
        for (let i = idx + 1; i < Math.min(idx + 8, q.length); i++) {
          const t = q[i];
          const vid = (t as any)._ytVideoId
            ?? (t.audioUrl?.startsWith('yt:') ? t.audioUrl.substring(3) : null);
          if (vid && typeof vid === "string") nextIds.push(vid);
        }
        if (nextIds.length > 0) {
          fetch("/api/ytmusic/prefetch", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ videoIds: nextIds }),
          }).catch(() => {});
        }
      }
    } catch {}
  }

  // Sleep timer countdown
  useEffect(() => {
    if (sleepRef.current) clearInterval(sleepRef.current);
    if (sleepRemainingMs === null) return;
    sleepRef.current = setInterval(() => {
      setSleepRemainingMs(prev => {
        if (prev === null || prev <= 1000) {
          pause();
          setSleepTimerState(null);
          return null;
        }
        return prev - 1000;
      });
    }, 1000);
    return () => { if (sleepRef.current) clearInterval(sleepRef.current); };
  }, [sleepRemainingMs !== null]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || (e.target as HTMLElement)?.isContentEditable) return;
if (e.code === 'Space') {
        e.preventDefault();
        if (!currentTrackRef.current) return;
        if (isPlaying) {
          pause();
        } else {
          resume();
        }
      } else if (e.code === 'ArrowRight' && e.altKey) { e.preventDefault(); advanceToNext(false); }
      else if (e.code === 'ArrowLeft' && e.altKey) { e.preventDefault(); prevTrack(); }
      else if (e.key === 'f' && !e.metaKey && !e.ctrlKey) { if (currentTrackRef.current) setIsExpanded(x => !x); }
      else if (e.key === 'q' && !e.metaKey && !e.ctrlKey) setIsQueueOpen(x => !x);
      else if (e.key === 's' && !e.metaKey && !e.ctrlKey) setIsShuffle(s => !s);
      else if (e.key === 'r' && !e.metaKey && !e.ctrlKey) setIsRepeat(r => !r);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const setVolume = (val: number) => {
    setVolumeState(val);
    usSet(VOLUME_KEY, String(val));
    syncSettings({ volume: val });
    if (audioRef.current) audioRef.current.volume = val / 100;
    ytSetVolume(val);
  };

  const setAutoplayEnabled = (val: boolean) => {
    setAutoplayEnabledState(val);
    usSet(AUTOPLAY_KEY, String(val));
    syncSettings({ autoplay: val });
  };

  // â”€â”€ Playback settings functions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const updatePrivateMode = (enabled: boolean) => {
    privateModeRef.current = enabled;
  };

  const updateQuality = (quality: string) => {
    qualityRef.current = quality;
  };

  const playTrack = (track: Track, newQueue?: Track[]) => {
    setIsPlayerVisible(true);
    if (newQueue) { setQueue(newQueue); queueRef.current = newQueue; }
    else if (!queueRef.current.find(t => t.id === track.id)) {
      const newQ = [...queueRef.current, track]; setQueue(newQ); queueRef.current = newQ;
    }
    playTrackInternal(track);
  };

  const playYtTrack = (meta: YtTrackMeta, ytQueue?: YtTrackMeta[]) => {
    setIsPlayerVisible(true);
    let mainTrack: Track;
    if (ytQueue?.length) {
      const newQueue = ytQueue.map(buildYtTrack);
      setQueue(newQueue); queueRef.current = newQueue;
      mainTrack = newQueue.find(t => (t as any)._ytVideoId === meta.videoId) ?? newQueue[0];
    } else {
      mainTrack = buildYtTrack(meta);
      if (!queueRef.current.find(t => t.id === mainTrack.id)) {
        const newQ = [...queueRef.current, mainTrack]; setQueue(newQ); queueRef.current = newQ;
      }
    }
    playTrackInternal(mainTrack);
  };

  const playMixedQueue = (items: MixedTrackItem[]) => {
    if (items.length === 0) return;
    setIsPlayerVisible(true);
    const newQueue = items.map(item =>
      item.type === "yt" ? buildYtTrack(item.meta) : item.track
    );
    setQueue(newQueue);
    queueRef.current = newQueue;
    playTrackInternal(newQueue[0]);
  };

  const addToQueue = (meta: YtTrackMeta | Track) => {
    const track = 'videoId' in meta ? buildYtTrack(meta as YtTrackMeta) : meta as Track;
    if (!queueRef.current.find(t => t.id === track.id)) {
      const newQ = [...queueRef.current, track]; setQueue(newQ); queueRef.current = newQ;
    }
    if (!currentTrackRef.current) { setIsPlayerVisible(true); playTrackInternal(track); }
  };

  const playNext = (meta: YtTrackMeta | Track) => {
    const track = 'videoId' in meta ? buildYtTrack(meta as YtTrackMeta) : meta as Track;
    const currentIndex = queueRef.current.findIndex(t => t.id === currentTrackRef.current?.id);
    const filtered = queueRef.current.filter(t => t.id !== track.id);
    const insertAt = currentIndex >= 0 ? currentIndex + 1 : 0;
    filtered.splice(insertAt, 0, track);
    setQueue(filtered); queueRef.current = filtered;
    if (!currentTrackRef.current) { setIsPlayerVisible(true); playTrackInternal(track); }
  };

  const removeFromQueue = (trackId: number) => {
    const newQ = queueRef.current.filter(t => t.id !== trackId);
    setQueue(newQ); queueRef.current = newQ;
  };

  const reorderQueue = (fromIdx: number, toIdx: number) => {
    const newQ = [...queueRef.current];
    const [removed] = newQ.splice(fromIdx, 1);
    newQ.splice(toIdx, 0, removed);
    setQueue(newQ); queueRef.current = newQ;
  };
  
  const handleSetQueue = (newQ: Track[]) => {
    setQueue(newQ); queueRef.current = newQ;
  };

  const clearQueue = () => { setQueue([]); queueRef.current = []; };

  const playFromQueue = (trackId: number) => {
    const track = queueRef.current.find(t => t.id === trackId);
    if (track) playTrackInternal(track);
  };

  const toggleLikeYt = (videoId: string, meta?: YtTrackMeta) => {
    setLikedYtTracks(prev => {
      const next = new Set(prev);
      if (next.has(videoId)) {
        next.delete(videoId);
        try {
          const allMeta = JSON.parse(usGetRaw(LIKED_YT_META_KEY) || '{}');
          delete allMeta[videoId];
          usSet(LIKED_YT_META_KEY, allMeta);
          syncLikedYt([...next], allMeta);
        } catch {}
      } else {
        next.add(videoId);
        if (meta) {
          try {
            const allMeta = JSON.parse(usGetRaw(LIKED_YT_META_KEY) || '{}');
            allMeta[videoId] = meta;
            usSet(LIKED_YT_META_KEY, allMeta);
            syncLikedYt([...next], allMeta);
          } catch {}
        }
      }
      try { usSet(LIKED_YT_KEY, [...next]); } catch {}
      return next;
    });
  };

  const pause = () => {
    if (isYtModeRef.current) ytPause(); else audioRef.current?.pause();
    setIsPlaying(false);
  };

  const resume = () => {
    if (!currentTrackRef.current) return;
    setIsPlayerVisible(true);
    if (isYtModeRef.current) {
      ytPlay();
    } else {
      playAudioWithFallback();
    }
    setIsPlaying(true);
  };

  const togglePlay = () => {
    if (!currentTrackRef.current) return;
    if (isPlaying) pause(); else resume();
  };

  const nextTrack = () => advanceToNext(false);

  const prevTrack = () => {
    const q = queueRef.current;
    const ct = currentTrackRef.current;
    if (!ct) return;
    const currentIndex = q.findIndex(t => t.id === ct.id);
    const prevIndex = currentIndex <= 0 ? q.length - 1 : currentIndex - 1;
    if (q[prevIndex]) playTrackInternal(q[prevIndex]);
  };

  const seek = (val: number) => {
    setProgress(val);
    if (isYtModeRef.current) {
      ytSeek(val / 1000);
    } else {
      const audio = audioRef.current;
      if (audio?.src && audio.src !== window.location.href) audio.currentTime = val / 1000;
    }
  };

  const setSleepTimer = (minutes: SleepTimerOption) => {
    setSleepTimerState(minutes);
    setSleepRemainingMs(minutes ? minutes * 60 * 1000 : null);
  };

  const dismissPlayer = () => {
    dismissedRef.current = true;
    if (isYtModeRef.current) ytPause(); else audioRef.current?.pause();
    if (ytProgressIntervalRef.current) { clearInterval(ytProgressIntervalRef.current); ytProgressIntervalRef.current = null; }
    if (streamFallbackRef.current) { clearTimeout(streamFallbackRef.current); streamFallbackRef.current = null; }
    releaseWakeLock();
    setIsPlaying(false);
    setIsPlayerVisible(false);
    setProgress(0);
  };

  const loadSimilarTracks = () => {
    const ct = currentTrackRef.current;
    if (!ct || isFetchingSimilarRef.current) return;
    fetchAndQueueSimilar(ct, false, true);
  };

  return (
    <PlayerContext.Provider value={{
      currentTrack, isPlaying, progress, volume, isShuffle, isRepeat,
      queue, isExpanded, isQueueOpen, recentlyPlayed, sleepTimer, sleepRemainingMs,
      isPlayerVisible, autoplayEnabled, isStreamLoading, likedYtTracks, totalLocalPlays,
      playTrack, playYtTrack, playMixedQueue, addToQueue, playNext, removeFromQueue, reorderQueue, setQueue: handleSetQueue,
      clearQueue, playFromQueue,
      pause, resume, togglePlay, nextTrack, prevTrack,
      seek, setVolume, toggleShuffle: () => {
        setIsShuffle(s => {
          const nextShuffle = !s;
          if (nextShuffle) {
            const q = queueRef.current;
            const ct = currentTrackRef.current;
            const ctIdx = ct ? q.findIndex(t => t.id === ct.id) : -1;
            if (ctIdx >= 0 && ctIdx < q.length - 1) {
              const played = q.slice(0, ctIdx + 1);
              let remaining = q.slice(ctIdx + 1);
              // Smart shuffle: filter out recently played tracks
              if (remaining.length > 3) {
                const recentIds = new Set(recentlyPlayed.map(t => t.id));
                const notRecent = remaining.filter(t => !recentIds.has(t.id));
                if (notRecent.length >= Math.ceil(remaining.length * 0.5)) {
                  remaining = notRecent;
                }
              }
              for (let i = remaining.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
              }
              const newQ = [...played, ...remaining];
              setQueue(newQ); queueRef.current = newQ;
            }
          }
          return nextShuffle;
        });
      },
      toggleRepeat: () => setIsRepeat(r => !r),
      toggleExpanded: () => setIsExpanded(x => !x),
      toggleQueue: () => setIsQueueOpen(x => !x),
      setSleepTimer, dismissPlayer, setAutoplayEnabled, loadSimilarTracks,
      toggleLikeYt,
      updatePrivateMode, updateQuality,
    }}>
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
}
