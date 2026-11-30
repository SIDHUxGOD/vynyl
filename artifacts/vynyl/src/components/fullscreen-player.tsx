import { useState, useRef, useMemo, useEffect, useLayoutEffect, useCallback } from "react";
import {
  X, ChevronDown, Heart, SkipBack, SkipForward, Play, Pause,
  Shuffle, Repeat, Volume2, VolumeX, ListMusic, Plus, Check,
  Loader2, Music, Sparkles, ChevronUp, Trash2, Moon, Mic2,
} from "lucide-react";
import { motion, AnimatePresence, Reorder, useDragControls } from "framer-motion";
import { usePlayer, SleepTimerOption } from "@/lib/player-context";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { generateGradient, formatDuration } from "@/lib/format";
import {
  useLikeTrack, useListPlaylists, useAddTrackToPlaylist, useCreatePlaylist,
  getGetTrackQueryKey, getListPlaylistsQueryKey, getGetLikedTracksQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { parseLrc } from "@/lib/lrc-parser";
import { useLocation } from "wouter";
import { ShareButton } from "@/components/share-sheet";
import { supabase } from "@/lib/supabase";

// Smooth spring preset for all player animations
const SPRING = { type: "spring" as const, stiffness: 300, damping: 30 };
const SPRING_GENTLE = { type: "spring" as const, stiffness: 200, damping: 25 };

// ─── Visualizer ────────────────────────────────────────────────────────
function AudioVisualizer({ isPlaying }: { isPlaying: boolean }) {
  return (
    <div className="flex items-end justify-center gap-[3px] h-4">
      {[1, 2, 3, 4].map(i => (
        <div key={i}
          className={cn("w-1 bg-primary rounded-full origin-bottom transition-all duration-300",
            isPlaying ? `animate-bounce-bar bounce-bar-${i} h-full` : "h-1"
          )}
        />
      ))}
    </div>
  );
}

// ─── Blurred artwork background ────────────────────────────────────────
function ArtworkBackground({ artworkUrl, title, id, isPlaying }: { artworkUrl?: string | null; title: string; id: number | string; isPlaying: boolean }) {
  return (
    <div className="absolute inset-0 z-0 overflow-hidden bg-black pointer-events-none">
      <AnimatePresence>
        <motion.div key={id} className="absolute inset-0 w-full h-full"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1, ease: "easeOut" }}
        >
          {artworkUrl ? (
            <>
              <motion.div className="absolute inset-[-20%] z-0"
                animate={{ 
                  scale: isPlaying ? [1, 1.05, 1] : 1, 
                  rotate: isPlaying ? [0, 1, 0, -1, 0] : 0 
                }}
                transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
                style={{ 
                  backgroundImage: `url(${artworkUrl})`, 
                  backgroundSize: "cover", 
                  backgroundPosition: "center", 
                  filter: "blur(40px) saturate(2) brightness(0.6)",
                  willChange: "filter, transform",
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/40 to-black/90 z-10" />
            </>
          ) : (
            <>
              <div className="absolute inset-0 bg-gradient-to-br from-primary/30 to-black/90 z-0" />
              <div className="absolute inset-0 bg-black/60 z-10" />
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

// ─── Vinyl Disc ─────────────────────────────────────────────────────────
function VinylDisc({ artworkUrl, title, isPlaying, sizePx, showLyrics, lyricsData, progress, isLoading }: {
  artworkUrl?: string | null; title: string; isPlaying: boolean; sizePx: number; showLyrics?: boolean;
  lyricsData?: any; progress?: number; isLoading?: boolean;
}) {
  return (
    <motion.div
      style={{ width: sizePx, height: sizePx, perspective: 1200 }}
      className="relative flex-shrink-0"
    >
      <motion.div
        animate={{ rotateY: showLyrics ? 180 : 0 }}
        transition={{ type: "spring", stiffness: 250, damping: 25 }}
        className="w-full h-full relative"
        style={{ transformStyle: "preserve-3d" }}
      >
        {/* Front Face */}
        <div className="absolute inset-0 z-10" style={{ backfaceVisibility: "hidden" }}>
          <AnimatePresence>
            {isPlaying && (
              <motion.div className="absolute inset-0 rounded-full pointer-events-none"
                initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                style={{ boxShadow: "0 0 60px 8px rgba(202,138,4,0.25), 0 0 120px 16px rgba(202,138,4,0.1)" }}
              />
            )}
          </AnimatePresence>
          <motion.div className="absolute inset-0 rounded-full overflow-hidden"
            style={{ boxShadow: "0 35px 50px -15px rgba(0,0,0,0.9), 0 20px 30px -10px rgba(0,0,0,0.7)" }}
            animate={{ rotate: isPlaying && !showLyrics ? 360 : 0 }}
            transition={{ repeat: isPlaying && !showLyrics ? Infinity : 0, duration: 8, ease: "linear", repeatType: "loop" }}
          >
            <div className="absolute inset-0 rounded-full bg-[#0c0c0c]" />
            {[0.93, 0.82, 0.71, 0.60, 0.49].map(r => (
              <div key={r} className="absolute inset-0 rounded-full border border-white/[0.04]"
                style={{ margin: `${(1 - r) / 2 * 100}%` }} />
            ))}
            <div className="absolute inset-0 rounded-full"
              style={{ background: "conic-gradient(from 0deg, transparent 0%, rgba(255,255,255,0.015) 5%, transparent 10%, transparent 40%, rgba(255,255,255,0.02) 45%, transparent 50%)" }} />
            {artworkUrl
              ? <img src={artworkUrl} referrerPolicy="no-referrer" className="absolute rounded-full object-cover z-10"
                  style={{ inset: "20%", width: "60%", height: "60%" }} alt={title} />
              : <div className="absolute rounded-full z-10" style={{ inset: "20%", width: "60%", height: "60%", background: generateGradient(title) }} />
            }
            <div className="absolute rounded-full border border-white/10 z-20" style={{ inset: "19%", width: "62%", height: "62%" }} />
            <div className="absolute inset-0 rounded-full z-40 pointer-events-none"
              style={{ background: "radial-gradient(ellipse at 30% 25%, rgba(255,255,255,0.07) 0%, transparent 55%)" }} />
          </motion.div>
        </div>

        {/* Back Face - Lyrics */}
        <div className="absolute inset-0 z-20 rounded-full overflow-hidden flex flex-col p-8"
          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)", boxShadow: "0 25px 70px rgba(0,0,0,0.8)", backdropFilter: "blur(4px)" }}>
          {artworkUrl
            ? <img src={artworkUrl} referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover -z-10 opacity-20"
                style={{ filter: "brightness(0.5)" }} alt="" />
            : <div className="absolute inset-0 -z-10" style={{ background: generateGradient(title), filter: "blur(4px)" }} />
          }
          <div className="absolute inset-0 -z-10 bg-black/30 backdrop-blur-xl" />
          <div className="relative flex-1 flex flex-col">
            <div className="flex items-center justify-center gap-2 mb-4">
              <Mic2 className="w-5 h-5 text-white/70" />
              <span className="text-sm font-bold text-white/70 uppercase tracking-widest">Lyrics</span>
            </div>
            {!!lyricsData ? (
              <div className="flex-1 overflow-hidden">
                <AutoScrollLyrics lyricsData={lyricsData} progress={progress || 0} isLoading={!!isLoading} />
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center py-12">
                {isLoading ? (
                  <div className="w-16 h-16 rounded-2xl animate-spin border-2 border-white/20">
                    <Mic2 className="w-6 h-6 text-white/30" />
                  </div>
                ) : !lyricsData?.syncedLyrics ? (
                  <p className="text-white/50 text-sm text-center">Lyrics not available</p>
                ) : null}
              </div>
            )}
          </div>
          <div className="absolute inset-0 rounded-full pointer-events-none"
            style={{ background: "radial-gradient(ellipse at center, transparent 30%, rgba(0,0,0,0.3) 100%)" }} />
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Square Album Art Card (mobile) ────────────────────────────────────
function AlbumCard({ artworkUrl, title, isPlaying, size, showLyrics, lyricsData, progress, isLoading }: {
  artworkUrl?: string | null; title: string; isPlaying: boolean; size: number; showLyrics?: boolean;
  lyricsData?: any; progress?: number; isLoading?: boolean;
}) {
  return (
    <motion.div
      style={{ width: size, height: size, perspective: 1200 }}
      className="relative flex-shrink-0"
    >
      <motion.div
        animate={{ 
          scale: isPlaying ? 1 : 0.88,
          rotateY: showLyrics ? 180 : 0 
        }}
        transition={{ type: "spring", stiffness: 200, damping: 22, mass: 0.8 }}
        className="w-full h-full relative"
        style={{ transformStyle: "preserve-3d" }}
      >
        {/* Front Face */}
        <div className="absolute inset-0 z-10 rounded-[28px] overflow-hidden bg-black/20"
          style={{ backfaceVisibility: "hidden", boxShadow: "0 25px 70px rgba(0,0,0,0.8), 0 8px 20px rgba(0,0,0,0.5)" }}>
          {artworkUrl && (
            <div className="absolute inset-[-10%] rounded-[40px] pointer-events-none z-0"
              style={{ backgroundImage: `url(${artworkUrl})`, backgroundSize: "cover", filter: "blur(25px) saturate(2) brightness(0.5)", opacity: isPlaying ? 0.7 : 0.3, transition: "opacity 0.6s ease", willChange: "filter" }}
            />
          )}
          {artworkUrl
            ? <img src={artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover relative z-10" alt={title} />
            : <div className="w-full h-full relative z-10" style={{ background: generateGradient(title) }}>
                <div className="w-full h-full flex items-center justify-center">
                  <Music className="w-16 h-16 text-white/20" />
                </div>
              </div>
          }
          <div className="absolute inset-0 rounded-[28px] border border-white/10 pointer-events-none z-20" />
        </div>

        {/* Back Face - Lyrics Placeholder */}
        <div className="absolute inset-0 z-20 rounded-[28px] overflow-hidden bg-black/40 backdrop-blur-xl border border-white/20 flex flex-col p-6"
          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)", boxShadow: "0 25px 70px rgba(0,0,0,0.8)" }}>
          <div className="flex items-center gap-2 mb-2">
            <Mic2 className="w-5 h-5 text-white/50" />
            <span className="text-sm font-bold text-white/50 uppercase tracking-widest">Lyrics</span>
          </div>
          <AutoScrollLyrics lyricsData={lyricsData} progress={progress || 0} isLoading={!!isLoading} />
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Auto Scroll Lyrics ───────────────────────────────────────────────────
function AutoScrollLyrics({ lyricsData, progress, isLoading }: { lyricsData: any, progress: number, isLoading: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isAutoScrolling, setIsAutoScrolling] = useState(true);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lineRefs = useRef<(HTMLParagraphElement | null)[]>([] as (HTMLParagraphElement | null)[]);

  const lines = useMemo(() => {
    if (!lyricsData) return [];
    if (lyricsData.syncedLyrics) return parseLrc(lyricsData.syncedLyrics);
    return [];
  }, [lyricsData]);

  const activeIndex = useMemo(() => {
    if (!lines.length) return -1;
    let idx = -1;
    for (let i = 0; i < lines.length; i++) {
      if (progress >= lines[i].timeMs) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [progress, lines]);

  useEffect(() => {
    lineRefs.current = lineRefs.current.slice(0, lines.length);
  }, [lines]);

  useEffect(() => {
    if (!isAutoScrolling || activeIndex < 0) return;
    const activeEl = lineRefs.current[activeIndex];
    if (!activeEl) return;
    const container = containerRef.current;
    if (!container) return;
    const containerRect = container.getBoundingClientRect();
    const elRect = activeEl.getBoundingClientRect();
    const isAbove = elRect.top < containerRect.top + 16;
    const isBelow = elRect.bottom > containerRect.bottom - 16;
    if (isAbove || isBelow) {
      const elCenter = elRect.top + elRect.height / 2;
      const containerCenter = containerRect.top + containerRect.height / 2;
      container.scrollTo({ top: container.scrollTop + (elCenter - containerCenter), behavior: 'smooth' });
    }
  }, [activeIndex, isAutoScrolling]);

  const handleScroll = () => {
    setIsAutoScrolling(false);
    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    scrollTimeoutRef.current = setTimeout(() => setIsAutoScrolling(true), 4000);
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-full opacity-60">
        <Loader2 className="w-8 h-8 animate-spin text-white/50 mb-2" />
        <p className="text-sm">Fetching lyrics...</p>
      </div>
    );
  }

  if (!lyricsData) {
    return (
      <div className="flex flex-col items-center justify-center h-full opacity-60">
        <Mic2 className="w-8 h-8 text-white/30 mb-2" />
        <p className="text-sm text-white/50">Lyrics not available</p>
      </div>
    );
  }

  if (lines.length === 0 && lyricsData.plainLyrics) {
    return (
      <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar text-center text-white/80 whitespace-pre-wrap leading-loose">
        {lyricsData.plainLyrics}
      </div>
    );
  }

  return (
    <div className="relative flex-1 flex flex-col w-full h-full min-h-0">
      {activeIndex < 0 && lines.length > 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-10 pointer-events-none">
          <motion.div
            animate={{ scale: [1, 1.1, 1], opacity: [0.4, 0.7, 0.4] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          >
            <Music className="w-10 h-10 text-white/30" />
          </motion.div>
          <p className="text-sm text-white/25 font-medium mt-3">Lyrics coming up...</p>
        </div>
      )}
      <div 
        ref={containerRef}
        onWheel={handleScroll}
        onTouchMove={handleScroll}
        className="flex-1 overflow-y-auto custom-scrollbar scroll-smooth px-2"
        style={{ scrollbarWidth: "none" }}
      >
        <div className="flex flex-col items-center gap-6 py-[40vh]">
          {lines.map((line, i) => (
            <p 
              key={i}
              ref={el => { lineRefs.current[i] = el; }}
              className={cn(
                "text-center text-lg font-bold leading-relaxed transition-all duration-500 cursor-pointer px-2",
                i === activeIndex
                  ? "text-white brightness-110 drop-shadow-[0_0_8px_rgba(255,255,255,0.15)]"
                  : "text-white/25"
              )}
            >
              {line.text || "\u00A0"}
            </p>
          ))}
        </div>
      </div>
      {!isAutoScrolling && (
        <button 
          onClick={() => setIsAutoScrolling(true)}
          className="absolute bottom-4 right-4 bg-primary text-primary-foreground px-4 py-1.5 rounded-full text-xs font-bold shadow-lg z-10"
        >
          Sync
        </button>
      )}
    </div>
  );
}

// ─── Transport Controls ─────────────────────────────────────────────────
function Controls({
  isPlaying, isStreamLoading, isShuffle, isRepeat, onPlay, onPrev, onNext, onShuffle, onRepeat, size = "md",
}: {
  isPlaying: boolean; isStreamLoading?: boolean; isShuffle: boolean; isRepeat: boolean;
  onPlay: () => void; onPrev: () => void; onNext: () => void;
  onShuffle: () => void; onRepeat: () => void; size?: "sm" | "md";
}) {
  const playSize = size === "sm" ? 54 : 66;
  const iconSize = size === "sm" ? "w-6 h-6" : "w-8 h-8";
  const skipSize = size === "sm" ? "w-6 h-6" : "w-7 h-7";
  return (
    <div className="flex items-center justify-between w-full">
      <motion.button whileTap={{ scale: 0.75, rotate: isShuffle ? -20 : 20 }} onClick={onShuffle}
        className={cn("relative flex items-center justify-center w-11 h-11 rounded-full transition-colors",
          isShuffle ? "text-primary bg-primary/10" : "text-white/40 hover:text-white/70 hover:bg-white/5")}>
        <motion.div animate={{ rotate: isShuffle ? 180 : 0 }} transition={SPRING}>
          <Shuffle className="w-5 h-5" />
        </motion.div>
        {isShuffle && <span className="absolute bottom-2 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary" />}
      </motion.button>
      <motion.button whileTap={{ scale: 0.75, x: -8 }} onClick={onPrev}
        className="flex items-center justify-center text-white/85 hover:text-white">
        <SkipBack className={cn(skipSize, "fill-current")} />
      </motion.button>
      <motion.button whileTap={{ scale: 0.88 }} whileHover={{ scale: 1.05 }} onClick={isStreamLoading ? undefined : onPlay}
        className="flex items-center justify-center rounded-full bg-white shadow-2xl relative overflow-hidden"
        style={{ width: playSize, height: playSize, boxShadow: "0 0 40px rgba(255,255,255,0.2), 0 8px 30px rgba(0,0,0,0.5)" }}>
        {/* Ripple pulse on play/pause toggle */}
        <AnimatePresence>
          {!isStreamLoading && (
            <motion.div key={`pulse-${isPlaying ? 'p' : 's'}`}
              className="absolute inset-0 rounded-full bg-white/20"
              initial={{ scale: 0.6, opacity: 0.6 }}
              animate={{ scale: 1.8, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
            />
          )}
        </AnimatePresence>
        <AnimatePresence mode="wait" initial={false}>
          {isStreamLoading
            ? <motion.div key="loading" initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }} transition={{ duration: 0.2 }}>
                <Loader2 className={cn(iconSize, "animate-spin text-black")} />
              </motion.div>
            : isPlaying
              ? <motion.div key="pause" initial={{ opacity: 0, scale: 0.3, rotate: -90 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.3, rotate: 90 }} transition={{ type: "spring", stiffness: 400, damping: 20 }}>
                  <Pause className={cn(iconSize, "fill-current text-black")} />
                </motion.div>
              : <motion.div key="play" initial={{ opacity: 0, scale: 0.3, rotate: -90 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.3, rotate: 90 }} transition={{ type: "spring", stiffness: 400, damping: 20 }}>
                  <Play className={cn(iconSize, "fill-current text-black ml-0.5")} />
                </motion.div>
          }
        </AnimatePresence>
      </motion.button>
      <motion.button whileTap={{ scale: 0.75, x: 8 }} onClick={onNext}
        className="flex items-center justify-center text-white/85 hover:text-white">
        <SkipForward className={cn(skipSize, "fill-current")} />
      </motion.button>
      <motion.button whileTap={{ scale: 0.75, rotate: isRepeat ? -20 : 20 }} onClick={onRepeat}
        className={cn("relative flex items-center justify-center w-11 h-11 rounded-full transition-colors",
          isRepeat ? "text-primary bg-primary/10" : "text-white/40 hover:text-white/70 hover:bg-white/5")}>
        <motion.div animate={{ rotate: isRepeat ? -180 : 0 }} transition={SPRING}>
          <Repeat className="w-5 h-5" />
        </motion.div>
        {isRepeat && <span className="absolute bottom-2 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary" />}
      </motion.button>
    </div>
  );
}

// ─── Add-to-Playlist Sheet ──────────────────────────────────────────────
function AddToPlaylistSheet({ trackId, trackTitle, onClose }: {
  trackId: number; trackTitle: string; onClose: () => void;
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [addedIds, setAddedIds] = useState<Set<number>>(new Set());
  const queryClient = useQueryClient();
  const { data: playlists, isLoading } = useListPlaylists({ query: { queryKey: getListPlaylistsQueryKey(), staleTime: 30_000 } });
  const addMutation = useAddTrackToPlaylist();
  const createMutation = useCreatePlaylist();
  const { currentTrack } = usePlayer();
  const { toast } = useToast();
  const [isSyncing, setIsSyncing] = useState(false);
  const [playlistTrackNames, setPlaylistTrackNames] = useState<Record<number, Set<string>>>({});

  // Fetch track titles for each playlist to detect duplicates by name
  useEffect(() => {
    if (!playlists) return;
    playlists.forEach(pl => {
      if (playlistTrackNames[pl.id]) return;
      supabase.auth.getSession().then(({ data: { session } }) => {
        const headers: Record<string, string> = {};
        if (session?.access_token) headers["Authorization"] = `Bearer ${session.access_token}`;
        return fetch(`/api/playlists/${pl.id}`, { headers });
      })
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          if (data?.tracks) {
            const names = new Set<string>(data.tracks.map((t: any) => `${t.title}|||${t.artistName}`.toLowerCase()));
            setPlaylistTrackNames(prev => ({ ...prev, [pl.id]: names }));
          }
        })
        .catch(() => {});
    });
  }, [playlists]);

  const currentTrackKey = currentTrack ? `${currentTrack.title}|||${currentTrack.artistName}`.toLowerCase() : "";

  // Check if playlist name already exists (case-insensitive)
  const duplicateName = newName.trim() && playlists?.some(
    pl => pl.title.toLowerCase() === newName.trim().toLowerCase()
  );

  const syncYtTrack = async (): Promise<number | null> => {
    if (trackId >= 0) return trackId;
    if (!currentTrack) return null;
    
    // Call the new backend endpoint to sync the track
    setIsSyncing(true);
    try {
      const videoId = (currentTrack as any)._ytVideoId;
      if (!videoId) throw new Error("No YouTube video ID found on track");
      
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch("/api/tracks/sync-yt", {
        method: "POST",
        headers,
        body: JSON.stringify({
          videoId,
          title: currentTrack.title,
          artistName: currentTrack.artistName,
          artworkUrl: currentTrack.artworkUrl,
          durationMs: currentTrack.durationMs
        })
      });
      if (!res.ok) throw new Error("Sync failed");
      const data = await res.json();
      setIsSyncing(false);
      return data.trackId;
    } catch (e) {
      setIsSyncing(false);
      return null;
    }
  };

  const handleAdd = async (playlistId: number) => {
    const targetTrackId = await syncYtTrack();
    if (targetTrackId === null) {
      toast({ title: "Cannot add track", description: "Failed to sync streaming track.", variant: "destructive" });
      return;
    }

    addMutation.mutate({ id: playlistId, data: { trackId: targetTrackId } }, {
      onSuccess: () => {
        setAddedIds(prev => { const n = new Set(prev); n.add(playlistId); return n; });
        queryClient.invalidateQueries({ queryKey: getListPlaylistsQueryKey() });
        // Optimistically update trackCount in cache
        queryClient.setQueryData(getListPlaylistsQueryKey(), (old: any[] | undefined) => {
          if (!old) return old;
          return old.map(pl => pl.id === playlistId ? { ...pl, trackCount: (pl.trackCount ?? 0) + 1 } : pl);
        });
        toast({ title: "Added to playlist", description: `Track has been added to your playlist.` });
      },
      onError: () => {
        toast({ title: "Failed to add", description: "Could not add the track to the playlist.", variant: "destructive" });
      }
    });
  };
  const handleCreate = async () => {
    if (!newName.trim() || duplicateName) return;
    const targetTrackId = await syncYtTrack();
    if (targetTrackId === null) {
      toast({ title: "Cannot add track", description: "Failed to sync streaming track.", variant: "destructive" });
      return;
    }

    createMutation.mutate({ data: { title: newName.trim() } }, {
      onSuccess: (pl) => {
        // Optimistically add the new playlist with trackCount=1 to cache
        queryClient.setQueryData(getListPlaylistsQueryKey(), (old: any[] | undefined) => {
          const list = old ?? [];
          return [...list, { ...pl, trackCount: 1 }];
        });
        setShowCreate(false); setNewName("");
        addMutation.mutate({ id: pl.id, data: { trackId: targetTrackId } }, {
          onSuccess: () => {
            setAddedIds(prev => { const n = new Set(prev); n.add(pl.id); return n; });
            queryClient.invalidateQueries({ queryKey: getListPlaylistsQueryKey() });
            toast({ title: "Playlist created", description: `Added track to new playlist.` });
          },
          onError: () => {
            toast({ title: "Failed to add", description: "Created playlist, but failed to add track.", variant: "destructive" });
          }
        });
      },
      onError: () => {
        toast({ title: "Failed to create", description: "Could not create new playlist.", variant: "destructive" });
      }
    });
  };

  return (
    <motion.div className="fixed inset-0 z-[90] flex flex-col justify-end"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <motion.div className="relative rounded-t-3xl overflow-hidden flex flex-col"
        style={{ background: "rgba(12,12,12,0.98)", maxHeight: "80vh" }}
        initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 340, damping: 34 }}>
        <div className="flex justify-center pt-3 pb-1 flex-shrink-0"><div className="w-10 h-1 rounded-full bg-white/20" /></div>
        <div className="px-5 pt-1 pb-2 flex items-center justify-between flex-shrink-0">
          <div>
            <h3 className="text-base font-bold text-white">Add to Playlist</h3>
            <p className="text-xs text-white/40 truncate max-w-[220px]">{trackTitle}</p>
          </div>
          <button onClick={onClose} className="p-2 text-white/40 hover:text-white rounded-full"><X className="w-5 h-5" /></button>
        </div>
        <div className="overflow-y-auto flex-1">
          <AnimatePresence mode="wait">
            {showCreate ? (
              <motion.div key="form" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                className="px-5 py-3 border-b border-white/8">
                <p className="text-xs font-semibold text-white/45 uppercase tracking-wider mb-2">Playlist Name</p>
                <div className="flex gap-2">
                  <input autoFocus value={newName} onChange={e => setNewName(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && !duplicateName && handleCreate()}
                    placeholder="My playlist…"
                    className={cn(
                      "flex-1 bg-white/8 border rounded-xl px-3 py-2 text-sm text-white placeholder:text-white/30 outline-none transition-colors",
                      duplicateName ? "border-red-500/50 focus:border-red-500/70" : "border-white/12 focus:border-white/30"
                    )}
                  />
                  <motion.button whileTap={{ scale: 0.95 }} onClick={handleCreate}
                    disabled={!newName.trim() || !!duplicateName || createMutation.isPending}
                    className="px-4 py-2 bg-white text-black rounded-xl text-sm font-bold disabled:opacity-40">
                    {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create"}
                  </motion.button>
                </div>
                {duplicateName && (
                  <p className="text-xs text-red-400 mt-1.5">A playlist with this name already exists</p>
                )}
                <button onClick={() => { setShowCreate(false); setNewName(""); }} className="mt-2 text-xs text-white/35 hover:text-white/60">Cancel</button>
              </motion.div>
            ) : (
              <motion.button key="btn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                onClick={() => setShowCreate(true)}
                className="w-full flex items-center gap-3.5 px-5 py-3.5 hover:bg-white/5 transition-colors border-b border-white/8">
                <div className="w-11 h-11 rounded-xl border-2 border-dashed border-white/20 flex items-center justify-center bg-white/5 flex-shrink-0">
                  <Plus className="w-5 h-5 text-white/60" />
                </div>
                <span className="font-semibold text-white/70 text-sm">Create new playlist</span>
              </motion.button>
            )}
          </AnimatePresence>
          {isLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 text-white/25 animate-spin" /></div>
          ) : !playlists || playlists.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <Music className="w-8 h-8 text-white/15 mx-auto mb-2" />
              <p className="text-sm text-white/35">No playlists yet</p>
            </div>
          ) : playlists.map(pl => {
            const added = addedIds.has(pl.id);
            const alreadyInPlaylist = currentTrackKey ? (playlistTrackNames[pl.id]?.has(currentTrackKey) ?? false) : false;
            const isDisabled = added || alreadyInPlaylist;
            return (
              <motion.button key={pl.id} whileTap={{ scale: 0.98 }}
                onClick={() => !isDisabled && handleAdd(pl.id)}
                className="w-full flex items-center gap-3.5 px-5 py-3 hover:bg-white/5 transition-colors">
                <div className="w-11 h-11 rounded-xl overflow-hidden flex-shrink-0">
                  {pl.artworkUrl
                    ? <img src={pl.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt={pl.title} />
                    : <div className="w-full h-full flex items-center justify-center" style={{ background: generateGradient(pl.title) }}>
                        <Music className="w-5 h-5 text-white/60" />
                      </div>
                  }
                </div>
                <div className="flex-1 min-w-0 text-left">
                  <p className="text-sm font-semibold text-white truncate">{pl.title}</p>
                  <p className="text-xs text-white/40">
                    {alreadyInPlaylist && !added
                      ? <span className="text-primary/80">Already added</span>
                      : <>{(pl as any).trackCount ?? 0} tracks</>
                    }
                  </p>
                </div>
                <div className={cn("w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 transition-all",
                  added ? "bg-white text-black" : alreadyInPlaylist ? "bg-primary/20 text-primary" : "border border-white/20 text-white/40")}>
                  {added ? <Check className="w-4 h-4" /> : alreadyInPlaylist ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </div>
              </motion.button>
            );
          })}
          <div className="h-10" />
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Queue Track Row (interactive — click to play, arrows to reorder) ───
function QueueRow({
  track, isCurrent, index, totalUpNext,
  onPlay, onRemove, onMoveUp, onMoveDown,
}: {
  track: { id: number; title: string; artistName: string; artworkUrl?: string | null; durationMs: number };
  isCurrent?: boolean; index?: number; totalUpNext?: number;
  onPlay?: () => void; onRemove?: () => void;
  onMoveUp?: () => void; onMoveDown?: () => void;
}) {
  const [hover, setHover] = useState(false);
  const dragControls = useDragControls();

  const content = (
    <>
      {/* Artwork */}
      <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 shadow-sm ring-1 ring-white/8 pointer-events-none">
        {track.artworkUrl
          ? <img src={track.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt={track.title} />
          : <div className="w-full h-full" style={{ background: generateGradient(track.title) }} />
        }
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0 pointer-events-none">
        <p className={cn("text-sm font-semibold truncate leading-tight", isCurrent ? "text-white" : "text-white/85")}>{track.title}</p>
        <p className="text-xs text-white/40 truncate mt-0.5">{track.artistName}</p>
      </div>

      {/* Right side */}
      {isCurrent ? (
        <div className="flex items-end gap-0.5 h-4 flex-shrink-0 mr-1">
          {[0, 1, 2].map(i => (
            <motion.div key={i} className="w-[3px] bg-primary rounded-full"
              animate={{ height: ["3px", "14px", "3px"] }}
              transition={{ repeat: Infinity, duration: 0.7, delay: i * 0.15, ease: "easeInOut" }} />
          ))}
        </div>
      ) : hover && !isCurrent ? (
        <div className="flex items-center gap-0.5 flex-shrink-0">
          {/* Drag handle — pointerDown starts framer-motion drag */}
          <div
            className="w-6 h-6 rounded-md bg-white/8 flex items-center justify-center text-white/30 cursor-grab active:cursor-grabbing touch-none"
            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); dragControls.start(e); }}
          >
            <svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor">
              <circle cx="3" cy="2" r="1.2" /><circle cx="7" cy="2" r="1.2" />
              <circle cx="3" cy="7" r="1.2" /><circle cx="7" cy="7" r="1.2" />
              <circle cx="3" cy="12" r="1.2" /><circle cx="7" cy="12" r="1.2" />
            </svg>
          </div>
          {onMoveUp && index !== 0 && (
            <button onClick={(e) => { e.stopPropagation(); onMoveUp(); }}
              className="w-6 h-6 rounded-md bg-white/8 hover:bg-white/15 flex items-center justify-center text-white/50 hover:text-white transition-all">
              <ChevronUp className="w-3 h-3" />
            </button>
          )}
          {onMoveDown && totalUpNext !== undefined && index !== undefined && index !== totalUpNext - 1 && (
            <button onClick={(e) => { e.stopPropagation(); onMoveDown(); }}
              className="w-6 h-6 rounded-md bg-white/8 hover:bg-white/15 flex items-center justify-center text-white/50 hover:text-white transition-all">
              <ChevronDown className="w-3 h-3" />
            </button>
          )}
          {onRemove && (
            <button onClick={(e) => { e.stopPropagation(); onRemove(); }}
              className="w-6 h-6 rounded-md bg-white/8 hover:bg-red-500/20 flex items-center justify-center text-white/40 hover:text-red-400 transition-all">
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      ) : (
        <span className="text-xs text-white/25 font-mono flex-shrink-0">{formatDuration(track.durationMs)}</span>
      )}
    </>
  );

  if (isCurrent) {
    return (
      <motion.div
        layout
        className="flex items-center gap-2.5 px-2 py-2 rounded-xl transition-colors bg-white/10 border border-white/12"
      >
        {content}
      </motion.div>
    );
  }

  return (
    <Reorder.Item
      value={track}
      dragControls={dragControls}
      dragListener={false}
      className="flex items-center gap-2.5 px-2 py-2 rounded-xl transition-colors group hover:bg-white/6 border border-transparent relative z-0 hover:z-10 bg-transparent"
      style={{ userSelect: "none", WebkitUserSelect: "none" }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={onPlay}
    >
      {content}
    </Reorder.Item>
  );
}

// ─── Like button helper ─────────────────────────────────────────────────
function useLikeButton(currentTrack: ReturnType<typeof usePlayer>["currentTrack"]) {
  const { likedYtTracks, toggleLikeYt } = usePlayer();
  const queryClient = useQueryClient();
  const likeMutation = useLikeTrack();
  const [localLiked, setLocalLiked] = useState<boolean | null>(null);
  const prevIdRef = useRef<number | null>(null);

  if (currentTrack && currentTrack.id !== prevIdRef.current) {
    prevIdRef.current = currentTrack.id;
    setLocalLiked(null);
  }

  const isYt = (currentTrack?.id ?? 0) < 0;
  const ytVideoId = isYt ? (currentTrack as any)?._ytVideoId as string | undefined : undefined;
  const likedVal = isYt
    ? (ytVideoId ? likedYtTracks.has(ytVideoId) : false)
    : (localLiked !== null ? localLiked : (currentTrack?.liked ?? false));

  const handleLike = () => {
    if (!currentTrack) return;
    if (isYt) {
      if (ytVideoId) toggleLikeYt(ytVideoId, {
        videoId: ytVideoId,
        title: currentTrack.title,
        artistName: currentTrack.artistName ?? '',
        artworkUrl: currentTrack.artworkUrl,
        durationMs: currentTrack.durationMs,
      });
      return;
    }
    const newLiked = !likedVal;
    setLocalLiked(newLiked);
    likeMutation.mutate({ id: currentTrack.id }, {
      onSuccess: (status) => {
        setLocalLiked(status.liked);
        queryClient.setQueryData(getGetTrackQueryKey(currentTrack.id), (old: any) =>
          old ? { ...old, liked: status.liked } : old);
        queryClient.invalidateQueries({ queryKey: getGetLikedTracksQueryKey() });
      },
      onError: () => setLocalLiked(!newLiked),
    });
  };

  return { likedVal, handleLike };
}

import { useQuery } from "@tanstack/react-query";

export function useLyricsQuery(trackName?: string, artistName?: string, durationMs?: number) {
  return useQuery({
    queryKey: ["lyrics", trackName, artistName, durationMs],
    queryFn: async () => {
      if (!trackName || !artistName) return null;
      const url = new URL("/api/lyrics", window.location.origin);
      url.searchParams.append("track_name", trackName);
      url.searchParams.append("artist_name", artistName);
      if (durationMs) url.searchParams.append("duration", Math.floor(durationMs / 1000).toString());
      const res = await fetch(url.toString());
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch lyrics");
      return res.json();
    },
    enabled: !!trackName && !!artistName,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

// ─── Main Fullscreen Player ─────────────────────────────────────────────
export function FullscreenPlayer() {
  const {
    currentTrack, isPlaying, isStreamLoading, progress, queue, recentlyPlayed,
    sleepTimer, sleepRemainingMs, isExpanded,
    playTrack, togglePlay, nextTrack, prevTrack, seek, toggleExpanded,
    isShuffle, isRepeat, toggleShuffle, toggleRepeat,
    volume, setVolume, setSleepTimer,
    removeFromQueue, reorderQueue, setQueue, playFromQueue, loadSimilarTracks,
    isPlayerVisible,
  } = usePlayer();
  const [, navigate] = useLocation();

  const { data: lyricsData, isLoading: isLyricsLoading } = useLyricsQuery(currentTrack?.title, currentTrack?.artistName, currentTrack?.durationMs);

  const [showPlaylistSheet, setShowPlaylistSheet] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);
  const [showSleepMenu, setShowSleepMenu] = useState(false);
  const [isFetchingSimilar, setIsFetchingSimilar] = useState(false);
  const [seekDrag, setSeekDrag] = useState<number | null>(null);
  const { likedVal, handleLike } = useLikeButton(currentTrack);
  const mobileScrollRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef(0);
  const touchStartTime = useRef(0);
  const savedScrollY = useRef(0);
  const [dragY, setDragY] = useState(0);
  const [isSnapping, setIsSnapping] = useState(false);

  // Save scroll position on every scroll event
  useEffect(() => {
    const el = mobileScrollRef.current;
    if (!el) return;
    const onSave = () => { savedScrollY.current = el.scrollTop; };
    el.addEventListener("scroll", onSave, { passive: true });
    return () => el.removeEventListener("scroll", onSave);
  }, []);

  // After every render, if scroll was reset to 0 but we had a saved position, restore it
  useLayoutEffect(() => {
    const el = mobileScrollRef.current;
    if (el && savedScrollY.current > 0 && el.scrollTop < 5) {
      el.scrollTop = savedScrollY.current;
    }
  });

  const currentIndex = currentTrack ? queue.findIndex(t => t.id === currentTrack.id) : -1;
  const upNext = useMemo(() => currentIndex >= 0 ? queue.slice(currentIndex + 1) : [], [queue, currentIndex]);

  const handleReorder = useCallback((newUpNext: typeof upNext) => {
    const newQueue = [...queue.slice(0, currentIndex + 1), ...newUpNext];
    setQueue(newQueue);
  }, [queue, currentIndex, setQueue]);

  const handleLoadSimilar = () => {
    if (isFetchingSimilar) return;
    setIsFetchingSimilar(true);
    loadSimilarTracks();
    setTimeout(() => setIsFetchingSimilar(false), 5000);
  };

  const handleArtistClick = async () => {
    if (!currentTrack) return;
    toggleExpanded();
    const artistBrowseId = (currentTrack as any)._artistBrowseId as string | undefined;
    const artistId = (currentTrack as any).artistId as number;
    if (artistBrowseId) {
      navigate(`/artists/${artistBrowseId}`);
    } else if (artistId && artistId > 0) {
      navigate(`/artists/${artistId}`);
    } else if (currentTrack.artistName) {
      try {
        const res = await fetch(`/api/ytmusic/artist-lookup?name=${encodeURIComponent(currentTrack.artistName)}`);
        const data = await res.json();
        if (data.browseId) {
          navigate(`/artists/${data.browseId}`);
        } else {
          navigate(`/search?q=${encodeURIComponent(currentTrack.artistName)}`);
        }
      } catch {
        navigate(`/search?q=${encodeURIComponent(currentTrack.artistName)}`);
      }
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
    touchStartTime.current = Date.now();
    setIsSnapping(false);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const deltaY = e.touches[0].clientY - touchStartY.current;
    const scrollEl = mobileScrollRef.current;
    const isAtTop = scrollEl ? scrollEl.scrollTop <= 5 : true;
    if (isAtTop && deltaY > 0) {
      setDragY(Math.min(deltaY, 400));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const deltaY = e.changedTouches[0].clientY - touchStartY.current;
    const deltaTime = Date.now() - touchStartTime.current;
    const scrollEl = mobileScrollRef.current;
    const isAtTop = scrollEl ? scrollEl.scrollTop <= 5 : true;
    const isFastSwipe = deltaTime < 250 && deltaY > 120;
    const isSlowSwipe = deltaY > 200;
    if (isAtTop && (isFastSwipe || isSlowSwipe)) {
      setDragY(0);
      toggleExpanded();
    } else if (isAtTop && deltaY > 0) {
      // Snap back with spring animation
      setIsSnapping(true);
      setTimeout(() => { setDragY(0); setIsSnapping(false); }, 350);
    } else {
      setDragY(0);
    }
  };

  // Prevent touch events from propagating from queue area to the swipe handler
  const stopQueueTouch = useCallback((e: React.TouchEvent) => {
    e.stopPropagation();
  }, []);

  // Sync mobile status bar theme-color with the fullscreen player background
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    if (!currentTrack || !isExpanded || !isPlayerVisible) {
      meta.setAttribute("content", "#0f0f0f");
      return;
    }

    let cancelled = false;
    const setColor = (hex: string) => {
      if (!cancelled) meta.setAttribute("content", hex);
    };

    if (!currentTrack.artworkUrl) {
      setColor("#0a0a0a");
      return;
    }

    setColor("#0a0a0a");
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.referrerPolicy = "no-referrer";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 4;
        canvas.height = 4;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 4, 4);
        const data = ctx.getImageData(0, 0, 4, 1).data;
        let r = 0, g = 0, b = 0;
        for (let i = 0; i < 16; i += 4) {
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
        }
        // Dim by 0.5 to match ArtworkBackground's brightness(0.6) + overlay
        const scale = 0.5 / 4;
        const toHex = (n: number) => Math.min(255, Math.round(n * scale)).toString(16).padStart(2, "0");
        setColor(`#${toHex(r)}${toHex(g)}${toHex(b)}`);
      } catch {
        setColor("#0a0a0a");
      }
    };
    img.src = currentTrack.artworkUrl;

    return () => {
      cancelled = true;
      meta.setAttribute("content", "#0f0f0f");
    };
  }, [currentTrack?.id, currentTrack?.artworkUrl, isExpanded, isPlayerVisible]);

  if (!currentTrack || !isExpanded || !isPlayerVisible) return null;

  const mobileArtSize = typeof window !== "undefined" ? Math.min(window.innerWidth - 64, 320) : 280;

  return (
    <>
      <AnimatePresence>
        {showPlaylistSheet && (
          <AddToPlaylistSheet key="sheet" trackId={currentTrack.id}
            trackTitle={currentTrack.title} onClose={() => setShowPlaylistSheet(false)} />
        )}
      </AnimatePresence>

      <motion.div className="fixed inset-0 z-50"
        initial={{ y: "100%", opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: "100%", opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 34, mass: 0.8 }}
        style={{ transformOrigin: "bottom center", willChange: "transform, opacity" }}>

        {/* ══════ MOBILE ══════ */}
        <div className="md:hidden fixed inset-0 flex flex-col"
          style={{
            transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
            opacity: dragY > 0 ? Math.max(0, 1 - dragY / 400) : undefined,
            transition: isSnapping ? "transform 0.35s cubic-bezier(0.2, 0.9, 0.3, 1), opacity 0.35s cubic-bezier(0.2, 0.9, 0.3, 1)" : "none",
          }}>
          <ArtworkBackground artworkUrl={currentTrack.artworkUrl} title={currentTrack.title} id={currentTrack.id} isPlaying={isPlaying} />

          <motion.div className="relative z-10 flex items-center justify-between px-6 flex-shrink-0"
            style={{ paddingTop: "max(env(safe-area-inset-top, 0px), 44px)", paddingBottom: 8 }}>
            <motion.button whileTap={{ scale: 0.85 }} onClick={toggleExpanded}
              className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm border border-white/10 flex items-center justify-center">
              <ChevronDown className="w-5 h-5 text-white" />
            </motion.button>
            <div className="flex flex-col items-center">
              <AudioVisualizer isPlaying={isPlaying} />
              <p className="text-[11px] font-bold text-white/50 uppercase tracking-[0.18em] mt-1">
                {sleepRemainingMs ? `Sleep in ${Math.ceil(sleepRemainingMs / 60000)}m` : isStreamLoading ? "Buffering..." : "Now Playing"}
              </p>
            </div>
            <motion.button whileTap={{ scale: 0.85 }} onClick={() => setShowPlaylistSheet(true)}
              className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm border border-white/10 flex items-center justify-center text-white/70 hover:text-white transition-colors">
              <Plus className="w-5 h-5" />
            </motion.button>
          </motion.div>

          <div ref={mobileScrollRef} className="relative z-10 flex-1 overflow-y-auto px-6"
            style={{ paddingBottom: "max(env(safe-area-inset-bottom, 0px), 32px)", WebkitOverflowScrolling: "touch" }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}>
            {/* Album Art & Info Animated Wrapper */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentTrack.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={SPRING_GENTLE}
                className="w-full flex-shrink-0"
              >
                {/* Album Art */}
                <div className="flex justify-center items-center py-7">
                  <AlbumCard artworkUrl={currentTrack.artworkUrl} title={currentTrack.title}
                    isPlaying={isPlaying} size={mobileArtSize} showLyrics={showLyrics} lyricsData={lyricsData} progress={progress} isLoading={isLyricsLoading} />
                </div>

                {/* Track info + like */}
                <div className="flex items-start justify-between mb-5">
                  <div className="flex-1 min-w-0 pr-4">
                    <h2 className="text-[24px] font-extrabold text-white leading-tight tracking-tight truncate">{currentTrack.title}</h2>
                    <button onClick={handleArtistClick}
                      className="text-[15px] text-white/55 mt-1 font-medium text-left hover:text-white/80 active:text-white transition-colors block w-full truncate">
                      {currentTrack.artistName}
                      {currentTrack.albumTitle && <span className="text-white/30"> • {currentTrack.albumTitle}</span>}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <motion.button whileTap={{ scale: 0.7 }} onClick={() => setShowLyrics(!showLyrics)}
                      className={cn("w-10 h-10 flex items-center justify-center rounded-full transition-colors",
                        showLyrics ? "bg-white/20 text-white" : "bg-transparent text-white/30"
                      )}>
                      <Mic2 className="w-5 h-5" />
                    </motion.button>
                    <motion.button whileTap={{ scale: 0.7 }}
                      animate={likedVal ? { scale: [1, 1.35, 0.9, 1.05, 1] } : {}}
                      transition={{ duration: 0.4, ease: "easeOut" }} onClick={handleLike} className="flex-shrink-0 w-10 h-10 flex items-center justify-center">
                      <Heart className={cn("w-7 h-7 transition-all duration-300",
                        likedVal ? "fill-primary text-primary" : "text-white/30")} />
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Seek */}
            <div className="mb-5">
              <Slider value={[seekDrag ?? progress]} max={currentTrack.durationMs} step={500}
                onValueChange={([v]) => setSeekDrag(v)}
                onValueCommit={([v]) => { seek(v); setSeekDrag(null); }}
                className="cursor-pointer mb-2" />
              <div className="flex justify-between text-xs text-white/40 font-mono">
                <span>{formatDuration(seekDrag ?? progress)}</span>
                <span>{formatDuration(currentTrack.durationMs)}</span>
              </div>
            </div>

            {/* Controls */}
            <div className="mb-6">
              <Controls isPlaying={isPlaying} isStreamLoading={isStreamLoading} isShuffle={isShuffle} isRepeat={isRepeat}
                onPlay={togglePlay} onPrev={prevTrack} onNext={nextTrack}
                onShuffle={toggleShuffle} onRepeat={toggleRepeat} />
            </div>

            {/* Volume and Sleep Timer */}
              <div className="flex items-center gap-3 mb-8 relative">
                <button onClick={() => setVolume(volume === 0 ? 70 : 0)} className="text-white/30 flex-shrink-0">
                  {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <Slider value={[volume]} max={100} step={1}
                  onValueChange={([v]) => setVolume(v)} className="cursor-pointer flex-1 mr-4" />
                
                <motion.button whileTap={{ scale: 0.85 }}
                  onClick={() => setShowSleepMenu(!showSleepMenu)}
                  className={cn("w-9 h-9 rounded-full backdrop-blur-sm border flex items-center justify-center transition-colors flex-shrink-0",
                    sleepTimer ? "bg-primary text-primary-foreground border-primary" : "bg-white/10 border-white/10 text-white/50 hover:text-white"
                  )}>
                  <Moon className="w-4 h-4" />
                </motion.button>

                <AnimatePresence>
                  {showSleepMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.95 }}
                      transition={SPRING_GENTLE}
                      className="absolute bottom-full right-0 mb-2 rounded-2xl shadow-2xl overflow-hidden z-50 w-48 border border-white/10"
                      style={{ background: "rgba(14,14,14,0.95)", backdropFilter: "blur(20px)" }}
                    >
                      <div className="px-4 py-2.5 border-b border-white/8">
                        <span className="text-xs font-bold text-white/40 uppercase tracking-wider">Sleep Timer</span>
                      </div>
                      {[null, 15, 30, 60].map(opt => (
                        <button key={opt ?? "off"}
                          onClick={() => { setSleepTimer(opt as SleepTimerOption); setShowSleepMenu(false); }}
                          className={cn("w-full text-left px-4 py-2.5 text-sm transition-colors",
                            sleepTimer === opt ? "text-primary font-medium bg-white/5" : "text-white/70 hover:bg-white/5 hover:text-white"
                          )}>
                          {opt === null ? "Off" : `${opt} Minutes`}{sleepTimer === opt && " ✓"}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

            {/* Up Next */}
            <div onTouchStart={stopQueueTouch} onTouchMove={stopQueueTouch} onTouchEnd={stopQueueTouch}>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[11px] font-bold text-white/45 uppercase tracking-[0.15em]">
                  Up Next · {upNext.length}
                </h3>
                <div className="flex items-center gap-2">
                  <ShareButton
                    data={{
                      type: "track",
                      id: currentTrack.id.toString(),
                      title: currentTrack.title,
                      subtitle: currentTrack.artistName,
                      artworkUrl: currentTrack.artworkUrl,
                    }}
                    size="sm"
                    variant="ghost"
                    label="Share"
                    className="text-[11px] font-bold text-white/60 hover:text-white bg-white/8 hover:bg-white/12 px-3 py-1.5 rounded-full h-auto"
                  />
                  <motion.button whileTap={{ scale: 0.92 }} onClick={handleLoadSimilar}
                    disabled={isFetchingSimilar}
                    className="flex items-center gap-1.5 text-[11px] font-bold text-white/60 hover:text-white bg-white/8 hover:bg-white/12 px-3 py-1.5 rounded-full disabled:opacity-50 transition-colors">
                    {isFetchingSimilar ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                    {isFetchingSimilar ? "Loading…" : "Add similar"}
                  </motion.button>
                </div>
              </div>

              {upNext.length === 0 ? (
                <div className="rounded-2xl bg-white/4 border border-white/8 px-4 py-6 text-center">
                  <Music className="w-6 h-6 text-white/15 mx-auto mb-2" />
                  <p className="text-sm text-white/30">Queue is empty</p>
                  <p className="text-xs text-white/18 mt-0.5">Tap "Add similar" to keep going</p>
                </div>
              ) : (
                <Reorder.Group axis="y" values={upNext} onReorder={handleReorder} className="space-y-0.5"
                  style={{ touchAction: "pan-y" }}>
                  {upNext.map((track, i) => (
                    <QueueRow key={track.id} track={track} index={i} totalUpNext={upNext.length}
                      onPlay={() => playFromQueue(track.id)}
                      onRemove={() => removeFromQueue(track.id)}
                      onMoveUp={() => {
                        const queueIdx = queue.findIndex(t => t.id === track.id);
                        if (queueIdx > 0) reorderQueue(queueIdx, queueIdx - 1);
                      }}
                      onMoveDown={() => {
                        const queueIdx = queue.findIndex(t => t.id === track.id);
                        if (queueIdx < queue.length - 1) reorderQueue(queueIdx, queueIdx + 1);
                      }}
                    />
                  ))}
                </Reorder.Group>
              )}
            </div>
          </div>
        </div>

        {/* ══════ DESKTOP ══════ */}
        <div className="hidden md:flex flex-col h-screen overflow-hidden">
          <ArtworkBackground artworkUrl={currentTrack.artworkUrl} title={currentTrack.title} id={currentTrack.id} isPlaying={isPlaying} />

          <div className="relative z-10 flex items-center justify-between px-8 pt-6 pb-2 flex-shrink-0">
            <motion.button whileTap={{ scale: 0.9 }} onClick={toggleExpanded}
              className="flex items-center gap-2 text-white/50 hover:text-white transition-colors group">
              <div className="w-8 h-8 rounded-full bg-white/10 border border-white/10 flex items-center justify-center group-hover:bg-white/15">
                <ChevronDown className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium">Minimise</span>
            </motion.button>
            <div className="flex flex-col items-center">
              <AudioVisualizer isPlaying={isPlaying} />
              <p className="text-[11px] font-bold text-white/35 uppercase tracking-[0.2em] mt-1">
                {sleepRemainingMs ? `Sleep in ${Math.ceil(sleepRemainingMs / 60000)}m` : isStreamLoading ? "Buffering..." : "Now Playing"}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <motion.button whileTap={{ scale: 0.9 }} onClick={() => setShowPlaylistSheet(true)}
                className="flex items-center gap-2 text-white/50 hover:text-white transition-colors group">
                <span className="text-sm font-medium">Add</span>
                <div className="w-8 h-8 rounded-full bg-white/10 border border-white/10 flex items-center justify-center group-hover:bg-white/15">
                  <Plus className="w-4 h-4" />
                </div>
              </motion.button>
            </div>
          </div>

          <div className="relative z-10 flex flex-1 overflow-hidden px-8 pb-8 gap-12">
            {/* LEFT: vinyl + controls */}
            <div className="flex flex-col items-center justify-center flex-shrink-0 w-80">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentTrack.id}
                  initial={{ opacity: 0, y: 20, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -20, scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 260, damping: 24 }}
                  className="w-full flex flex-col items-center"
                >
                  <div className="mb-8">
                    <VinylDisc artworkUrl={currentTrack.artworkUrl} title={currentTrack.title}
                      isPlaying={isPlaying} sizePx={260} showLyrics={showLyrics} lyricsData={lyricsData} progress={progress} isLoading={isLyricsLoading} />
                  </div>
                  <div className="w-full text-left mb-1 px-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <h2 className="text-[22px] font-extrabold text-white leading-tight tracking-tight truncate">{currentTrack.title}</h2>
                        <button onClick={handleArtistClick}
                          className="text-sm text-white/50 mt-0.5 font-medium text-left hover:text-white/80 active:text-white transition-colors block w-full truncate">
                          {currentTrack.artistName}
                          {currentTrack.albumTitle && <span className="text-white/30"> · {currentTrack.albumTitle}</span>}
                        </button>
                      </div>
                      <div className="flex items-center gap-2 mt-1 flex-shrink-0">
                        <motion.button whileTap={{ scale: 0.7 }} onClick={() => setShowLyrics(!showLyrics)}
                          className={cn("w-8 h-8 flex items-center justify-center rounded-full transition-colors",
                            showLyrics ? "bg-white/20 text-white" : "bg-transparent text-white/30 hover:text-white/60"
                          )}>
                          <Mic2 className="w-4 h-4" />
                        </motion.button>
                        <motion.button whileTap={{ scale: 0.7 }}
                          animate={likedVal ? { scale: [1, 1.35, 0.9, 1.05, 1] } : {}}
                          transition={{ duration: 0.4, ease: "easeOut" }} onClick={handleLike} className="w-8 h-8 flex items-center justify-center">
                          <Heart className={cn("w-6 h-6 transition-all duration-300",
                            likedVal ? "fill-primary text-primary" : "text-white/30 hover:text-white/60")} />
                        </motion.button>
                      </div>
                    </div>
                  </div>
                  <div className="w-full px-1 mt-4 mb-4">
                    <Slider value={[seekDrag ?? progress]} max={currentTrack.durationMs} step={500}
                      onValueChange={([v]) => setSeekDrag(v)}
                      onValueCommit={([v]) => { seek(v); setSeekDrag(null); }}
                      className="cursor-pointer mb-1.5" />
                    <div className="flex justify-between text-xs text-white/35 font-mono">
                      <span>{formatDuration(seekDrag ?? progress)}</span>
                      <span>{formatDuration(currentTrack.durationMs)}</span>
                    </div>
                  </div>
                  <div className="w-full px-1 mb-4">
                    <Controls isPlaying={isPlaying} isStreamLoading={isStreamLoading} isShuffle={isShuffle} isRepeat={isRepeat}
                      onPlay={togglePlay} onPrev={prevTrack} onNext={nextTrack}
                      onShuffle={toggleShuffle} onRepeat={toggleRepeat} size="sm" />
                  </div>
                </motion.div>
              </AnimatePresence>

              <div className="flex items-center gap-2.5 w-full px-1 mt-4 relative">
                <button onClick={() => setVolume(volume === 0 ? 70 : 0)} className="text-white/30 flex-shrink-0">
                  {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <Slider value={[volume]} max={100} step={1}
                  onValueChange={([v]) => setVolume(v)} className="cursor-pointer flex-1 mr-2" />

                <motion.button whileTap={{ scale: 0.85 }}
                  onClick={() => setShowSleepMenu(!showSleepMenu)}
                  className={cn("w-7 h-7 rounded-full backdrop-blur-sm border flex items-center justify-center transition-colors flex-shrink-0",
                    sleepTimer ? "bg-primary text-primary-foreground border-primary" : "bg-white/10 border-white/10 text-white/50 hover:text-white"
                  )}>
                  <Moon className="w-3.5 h-3.5" />
                </motion.button>

                <AnimatePresence>
                  {showSleepMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.95 }}
                      transition={SPRING_GENTLE}
                      className="absolute bottom-full right-0 mb-2 rounded-2xl shadow-2xl overflow-hidden z-50 w-44 border border-white/10"
                      style={{ background: "rgba(14,14,14,0.95)", backdropFilter: "blur(20px)" }}
                    >
                      <div className="px-3 py-2 border-b border-white/8">
                        <span className="text-[10px] font-bold text-white/40 uppercase tracking-wider">Sleep Timer</span>
                      </div>
                      {[null, 15, 30, 60].map(opt => (
                        <button key={opt ?? "off"}
                          onClick={() => { setSleepTimer(opt as SleepTimerOption); setShowSleepMenu(false); }}
                          className={cn("w-full text-left px-3 py-2 text-xs transition-colors",
                            sleepTimer === opt ? "text-primary font-medium bg-white/5" : "text-white/70 hover:bg-white/5 hover:text-white"
                          )}>
                          {opt === null ? "Off" : `${opt} Minutes`}{sleepTimer === opt && " ✓"}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* RIGHT: Queue panel */}
            <div className="flex-1 overflow-hidden flex flex-col min-w-0">
              <div className="flex items-center justify-between mb-3 flex-shrink-0">
                <h3 className="flex items-center gap-2 text-xs font-bold text-white/45 uppercase tracking-[0.15em]">
                  <ListMusic className="w-4 h-4" /> Queue · {upNext.length} up next
                </h3>
                <div className="flex items-center gap-2">
                  <ShareButton
                    data={{
                      type: "track",
                      id: currentTrack.id.toString(),
                      title: currentTrack.title,
                      subtitle: currentTrack.artistName,
                      artworkUrl: currentTrack.artworkUrl,
                    }}
                    size="sm"
                    variant="ghost"
                    label="Share"
                    className="text-xs font-semibold text-white/55 hover:text-white bg-white/6 hover:bg-white/10 px-3 py-1.5 rounded-full h-auto border border-white/10"
                  />
                  <motion.button whileTap={{ scale: 0.92 }} onClick={handleLoadSimilar}
                    disabled={isFetchingSimilar}
                    className="flex items-center gap-1.5 text-xs font-semibold text-white/55 hover:text-white bg-white/6 hover:bg-white/10 px-3 py-1.5 rounded-full disabled:opacity-50 transition-colors border border-white/10">
                    {isFetchingSimilar ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                    {isFetchingSimilar ? "Loading…" : "Add similar"}
                  </motion.button>
                </div>
              </div>

              {/* Now playing */}
              <div className="flex-shrink-0 mb-2">
                <QueueRow track={currentTrack} isCurrent />
              </div>

              {upNext.length > 0 && (
                <p className="text-[10px] font-bold text-white/25 uppercase tracking-widest px-2 mb-1 flex-shrink-0">Next up</p>
              )}

              {/* Scrollable queue list */}
              <div className="flex-1 overflow-y-auto space-y-0.5 pr-1"
                style={{ scrollbarWidth: "thin", scrollbarColor: "rgba(255,255,255,0.08) transparent" }}>
                {upNext.length === 0 ? (
                  <div className="rounded-2xl bg-white/4 border border-white/8 px-4 py-10 text-center">
                    <Music className="w-7 h-7 text-white/12 mx-auto mb-3" />
                    <p className="text-sm text-white/30">Nothing queued up</p>
                    <p className="text-xs text-white/18 mt-1">Click "Add similar" to keep the music going</p>
                  </div>
                ) : (
                  <Reorder.Group axis="y" values={upNext} onReorder={handleReorder} className="min-h-full">
                    {upNext.map((track, i) => (
                      <QueueRow key={track.id} track={track} index={i} totalUpNext={upNext.length}
                        onPlay={() => playFromQueue(track.id)}
                        onRemove={() => removeFromQueue(track.id)}
                        onMoveUp={() => {
                          const queueIdx = queue.findIndex(t => t.id === track.id);
                          if (queueIdx > 0) reorderQueue(queueIdx, queueIdx - 1);
                        }}
                        onMoveDown={() => {
                          const queueIdx = queue.findIndex(t => t.id === track.id);
                          if (queueIdx < queue.length - 1) reorderQueue(queueIdx, queueIdx + 1);
                        }}
                      />
                    ))}
                  </Reorder.Group>
                )}
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </>
  );
}
