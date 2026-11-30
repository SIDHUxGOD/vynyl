/**
 * YouTube IFrame Player API — singleton manager.
 * Plays YouTube audio directly in the browser via the official YT iframe API.
 * No server involvement, no bot-checks — runs like the official YouTube Music app.
 */

declare global {
  interface Window {
    YT: { Player: new (el: string | HTMLElement, opts: object) => RawYTPlayer };
    onYouTubeIframeAPIReady: () => void;
  }
}

interface RawYTPlayer {
  loadVideoById(videoId: string): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(vol: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): YTState;
}

export type YTState = -1 | 0 | 1 | 2 | 3 | 5;
// -1=unstarted, 0=ended, 1=playing, 2=paused, 3=buffering, 5=cued

export interface YTCallbacks {
  onReady?: () => void;
  onPlay?: () => void;
  onPause?: () => void;
  onEnded?: () => void;
  onBuffering?: () => void;
  onError?: (code: number) => void;
}

// ── Module-level singletons ───────────────────────────────────────────────
let _player: RawYTPlayer | null = null;
let _callbacks: YTCallbacks = {};
let _apiReady = false;
let _playerReady = false;        // true only after onReady fires
let _pendingVideoId: string | null = null;  // video queued before player ready
const _readyQueue: Array<() => void> = [];

function _onAPIReady() {
  _apiReady = true;
  _readyQueue.splice(0).forEach(fn => fn());
}

// Intercept the global callback before the API script fires it
if (typeof window !== 'undefined') {
  const prev = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => {
    if (prev) prev();
    _onAPIReady();
  };
}

function _injectScript() {
  if (document.querySelector('script[src*="youtube.com/iframe_api"]')) return;
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = () => { if (import.meta.env.DEV) console.error('[Vynyl] YouTube IFrame API script FAILED to load'); };
  document.head.appendChild(s);
}

function _whenAPIReady(): Promise<void> {
  return new Promise(resolve => {
    if (_apiReady && window.YT?.Player) { resolve(); return; }
    _readyQueue.push(resolve);
    _injectScript();
  });
}

// ── Public API ────────────────────────────────────────────────────────────

/**
 * Call once on app mount. Creates the singleton player inside the given container div.
 * Safe to call multiple times — only creates the player once.
 */
export function initYTPlayer(containerId: string, cbs: YTCallbacks): void {
  _callbacks = cbs;

  // Timeout: if YT API doesn't load in 10s, log error
  const loadTimeout = setTimeout(() => {
    if (!_playerReady) {
      if (import.meta.env.DEV) console.error('[Vynyl] YT IFrame API did not load after 10s. _apiReady:', _apiReady, 'window.YT:', !!window.YT);
    }
  }, 10000);

  _whenAPIReady().then(() => {
    clearTimeout(loadTimeout);
    if (_player) {
      // Already exists from a previous init — just update callbacks.
      _callbacks = cbs;
      return;
    }

    // Create the player — methods NOT guaranteed until onReady fires.
    // We store it in a local var and only assign to _player inside onReady.
    const rawPlayer = new window.YT.Player(containerId, {
      height: '112',
      width: '200',
      playerVars: {
        autoplay: 0,
        controls: 0,
        disablekb: 1,
        modestbranding: 1,
        rel: 0,
        showinfo: 0,
        iv_load_policy: 3,
        playsinline: 1,
      },
      events: {
        onReady: () => {
          // Only NOW is the player safe to use
          _player = rawPlayer;
          _playerReady = true;
          ytSetVolume(100);
          _callbacks.onReady?.();
          // Play any video that was requested before the player was ready
          if (_pendingVideoId) {
            const vid = _pendingVideoId;
            _pendingVideoId = null;
            _player.loadVideoById(vid);
          }
        },
        onStateChange: (e: { data: YTState }) => {
          const s = e.data;
          if (s === 1) _callbacks.onPlay?.();
          else if (s === 2) _callbacks.onPause?.();
          else if (s === 0) _callbacks.onEnded?.();
          else if (s === 3) _callbacks.onBuffering?.();
        },
        onError: (e: { data: number }) => _callbacks.onError?.(e.data),
      },
    });
  });
}

/** Update callbacks without recreating the player (safe to call every render). */
export function setYTCallbacks(cbs: YTCallbacks) {
  _callbacks = cbs;
}

/** Load and auto-play a video. Safe to call before onReady — will queue and play once ready. */
export function ytLoad(videoId: string) {
  if (_player && _playerReady) {
    try {
      _player.loadVideoById(videoId);
      _player.playVideo();
    } catch {
      try { _player.loadVideoById(videoId); } catch {}
    }
  } else {
    // Queue it — will fire when initYTPlayer's onReady runs
    _pendingVideoId = videoId;
    // Also ensure the API loads (in case initYTPlayer wasn't called yet)
    _injectScript();
  }
}

export function ytPlay() {
  if (_player && _playerReady) _player.playVideo();
}

export function ytPause() {
  if (_player && _playerReady) _player.pauseVideo();
}

export function ytSeek(seconds: number) {
  if (_player && _playerReady) _player.seekTo(seconds, true);
}

export function ytSetVolume(vol: number) {
  if (_player && _playerReady) _player.setVolume(Math.max(0, Math.min(100, Math.round(vol))));
}

export function ytGetCurrentTime(): number {
  return (_player && _playerReady) ? _player.getCurrentTime() : 0;
}

export function ytGetDuration(): number {
  return (_player && _playerReady) ? _player.getDuration() : 0;
}

/** Returns current player state: -1=unstarted, 0=ended, 1=playing, 2=paused, 3=buffering, 5=cued */
export function ytGetPlayerState(): YTState {
  return (_player && _playerReady) ? _player.getPlayerState() : -1;
}
