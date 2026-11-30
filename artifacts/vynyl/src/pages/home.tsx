import { useRef, useMemo, useState, useEffect, useCallback } from "react";
import { Track, useListPlaylists, useGetSavedAlbums } from "@workspace/api-client-react";
import { Link } from "wouter";
import {
  Play, ChevronLeft, ChevronRight, Pause,
  TrendingUp, Music2, Sparkles, Heart, ListEnd, Flame, ListMusic,
  Radio, RefreshCw, Loader2, Shuffle, Zap, Clock, Mic2,
  DiscAlbum, SkipForward, Disc3, Star, BarChart3,
} from "lucide-react";
import { formatDuration, generateGradient } from "@/lib/format";
import { handleArtworkError } from "@/lib/artwork";
import { usePlayer } from "@/lib/player-context";
import { PageLoader } from "@/components/ui/page-loader";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { getPrefs } from "@/lib/user-prefs";
import { cachedFetch, clearCachedUrl, clearAllCache } from "@/lib/cache";
import { usGetRaw } from "@/lib/user-storage";
import { ContextMenuButton, useContextMenuHandlers } from "@/components/track-context-menu";
import { type Mood, type Genre, getMoodsForLanguages, getDailyMixes } from "@/data/moods";

interface YtTrackMeta {
  videoId: string; title: string; artistName: string;
  albumTitle?: string | null; artworkUrl?: string | null; durationMs: number; year?: number | null;
}
interface HomeFeed {
  featured: YtTrackMeta | null; trending: YtTrackMeta[];
  topCharts: YtTrackMeta[]; newReleases: YtTrackMeta[];
  genreMixes: Record<string, YtTrackMeta[]>;
}
interface DiscoverSection {
  id: string; title: string; subtitle?: string;
  icon: "radio" | "trending" | "sparkles" | "music" | "zap" | "fire" | "star";
  tracks: YtTrackMeta[]; layout: "carousel" | "list" | "grid" | "biglist" | "compact";
  accentColor?: string;
}

// Search the YouTube Music backend and always return the songs array.
// The endpoint returns { songs, artists, albums } (not a bare array), so we
// normalize it here — callers can rely on getting a real array back.
async function fetchYtSongs(query: string, limit?: number): Promise<YtTrackMeta[]> {
  try {
    const url = `/api/ytmusic/search?q=${encodeURIComponent(query)}${limit ? `&limit=${limit}` : ""}`;
    const r = await fetch(url);
    if (!r.ok) return [];
    const data = await r.json();
    const songs = Array.isArray(data) ? data : (data?.songs ?? []);
    return Array.isArray(songs) ? songs : [];
  } catch { return []; }
}

const LIKED_YT_META_KEY = "vynyl_liked_yt_meta";

function getGreeting() {
  const now = new Date();
  const h = now.getHours();
  const dayOfYear = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86400000);

  const greetings: { text: string; sub: string; emoji: string }[] = [];

  if (h < 5) {
    greetings.push(
      { text: "Still up?", sub: "Your late night session", emoji: "🌙" },
      { text: "Night owl mode", sub: "The world is yours right now", emoji: "🦉" },
      { text: "Late night vibes", sub: "Some music never sleeps", emoji: "🌌" },
      { text: "Can't sleep?", sub: "Let the beat keep you company", emoji: "🎧" },
      { text: "Midnight caller", sub: "You and the music, alone", emoji: "✨" },
      { text: "Witching hour", sub: "Best songs come alive at night", emoji: "🔮" },
    );
  } else if (h < 8) {
    greetings.push(
      { text: "Rise & shine", sub: "Fresh beats for a fresh start", emoji: "☀️" },
      { text: "Good morning", sub: "Start the day with good music", emoji: "🌅" },
      { text: "Early bird", sub: "The best morning playlist awaits", emoji: "🐦" },
      { text: "New dawn", sub: "Today's soundtrack begins now", emoji: "🎵" },
      { text: "Morning fuel", sub: "Coffee in hand, music on play", emoji: "☕" },
    );
  } else if (h < 12) {
    greetings.push(
      { text: "Good morning", sub: "Let the rhythm drive your day", emoji: "☀️" },
      { text: "Morning vibes", sub: "Halfway through the morning hustle", emoji: "🎶" },
      { text: "Rise up", sub: "Your playlist is ready to go", emoji: "🔥" },
      { text: "Day's heating up", sub: "Keep the momentum rolling", emoji: "💨" },
    );
  } else if (h < 15) {
    greetings.push(
      { text: "Afternoon drop", sub: "Power through the rest of the day", emoji: "⚡" },
      { text: "Good afternoon", sub: "Midday mood, midday groove", emoji: "🎵" },
      { text: "Lunch break?", sub: "Perfect time for a quick listen", emoji: "🍽️" },
      { text: "Afternoon session", sub: "Reset your energy with music", emoji: "🎧" },
      { text: "Midday check-in", sub: "How's the vibe so far?", emoji: "🎯" },
    );
  } else if (h < 18) {
    greetings.push(
      { text: "Good evening", sub: "Wind down the right way", emoji: "🌆" },
      { text: "Golden hour", sub: "Sunset sounds hitting different", emoji: "🌇" },
      { text: "Evening shift", sub: "The day's almost done, enjoy this", emoji: "🎶" },
      { text: "Clocking out", sub: "Time for your personal soundtrack", emoji: "🎵" },
      { text: "Vibe check", sub: "Let music set the evening tone", emoji: "✨" },
    );
  } else if (h < 21) {
    greetings.push(
      { text: "Good evening", sub: "Time to unwind with music", emoji: "🌆" },
      { text: "Night's calling", sub: "The evening playlist just hits different", emoji: "🌙" },
      { text: "Chill o'clock", sub: "Slow it down, feel the beat", emoji: "🎧" },
      { text: "Evening mood", sub: "Your after-hours soundtrack", emoji: "🎷" },
      { text: "Lights low", sub: "Let the music do the talking", emoji: "🕯️" },
    );
  } else {
    greetings.push(
      { text: "Good night", sub: "Late night vibes only", emoji: "🌙" },
      { text: "Night session", sub: "Some music is best heard at night", emoji: "🌃" },
      { text: "After dark", sub: "When the world sleeps, music stays awake", emoji: "✨" },
      { text: "Midnight drop", sub: "The best tracks come out at night", emoji: "🎧" },
      { text: "Winding down", sub: "One more song before sleep", emoji: "🎶" },
    );
  }

  // Pick based on day of year for daily rotation
  return greetings[dayOfYear % greetings.length];
}

// ─────────────────────────────────────────────────────────────────────────────
// Primitives
// ─────────────────────────────────────────────────────────────────────────────

