import { useState, useEffect } from "react";
import {
  Play, Pause, SkipBack, SkipForward, Volume2, VolumeX,
  Shuffle, Repeat, Heart, Timer, X, ChevronUp, ListMusic, Loader2,
} from "lucide-react";
import { usePlayer, SleepTimerOption } from "@/lib/player-context";
import { generateGradient, formatDuration } from "@/lib/format";
import { Slider } from "@/components/ui/slider";
import { useLikeTrack, getGetTrackQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

const SLEEP_OPTIONS: { label: string; value: SleepTimerOption }[] = [
  { label: "15 min", value: 15 },
  { label: "30 min", value: 30 },
  { label: "45 min", value: 45 },
  { label: "60 min", value: 60 },
];

function formatMs(ms: number) {
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function SpinningDisc({ artworkUrl, title, isPlaying, size = 56 }: {
  artworkUrl?: string | null; title: string; isPlaying: boolean; size?: number;
}) {
  return (
    <div
      className={cn(
        "relative rounded-full overflow-hidden flex-shrink-0 shadow-2xl border border-white/10",
        isPlaying ? "animate-spin-slow" : "animate-spin-slow-paused"
      )}
      style={{ width: size, height: size }}
    >
      {artworkUrl
        ? <img src={artworkUrl} referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover z-10" alt={title} />
        : <div className="absolute inset-0 w-full h-full z-10" style={{ background: generateGradient(title) }} />
      }
      <div className="absolute inset-0 rounded-full z-20 pointer-events-none"
        style={{ background: "radial-gradient(circle, transparent 24%, rgba(0,0,0,0.7) 25%, transparent 27%, transparent 45%, rgba(0,0,0,0.4) 46%, transparent 48%)" }}
      />

    </div>
  );
}

function MiniVisualizer({ isPlaying }: { isPlaying: boolean }) {
  return (
    <div className="flex items-end justify-center gap-[2px] h-3 w-3 flex-shrink-0">
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="w-[2px] bg-primary rounded-full origin-bottom"
          animate={{ height: isPlaying ? ["3px", "12px", "4px", "10px", "3px"] : "2px" }}
          transition={{
            duration: 1.2,
            repeat: Infinity,
            repeatType: "mirror",
            ease: "easeInOut",
            delay: i * 0.2,
          }}
        />
      ))}
    </div>
  );
}

