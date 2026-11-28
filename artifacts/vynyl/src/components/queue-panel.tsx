import { X, Music2, Trash2, ListX } from "lucide-react";
import { usePlayer } from "@/lib/player-context";
import { generateGradient, formatDuration } from "@/lib/format";
import { motion, AnimatePresence, useMotionValue, useTransform } from "framer-motion";
import { Track } from "@workspace/api-client-react";

function QueueItem({
  track,
  isCurrent,
  isPlaying,
  onPlay,
  onRemove,
}: {
  track: Track;
  isCurrent: boolean;
  isPlaying: boolean;
  onPlay: () => void;
  onRemove: () => void;
}) {
  const x = useMotionValue(0);
  const background = useTransform(x, [-100, -40, 0], ["rgba(239,68,68,0.3)", "rgba(239,68,68,0.1)", "rgba(0,0,0,0)"]);
  const trashOpacity = useTransform(x, [-100, -60, 0], [1, 0.5, 0]);
  const trashScale = useTransform(x, [-100, -60, 0], [1, 0.8, 0.6]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -60, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.25 }}
      className="relative overflow-hidden rounded-lg"
    >
      {/* Delete indicator */}
      <motion.div
        style={{ opacity: trashOpacity }}
        className="absolute right-3 top-1/2 -translate-y-1/2 z-0 pointer-events-none flex items-center gap-1.5"
      >
        <motion.div style={{ scale: trashScale }}>
          <Trash2 className="w-4 h-4 text-red-400" />
        </motion.div>
        <span className="text-xs text-red-400 font-semibold">Remove</span>
      </motion.div>

      <motion.div
        drag="x"
        dragConstraints={{ left: -120, right: 0 }}
        dragElastic={{ left: 0.1, right: 0 }}
        style={{ x, background }}
        onDragEnd={(_, info) => {
          if (info.offset.x < -80) { onRemove(); }
          else { x.set(0); }
        }}
        onClick={onPlay}
        className={`relative z-10 flex items-center gap-3 p-2.5 rounded-lg cursor-pointer group transition-colors ${
          isCurrent ? "bg-primary/10 border border-primary/20" : "hover:bg-secondary/70"
        }`}
      >
        <div className="w-9 h-9 rounded-md overflow-hidden flex-shrink-0 relative">
          {track.artworkUrl ? (
            <img src={track.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt={track.title} />
          ) : (
            <div className="w-full h-full" style={{ background: generateGradient(track.title) }} />
          )}
          {isCurrent && isPlaying && (
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
              <div className="flex items-end gap-0.5">
                {[6, 10, 7].map((h, i) => (
                  <div key={i} className="w-0.5 bg-primary rounded-full animate-pulse" style={{ height: h, animationDelay: `${i * 0.15}s` }} />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className={`text-sm font-medium truncate ${isCurrent ? "text-primary" : "text-foreground group-hover:text-primary transition-colors"}`}>
            {track.title}
          </div>
          <div className="text-xs text-muted-foreground truncate">{track.artistName}</div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs text-muted-foreground font-mono">{formatDuration(track.durationMs)}</span>
          <button
            onClick={e => { e.stopPropagation(); onRemove(); }}
            className="p-1 rounded text-muted-foreground/20 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function QueuePanel() {
  const { isQueueOpen, toggleQueue, queue, currentTrack, isPlaying, playTrack, removeFromQueue, clearQueue } = usePlayer();

  if (!isQueueOpen) return null;

  const currentIndex = queue.findIndex(t => t.id === currentTrack?.id);
  const upNext = currentIndex >= 0 ? queue.slice(currentIndex + 1) : queue;
  const previous = currentIndex > 0 ? queue.slice(0, currentIndex) : [];

  return (
    <>
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
        onClick={toggleQueue}
      />

      {/* Panel */}
      <motion.div
        initial={{ x: "100%", opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: "100%", opacity: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="fixed right-0 top-0 bottom-24 w-80 z-50 flex flex-col shadow-2xl"
        style={{ background: "rgba(13,13,15,0.97)", backdropFilter: "blur(20px)", borderLeft: "1px solid rgba(255,255,255,0.08)" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <div>
            <h3 className="font-bold text-foreground">Queue</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{queue.length} track{queue.length !== 1 ? "s" : ""}</p>
          </div>
          <div className="flex items-center gap-1">
            {queue.length > 0 && (
              <button
                onClick={clearQueue}
                title="Clear queue"
                className="p-1.5 rounded-md text-muted-foreground/50 hover:text-red-400 hover:bg-red-400/10 transition-colors"
              >
                <ListX className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={toggleQueue}
              className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-2 px-3" style={{ scrollbarWidth: "thin" }}>
          {/* Now Playing */}
          {currentTrack && (
            <div className="mb-4">
              <div className="text-[10px] font-bold text-primary uppercase tracking-widest mb-2 px-1">Now Playing</div>
              <div className="flex items-center gap-3 p-3 rounded-xl bg-primary/10 border border-primary/20">
                <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 relative">
                  {currentTrack.artworkUrl ? (
                    <img src={currentTrack.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt={currentTrack.title} />
                  ) : (
                    <div className="w-full h-full" style={{ background: generateGradient(currentTrack.title) }} />
                  )}
                  {isPlaying && (
                    <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                      <div className="flex items-end gap-0.5">
                        {[6, 10, 7].map((h, i) => (
                          <div key={i} className="w-0.5 bg-primary rounded-full animate-pulse" style={{ height: h, animationDelay: `${i * 0.15}s` }} />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-primary truncate">{currentTrack.title}</div>
                  <div className="text-xs text-muted-foreground truncate">{currentTrack.artistName}</div>
                </div>
                <span className="text-xs text-muted-foreground font-mono flex-shrink-0">{formatDuration(currentTrack.durationMs)}</span>
              </div>
            </div>
          )}

          {/* Up Next */}
          {upNext.length > 0 && (
            <div className="mb-4">
              <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-2 px-1 flex items-center justify-between">
                <span>Up Next · {upNext.length}</span>
                <span className="text-muted-foreground/30 normal-case font-normal tracking-normal">Swipe left to remove</span>
              </div>
              <AnimatePresence>
                {upNext.map((track) => (
                  <QueueItem
                    key={`next-${track.id}`}
                    track={track}
                    isCurrent={false}
                    isPlaying={isPlaying}
                    onPlay={() => playTrack(track, queue)}
                    onRemove={() => removeFromQueue(track.id)}
                  />
                ))}
              </AnimatePresence>
            </div>
          )}

          {/* Previously played */}
          {previous.length > 0 && (
            <div className="mb-2">
              <div className="text-[10px] font-bold text-muted-foreground/40 uppercase tracking-widest mb-2 px-1">Previously Played</div>
              <div className="space-y-0.5 opacity-50">
                {[...previous].reverse().map((track, i) => (
                  <div
                    key={`prev-${track.id}-${i}`}
                    onClick={() => playTrack(track, queue)}
                    className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-secondary/70 cursor-pointer hover:opacity-100 transition-all"
                  >
                    <div className="w-9 h-9 rounded-md overflow-hidden flex-shrink-0">
                      {track.artworkUrl ? (
                        <img src={track.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt={track.title} />
                      ) : (
                        <div className="w-full h-full" style={{ background: generateGradient(track.title) }} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">{track.title}</div>
                      <div className="text-xs text-muted-foreground truncate">{track.artistName}</div>
                    </div>
                    <span className="text-xs text-muted-foreground font-mono flex-shrink-0">{formatDuration(track.durationMs)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {queue.length === 0 && (
            <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
              <Music2 className="w-10 h-10 mb-3 opacity-20" />
              <p className="text-sm font-medium">Your queue is empty</p>
              <p className="text-xs mt-1 opacity-50">Play a track or add songs to queue</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/8">
          <p className="text-xs text-muted-foreground/40 text-center">
            Press <kbd className="px-1 py-0.5 rounded bg-secondary text-muted-foreground text-xs">Q</kbd> to toggle queue
          </p>
        </div>
      </motion.div>
    </>
  );
}