function Carousel({ children, gap = 12 }: { children: React.ReactNode; gap?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => {
    if (ref.current) {
      const child = ref.current.firstElementChild as HTMLElement;
      const itemWidth = child ? child.offsetWidth + gap : 280;
      let amount = ref.current.clientWidth;
      if (itemWidth > 0 && amount > itemWidth) {
        amount = Math.floor(amount / itemWidth) * itemWidth;
      } else {
        amount = itemWidth;
      }
      ref.current.scrollBy({ left: dir * amount, behavior: "smooth" });
    }
  };
  return (
    <div className="relative group/car -mx-1 px-1">
      <button onClick={() => scroll(-1)}
        className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-2 z-10 w-7 h-7 rounded-full flex items-center justify-center shadow-xl opacity-0 group-hover/car:opacity-100 transition-all border border-white/10 hover:border-white/20"
        style={{ background: "rgba(8,8,8,0.96)", backdropFilter: "blur(16px)" }}>
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>
      <div ref={ref} className="flex overflow-x-auto pb-1 -mb-1 scrollbar-hide" style={{ scrollbarWidth: "none", gap }}>
        {children}
      </div>
      <button onClick={() => scroll(1)}
        className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-2 z-10 w-7 h-7 rounded-full flex items-center justify-center shadow-xl opacity-0 group-hover/car:opacity-100 transition-all border border-white/10 hover:border-white/20"
        style={{ background: "rgba(8,8,8,0.96)", backdropFilter: "blur(16px)" }}>
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function Marquee({ children, gap = 12, speed = 40 }: { children: React.ReactNode; gap?: number; speed?: number }) {
  return (
    <div className="flex overflow-hidden relative w-full -mx-4 px-4 sm:mx-0 sm:px-0">
      <motion.div 
        className="flex shrink-0 w-fit"
        style={{ gap }}
        animate={{ x: ["0%", `calc(-33.333333% - ${gap / 3}px)`] }}
        transition={{ duration: speed, ease: "linear", repeat: Infinity }}
      >
        <div className="flex shrink-0" style={{ gap }}>{children}</div>
        <div className="flex shrink-0" style={{ gap }}>{children}</div>
        <div className="flex shrink-0" style={{ gap }}>{children}</div>
      </motion.div>
    </div>
  );
}

function SectionHeader({
  title, subtitle, icon: Icon, accent = "text-primary", badge, action,
}: {
  title: string; subtitle?: string; icon?: React.ElementType; accent?: string;
  badge?: string; action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between mb-3.5 px-0.5">
      <div>
        <div className="flex items-center gap-2.5">
          {Icon && (
            <div className="w-7 h-7 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shadow-inner">
              <Icon className={cn("w-3.5 h-3.5 flex-shrink-0", accent)} />
            </div>
          )}
          <h2 className="text-base sm:text-[17px] font-black tracking-tight text-white">{title}</h2>
          {badge && (
            <span className="px-2 py-0.5 rounded-full text-[8.5px] font-extrabold uppercase tracking-widest bg-primary/15 text-primary border border-primary/25">
              {badge}
            </span>
          )}
        </div>
        {subtitle && <p className="text-[11.5px] text-white/45 mt-1 leading-none font-medium ml-9.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Cards & Rows
// ─────────────────────────────────────────────────────────────────────────────

// Premium card tile for carousel
function SongTile({ track, queue }: { track: YtTrackMeta; queue: YtTrackMeta[] }) {
  const { playYtTrack, addToQueue, currentTrack, isPlaying } = usePlayer();
  const isActive = (currentTrack as any)?._ytVideoId === track.videoId;
  const ctxHandlers = useContextMenuHandlers({ kind: "yt" as const, meta: track, queue });
  return (
    <motion.div
      whileHover={{ y: -5, scale: 1.02 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="relative flex-shrink-0 w-36 sm:w-40 rounded-2xl overflow-hidden cursor-pointer group shadow-lg hover:shadow-2xl hover:shadow-black/70 border border-white/[0.08] hover:border-white/20 transition-all"
      style={{ aspectRatio: "1/1" }}
      onClick={() => playYtTrack(track, queue)}
      {...ctxHandlers}
    >
      <div className="absolute inset-0">
        {track.artworkUrl
          ? <img src={track.artworkUrl} referrerPolicy="no-referrer" onError={handleArtworkError} data-artwork-seed={track.title} style={{ background: generateGradient(track.title) }} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-108" />
          : <div className="w-full h-full" style={{ background: generateGradient(track.title) }} />
        }
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/25 to-transparent" />
      </div>
      <div className={cn("absolute inset-0 flex items-center justify-center transition-all duration-300", isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-hover:scale-105")}>
        <div className="w-11 h-11 rounded-full bg-primary flex items-center justify-center shadow-xl shadow-primary/50 border border-white/20">
          {isActive && isPlaying ? <Pause className="w-4 h-4 fill-current text-primary-foreground" /> : <Play className="w-4 h-4 fill-current text-primary-foreground ml-0.5" />}
        </div>
      </div>
      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
        <button onClick={e => { e.stopPropagation(); addToQueue(track); }}
          className="w-7 h-7 rounded-full bg-black/80 backdrop-blur-md border border-white/10 flex items-center justify-center text-white/70 hover:text-primary transition-colors">
          <ListEnd className="w-3 h-3" />
        </button>
      </div>
      {isActive && isPlaying && (
        <div className="absolute top-2.5 left-2.5 flex items-end gap-[2px] bg-black/60 backdrop-blur-sm px-1.5 py-1 rounded-md border border-white/10">
          <div className="w-[2px] h-[7px] rounded-full bg-primary animate-bar-1" />
          <div className="w-[2px] h-[11px] rounded-full bg-primary animate-bar-2" />
          <div className="w-[2px] h-[6px] rounded-full bg-primary animate-bar-3" />
        </div>
      )}
      <div className="absolute bottom-0 inset-x-0 p-3">
        <div className={cn("text-[12.5px] font-bold text-white truncate leading-snug tracking-tight", isActive && "text-primary")}>{track.title}</div>
        <div className="text-[10.5px] text-white/55 truncate mt-0.5 font-medium">{track.artistName}</div>
      </div>
    </motion.div>
  );
}

// Chart row with rank badge
function ChartRow({ track, index, queue, showAlbum, badge }: {
  track: YtTrackMeta; index: number; queue: YtTrackMeta[]; showAlbum?: boolean;
  badge?: "hot" | "new" | "top";
}) {
  const { playYtTrack, addToQueue, playNext, currentTrack, isPlaying } = usePlayer();
  const isActive = (currentTrack as any)?._ytVideoId === track.videoId;
  const ctxHandlers = useContextMenuHandlers({ kind: "yt" as const, meta: track, queue });

  const rankColor = index === 0 ? "#f59e0b" : index === 1 ? "#94a3b8" : index === 2 ? "#cd7c2f" : undefined;

  return (
    <motion.div
      initial={{ opacity: 0, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: Math.min(index * 0.02, 0.18), duration: 0.22 }}
      whileHover={{ x: 3 }}
      onClick={() => playYtTrack(track, queue)}
      className={cn(
        "flex items-center gap-3 px-2 py-1.5 rounded-lg cursor-pointer group transition-colors hover:bg-white/[0.045]",
        isActive && "bg-primary/8 border border-primary/12"
      )}
      {...ctxHandlers}
    >
      {/* Rank */}
      <div className="w-6 text-center flex-shrink-0">
        {isActive && isPlaying ? (
          <div className="flex items-end gap-[2px] justify-center">
            <div className="w-[2px] h-[8px] rounded-full bg-primary animate-bar-1" />
            <div className="w-[2px] h-[12px] rounded-full bg-primary animate-bar-2" />
            <div className="w-[2px] h-[6px] rounded-full bg-primary animate-bar-3" />
          </div>
        ) : (
          <>
            <span className="text-sm font-black tabular-nums group-hover:hidden" style={{ color: rankColor ?? "rgba(255,255,255,0.2)" }}>{index + 1}</span>
            <Play className="w-3 h-3 fill-current hidden group-hover:block mx-auto text-foreground/70" />
          </>
        )}
      </div>
      {/* Artwork */}
      <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 ring-1 ring-white/[0.06]">
        {track.artworkUrl
          ? <img src={track.artworkUrl} referrerPolicy="no-referrer" onError={handleArtworkError} data-artwork-seed={track.title} style={{ background: generateGradient(track.title) }} className="w-full h-full object-cover" />
          : <div className="w-full h-full" style={{ background: generateGradient(track.title) }} />
        }
      </div>
      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className={cn("text-[13px] font-semibold truncate leading-tight", isActive ? "text-primary" : "text-foreground")}>{track.title}</span>
          {badge === "hot" && index < 3 && <span className="text-[8px] font-black text-orange-400 bg-orange-400/12 border border-orange-400/20 px-1 py-0.5 rounded flex-shrink-0">HOT</span>}
          {badge === "new" && <span className="text-[8px] font-black text-violet-400 bg-violet-400/12 border border-violet-400/20 px-1 py-0.5 rounded flex-shrink-0">NEW</span>}
        </div>
        <div className="text-[11px] text-muted-foreground/55 truncate mt-0.5">
          {track.artistName}
          {showAlbum && track.albumTitle && <span className="text-muted-foreground/30"> · {track.albumTitle}</span>}
        </div>
      </div>
      {/* Actions */}
      <div className="flex items-center flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
        <button onClick={e => { e.stopPropagation(); addToQueue(track); }}
          className="p-1.5 rounded-lg text-muted-foreground/35 hover:text-primary hover:bg-primary/10 transition-all">
          <ListEnd className="w-3 h-3" />
        </button>
        <button onClick={e => { e.stopPropagation(); playNext(track); }}
          className="p-1.5 rounded-lg text-muted-foreground/35 hover:text-primary hover:bg-primary/10 transition-all">
          <SkipForward className="w-3 h-3" />
        </button>
        <ContextMenuButton track={{ kind: "yt" as const, meta: track, queue }} className="p-1.5 rounded-lg text-muted-foreground/35 hover:text-muted-foreground/70 transition-all" />
      </div>
      <div className="text-[10px] text-muted-foreground/28 font-mono flex-shrink-0 tabular-nums">{formatDuration(track.durationMs)}</div>
    </motion.div>
  );
}

// Library track row
function LibraryRow({ track, index, queue }: { track: Track; index: number; queue: Track[] }) {
  const { playTrack, currentTrack, isPlaying } = usePlayer();
  const isActive = currentTrack?.id === track.id;
  return (
    <motion.div
      initial={{ opacity: 0, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.03, duration: 0.22 }}
      whileHover={{ x: 3 }}
      onClick={() => playTrack(track, queue)}
      className={cn(
        "flex items-center gap-3 px-2 py-1.5 rounded-lg cursor-pointer group transition-colors hover:bg-white/[0.045]",
        isActive && "bg-primary/8 border border-primary/12"
      )}
    >
      <div className="w-6 text-center flex-shrink-0">
        {isActive && isPlaying ? (
          <div className="flex items-end gap-[2px] justify-center">
            <div className="w-[2px] h-[8px] rounded-full bg-primary animate-bar-1" />
            <div className="w-[2px] h-[12px] rounded-full bg-primary animate-bar-2" />
            <div className="w-[2px] h-[6px] rounded-full bg-primary animate-bar-3" />
          </div>
        ) : (
          <>
            <span className="text-xs font-bold text-muted-foreground/25 group-hover:hidden tabular-nums">{index + 1}</span>
            <Play className="w-3 h-3 fill-current hidden group-hover:block mx-auto text-foreground/70" />
          </>
        )}
      </div>
      <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 ring-1 ring-white/[0.06]">
        {track.artworkUrl
          ? <img src={track.artworkUrl} referrerPolicy="no-referrer" onError={handleArtworkError} data-artwork-seed={track.title} style={{ background: generateGradient(track.title) }} className="w-full h-full object-cover" />
          : <div className="w-full h-full" style={{ background: generateGradient(track.title) }} />
        }
      </div>
      <div className="flex-1 min-w-0">
        <div className={cn("text-[13px] font-semibold truncate leading-tight", isActive ? "text-primary" : "text-foreground")}>{track.title}</div>
        <div className="text-[11px] text-muted-foreground/55 truncate mt-0.5">{track.artistName}</div>
      </div>
      <div className="text-[10px] text-muted-foreground/28 font-mono tabular-nums">{formatDuration(track.durationMs)}</div>
    </motion.div>
  );
}

// Quick pick — compact 2-column grid
function QuickPickCard({ track, queue }: { track: YtTrackMeta; queue: YtTrackMeta[] }) {
  const { playYtTrack, addToQueue, currentTrack, isPlaying } = usePlayer();
  const isActive = (currentTrack as any)?._ytVideoId === track.videoId;
  const ctxHandlers = useContextMenuHandlers({ kind: "yt" as const, meta: track, queue });
  return (
    <motion.div
      whileHover={{ scale: 1.01 }}
      transition={{ duration: 0.12 }}
      onClick={() => playYtTrack(track, queue)}
      className={cn(
        "flex items-center gap-2.5 rounded-xl p-1.5 pr-2.5 cursor-pointer group transition-all border",
        isActive ? "bg-primary/10 border-primary/18" : "border-transparent hover:bg-white/[0.05] hover:border-white/[0.06]"
      )}
      {...ctxHandlers}
    >
      <div className="relative w-11 h-11 rounded-lg overflow-hidden flex-shrink-0">
        {track.artworkUrl
          ? <img src={track.artworkUrl} referrerPolicy="no-referrer" onError={handleArtworkError} data-artwork-seed={track.title} style={{ background: generateGradient(track.title) }} className="w-full h-full object-cover" />
          : <div className="w-full h-full" style={{ background: generateGradient(track.title) }} />
        }
        <div className={cn("absolute inset-0 bg-black/55 flex items-center justify-center transition-opacity", isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100")}>
          {isActive && isPlaying ? <Pause className="w-3.5 h-3.5 fill-white text-white" /> : <Play className="w-3.5 h-3.5 fill-white text-white ml-0.5" />}
        </div>
      </div>
      <div className="flex-1 min-w-0">
        <div className={cn("text-[12px] font-semibold truncate", isActive ? "text-primary" : "text-foreground")}>{track.title}</div>
        <div className="text-[10px] text-muted-foreground/50 truncate mt-0.5">{track.artistName}</div>
      </div>
      {isActive && isPlaying && (
        <div className="flex items-end gap-[2px] flex-shrink-0">
          <div className="w-[2px] h-[7px] rounded-full bg-primary animate-bar-1" />
          <div className="w-[2px] h-[10px] rounded-full bg-primary animate-bar-2" />
          <div className="w-[2px] h-[5px] rounded-full bg-primary animate-bar-3" />
        </div>
      )}
    </motion.div>
  );
}

// Atmospheric mood tile
function MoodTile({ mood }: { mood: Mood }) {
  const { playYtTrack } = usePlayer();
  const [loading, setLoading] = useState(false);
  const handleClick = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const results = await fetchYtSongs(mood.query);
      if (results.length > 0) {
        const shuffled = [...results].sort(() => Math.random() - 0.5);
        playYtTrack(shuffled[0], shuffled);
      }
    } catch {}
    setLoading(false);
  };
  return (
    <motion.button
      whileHover={{ scale: 1.04, y: -2 }}
      whileTap={{ scale: 0.96 }}
      onClick={handleClick}
      className="relative flex-shrink-0 rounded-2xl overflow-hidden shadow-lg border border-white/[0.07] group text-left focus:outline-none"
      style={{ background: mood.gradient, width: 148, height: 90 }}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-white/6 via-transparent to-black/50" />
      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-white/[0.04]" />
      <span className="absolute top-2.5 right-3 text-2xl drop-shadow-lg">{mood.emoji}</span>
      <div className="absolute bottom-0 left-0 right-0 p-3">
        <p className="text-[12px] font-black text-white leading-tight tracking-tight">{mood.label}</p>
        <p className="text-[9px] text-white/45 mt-0.5">{mood.sublabel}</p>
      </div>
      {loading && (
        <div className="absolute inset-0 bg-black/40 flex items-center justify-center rounded-2xl">
          <Loader2 className="w-4 h-4 text-white animate-spin" />
        </div>
      )}
    </motion.button>
  );
}

// Daily Mix card
function DailyMixCard({ mix, tracks }: {
  mix: { title: string; subtitle: string; icon: React.ElementType; gradient: string; query: string; color: string };
  tracks: YtTrackMeta[];
}) {
  const { playYtTrack } = usePlayer();
  const [loading, setLoading] = useState(false);
  const [ownTracks, setOwnTracks] = useState<YtTrackMeta[]>([]);
  const Icon = mix.icon;

  // Fetch tracks on mount so we always have artwork
  useEffect(() => {
    let alive = true;
    fetchYtSongs(mix.query, 4).then(t => { if (alive) setOwnTracks(t); }).catch(() => {});
    return () => { alive = false; };
  }, [mix.query]);

  const handlePlay = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const results = await fetchYtSongs(mix.query, 20);
      const pool = results.length > 0 ? results : tracks;
      if (pool.length > 0) {
        const shuffled = [...pool].sort(() => Math.random() - 0.5);
        playYtTrack(shuffled[0], shuffled);
      }
    } catch {}
    setLoading(false);
  };

  const allTracks = ownTracks.length > 0 ? ownTracks : tracks;
  const artworks = allTracks.filter(t => t.artworkUrl).slice(0, 4).map(t => t.artworkUrl!);

  return (
    <motion.div
      whileHover={{ scale: 1.03, y: -2 }}
      whileTap={{ scale: 0.97 }}
      transition={{ duration: 0.15 }}
      className="relative flex-shrink-0 w-56 rounded-2xl overflow-hidden cursor-pointer group border border-white/10 shadow-2xl backdrop-blur-2xl bg-white/[0.02]"
      style={{ height: 86 }}
      onClick={handlePlay}
    >
      {/* Rich gradient wash */}
      <div className="absolute inset-0 opacity-40 mix-blend-overlay group-hover:opacity-60 transition-opacity duration-500" style={{ background: mix.gradient }} />
      <div className="absolute inset-0 bg-gradient-to-r from-black/80 to-transparent pointer-events-none" />

      <div className="relative flex items-center gap-3.5 h-full px-4 z-10">
        {/* Collage or icon */}
        <div className="flex-shrink-0 relative">
          {artworks.length >= 1 ? (
            <div className="w-12 h-12 rounded-[10px] overflow-hidden grid grid-cols-2 gap-[1px] bg-black/50 flex-shrink-0 shadow-lg ring-1 ring-white/10 group-hover:ring-white/20 transition-all">
              {[0,1,2,3].map(i => artworks[i] ? <img key={i} src={artworks[i]} referrerPolicy="no-referrer" className="w-full h-full object-cover" /> : <div key={i} className="w-full h-full bg-white/10" />)}
            </div>
          ) : (
            <div className="w-12 h-12 rounded-[10px] flex items-center justify-center bg-black/30 backdrop-blur-sm border border-white/10 shadow-lg group-hover:border-white/20 transition-all">
              <Icon className="w-5 h-5 text-white/90" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 pr-1">
          <div className="text-[12px] font-black text-white leading-tight truncate">{mix.title}</div>
          <div className="text-[10px] text-white/55 mt-0.5 truncate">{mix.subtitle}</div>
        </div>

        {loading
          ? <Loader2 className="w-7 h-7 text-white/60 animate-spin flex-shrink-0" />
          : <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 group-hover:bg-white/30 transition-colors border border-white/20">
              <Play className="w-3 h-3 fill-white text-white ml-0.5" />
            </div>
        }
      </div>
    </motion.div>
  );
}

// Artist radio card
function ArtistRadioCard({ artistName, artworkUrl, tracks, isSuggested }: { artistName: string; artworkUrl?: string | null; tracks: YtTrackMeta[]; isSuggested?: boolean }) {
  const { playYtTrack } = usePlayer();
  return (
    <motion.div
      whileHover={{ y: -4, scale: 1.02 }}
      transition={{ duration: 0.16 }}
      className="relative flex-shrink-0 w-40 rounded-2xl overflow-hidden cursor-pointer group shadow-lg hover:shadow-2xl border border-white/[0.08] hover:border-white/20 transition-all"
      style={{ height: 165 }}
      onClick={() => tracks.length > 0 && playYtTrack(tracks[0], tracks)}
    >
      <div className="absolute inset-0">
        {artworkUrl ? <img src={artworkUrl} referrerPolicy="no-referrer" onError={handleArtworkError} data-artwork-seed={artistName} style={{ background: generateGradient(artistName) }} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-108" loading="eager" decoding="async" /> : <div className="w-full h-full" style={{ background: generateGradient(artistName) }} />}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/55 to-transparent" />
      </div>
      {isSuggested && (
        <div className="absolute top-2.5 right-2.5 z-10">
          <span className="px-2 py-0.5 rounded-full text-[8.5px] font-black uppercase tracking-wider bg-primary/25 text-primary border border-primary/35 backdrop-blur-md shadow-md">
            Suggested
          </span>
        </div>
      )}
      <div className="absolute inset-0 flex flex-col justify-end p-3.5">
        <div className="text-[9px] font-black uppercase tracking-[0.2em] text-primary/80 mb-0.5">Artist Radio</div>
        <div className="text-[13.5px] font-black text-white leading-tight tracking-tight truncate">{artistName}</div>
        <div className="text-[10px] text-white/50 mt-0.5 font-medium">{tracks.length} songs</div>
      </div>
      {!isSuggested && (
        <div className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-primary flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-xl">
          <Radio className="w-3.5 h-3.5 text-primary-foreground" />
        </div>
      )}
    </motion.div>
  );
}

// Quick access tile
function QuickTile({ label, sublabel, artworkUrl, gradient, href }: {
  label: string; sublabel?: string; artworkUrl?: string | null; gradient?: string; href: string;
}) {
  return (
    <Link href={href}>
      <motion.div
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.98 }}
        className="flex items-center gap-0 rounded-xl overflow-hidden cursor-pointer h-[46px] border border-white/[0.05] hover:border-white/10 transition-all"
        style={{ background: "rgba(255,255,255,0.035)" }}
      >
        <div className="w-[46px] h-[46px] flex-shrink-0 overflow-hidden">
          {artworkUrl ? <img src={artworkUrl} referrerPolicy="no-referrer" onError={handleArtworkError} data-artwork-seed={label} style={{ background: gradient ?? generateGradient(label) }} className="w-full h-full object-cover" /> : <div className="w-full h-full" style={{ background: gradient ?? generateGradient(label) }} />}
        </div>
        <div className="flex-1 min-w-0 px-3">
          <div className="text-[12px] font-bold text-foreground truncate">{label}</div>
          {sublabel && <div className="text-[10px] text-muted-foreground/45 truncate mt-0.5">{sublabel}</div>}
        </div>
      </motion.div>
    </Link>
  );
}

// Recently played circle
function RecentTile({ track, allTracks }: { track: YtTrackMeta; allTracks: YtTrackMeta[] }) {
  const { playYtTrack, currentTrack, isPlaying } = usePlayer();
  const isActive = (currentTrack as any)?._ytVideoId === track.videoId;

  return (
    <motion.div
      whileHover={{ scale: 1.03, y: -2 }}
      whileTap={{ scale: 0.97 }}
      onClick={() => playYtTrack(track, allTracks)}
      className={cn(
        "flex-shrink-0 relative w-48 rounded-2xl overflow-hidden cursor-pointer group flex items-center p-2.5 gap-3.5 transition-colors",
        isActive ? "bg-white/[0.08] border-white/20 shadow-[0_0_20px_rgba(255,255,255,0.05)]" : "bg-white/[0.02] hover:bg-white/[0.05] border-white/[0.05] hover:border-white/10",
        "border backdrop-blur-md"
      )}
    >
      <div className="relative w-12 h-12 flex-shrink-0 rounded-[10px] overflow-hidden shadow-md bg-black/20">
        {track.artworkUrl 
           ? <img src={track.artworkUrl} referrerPolicy="no-referrer" onError={handleArtworkError} data-artwork-seed={track.title} style={{ background: generateGradient(track.title) }} className="w-full h-full object-cover" /> 
           : <div className="w-full h-full" style={{ background: generateGradient(track.title) }} />
        }
        {isActive && isPlaying && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center backdrop-blur-[2px]">
            <div className="flex items-end gap-[2px]">
              <div className="w-[2px] h-[6px] rounded-full bg-primary animate-bar-1" />
              <div className="w-[2px] h-[9px] rounded-full bg-primary animate-bar-2" />
              <div className="w-[2px] h-[5px] rounded-full bg-primary animate-bar-3" />
            </div>
          </div>
        )}
      </div>
      <div className="flex flex-col min-w-0 pr-1">
        <p className="text-[12px] font-bold text-white truncate w-full">{track.title}</p>
        {track.artistName && (
          <p className="text-[10px] text-muted-foreground/60 truncate w-full">{track.artistName}</p>
        )}
      </div>
    </motion.div>
  );
}

// Genre filter pill
function GenrePill({ genre, onClick }: { genre: Genre; onClick: () => void }) {
  const [loading, setLoading] = useState(false);
  const handleClick = async () => {
    if (loading) return;
    setLoading(true);
    onClick();
    setTimeout(() => setLoading(false), 2000);
  };
  return (
    <motion.button
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.96 }}
      onClick={handleClick}
      className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all hover:border-white/20"
      style={{ background: "rgba(255,255,255,0.04)", borderColor: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.7)" }}
    >
      {loading ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <span>{genre.emoji}</span>}
      {genre.label}
    </motion.button>
  );
}

// Big discover section block
// ── Compact Row (dense layout for discover sections) ──────────────────────
function CompactRow({ track, index, queue }: { track: YtTrackMeta; index: number; queue: YtTrackMeta[] }) {
  const { playYtTrack, currentTrack, isPlaying } = usePlayer();
  const isActive = (currentTrack as any)?._ytVideoId === track.videoId;
  return (
    <motion.div
      onClick={() => playYtTrack(track, queue)}
      className={cn(
        "flex items-center gap-3 px-2 py-1.5 rounded-lg cursor-pointer transition-colors hover:bg-white/[0.04]",
        isActive && "bg-primary/6"
      )}
    >
      <div className="w-5 text-center flex-shrink-0">
        {isActive && isPlaying ? (
          <div className="flex items-end gap-[2px] justify-center py-0.5">
            <div className="w-[2px] h-[7px] rounded-full bg-primary animate-bar-1" />
            <div className="w-[2px] h-[10px] rounded-full bg-primary animate-bar-2" />
            <div className="w-[2px] h-[5px] rounded-full bg-primary animate-bar-3" />
          </div>
        ) : (
          <span className="text-[10px] font-bold tabular-nums text-white/[0.15]">{index + 1}</span>
        )}
      </div>
      <div className="w-9 h-9 rounded-md overflow-hidden flex-shrink-0 ring-1 ring-white/[0.05]">
        {track.artworkUrl
          ? <img src={track.artworkUrl} referrerPolicy="no-referrer" onError={handleArtworkError} data-artwork-seed={track.title} style={{ background: generateGradient(track.title) }} className="w-full h-full object-cover" />
          : <div className="w-full h-full" style={{ background: generateGradient(track.title) }} />
        }
      </div>
      <div className="flex-1 min-w-0">
        <span className={cn("text-[12px] font-semibold truncate block leading-tight", isActive ? "text-primary" : "text-foreground/85")}>{track.title}</span>
        <span className="text-[10px] text-muted-foreground/50 truncate block mt-0.5">{track.artistName}</span>
      </div>
      <span className="text-[9px] text-muted-foreground/25 font-mono flex-shrink-0 tabular-nums">{formatDuration(track.durationMs)}</span>
    </motion.div>
  );
}

const staggerItem = {
  hidden: { opacity: 0, y: 8 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { duration: 0.2, delay: Math.min(i * 0.03, 0.15), ease: "easeOut" as const },
  }),
};

function DiscoverBlock({ section }: { section: DiscoverSection }) {
  const { playYtTrack, currentTrack, isPlaying } = usePlayer();
  const IconMap: Record<string, React.ElementType> = {
    radio: Radio, trending: TrendingUp, sparkles: Sparkles, music: Music2,
    zap: Zap, fire: Flame, star: Star,
  };
  const Icon = IconMap[section.icon] ?? Sparkles;
  const accentMap: Record<string, string> = {
    radio: "text-orange-400", trending: "text-rose-400", sparkles: "text-violet-400",
    music: "text-sky-400", zap: "text-amber-400", fire: "text-orange-500", star: "text-yellow-400",
  };
  const accent = section.accentColor ?? accentMap[section.icon] ?? "text-primary";

  const isPlayingFromSection = section.tracks.some(t => (currentTrack as any)?._ytVideoId === t.videoId);
  const totalMinutes = Math.round(section.tracks.reduce((sum, t) => sum + (t.durationMs ?? 0), 0) / 60000);
  const metaLabel = `${section.tracks.length} tracks${totalMinutes > 0 ? ` · ${totalMinutes} min` : ""}`;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <SectionHeader
        title={section.title}
        subtitle={section.subtitle ? `${section.subtitle} · ${metaLabel}` : metaLabel}
        icon={Icon}
        accent={accent}
        action={
          <button onClick={() => section.tracks.length > 0 && playYtTrack(section.tracks[0], section.tracks)}
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all border",
              isPlayingFromSection
                ? "bg-primary/10 text-primary border-primary/20 shadow-[0_0_12px_hsl(35 92% 52% / 0.15)]"
                : "bg-white/[0.05] hover:bg-white/[0.09] text-muted-foreground hover:text-foreground border-white/[0.07]"
            )}>
            {isPlayingFromSection && isPlaying ? (
              <><span className="relative flex h-2 w-2"><span className="animate-ping absolute inset-0 rounded-full bg-primary opacity-75" /><span className="relative rounded-full h-2 w-2 bg-primary" /></span> Playing</>
            ) : (
              <><Play className="w-2.5 h-2.5 fill-current" /> Play</>
            )}
          </button>
        }
      />
      {section.layout === "carousel" && (
        <Carousel>{section.tracks.map((t, i) => (
          <motion.div key={t.videoId} custom={i} initial="hidden" animate="visible" variants={staggerItem}>
            <SongTile track={t} queue={section.tracks} />
          </motion.div>
        ))}</Carousel>
      )}
      {section.layout === "compact" && (
        <div className="space-y-0.5">
          {section.tracks.slice(0, 10).map((t, i) => (
            <motion.div key={t.videoId} custom={i} initial="hidden" animate="visible" variants={staggerItem}>
              <CompactRow track={t} index={i} queue={section.tracks} />
            </motion.div>
          ))}
        </div>
      )}
      {section.layout === "list" && (
        <div>{section.tracks.slice(0, 7).map((t, i) => (
          <motion.div key={t.videoId} custom={i} initial="hidden" animate="visible" variants={staggerItem}>
            <ChartRow key={t.videoId} track={t} index={i} queue={section.tracks} showAlbum />
          </motion.div>
        ))}</div>
      )}
      {section.layout === "biglist" && (
        <div>{section.tracks.slice(0, 8).map((t, i) => (
          <motion.div key={t.videoId} custom={i} initial="hidden" animate="visible" variants={staggerItem}>
            <ChartRow key={t.videoId} track={t} index={i} queue={section.tracks} badge="hot" />
          </motion.div>
        ))}</div>
      )}
      {section.layout === "grid" && (
        <div className="grid grid-cols-2 gap-1.5">
          {section.tracks.slice(0, 8).map((t, i) => (
            <motion.div key={t.videoId} custom={i} initial="hidden" animate="visible" variants={staggerItem}>
              <QuickPickCard key={t.videoId} track={t} queue={section.tracks} />
            </motion.div>
          ))}
        </div>
      )}
    </motion.section>
  );
}

// ── New Release Card (album-art-forward horizontal card) ──────────────────────
function NewReleaseCard({ track, queue }: { track: YtTrackMeta; queue: YtTrackMeta[] }) {
  const { playYtTrack, currentTrack, isPlaying } = usePlayer();
  const isActive = (currentTrack as any)?._ytVideoId === track.videoId;
  return (
    <motion.div
      whileHover={{ scale: 1.02, y: -2 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => playYtTrack(track, queue)}
      className={cn(
        "flex-shrink-0 relative w-72 rounded-2xl overflow-hidden cursor-pointer group border shadow-lg hover:shadow-2xl transition-all",
        isActive ? "border-primary/30 bg-primary/5" : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.12]"
      )}
      style={{ height: 96 }}
    >
      {/* Ambient glow from artwork */}
      {track.artworkUrl && (
        <div className="absolute -left-4 top-0 bottom-0 w-28 blur-2xl opacity-30">
          <img src={track.artworkUrl} referrerPolicy="no-referrer" onError={handleArtworkError} data-artwork-seed={track.title} className="w-full h-full object-cover" />
        </div>
      )}
      <div className="relative flex items-center h-full gap-3">
        {/* Big artwork */}
        <div className="relative w-24 h-full flex-shrink-0 overflow-hidden">
          {track.artworkUrl
            ? <img src={track.artworkUrl} referrerPolicy="no-referrer" onError={handleArtworkError} data-artwork-seed={track.title} style={{ background: generateGradient(track.title) }} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
            : <div className="w-full h-full" style={{ background: generateGradient(track.title) }} />
          }
          <div className={cn("absolute inset-0 bg-black/50 flex items-center justify-center transition-opacity", isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100")}>
            {isActive && isPlaying ? <Pause className="w-5 h-5 fill-white text-white" /> : <Play className="w-5 h-5 fill-white text-white ml-0.5" />}
          </div>
        </div>
        {/* Info */}
        <div className="flex-1 min-w-0 pr-3 py-3">
          <span className="text-[8px] font-black uppercase tracking-[0.18em] text-violet-400/80 mb-1 block">New Release</span>
          <p className={cn("text-[13px] font-bold truncate leading-tight", isActive ? "text-primary" : "text-white")}>{track.title}</p>
          <p className="text-[11px] text-white/50 truncate mt-1">{track.artistName}</p>
          {track.albumTitle && <p className="text-[9px] text-white/25 truncate mt-0.5">{track.albumTitle}</p>}
        </div>
      </div>
      {isActive && isPlaying && (
        <div className="absolute top-2 right-2 flex items-end gap-[2px]">
          <div className="w-[2px] h-[6px] rounded-full bg-primary animate-bar-1" />
          <div className="w-[2px] h-[9px] rounded-full bg-primary animate-bar-2" />
          <div className="w-[2px] h-[5px] rounded-full bg-primary animate-bar-3" />
        </div>
      )}
    </motion.div>
  );
}

// ── Smooth Section Divider ────────────────────────────────────────────────────
function SectionDivider({ label, icon: Icon }: { label?: string; icon?: React.ElementType }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <div className="flex-1 h-px bg-gradient-to-r from-transparent via-white/[0.08] to-transparent" />
      {label && (
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[0.06]" style={{ background: "rgba(255,255,255,0.02)" }}>
          {Icon && <Icon className="w-2.5 h-2.5 text-primary/50" />}
          <span className="text-[8px] font-black uppercase tracking-[0.25em] text-muted-foreground/30">{label}</span>
        </div>
      )}
      <div className="flex-1 h-px bg-gradient-to-r from-transparent via-white/[0.08] to-transparent" />
    </div>
  );
}

// ── "Made For You" Personalized Banner ────────────────────────────────────────
function MadeForYouBanner({ artists, onPlay }: { artists: string[]; onPlay: () => void }) {
  if (artists.length === 0) return null;
  const artistText = artists.length === 1
    ? artists[0]
    : artists.length === 2
      ? `${artists[0]} & ${artists[1]}`
      : `${artists.slice(0, 2).join(", ")} & more`;
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.08 }}
      className="relative rounded-2xl overflow-hidden border border-white/[0.08] cursor-pointer group"
      style={{ background: "linear-gradient(135deg, rgba(255,255,255,0.03) 0%, hsl(35 92% 52% / 0.08) 50%, rgba(255,255,255,0.02) 100%)" }}
      onClick={onPlay}
    >
      <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      <div className="relative px-5 py-4 flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-primary/15 border border-primary/20 flex items-center justify-center flex-shrink-0 shadow-[0_0_20px_hsl(35 92% 52% / 0.15)]">
          <Sparkles className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-primary/70 mb-0.5">Made For You</p>
          <p className="text-[13px] font-bold text-white/90 leading-snug">Based on your love for <span className="text-primary">{artistText}</span></p>
          <p className="text-[10px] text-white/40 mt-0.5">A personal mix crafted just for you</p>
        </div>
        <motion.div
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          className="w-11 h-11 rounded-full bg-primary flex items-center justify-center flex-shrink-0 shadow-[0_0_24px_hsl(35 92% 52% / 0.4)] border border-white/10"
        >
          <Play className="w-4.5 h-4.5 fill-current text-primary-foreground ml-0.5" />
        </motion.div>
      </div>
    </motion.div>
  );
}

// ── Listening Stats Card ──────────────────────────────────────────────────────
function ListeningStatsCard({ recentCount, topArtist, likedCount }: { recentCount: number; topArtist: string | null; likedCount: number }) {
  if (recentCount === 0 && likedCount === 0) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="rounded-2xl border border-white/[0.06] overflow-hidden"
      style={{ background: "rgba(255,255,255,0.015)" }}
    >
      <div className="px-4 py-3 flex items-center gap-2 border-b border-white/[0.04]">
        <BarChart3 className="w-3.5 h-3.5 text-primary/70" />
        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40">Your Stats</span>
      </div>
      <div className="grid grid-cols-3 divide-x divide-white/[0.04]">
        <div className="px-4 py-3.5 text-center">
          <p className="text-[22px] font-black text-primary tabular-nums">{recentCount}</p>
          <p className="text-[9px] text-white/35 font-bold uppercase tracking-wider mt-0.5">Songs Played</p>
        </div>
        <div className="px-4 py-3.5 text-center">
          <p className="text-[22px] font-black text-white tabular-nums">{likedCount}</p>
          <p className="text-[9px] text-white/35 font-bold uppercase tracking-wider mt-0.5">Liked Songs</p>
        </div>
        <div className="px-4 py-3.5 text-center overflow-hidden">
          {topArtist ? (
            <>
              <p className="text-[13px] font-black text-white truncate">{topArtist}</p>
              <p className="text-[9px] text-white/35 font-bold uppercase tracking-wider mt-1">Top Artist</p>
            </>
          ) : (
            <>
              <p className="text-[22px] font-black text-white/20">—</p>
              <p className="text-[9px] text-white/35 font-bold uppercase tracking-wider mt-0.5">Top Artist</p>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}

// ── Artist Spotlight Card (cinematic) ─────────────────────────────────────────
function ArtistSpotlightCard({ artistName, artworkUrl, tracks, onPlay }: {
  artistName: string; artworkUrl: string | null; tracks: YtTrackMeta[]; onPlay: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      viewport={{ once: true, margin: "-30px" }}
      transition={{ duration: 0.5 }}
      className="relative rounded-3xl overflow-hidden cursor-pointer group shadow-2xl"
      style={{ height: 200 }}
      onClick={onPlay}
    >
      {/* Background */}
      <div className="absolute inset-0">
        {artworkUrl
          ? <img src={artworkUrl} referrerPolicy="no-referrer" onError={handleArtworkError} data-artwork-seed={artistName} style={{ background: generateGradient(artistName) }} className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110 brightness-[0.4]" />
          : <div className="w-full h-full" style={{ background: generateGradient(artistName) }} />
        }
      </div>
      <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />

      {/* Content */}
      <div className="absolute inset-0 flex flex-col justify-end p-5 sm:p-6">
        <div className="flex items-center gap-1.5 mb-2">
          <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
          <span className="text-[9px] font-black uppercase tracking-[0.2em] text-yellow-400/80">Artist Spotlight</span>
        </div>
        <h3 className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-none mb-1 truncate">{artistName}</h3>
        <p className="text-[11px] text-white/50 mb-3">{tracks.length} tracks · Dive into their best</p>
        <div className="flex items-center gap-2">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={e => { e.stopPropagation(); onPlay(); }}
            className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-foreground font-bold text-[11px] shadow-[0_0_20px_hsl(35 92% 52% / 0.4)] hover:bg-primary/90 transition-all border border-white/10"
          >
            <Play className="w-3 h-3 fill-current" /> Play Mix
          </motion.button>
          <button
            onClick={e => { e.stopPropagation(); }}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-[11px] font-bold text-white/70 transition-colors border border-white/10"
          >
            <Radio className="w-3 h-3" /> Radio
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// ── Continue Listening Bar ────────────────────────────────────────────────────
function ContinueListeningBar({ track, onResume }: { track: YtTrackMeta; onResume: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      onClick={onResume}
      className="relative rounded-2xl overflow-hidden cursor-pointer group border border-white/[0.08] hover:border-white/[0.14] transition-all"
      style={{ background: "rgba(255,255,255,0.025)" }}
    >
      {/* Subtle ambient glow */}
      {track.artworkUrl && (
        <div className="absolute right-0 top-0 bottom-0 w-40 blur-3xl opacity-15">
          <img src={track.artworkUrl} referrerPolicy="no-referrer" onError={handleArtworkError} data-artwork-seed={track.title} className="w-full h-full object-cover" />
        </div>
      )}
      <div className="relative flex items-center gap-3.5 px-3.5 py-3">
        <div className="relative w-12 h-12 rounded-xl overflow-hidden flex-shrink-0 ring-1 ring-white/10 shadow-lg">
          {track.artworkUrl
            ? <img src={track.artworkUrl} referrerPolicy="no-referrer" onError={handleArtworkError} data-artwork-seed={track.title} style={{ background: generateGradient(track.title) }} className="w-full h-full object-cover" />
            : <div className="w-full h-full" style={{ background: generateGradient(track.title) }} />
          }
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[9px] font-black uppercase tracking-[0.18em] text-primary/70 mb-0.5">Continue Listening</p>
          <p className="text-[13px] font-bold text-white truncate">{track.title}</p>
          <p className="text-[10px] text-white/40 truncate">{track.artistName}</p>
        </div>
        <motion.div
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          className="w-10 h-10 rounded-full bg-primary flex items-center justify-center flex-shrink-0 shadow-[0_0_18px_hsl(35 92% 52% / 0.35)] border border-white/10"
        >
          <Play className="w-4 h-4 fill-current text-primary-foreground ml-0.5" />
        </motion.div>
      </div>
    </motion.div>
  );
}

// ── Trending Ticker (marquee of trending tracks) ──────────────────────────────
function TrendingTicker({ tracks }: { tracks: YtTrackMeta[] }) {
  if (tracks.length < 3) return null;
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5, delay: 0.3 }}
      className="relative -mx-4 px-4 sm:mx-0 sm:px-0 overflow-hidden py-2"
    >
      <div className="flex items-center gap-2 mb-2 px-1">
        <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
        <span className="text-[9px] font-black uppercase tracking-[0.2em] text-white/35">Trending Now</span>
      </div>
      <div className="flex overflow-hidden">
        <motion.div
          className="flex shrink-0 gap-6"
          animate={{ x: ["0%", "-50%"] }}
          transition={{ duration: tracks.length * 4, ease: "linear", repeat: Infinity }}
        >
          {[...tracks, ...tracks].map((t, i) => (
            <div key={`ticker-${t.videoId}-${i}`} className="flex items-center gap-2 flex-shrink-0">
              <span className="text-[11px] font-bold text-white/60 truncate max-w-[180px]">{t.title}</span>
              <span className="text-[10px] text-white/25">—</span>
              <span className="text-[10px] text-white/35 truncate max-w-[120px]">{t.artistName}</span>
              <span className="text-white/10 mx-2">•</span>
            </div>
          ))}
        </motion.div>
      </div>
    </motion.div>
  );
}

function LoadMoreSentinel({ onVisible }: { onVisible: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => { if (e?.isIntersecting) onVisible(); }, { rootMargin: "1500px" });
    obs.observe(el);
    return () => obs.disconnect();
  }, [onVisible]);
  return <div ref={ref} className="h-1" />;
}