export function MiniPlayer() {
  const {
    currentTrack, isPlaying, isStreamLoading, progress, volume, isShuffle, isRepeat,
    queue, isExpanded, isQueueOpen, sleepTimer, sleepRemainingMs, isPlayerVisible,
    togglePlay, nextTrack, prevTrack, setVolume,
    toggleShuffle, toggleRepeat, toggleExpanded, toggleQueue, setSleepTimer,
    dismissPlayer,
  } = usePlayer();

  const [showSleep, setShowSleep] = useState(false);
  const [isCompact, setIsCompact] = useState(false);

  useEffect(() => {
    const el = document.getElementById("main-scroll-container");
    if (!el) return;
    
    let lastScrollY = el.scrollTop;
    
    const handleScroll = () => {
      const currentScrollY = el.scrollTop;
      
      if (currentScrollY > lastScrollY + 10) {
        // Scrolling down
        setIsCompact(true);
      } else if (currentScrollY < lastScrollY - 10 || currentScrollY < 50) {
        // Scrolling up or at top
        setIsCompact(false);
      }
      
      lastScrollY = currentScrollY;
    };
    
    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => el.removeEventListener("scroll", handleScroll);
  }, []);

  const queryClient = useQueryClient();
  const likeMutation = useLikeTrack();
  const { likedYtTracks, toggleLikeYt } = usePlayer();
  const [localLiked, setLocalLiked] = useState<boolean | null>(null);

  // Reset local liked when track changes
  const [prevTrackId, setPrevTrackId] = useState<number | null>(null);
  if (currentTrack && currentTrack.id !== prevTrackId) {
    setPrevTrackId(currentTrack.id);
    setLocalLiked(null);
  }

  const isYtTrack = (currentTrack?.id ?? 0) < 0;
  const ytVideoId = isYtTrack ? (currentTrack as any)?._ytVideoId as string | undefined : undefined;
  const likedVal = isYtTrack
    ? (ytVideoId ? likedYtTracks.has(ytVideoId) : false)
    : (localLiked !== null ? localLiked : (currentTrack?.liked ?? false));

  const handleLike = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentTrack) return;
    if (isYtTrack) {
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
          old ? { ...old, liked: status.liked } : old
        );
      },
      onError: () => setLocalLiked(!newLiked),
    });
  };

  if (!currentTrack) return null;

  const progressPercent = currentTrack.durationMs > 0 ? (progress / currentTrack.durationMs) * 100 : 0;
  const currentIndex = queue.findIndex(t => t.id === currentTrack.id);
  const upNextCount = currentIndex >= 0 ? queue.length - currentIndex - 1 : 0;

  return (
    <>
      {/* ── MOBILE ─────────────────────────────────────────────────── */}
      <AnimatePresence>
        {isPlayerVisible && !isExpanded && (
          <motion.div
            key="mobile-mini"
            className="md:hidden fixed left-3 right-3 z-40"
            style={{ bottom: "calc(5.75rem)" }}
            initial={{ y: 120, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 80, opacity: 0, scale: 0.85 }}
            transition={{ type: "spring", stiffness: 350, damping: 30 }}
          >
            <motion.div
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.4, bottom: 0.4 }}
              onDragEnd={(_, info) => {
                if (info.offset.y < -60 || info.velocity.y < -400) {
                  // Drag up → open full player
                  toggleExpanded();
                } else if (info.offset.y > 60 || info.velocity.y > 400) {
                  // Drag down → dismiss
                  dismissPlayer();
                }
              }}
              className="relative"
            >
              {/* Pull handle */}
              <div className="flex justify-center mb-1.5">
                <div className="w-8 h-1 rounded-full bg-white/20" />
              </div>

              <motion.div
                className="relative rounded-[22px] overflow-hidden border border-white/[0.08] shadow-[0_20px_60px_rgba(0,0,0,0.75)] cursor-pointer"
                style={{ background: "rgba(10,10,10,0.55)", backdropFilter: "blur(24px) saturate(1.4)" }}
                onClick={toggleExpanded}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.2}
                onDragEnd={(_, info) => {
                  if (info.offset.x > 80 || info.velocity.x > 500) {
                    prevTrack();
                  } else if (info.offset.x < -80 || info.velocity.x < -500) {
                    nextTrack();
                  }
                }}
              >
                {/* Blurred bg */}
                <div className="absolute inset-0 z-0">
                  {currentTrack.artworkUrl
                    ? <img src={currentTrack.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover scale-150 blur-3xl opacity-40" />
                    : <div className="w-full h-full opacity-35" style={{ background: generateGradient(currentTrack.title) }} />
                  }
                  <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/40 to-black/20" />
                </div>

                <div className="relative z-10 flex items-stretch overflow-hidden">
                  <motion.div
                    className={cn("flex-1 min-w-0 flex px-4", isCompact ? "flex-row items-center py-2" : "flex-col justify-between py-3")}
                    animate={{ height: isCompact ? 56 : 106 }}
                    transition={{ type: "spring", stiffness: 350, damping: 30 }}
                  >
                    
                    <div className={cn("flex", isCompact ? "flex-1 min-w-0 items-center" : "items-start gap-2.5")}>
                      <button onClick={handleLike} className={cn("mt-0.5 flex-shrink-0 mr-2 transition-opacity", isCompact ? "hidden" : "")}>
                        <Heart className={cn("w-4 h-4", likedVal ? "fill-primary text-primary" : "text-white/50")} />
                      </button>

                      <div className="flex-1 min-w-0 flex items-center gap-2 truncate">
                        <MiniVisualizer isPlaying={isPlaying} />
                        <div className="flex items-baseline gap-2 truncate">
                          <p className="text-sm font-bold text-white truncate leading-tight">{currentTrack.title}</p>
                          {!isCompact && currentTrack.artistName && (
                            <p className="text-sm text-white/55 truncate leading-tight whitespace-nowrap ml-2">{currentTrack.artistName}</p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className={cn("flex items-center", isCompact ? "gap-2.5 ml-3 flex-shrink-0" : "gap-3.5")} onClick={e => e.stopPropagation()}>
                      <motion.button whileTap={{ scale: 0.85 }} onClick={prevTrack} className="text-white/60 hover:text-white">
                        <SkipBack className={isCompact ? "w-4 h-4" : "w-5 h-5"} />
                      </motion.button>
                      <motion.button
                        whileTap={{ scale: 0.85 }}
                        animate={isPlaying ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                        transition={{ type: "spring", stiffness: 400, damping: 15 }}
                        onClick={isStreamLoading ? undefined : togglePlay}
                        className={cn("rounded-full bg-primary flex items-center justify-center shadow-lg shadow-primary/30 flex-shrink-0", isCompact ? "w-8 h-8" : "w-11 h-11")}
                      >
                        {isStreamLoading
                          ? <Loader2 className={cn("animate-spin text-primary-foreground", isCompact ? "w-3.5 h-3.5" : "w-5 h-5")} />
                          : isPlaying
                            ? <Pause className={cn("fill-current text-primary-foreground", isCompact ? "w-3.5 h-3.5" : "w-5 h-5")} />
                            : <Play className={cn("fill-current text-primary-foreground ml-0.5", isCompact ? "w-3.5 h-3.5" : "w-5 h-5")} />
                        }
                      </motion.button>
                      <motion.button whileTap={{ scale: 0.85 }} onClick={nextTrack} className="text-white/60 hover:text-white">
                        <SkipForward className={isCompact ? "w-4 h-4" : "w-5 h-5"} />
                      </motion.button>
                    </div>

                    {!isCompact && (
                      <div className="flex items-center gap-2 overflow-hidden" onClick={e => e.stopPropagation()}>
                        <button onClick={() => setVolume(volume === 0 ? 70 : 0)} className="text-white/40 flex-shrink-0">
                          {volume === 0 ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                        </button>
                        <Slider value={[volume]} max={100} step={1} onValueChange={([val]) => setVolume(val)} className="cursor-pointer flex-1" />
                      </div>
                    )}
                  </motion.div>

                  {!isCompact && (
                    <div className="flex items-center justify-center flex-shrink-0 py-3 pr-3" style={{ width: 106 }}>
                      <SpinningDisc
                        artworkUrl={currentTrack.artworkUrl}
                        title={currentTrack.title}
                        isPlaying={isPlaying}
                        size={86}
                      />
                    </div>
                  )}
                </div>

                {/* Progress bar */}
                <div className="h-[4px] bg-white/10 relative">
                  <div className="absolute top-0 bottom-0 left-0 bg-primary rounded-r-full will-change-[width]" style={{ width: `${progressPercent}%`, transition: "width 0.4s cubic-bezier(0.25, 0.4, 0.25, 1)" }}>
                    <div className="absolute top-0 right-0 bottom-0 w-16 bg-gradient-to-l from-white/60 to-transparent blur-[2px]" />
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── DESKTOP ────────────────────────────────────────────────── */}
      <AnimatePresence>
        {isPlayerVisible && !isExpanded && (
          <motion.div
            key="desktop-mini"
            className="hidden md:block absolute bottom-4 left-4 right-4 z-40"
            initial={{ y: 60, opacity: 0, scale: 0.95 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.92 }}
            transition={{ type: "spring", stiffness: 280, damping: 28 }}
          >
            {/* Sleep ribbon */}
            {sleepRemainingMs !== null && (
              <div className="flex items-center justify-between px-4 py-1.5 mb-2 rounded-xl bg-primary/15 backdrop-blur-md border border-primary/25">
                <div className="flex items-center gap-2 text-xs text-primary">
                  <Timer className="w-3 h-3" />
                  <span>Sleep: <strong>{formatMs(sleepRemainingMs)}</strong> remaining</span>
                </div>
                <button onClick={() => setSleepTimer(null)} className="text-primary/60 hover:text-primary">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Sleep picker */}
            <AnimatePresence>
              {showSleep && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
                  className="absolute bottom-full right-0 mb-3 rounded-2xl shadow-2xl overflow-hidden z-50 w-48 border border-white/10"
                  style={{ background: "rgba(14,14,14,0.95)", backdropFilter: "blur(20px)" }}
                >
                  <div className="px-4 py-2.5 border-b border-white/8">
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Sleep Timer</span>
                  </div>
                  {SLEEP_OPTIONS.map(opt => (
                    <button key={opt.value}
                      onClick={() => { setSleepTimer(opt.value); setShowSleep(false); }}
                      className={cn("w-full text-left px-4 py-2.5 text-sm hover:bg-white/5 transition-colors",
                        sleepTimer === opt.value ? "text-primary font-medium" : "text-foreground"
                      )}>
                      {opt.label}{sleepTimer === opt.value && " ✓"}
                    </button>
                  ))}
                  {sleepTimer && (
                    <button onClick={() => { setSleepTimer(null); setShowSleep(false); }}
                      className="w-full text-left px-4 py-2.5 text-sm text-red-400 hover:bg-white/5 border-t border-white/8">
                      Cancel timer
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Main desktop card */}
            <div className="relative">
              <div
                className="relative rounded-[20px] overflow-hidden border border-white/[0.08] shadow-[0_20px_80px_rgba(0,0,0,0.8)]"
                style={{ background: "rgba(10,10,10,0.55)", backdropFilter: "blur(24px) saturate(1.4)" }}
              >
                {/* Artwork bg */}
                <div className="absolute inset-0 z-0 pointer-events-none">
                  {currentTrack.artworkUrl
                    ? <img src={currentTrack.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover scale-150 blur-3xl opacity-25" />
                    : <div className="w-full h-full opacity-15" style={{ background: generateGradient(currentTrack.title) }} />
                  }
                </div>

                {/* Top progress bar */}
                <div className="h-[4px] bg-white/10 relative z-10">
                  <div className="absolute top-0 bottom-0 left-0 bg-primary rounded-r-full will-change-[width]" style={{ width: `${progressPercent}%`, transition: "width 0.4s cubic-bezier(0.25, 0.4, 0.25, 1)" }}>
                    <div className="absolute top-0 right-0 bottom-0 w-24 bg-gradient-to-l from-white/60 to-transparent blur-[2px]" />
                  </div>
                </div>

              <div className="relative z-10 flex items-center gap-4 px-5 py-3">
                {/* Track info */}
                <div className="flex items-center gap-3.5 flex-1 min-w-0">
                  <div className="cursor-pointer flex-shrink-0" onClick={toggleExpanded}>
                    <SpinningDisc
                      artworkUrl={currentTrack.artworkUrl}
                      title={currentTrack.title}
                      isPlaying={isPlaying}
                      size={52}
                    />
                  </div>
                  <div className="min-w-0 flex-1 cursor-pointer flex items-center gap-2 truncate" onClick={toggleExpanded}>
                    <MiniVisualizer isPlaying={isPlaying} />
                    <div className="flex items-baseline gap-2 truncate">
                      <h4 className="text-sm font-bold text-white truncate hover:text-primary transition-colors">{currentTrack.title}</h4>
                      {currentTrack.artistName && (
                        <p className="text-sm text-white/55 truncate">{currentTrack.artistName}</p>
                      )}
                    </div>
                  </div>
                  <motion.button whileTap={{ scale: 0.85 }} onClick={e => handleLike(e)}
                    className={cn("flex-shrink-0 p-1.5", likedVal ? "text-primary" : "text-white/40 hover:text-white/80")}>
                    <Heart className={cn("w-4 h-4", likedVal && "fill-current")} />
                  </motion.button>
                </div>

                {/* Center controls */}
                <div className="flex flex-col items-center gap-1 flex-shrink-0">
                  <div className="flex items-center gap-3">
                    <button onClick={toggleShuffle}
                      className={cn("p-1.5 rounded-lg transition-colors", isShuffle ? "text-primary" : "text-white/40 hover:text-white/70")}>
                      <Shuffle className="w-4 h-4" />
                    </button>
                    <motion.button whileTap={{ scale: 0.9 }} onClick={prevTrack} className="text-white/70 hover:text-white">
                      <SkipBack className="w-5 h-5" />
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.85 }} whileHover={{ scale: 1.08 }}
                      animate={isPlaying ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                      transition={{ type: "spring", stiffness: 400, damping: 15 }}
                      onClick={isStreamLoading ? undefined : togglePlay}
                      className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-xl shadow-primary/25"
                    >
                      {isStreamLoading
                        ? <Loader2 className="w-4 h-4 animate-spin" />
                        : isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />
                      }
                    </motion.button>
                    <motion.button whileTap={{ scale: 0.9 }} onClick={nextTrack} className="text-white/70 hover:text-white">
                      <SkipForward className="w-5 h-5" />
                    </motion.button>
                    <button onClick={toggleRepeat}
                      className={cn("p-1.5 rounded-lg relative transition-colors", isRepeat ? "text-primary" : "text-white/40 hover:text-white/70")}>
                      <Repeat className="w-4 h-4" />
                      {isRepeat && <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary" />}
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-white/30 font-mono">
                    <span>{formatDuration(progress)}</span>
                    <span>/</span>
                    <span>{formatDuration(currentTrack.durationMs)}</span>
                  </div>
                </div>

                {/* Right controls */}
                <div className="flex items-center justify-end gap-2 flex-1">
                  <button onClick={toggleQueue}
                    className={cn("flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors",
                      isQueueOpen ? "bg-primary/20 text-primary" : "text-white/40 hover:text-white/70 hover:bg-white/5"
                    )}>
                    <ListMusic className="w-4 h-4" />
                    {upNextCount > 0 && <span>{upNextCount}</span>}
                  </button>
                  <button onClick={() => setShowSleep(s => !s)}
                    className={cn("p-1.5 rounded-xl transition-colors",
                      sleepTimer ? "text-primary bg-primary/10" : "text-white/40 hover:text-white/70 hover:bg-white/5"
                    )}>
                    <Timer className="w-4 h-4" />
                  </button>
                  <button onClick={() => setVolume(volume === 0 ? 80 : 0)} className="text-white/40 hover:text-white/70">
                    {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <div className="w-20">
                    <Slider value={[volume]} max={100} step={1} onValueChange={([val]) => setVolume(val)} className="cursor-pointer" />
                  </div>
                  <button onClick={toggleExpanded} className="text-white/30 hover:text-white/70 p-1.5">
                    <ChevronUp className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