// ─────────────────────────────────────────────────────────────────────────────
// Genre quick-play data
// ─────────────────────────────────────────────────────────────────────────────
function getGenrePills(languages: string[]): Genre[] {
  const lang = languages[0] || "";
  const langQ = lang ? `${lang} ` : "";
  return [
    { label: "Hype", emoji: "🔥", query: `${langQ}hype bangers 2025`, color: "#f97316" },
    { label: "Sad", emoji: "💔", query: `${langQ}sad songs heartbreak 2025`, color: "#818cf8" },
    { label: "Chill", emoji: "😌", query: `${langQ}chill relax mellow songs`, color: "#38bdf8" },
    { label: "Romance", emoji: "❤️", query: `${langQ}romantic love songs 2025`, color: "#f43f5e" },
    { label: "Gym", emoji: "💪", query: `${langQ}gym workout motivation songs`, color: "#f59e0b" },
    { label: "Hip-Hop", emoji: "🎤", query: "hip hop rap hits 2025", color: "#a3a3a3" },
    { label: "Lofi", emoji: "🎧", query: `${langQ}lofi beats study chill`, color: "#7c3aed" },
    { label: "Party", emoji: "🎉", query: `${langQ}party dance songs 2025`, color: "#ec4899" },
    { label: "Spiritual", emoji: "🙏", query: `${langQ}devotional spiritual songs`, color: "#d97706" },
    { label: "Indie", emoji: "🎸", query: "indie alternative songs 2025", color: "#4ade80" },
  ];
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────
export default function Home() {
  const prefs = getPrefs();
  const userArtists = prefs?.artists ?? [];
  const userLanguages = prefs?.languages ?? [];
  const userName = prefs?.name ?? "";
  const avatarUrl = usGetRaw("vynyl-avatar");

  const homeCacheKey = `vynyl_home_feed_${userLanguages.join(",")}_${userArtists.join(",")}_${activeMood?.label ?? ""}`;
  const getCachedHome = (key: string): { ts: number; data: HomeFeed } | null => {
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed?.data && (parsed.data.trending?.length > 0 || parsed.data.topCharts?.length > 0)) {
        return parsed;
      }
    } catch {}
    return null;
  };

  const [feed, setFeed] = useState<HomeFeed | null>(() => getCachedHome(homeCacheKey)?.data ?? null);
  const [feedLoading, setFeedLoading] = useState<boolean>(() => !getCachedHome(homeCacheKey));
  const [activeMood, setActiveMood] = useState<Mood | null>(null);
  const [discoverSections, setDiscoverSections] = useState<DiscoverSection[]>([]);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [canLoadMore, setCanLoadMore] = useState(true);
  const seenVideoIds = useRef<Set<string>>(new Set());
  const discoverRoundRef = useRef(0);

  

  // ── Personalized daily feed state ──────────────────────────────────────────
  type PersonalizedFeed = {
    forYou: YtTrackMeta[];
    newReleases: YtTrackMeta[];
    trendingForYou: YtTrackMeta[];
    rediscover: YtTrackMeta[];
    rising: YtTrackMeta[];
    moodMix: YtTrackMeta[];
  };
  const [personalizedFeed, setPersonalizedFeed] = useState<PersonalizedFeed | null>(null);
  const [personalizedLoading, setPersonalizedLoading] = useState(true);

  const { playYtTrack, playTrack, currentTrack, isPlaying, recentlyPlayed, likedYtTracks } = usePlayer();

  // ── User library data (playlists, saved albums) ─────────────────────────────
  const { data: userPlaylists } = useListPlaylists();
  const { data: savedAlbums } = useGetSavedAlbums();

  // Get liked YT track metadata from localStorage
  type LikedYtMeta = { videoId: string; title: string; artistName: string; artworkUrl?: string | null; durationMs?: number };
  const likedYtList = useMemo<LikedYtMeta[]>(() => {
    try {
      const allMeta = JSON.parse(usGetRaw(LIKED_YT_META_KEY) || "{}") as Record<string, LikedYtMeta>;
      return [...likedYtTracks].map(id => allMeta[id]).filter(Boolean).reverse();
    } catch { return []; }
  }, [likedYtTracks]);
  const [showAllLiked, setShowAllLiked] = useState(false);

  // Load home feed — instant from sessionStorage cache, background refresh if stale
  useEffect(() => {
    const cached = getCachedHome(homeCacheKey);
    if (cached) {
      setFeed(cached.data);
      setFeedLoading(false);
      // If cached within last 5 minutes, skip redundant network fetch
      if (Date.now() - cached.ts < 5 * 60 * 1000) {
        if (cached.data.featured) seenVideoIds.current.add(cached.data.featured.videoId);
        cached.data.trending?.forEach((t: YtTrackMeta) => seenVideoIds.current.add(t.videoId));
        cached.data.topCharts?.forEach((t: YtTrackMeta) => seenVideoIds.current.add(t.videoId));
        cached.data.newReleases?.forEach((t: YtTrackMeta) => seenVideoIds.current.add(t.videoId));
        return;
      }
    } else {
      setFeedLoading(true);
    }

    const params = new URLSearchParams();
    if (userArtists.length > 0) params.set("artists", userArtists.join(","));
    if (userLanguages.length > 0) params.set("languages", userLanguages.join(","));
    if (activeMood) params.set("mood", activeMood.label);
    const url = `/api/ytmusic/home?${params}`;
    fetch(url)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data && !(data as any).error) {
          setFeed(data);
          if (data.trending?.length > 0 || data.topCharts?.length > 0) {
            try { sessionStorage.setItem(homeCacheKey, JSON.stringify({ ts: Date.now(), data })); } catch {}
          }
          if (data.featured) seenVideoIds.current.add(data.featured.videoId);
          data.trending?.forEach((t: YtTrackMeta) => seenVideoIds.current.add(t.videoId));
          data.topCharts?.forEach((t: YtTrackMeta) => seenVideoIds.current.add(t.videoId));
          data.newReleases?.forEach((t: YtTrackMeta) => seenVideoIds.current.add(t.videoId));
          Object.values(data.genreMixes ?? {}).forEach((arr: YtTrackMeta[]) => arr.forEach(t => seenVideoIds.current.add(t.videoId)));
          if (data.rising && data.rising.length >= 4) prefetchedRef.current.push(data.rising);
          if (data.rediscover && data.rediscover.length >= 4) prefetchedRef.current.push(data.rediscover);
        }
      })
      .catch(() => {})
      .finally(() => setFeedLoading(false));
  }, [userArtists.join(","), userLanguages.join(","), activeMood]);

  // ── Fetch personalized feed ──────────────────────────────────────────
  useEffect(() => {
    const playHistory: { ts: number; artist?: string }[] = (() => {
      try { return JSON.parse(usGetRaw("vynyl_play_history") || "[]"); } catch { return []; }
    })();
    const artistCounts = new Map<string, number>();
    for (const entry of playHistory) {
      if (entry.artist) {
        artistCounts.set(entry.artist, (artistCounts.get(entry.artist) || 0) + 1);
      }
    }
    for (const meta of likedYtList) {
      if (meta.artistName) {
        artistCounts.set(meta.artistName, (artistCounts.get(meta.artistName) || 0) + 10);
      }
    }
    for (const name of userArtists) {
      artistCounts.set(name, (artistCounts.get(name) || 0) + 20);
    }
    const topArtists = [...artistCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, playCount]) => ({ name, playCount }));

    const likedArtistNames = [...new Set(likedYtList.map(t => t.artistName).filter(Boolean))];

    const hour = new Date().getHours();
    const timeOfDay: "morning" | "afternoon" | "evening" | "night" =
      hour < 12 ? "morning" : hour < 17 ? "afternoon" : hour < 21 ? "evening" : "night";

    const exclude = recentlyPlayed
      .map(t => (t as any)._ytVideoId as string)
      .filter(Boolean)
      .slice(0, 30);

    setPersonalizedLoading(true);
    fetch("/api/ytmusic/personalized-feed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topArtists,
        likedArtists: likedArtistNames,
        languages: userLanguages,
        exclude,
        timeOfDay,
      }),
    })
      .then(r => r.ok ? r.json() : null)
      .then((data: PersonalizedFeed | null) => {
        if (data) {
          setPersonalizedFeed(data);
          Object.values(data).forEach((arr: any) => {
            if (Array.isArray(arr)) arr.forEach((t: YtTrackMeta) => seenVideoIds.current.add(t.videoId));
          });
        }
      })
      .catch(() => {})
      .finally(() => setPersonalizedLoading(false));
  }, [userLanguages.join(",")]);

  // Seed artists: user prefs → liked YT artists → recently played artists → search history
  const seedArtistsPool = useMemo(() => {
    const pools: string[][] = [];
    if (userArtists.length > 0) pools.push(userArtists);
    const likedArtists = [...new Set(likedYtList.map(t => t.artistName).filter(Boolean))];
    if (likedArtists.length > 0) pools.push(likedArtists);
    const recentArtists = [...new Set(recentlyPlayed.map(t => t.artistName).filter(Boolean))];
    if (recentArtists.length > 0) pools.push(recentArtists);
    const all = pools.flat();
    return [...new Set(all)].slice(0, 10) as string[];
  }, [userArtists, likedYtList, recentlyPlayed]);

  // Pre-fetched buffer: results ready to display instantly
  const prefetchedRef = useRef<YtTrackMeta[][]>([]);
  const isFetchingRef = useRef(false);
  const artistCycleRef = useRef(0);

  // Fetch discover batch — cycles through artists, mixes tracks for themed sections
  const fetchDiscoverBatch = useCallback(async (seedArtist?: string): Promise<YtTrackMeta[]> => {
    // Determine which artist to seed this batch with
    const artist = seedArtist
      ?? currentTrack?.artistName
      ?? (seedArtistsPool.length > 0
        ? seedArtistsPool[artistCycleRef.current++ % seedArtistsPool.length]
        : "");

    // Strategy 1: If we have a currently playing track, use radio endpoint
    const ytVideoId = (currentTrack as any)?._ytVideoId;
    if (ytVideoId && !seedArtist) {
      try {
        const exclude = Array.from(seenVideoIds.current).join(",");
        const params = new URLSearchParams({ videoId: ytVideoId, exclude, limit: "20" });
        const r = await fetch(`/api/ytmusic/radio?${params}`);
        if (r.ok) {
          const tracks: YtTrackMeta[] = await r.json();
          const fresh = tracks.filter(t => !seenVideoIds.current.has(t.videoId));
          if (fresh.length >= 4) return fresh;
        }
      } catch {}
    }

    // Strategy 2: Fetch from the discover endpoint for this artist
    try {
      const exclude = Array.from(seenVideoIds.current).slice(-50).join(",");
      const params = new URLSearchParams({ seed: artist, languages: userLanguages.join(","), exclude, limit: "20" });
      const r = await fetch(`/api/ytmusic/discover?${params}`);
      if (r.ok) {
        const tracks: YtTrackMeta[] = await r.json();
        const fresh = tracks.filter(t => !seenVideoIds.current.has(t.videoId));
        if (fresh.length >= 4) return fresh;
      }
    } catch {}

    // Strategy 3: If not enough tracks from one artist, mix from 2 more
    if (seedArtistsPool.length > 1) {
      try {
        const exclude = Array.from(seenVideoIds.current).slice(-50).join(",");
        const extra = seedArtistsPool.filter(a => a !== artist).slice(0, 2);
        const results = await Promise.all(extra.map(a =>
          fetch(`/api/ytmusic/discover?seed=${encodeURIComponent(a)}&languages=${userLanguages.join(",")}&exclude=${exclude}&limit=10`)
            .then(r => r.ok ? r.json() : [])
            .catch(() => [])
        ));
        const mixed = results.flat().filter((t: YtTrackMeta) => !seenVideoIds.current.has(t.videoId));
        if (mixed.length >= 4) return mixed;
      } catch {}
    }

    return [];
  }, [currentTrack, seedArtistsPool, userLanguages]);

  // Pre-fetch a batch in the background
  const prefetchNext = useCallback(async () => {
    if (isFetchingRef.current || !canLoadMore) return;
    isFetchingRef.current = true;
    try {
      const tracks = await fetchDiscoverBatch();
      if (tracks.length >= 4) {
        prefetchedRef.current.push(tracks);
      }
    } catch {}
    isFetchingRef.current = false;
  }, [fetchDiscoverBatch, canLoadMore]);

  // Fetch discover — use pre-fetched buffer if available (instant!), otherwise fetch fresh
  const fetchMoreDiscover = useCallback(async (seedArtist?: string) => {
    if (isLoadingMore) return;
    setIsLoadingMore(true);
    discoverRoundRef.current++;
    const round = discoverRoundRef.current;
    try {
      let fresh: YtTrackMeta[];

      // Check pre-fetched buffer first (INSTANT — no network wait!)
      if (prefetchedRef.current.length > 0) {
        fresh = prefetchedRef.current.shift()!;
        // Re-filter in case some IDs were added to seen since pre-fetch
        fresh = fresh.filter(t => !seenVideoIds.current.has(t.videoId));
      } else {
        // No pre-fetched data — fetch now
        fresh = await fetchDiscoverBatch(seedArtist);
      }

      fresh.forEach(t => seenVideoIds.current.add(t.videoId));
      if (fresh.length < 4) { setCanLoadMore(false); return; }
      if (round !== discoverRoundRef.current) return;

      const artist = seedArtist
        ?? currentTrack?.artistName
        ?? (seedArtistsPool.length > 0 ? seedArtistsPool[Math.floor(Math.random() * seedArtistsPool.length)] : "");

      const idx = discoverSections.length;
      const layouts: DiscoverSection["layout"][] = ["carousel", "grid", "compact", "list", "biglist", "carousel", "compact", "grid", "list"];

      // Determine the dominant artist in this batch for accurate labeling
      const artistCounts = new Map<string, number>();
      fresh.forEach(t => { if (t.artistName) artistCounts.set(t.artistName, (artistCounts.get(t.artistName) || 0) + 1); });
      const dominantArtist = [...artistCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? artist;
      const isMixed = artistCounts.size > 1;

      const themedTitles = [
        { title: `${dominantArtist} Radio`, subtitle: "You'll love these", icon: "radio" as const },
        { title: "Quick Picks", subtitle: "Jump straight in", icon: "zap" as const },
        { title: "Hot Right Now", subtitle: "Everyone's listening to this", icon: "fire" as const, accent: "text-orange-400" },
        { title: "Hidden Gems", subtitle: "Underrated tracks worth your time", icon: "star" as const, accent: "text-yellow-400" },
        { title: "Chart Climbers", subtitle: "Rising fast this week", icon: "trending" as const, accent: "text-rose-400" },
        { title: "Chill Session", subtitle: "Lower the tempo", icon: "music" as const, accent: "text-sky-400" },
        { title: "Fans Also Liked", subtitle: "Listeners like you love these", icon: "sparkles" as const },
        { title: "Keep the Vibe", subtitle: "Don't stop now", icon: "zap" as const },
      ];

      // Pick a themed title (cycle through), or artist-specific if single artist
      let sd;
      if (isMixed) {
        sd = themedTitles[idx % themedTitles.length];
      } else {
        // Single artist — use artist-specific title
        sd = idx % 3 === 0
          ? { title: `Best of ${dominantArtist}`, subtitle: "Explore more", icon: "music" as const }
          : idx % 3 === 1
            ? { title: `More like ${dominantArtist}`, subtitle: "Based on your taste", icon: "sparkles" as const }
            : { title: `${dominantArtist} Radio`, subtitle: "You'll love these", icon: "radio" as const };
      }

      setDiscoverSections(prev => [...prev, {
        id: `discover-${Date.now()}`,
        title: sd.title,
        subtitle: sd.subtitle,
        icon: sd.icon,
        accentColor: (sd as any).accent,
        tracks: fresh,
        layout: layouts[idx % layouts.length],
      }]);

      // Prefetch stream URLs for top 5 discover tracks only (reduce daemon queue)
      const prefetchIds = fresh.slice(0, 5).map(t => t.videoId).filter(Boolean);
      if (prefetchIds.length > 0) {
        fetch("/api/ytmusic/prefetch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ videoIds: prefetchIds }),
        }).catch(() => {});
      }

      // Immediately start pre-fetching the NEXT batch in background
      setTimeout(() => prefetchNext(), 100);
    } catch {
      setCanLoadMore(false);
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, currentTrack?.artistName, seedArtistsPool, userLanguages, discoverSections.length, fetchDiscoverBatch, prefetchNext]);

  useEffect(() => {
    if (discoverSections.length === 0 && canLoadMore) {
      fetchMoreDiscover();
    }
  }, []);

  // Genre pill handler
  const handleGenrePlay = useCallback(async (genre: Genre) => {
    try {
      const results = await fetchYtSongs(genre.query);
      if (results.length > 0) {
        const shuffled = [...results].sort(() => Math.random() - 0.5);
        playYtTrack(shuffled[0], shuffled);
      }
    } catch {}
  }, [playYtTrack]);

  // Tune Your Vibe mood pill — sets the feed filter
  const handleMoodSelect = useCallback(async (mood: Mood) => {
    setActiveMood(mood);
  }, [activeMood]);

  // Derived data
  const featured = feed?.featured ?? null;
  const trending = feed?.trending ?? [];
  const topCharts = feed?.topCharts ?? [];
  const newReleases = feed?.newReleases ?? [];
  const genreMixes = feed?.genreMixes ?? {};
  const cleanStr = (s: string) => (s || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  const artistSections = useMemo(() => {
    return Object.entries(genreMixes).map(([name, tracks]) => {
      const target = cleanStr(name);
      const tokens = target.split(" ").filter(Boolean);
      const filtered = tracks.filter(t => {
        const art = cleanStr(t.artistName || "");
        const title = cleanStr(t.title || "");
        if (!target || (!art && !title)) return false;
        const targetRegex = new RegExp(`\\b${target.replace(/\s+/g, "\\s+")}\\b`, "i");
        if (targetRegex.test(art) || targetRegex.test(title)) return true;
        if (tokens.length > 1) {
          return tokens.every(tok => new RegExp(`\\b${tok}\\b`, "i").test(art)) ||
                 tokens.every(tok => new RegExp(`\\b${tok}\\b`, "i").test(title));
        } else if (tokens.length === 1 && tokens[0].length >= 3) {
          return new RegExp(`\\b${tokens[0]}\\b`, "i").test(art) || new RegExp(`\\b${tokens[0]}\\b`, "i").test(title);
        }
        return false;
      });
      return [name, filtered] as [string, YtTrackMeta[]];
    }).filter(([, t]) => t.length > 0);
  }, [genreMixes]);

  const artistRadios = useMemo(() => {
    const list = artistSections.map(([name, tracks]) => ({
      name,
      artworkUrl: tracks[0]?.artworkUrl ?? null,
      tracks,
      isSuggested: false,
    }));

    // If user has 1 or 2 artists, enrich Artist Radio with suggested popular artists
    if (list.length <= 2) {
      const existingNames = new Set(list.map(a => cleanStr(a.name)));
      // Check other artist mixes in genreMixes
      Object.entries(genreMixes).forEach(([name, tracks]) => {
        if (!existingNames.has(cleanStr(name)) && tracks.length >= 2 && list.length < 5) {
          existingNames.add(cleanStr(name));
          list.push({
            name,
            artworkUrl: tracks[0]?.artworkUrl ?? null,
            tracks,
            isSuggested: true,
          });
        }
      });

      // If still fewer than 4, extract popular artists from trending tracks
      if (list.length < 4 && trending.length > 0) {
        const trendingArtists = new Map<string, YtTrackMeta[]>();
        trending.forEach(t => {
          if (t.artistName && !existingNames.has(cleanStr(t.artistName))) {
            const arr = trendingArtists.get(t.artistName) || [];
            arr.push(t);
            trendingArtists.set(t.artistName, arr);
          }
        });
        for (const [artName, artTracks] of trendingArtists.entries()) {
          if (list.length >= 5) break;
          list.push({
            name: artName,
            artworkUrl: artTracks[0]?.artworkUrl ?? null,
            tracks: artTracks,
            isSuggested: true,
          });
        }
      }
    }
    return list;
  }, [artistSections, genreMixes, trending]);

  const quickPicks = useMemo(() => {
    const pool = [...trending];
    Object.values(genreMixes).forEach(arr => pool.push(...arr));
    const seen = new Set<string>();
    return pool.filter(t => { if (seen.has(t.videoId)) return false; seen.add(t.videoId); return true; }).slice(0, 8);
  }, [trending, genreMixes]);

  const forYouTracks = useMemo(() => (personalizedFeed?.forYou && personalizedFeed.forYou.length > 0) ? personalizedFeed.forYou : (feed?.forYou ?? []), [personalizedFeed?.forYou, feed?.forYou]);
  const trendingForYouTracks = useMemo(() => (personalizedFeed?.trendingForYou && personalizedFeed.trendingForYou.length > 0) ? personalizedFeed.trendingForYou : (feed?.trendingForYou ?? []), [personalizedFeed?.trendingForYou, feed?.trendingForYou]);
  const newReleasesTracks = useMemo(() => (personalizedFeed?.newReleases && personalizedFeed.newReleases.length > 0) ? personalizedFeed.newReleases : (feed?.newReleases ?? []), [personalizedFeed?.newReleases, feed?.newReleases]);
  const moodMixTracks = useMemo(() => (personalizedFeed?.moodMix && personalizedFeed.moodMix.length > 0) ? personalizedFeed.moodMix : (feed?.moodMix ?? []), [personalizedFeed?.moodMix, feed?.moodMix]);
  const rediscoverTracks = useMemo(() => (personalizedFeed?.rediscover && personalizedFeed.rediscover.length > 0) ? personalizedFeed.rediscover : (feed?.rediscover ?? []), [personalizedFeed?.rediscover, feed?.rediscover]);
  const risingTracks = useMemo(() => (personalizedFeed?.rising && personalizedFeed.rising.length > 0) ? personalizedFeed.rising : (feed?.rising ?? []), [personalizedFeed?.rising, feed?.rising]);

  const recentYt = useMemo(() => {
    const seen = new Set<string>();
    return recentlyPlayed.filter(t => {
      if (t.id >= 0) return false;
      const vid = (t as any)._ytVideoId as string;
      if (!vid || seen.has(vid)) return false;
      seen.add(vid);
      return true;
    }).slice(0, 12);
  }, [recentlyPlayed]);
  const recentYtMeta = useMemo(() => recentYt.map(t => ({
    videoId: (t as any)._ytVideoId ?? "",
    title: t.title, artistName: t.artistName ?? "",
    artworkUrl: t.artworkUrl, durationMs: t.durationMs ?? 0,
  })), [recentYt]);

  const playlistItems = useMemo(() => {
    return (userPlaylists ?? []).map(pl => ({
      label: pl.title,
      sublabel: `${pl.trackCount ?? 0} tracks`,
      artworkUrl: pl.artworkUrl,
      gradient: generateGradient(pl.title),
      href: `/playlists/${pl.id}`,
    })).slice(0, 6);
  }, [userPlaylists]);

  const albumItems = useMemo(() => {
    return (savedAlbums ?? []).map(album => ({
      label: album.title,
      sublabel: album.artistName,
      artworkUrl: album.artworkUrl,
      gradient: generateGradient(album.title),
      href: `/albums/${(album as any).browseId || album.id}`,
    })).slice(0, 6);
  }, [savedAlbums]);

  const userMoods = useMemo(() => getMoodsForLanguages(userLanguages), [userLanguages]);
  const likedArtistNames = useMemo(() => [...new Set(likedYtList.map(t => t.artistName).filter(Boolean))].slice(0, 5), [likedYtList]);
  const searchHistory = useMemo(() => { try { return JSON.parse(usGetRaw("vynyl_recent_searches") ?? "[]") as string[]; } catch { return []; } }, []);
  const [dailyMixNonce, setDailyMixNonce] = useState(0);
  const dailyMixes = useMemo(() => {
    const base = getDailyMixes(userLanguages, likedArtistNames, searchHistory);
    if (dailyMixNonce > 0 && base.length > 0) {
      const offset = dailyMixNonce % base.length;
      return [...base.slice(offset), ...base.slice(0, offset)];
    }
    return base;
  }, [userLanguages, likedArtistNames, searchHistory, dailyMixNonce]);
  const genrePills = useMemo(() => getGenrePills(userLanguages), [userLanguages]);

  const shuffleAndPlay = (tracks: YtTrackMeta[]) => {
    if (!tracks.length) return;
    const s = [...tracks].sort(() => Math.random() - 0.5);
    playYtTrack(s[0], s);
  };

  const { text: greetText, sub: greetSub, emoji: greetEmoji } = getGreeting();
  const trendingLabel = userLanguages.length > 0 ? `Top Charts · ${userLanguages.slice(0, 2).join(" & ")}` : "Top Charts";

  // ── Refresh feed (used by bottom nav tap and desktop button) ─────────────
  const refreshFeedRef = useRef<() => void>(() => {});

  // Listen for Discover tab tap-to-refresh from bottom nav
  useEffect(() => {
    const handler = () => { refreshFeedRef.current(); };
    window.addEventListener("vynyl:refresh-discover", handler);
    return () => window.removeEventListener("vynyl:refresh-discover", handler);
  }, []);

  // Define refreshFeed — always fetches completely fresh data
  refreshFeedRef.current = async () => {
    if (feedLoading) return;
    setDailyMixNonce(n => n + 1);
    setFeedLoading(true);
    // Scroll to top immediately
    const scrollEl = document.getElementById("main-scroll-container");
    if (scrollEl) scrollEl.scrollTo({ top: 0, behavior: "smooth" });
    else window.scrollTo({ top: 0, behavior: "smooth" });
    // Wipe ALL client caches
    clearAllCache();
    // Reset discover
    setDiscoverSections([]);
    seenVideoIds.current.clear();
    setCanLoadMore(true);
    discoverRoundRef.current++;
    artistCycleRef.current = 0;
    // Fetch fresh home feed with cache-buster
    const params = new URLSearchParams();
    if (userArtists.length > 0) params.set("artists", userArtists.join(","));
    if (userLanguages.length > 0) params.set("languages", userLanguages.join(","));
    if (activeMood) params.set("mood", activeMood.label);
    params.set("t", Date.now().toString());
    try {
      const r = await fetch(`/api/ytmusic/home?${params}`);
      if (r.ok) {
        const data: HomeFeed = await r.json();
        setFeed(data);
        if (data.trending?.length > 0 || data.topCharts?.length > 0) {
          try { sessionStorage.setItem(homeCacheKey, JSON.stringify({ ts: Date.now(), data })); } catch {}
        }
        if (data.featured) seenVideoIds.current.add(data.featured.videoId);
        data.trending?.forEach((t: YtTrackMeta) => seenVideoIds.current.add(t.videoId));
        data.topCharts?.forEach((t: YtTrackMeta) => seenVideoIds.current.add(t.videoId));
        data.newReleases?.forEach((t: YtTrackMeta) => seenVideoIds.current.add(t.videoId));
        Object.values(data.genreMixes ?? {}).forEach((arr: YtTrackMeta[]) => arr.forEach(t => seenVideoIds.current.add(t.videoId)));
        if (data.rising && data.rising.length >= 4) prefetchedRef.current.push(data.rising);
        if (data.rediscover && data.rediscover.length >= 4) prefetchedRef.current.push(data.rediscover);
      }
    } catch {}
    // Fetch fresh personalized feed
    try {
      const playHistory: { ts: number; artist?: string }[] = (() => {
        try { return JSON.parse(usGetRaw("vynyl_play_history") || "[]"); } catch { return []; }
      })();
      const artistCounts = new Map<string, number>();
      for (const entry of playHistory) {
        if (entry.artist) artistCounts.set(entry.artist, (artistCounts.get(entry.artist) || 0) + 1);
      }
      for (const meta of likedYtList) {
        if (meta.artistName) artistCounts.set(meta.artistName, (artistCounts.get(meta.artistName) || 0) + 10);
      }
      for (const name of userArtists) {
        artistCounts.set(name, (artistCounts.get(name) || 0) + 20);
      }
      const topArtists = [...artistCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, playCount]) => ({ name, playCount }));
      const likedArtistNames = [...new Set(likedYtList.map(t => t.artistName).filter(Boolean))];
      const hour = new Date().getHours();
      const timeOfDay: "morning" | "afternoon" | "evening" | "night" = hour < 12 ? "morning" : hour < 17 ? "afternoon" : hour < 21 ? "evening" : "night";
      const exclude = recentlyPlayed.map(t => (t as any)._ytVideoId as string).filter(Boolean).slice(0, 30);
      const r = await fetch("/api/ytmusic/personalized-feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topArtists, likedArtists: likedArtistNames, languages: userLanguages, exclude, timeOfDay }),
      });
      if (r.ok) {
        const data: PersonalizedFeed = await r.json();
        setPersonalizedFeed(data);
        try { sessionStorage.setItem(`vynyl_personalized_feed_${today}`, JSON.stringify(data)); } catch {}
        Object.values(data).forEach((arr: any) => {
          if (Array.isArray(arr)) arr.forEach((t: YtTrackMeta) => seenVideoIds.current.add(t.videoId));
        });
      }
    } catch {}
    // Load first discover batch
    setTimeout(() => fetchMoreDiscover(), 100);
    setFeedLoading(false);
  };

  // ── RENDER ──────────────────────────────────────────────────────────────
  return (
    <div className="space-y-8 pb-14 max-w-4xl mx-auto">

      {feedLoading ? (
        <PageLoader />
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="space-y-8"
        >

      {/* ── MOOD PILLS (TOP) ───────────────────────────────────────────────── */}
      <motion.div 
        initial={{ opacity: 0, y: -10 }} 
        animate={{ opacity: 1, y: 0 }} 
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="-mx-4 px-4 sm:mx-0 sm:px-0"
      >
        <div className="flex items-center gap-2 mb-3 px-1">
          <Sparkles className="w-3.5 h-3.5 text-primary" />
          <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">Tune Your Vibe</span>
        </div>
        <Carousel gap={10}>
          <motion.button
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => setActiveMood(null)}
            className={cn(
              "whitespace-nowrap flex-shrink-0 px-5 py-2.5 rounded-full text-[13px] font-bold transition-all duration-300 relative",
              !activeMood 
                ? "bg-primary text-primary-foreground shadow-[0_2px_12px_hsl(35 92% 52% / 0.3)]" 
                : "bg-white/[0.04] hover:bg-white/[0.08] text-white/60 hover:text-white/90 border border-white/[0.06]"
            )}
          >
            <span className="relative z-10">For You</span>
          </motion.button>
          {userMoods.map((mood, idx) => (
            <motion.button
              key={mood.label}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, delay: idx * 0.05 }}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => handleMoodSelect(mood)}
              className={cn(
                "whitespace-nowrap flex-shrink-0 px-5 py-2.5 rounded-full text-[13px] font-bold transition-all duration-300 flex items-center gap-2 relative overflow-hidden",
                activeMood?.label === mood.label
                  ? "text-white border border-white/15"
                  : "bg-white/[0.04] hover:bg-white/[0.08] text-white/60 hover:text-white/90 border border-white/[0.06]"
              )}
            >
              {activeMood?.label === mood.label && (
                <motion.div 
                  layoutId="activeMoodBg"
                  className="absolute inset-0 z-0 rounded-full"
                  style={{ background: mood.gradient, opacity: 0.85 }}
                  transition={{ type: "spring", bounce: 0.15, duration: 0.5 }}
                />
              )}
              <span className="relative z-10 text-[14px]">{mood.emoji}</span>
              <span className="relative z-10">{mood.label}</span>
            </motion.button>
          ))}
        </Carousel>
      </motion.div>

      {/* ── FEATURED HERO CAROUSEL (Trending cards right after Tune Your Vibe) ────────────────── */}
      {(trending.length > 0 || topCharts.length > 0 || quickPicks.length > 0) && (() => {
        const heroTracks = trending.length > 0 ? trending : (topCharts.length > 0 ? topCharts : quickPicks);
        return (
        <motion.div
          initial={{ opacity: 0, scale: 0.975 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.42, delay: 0.06 }}
          className="-mx-4 sm:mx-0 overflow-hidden pt-1"
        >
          <Carousel gap={16}>
            {heroTracks.slice(0, 10).map((track, idx) => (
              <div 
                key={`hero-${track.videoId}-${idx}`}
                className="relative rounded-2xl overflow-hidden cursor-pointer group shadow-2xl flex-shrink-0 border border-white/[0.08]"
                style={{ height: 170, width: "calc(100vw - 3rem)", maxWidth: "850px", marginLeft: idx === 0 ? "16px" : 0, background: generateGradient(track.title) }}
                onClick={() => playYtTrack(track, heroTracks)}
              >
                {/* Ambient blur background */}
                {track.artworkUrl && (
                  <div className="absolute inset-0 scale-110">
                    <img src={track.artworkUrl} referrerPolicy="no-referrer" onError={handleArtworkError} data-artwork-seed={track.title} loading="eager" decoding="async" className="w-full h-full object-cover blur-3xl opacity-50" />
                  </div>
                )}
                {/* Dark gradient overlay */}
                <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/60 to-black/20" />

                {/* Vinyl + artwork — right side */}
                <div className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 flex items-center">
                  <div className="w-[70px] h-[70px] sm:w-[118px] sm:h-[118px] rounded-full -z-0 absolute -right-2 sm:-right-4 transition-transform duration-700 group-hover:translate-x-2 group-hover:rotate-12"
                    style={{ background: "radial-gradient(circle at 50% 50%, #1c1c1c 0%, #0d0d0d 35%, #1a1a1a 60%, #111 100%)", boxShadow: "0 0 0 1px rgba(255,255,255,0.05), 0 8px 32px rgba(0,0,0,0.8)" }}>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-3 h-3 sm:w-5 sm:h-5 rounded-full border border-white/10 bg-[#0a0a0a]" />
                    </div>
                    {[30, 40, 50].map(r => (
                      <div key={r} className="absolute inset-0 rounded-full border border-white/[0.03]" style={{ margin: r }} />
                    ))}
                  </div>
                  <div className="relative w-[80px] h-[80px] sm:w-[130px] sm:h-[130px] rounded-lg sm:rounded-xl overflow-hidden shadow-2xl shadow-black/70 ring-1 ring-white/15 z-10 transition-transform duration-500 group-hover:scale-[1.03]" style={{ background: generateGradient(track.title) }}>
                    {track.artworkUrl
                      ? <img src={track.artworkUrl} referrerPolicy="no-referrer" onError={handleArtworkError} data-artwork-seed={track.title} loading="eager" decoding="async" className="w-full h-full object-cover" />
                      : <div className="w-full h-full" style={{ background: generateGradient(track.title) }} />
                    }
                  </div>
                </div>

                {/* Left content */}
                <div className="absolute inset-0 flex flex-col justify-end px-4 sm:px-6 pb-4 sm:pb-5" style={{ right: "min(190px, 45%)" }}>
                  <div className="flex items-center gap-1.5 mb-1.5 sm:mb-2">
                    <Flame className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-primary animate-pulse" />
                    <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] text-primary/80">Trending #{idx + 1}</span>
                  </div>
                  <h2 className="text-[18px] sm:text-[26px] font-extrabold text-white leading-tight tracking-tight drop-shadow-md mb-0.5 sm:mb-1 line-clamp-2">
                    {track.title}
                  </h2>
                  <p className="text-[11px] sm:text-[13px] text-white/60 font-semibold mb-3 sm:mb-4">{track.artistName}</p>
                  <div className="flex items-center gap-2">
                    <motion.button
                      whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                      onClick={e => { e.stopPropagation(); playYtTrack(track, trending); }}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-foreground font-bold text-[12px] shadow-[0_0_20px_hsl(35 92% 52% / 0.4)] hover:bg-primary/90 transition-all border border-white/10"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" /> Play Now
                    </motion.button>
                  </div>
                </div>
              </div>
            ))}
          </Carousel>
        </motion.div>
        );
      })()}

      {/* ── DAILY MIXES (Right after Trending cards, updates on refresh) ──────────────────── */}
      <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, delay: 0.12 }}>
        <SectionHeader title="Daily Mixes" subtitle="Curated for this moment" icon={Disc3} accent="text-primary" />
        <Carousel gap={10}>
          {dailyMixes.map((mix, i) => {
            const pool = trending.length > 0 ? trending : quickPicks;
            const mixTracks = pool.length > 0
              ? [0, 1, 2, 3].map(k => pool[((i + dailyMixNonce) * 2 + k) % pool.length])
              : [];
            return <DailyMixCard key={`${mix.title}-${i}-${dailyMixNonce}`} mix={mix} tracks={mixTracks} />;
          })}
        </Carousel>
      </motion.section>

      {/* ── YOUR PLAYLISTS ──────────────────────────────────────────────── */}
      {playlistItems.length > 0 && (
        <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, delay: 0.16 }}>
          <SectionHeader title="Your Playlists" subtitle="Your custom collections" icon={ListMusic} accent="text-fuchsia-400" />
          <div className="grid grid-cols-2 gap-1.5">
            {playlistItems.map(item => <QuickTile key={item.href} {...item} />)}
          </div>
        </motion.section>
      )}

      {/* ── YOUR ALBUMS ─────────────────────────────────────────────────── */}
      {albumItems.length > 0 && (
        <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, delay: 0.18 }}>
          <SectionHeader title="Your Albums" subtitle="Saved albums & EPs" icon={DiscAlbum} accent="text-amber-400" />
          <div className="grid grid-cols-2 gap-1.5">
            {albumItems.map(item => <QuickTile key={item.href} {...item} />)}
          </div>
        </motion.section>
      )}

      {/* ── GENRE PILLS ──────────────────────────────────────────────────── */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <SectionHeader title="Play by Vibe" subtitle="Instant mood playlists" icon={Sparkles} accent="text-violet-400" />
        <Carousel gap={8}>
          {genrePills.map((genre, i) => (
            <GenrePill key={`${genre.label}-${i}`} genre={genre} onClick={() => handleGenrePlay(genre)} />
          ))}
        </Carousel>
      </motion.section>

      {/* ── RECENTLY PLAYED ──────────────────────────────────────────────── */}
      {recentYt.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-30px" }}
          transition={{ duration: 0.3 }}
        >
          <SectionHeader title="Recently Played" icon={Clock} accent="text-sky-400" />
          <Carousel gap={16}>
            {recentYtMeta.map((t, i) => <RecentTile key={t.videoId || i} track={t} allTracks={recentYtMeta} />)}
          </Carousel>
        </motion.section>
      )}



      {/* ── LIKED SONGS ──────────────────────────────────────────────────── */}
      {likedYtList.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-30px" }}
          transition={{ duration: 0.3 }}
        >
          <SectionHeader
            title="Liked Songs"
            subtitle={`${likedYtList.length} songs saved`}
            icon={Heart}
            accent="text-rose-400"
            action={
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { if (likedYtList.length > 0) playYtTrack(likedYtList[0], likedYtList); }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.09] text-[11px] font-semibold text-muted-foreground transition-colors border border-white/[0.07]">
                  <Play className="w-2.5 h-2.5 fill-current" /> Play all
                </button>
              </div>
            }
          />
          <div className="space-y-0.5">
            {(showAllLiked ? likedYtList : likedYtList.slice(0, 10)).map((t, i) => (
              <motion.div
                key={t.videoId}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: i * 0.03 }}
                whileHover={{ x: 3 }}
                onClick={() => playYtTrack(t, likedYtList)}
                className="flex items-center gap-3 px-3 py-2 rounded-xl cursor-pointer group hover:bg-white/[0.04] transition-colors"
              >
                <div className="w-5 text-center flex-shrink-0">
                  <span className="text-[11px] font-bold tabular-nums text-white/[0.15]">{i + 1}</span>
                </div>
                <div className="w-9 h-9 rounded-md overflow-hidden flex-shrink-0 ring-1 ring-white/[0.05]">
                  {t.artworkUrl
                    ? <img src={t.artworkUrl} referrerPolicy="no-referrer" onError={handleArtworkError} data-artwork-seed={t.title} style={{ background: generateGradient(t.title) }} className="w-full h-full object-cover" />
                    : <div className="w-full h-full" style={{ background: generateGradient(t.title) }} />
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-semibold truncate text-foreground/85">{t.title}</p>
                  <p className="text-[10px] text-muted-foreground/50 truncate mt-0.5">{t.artistName}</p>
                </div>
                <span className="text-[9px] text-muted-foreground/25 font-mono tabular-nums">{formatDuration(t.durationMs ?? 0)}</span>
              </motion.div>
            ))}
            {likedYtList.length > 10 && (
              <button
                onClick={() => setShowAllLiked(s => !s)}
                className="w-full py-2.5 rounded-xl text-[11px] font-bold text-primary/60 hover:text-primary hover:bg-white/[0.03] transition-colors"
              >
                {showAllLiked ? "Show less" : `Show all (${likedYtList.length})`}
              </button>
            )}
          </div>
        </motion.section>
      )}

      {/* ── TRENDING TICKER ──────────────────────────────────────────────── */}
      {trending.length > 0 && (
        <TrendingTicker tracks={trending.slice(0, 8)} />
      )}

      {/* ── TOP CHARTS ───────────────────────────────────────────────────── */}
      {topCharts.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-30px" }}
          transition={{ duration: 0.3 }}
        >
          <SectionHeader
            title={trendingLabel}
            subtitle="All-time biggest hits"
            icon={TrendingUp}
            accent="text-rose-400"
            action={
              <button onClick={() => shuffleAndPlay(topCharts)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.09] text-[11px] font-semibold text-muted-foreground transition-colors border border-white/[0.07]">
                <Shuffle className="w-2.5 h-2.5" /> Shuffle
              </button>
            }
          />
          <div className="space-y-0.5">
            {topCharts.slice(0, 10).map((t, i) => (
              <ChartRow key={t.videoId} track={t} index={i} queue={topCharts} badge={i < 3 ? "hot" : undefined} />
            ))}
          </div>
          {topCharts.length > 10 && (
            <div className="mt-4">
              <Carousel>{topCharts.slice(10).map(t => <SongTile key={t.videoId} track={t} queue={topCharts} />)}</Carousel>
            </div>
          )}
        </motion.section>
      )}

      {/* ── MOODS & MOMENTS ──────────────────────────────────────────────── */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-30px" }}
        transition={{ duration: 0.3 }}
      >
        <SectionHeader title="Moods & Moments" subtitle="Pick a vibe, we'll handle the rest" icon={Sparkles} accent="text-violet-400" />
        <Carousel gap={10}>
          {userMoods.map(m => <MoodTile key={m.label} mood={m} />)}
        </Carousel>
      </motion.section>

      {/* ── NEW RELEASES (Updated to Visual Cards) ───────────────────────── */}
      {newReleases.length > 0 && (
        <>
          <SectionDivider icon={DiscAlbum} />
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-30px" }}
            transition={{ duration: 0.3 }}
          >
            <SectionHeader title="New Releases" subtitle="Fresh drops from your scene" icon={DiscAlbum} accent="text-violet-400" badge="NEW" />
            <Carousel gap={12}>
              {newReleases.map(t => (
                <NewReleaseCard key={t.videoId} track={t} queue={newReleases} />
              ))}
            </Carousel>
          </motion.section>
        </>
      )}

      {/* ── ARTIST RADIO ─────────────────────────────────────────────────── */}
      {artistRadios.length > 0 && (
        <>
          <SectionDivider />
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-30px" }}
            transition={{ duration: 0.3 }}
          >
            <SectionHeader title="Artist Radio" subtitle="Stations built around your favourites" icon={Radio} accent="text-orange-400" />
            <Carousel gap={10}>
              {artistRadios.map(({ name, artworkUrl, tracks, isSuggested }) => (
                <ArtistRadioCard key={name} artistName={name} artworkUrl={artworkUrl} tracks={tracks} isSuggested={isSuggested} />
              ))}
            </Carousel>
          </motion.section>
        </>
      )}

      {/* ── ARTIST MIXES ─────────────────────────────────────────────────── */}
      {artistSections.map(([name, tracks], i) => (
        <motion.section
          key={name}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-30px" }}
          transition={{ duration: 0.3, delay: i * 0.03 }}
        >
          <SectionHeader
            title={`${name} Mix`}
            subtitle={`Best of ${name} and similar artists`}
            icon={Mic2}
            action={
              <button onClick={() => shuffleAndPlay(tracks)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.09] text-[11px] font-semibold text-muted-foreground transition-colors border border-white/[0.07]">
                <Radio className="w-2.5 h-2.5" /> Radio
              </button>
            }
          />
          <Carousel gap={10}>
            {tracks.map(t => <SongTile key={t.videoId} track={t} queue={tracks} />)}
          </Carousel>
        </motion.section>
      ))}

      {/* ── QUICK PICKS ──────────────────────────────────────────────────── */}
      {quickPicks.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-30px" }}
          transition={{ duration: 0.3 }}
        >
          <SectionHeader title="Quick Picks" subtitle="Jump right in" icon={Zap} accent="text-amber-400" />
          <div className="grid grid-cols-2 gap-1.5">
            {quickPicks.map(t => <QuickPickCard key={t.videoId} track={t} queue={quickPicks} />)}
          </div>
        </motion.section>
      )}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* ── PERSONALIZED DAILY FEED ──────────────────────────────────────── */}

      {/* For You — personalized mix based on listening taste */}
      {forYouTracks.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-30px" }}
          transition={{ duration: 0.3 }}
        >
          <SectionHeader
            title="Made for You"
            subtitle="Daily mix based on your taste"
            icon={Sparkles}
            accent="text-violet-400"
          />
          <Carousel gap={10}>
            {forYouTracks.map(t => <SongTile key={t.videoId} track={t} queue={forYouTracks} />)}
          </Carousel>
        </motion.section>
      )}

      {/* Trending for You — trending tracks weighted by user's taste */}
      {trendingForYouTracks.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-30px" }}
          transition={{ duration: 0.3 }}
        >
          <SectionHeader
            title="Trending for You"
            subtitle="Hot tracks matching your style"
            icon={TrendingUp}
            accent="text-orange-400"
          />
          <Carousel gap={10}>
            {trendingForYouTracks.map(t => <SongTile key={t.videoId} track={t} queue={trendingForYouTracks} />)}
          </Carousel>
        </motion.section>
      )}

      {/* New Releases — fresh tracks in user's preferred languages (only if top New Releases didn't render) */}
      {newReleases.length === 0 && newReleasesTracks.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-30px" }}
          transition={{ duration: 0.3 }}
        >
          <SectionHeader
            title="New Releases"
            subtitle="Fresh drops this week"
            icon={Flame}
            accent="text-red-400"
          />
          <Carousel gap={10}>
            {newReleasesTracks.map(t => <SongTile key={t.videoId} track={t} queue={newReleasesTracks} />)}
          </Carousel>
        </motion.section>
      )}

      {/* Mood Mix — time-of-day appropriate tracks */}
      {moodMixTracks.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-30px" }}
          transition={{ duration: 0.3 }}
        >
          <SectionHeader
            title={`${new Date().getHours() < 12 ? "Morning" : new Date().getHours() < 17 ? "Afternoon" : new Date().getHours() < 21 ? "Evening" : "Night"} Vibes`}
            subtitle="Set the mood for now"
            icon={Clock}
            accent="text-sky-400"
          />
          <Carousel gap={10}>
            {moodMixTracks.map(t => <SongTile key={t.videoId} track={t} queue={moodMixTracks} />)}
          </Carousel>
        </motion.section>
      )}

      {/* Rediscover — deeper cuts from favorite artists */}
      {rediscoverTracks.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-30px" }}
          transition={{ duration: 0.3 }}
        >
          <SectionHeader
            title="Rediscover"
            subtitle="Deep cuts from artists you love"
            icon={Disc3}
            accent="text-emerald-400"
          />
          <Carousel gap={10}>
            {rediscoverTracks.map(t => <SongTile key={t.videoId} track={t} queue={rediscoverTracks} />)}
          </Carousel>
        </motion.section>
      )}

      {/* Rising Picks — discovery / lesser-known tracks */}
      {risingTracks.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-30px" }}
          transition={{ duration: 0.3 }}
        >
          <SectionHeader
            title="Rising Picks"
            subtitle="Discover something new"
            icon={Star}
            accent="text-yellow-400"
          />
          <Carousel gap={10}>
            {risingTracks.map(t => <SongTile key={t.videoId} track={t} queue={risingTracks} />)}
          </Carousel>
        </motion.section>
      )}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* ── DISCOVER ─────────────────────────────────────────────────────── */}
      {/* Divider */}
      {discoverSections.length > 0 && (
        <div className="flex items-center gap-3 py-1">
          <div className="flex-1 h-px bg-white/[0.06]" />
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[0.07]" style={{ background: "rgba(255,255,255,0.025)" }}>
            <Sparkles className="w-2.5 h-2.5 text-primary/60" />
            <span className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground/40">Discover</span>
          </div>
          <div className="flex-1 h-px bg-white/[0.06]" />
        </div>
      )}

      {discoverSections.map(section => <DiscoverBlock key={section.id} section={section} />)}

      {canLoadMore && !isLoadingMore && <LoadMoreSentinel onVisible={() => fetchMoreDiscover()} />}

      {isLoadingMore && (
        <div className="flex items-center gap-2.5 py-5 justify-center">
          <div className="w-4 h-4 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
          <p className="text-[11px] text-muted-foreground/35">Finding more music…</p>
        </div>
      )}

      {!canLoadMore && discoverSections.length > 0 && (
        <div className="flex flex-col items-center gap-3 py-6">
          <Disc3 className="w-7 h-7 text-primary/25" />
          <div className="text-center">
            <p className="text-[13px] font-bold text-foreground/35">You've heard it all</p>
            <p className="text-[11px] text-muted-foreground/25 mt-0.5">Refresh for a new mix</p>
          </div>
          <button
            onClick={() => {
              setDiscoverSections([]);
              seenVideoIds.current.clear();
              setCanLoadMore(true);
              discoverRoundRef.current++;
              if (feed) {
                if (feed.featured) seenVideoIds.current.add(feed.featured.videoId);
                feed.trending?.forEach(t => seenVideoIds.current.add(t.videoId));
                feed.newReleases?.forEach(t => seenVideoIds.current.add(t.videoId));
                Object.values(feed.genreMixes ?? {}).forEach(arr => arr.forEach(t => seenVideoIds.current.add(t.videoId)));
              }
              setTimeout(() => fetchMoreDiscover(), 50);
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary/10 hover:bg-primary/18 text-xs font-bold text-primary transition-colors border border-primary/20"
          >
            <RefreshCw className="w-3 h-3" /> Refresh Feed
          </button>
        </div>
      )}
        </motion.div>
      )}
    </div>
  );
}
