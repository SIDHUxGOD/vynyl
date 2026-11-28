import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Link } from "wouter";
import {
  Pencil, Check, X, Heart, ListMusic, Music2, Play, Disc3,
  Clock, User, Volume2, Info, ChevronRight,
  Zap,
  Headphones, Shield, Camera, Code,
  Globe, Mic2, Sparkles, Trophy, Flame, Calendar, Sunrise,
  Sun, Moon as MoonIcon, Sunset, Star, ChevronDown, ChevronUp,
} from "lucide-react";
import { useGetDiscoveryStats, useGetLikedTracks, useListPlaylists } from "@workspace/api-client-react";
import { usePlayer } from "@/lib/player-context";
import { generateGradient } from "@/lib/format";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { getPrefs, savePrefs } from "@/lib/user-prefs";
import { usGet, usSet, usRemove, usGetRaw } from "@/lib/user-storage";
import { syncSettings, syncAvatar } from "@/lib/user-data-sync";
import { PageLoader } from "@/components/ui/page-loader";

const PROFILE_KEY = "vynyl-username";
const ACCENT_KEY = "vynyl-accent";
const QUALITY_KEY = "vynyl-quality";
const AVATAR_KEY = "vynyl-avatar";
const PLAY_HISTORY_KEY = "vynyl_play_history";
const PRIVATE_MODE_KEY = "vynyl-private-mode";

const ACCENT_COLORS = [
  { name: "Amber", value: "amber", color: "#f59e0b" },
  { name: "Rose", value: "rose", color: "#f43f5e" },
  { name: "Sky", value: "sky", color: "#0ea5e9" },
  { name: "Violet", value: "violet", color: "#8b5cf6" },
  { name: "Emerald", value: "emerald", color: "#10b981" },
  { name: "Orange", value: "orange", color: "#f97316" },
];

const QUALITY_OPTIONS = [
  { label: "Normal", sub: "128 kbps · Standard quality", value: "normal" },
  { label: "High", sub: "192-256 kbps · Better quality", value: "high" },
  { label: "Lossless", sub: "Highest bitrate available · Best quality", value: "lossless" },
];

// Primary color theme settings
const THEME_COLORS = {
  yellow: { label: "Yellow", value: "#f59e0b", cssVar: "--primary-yellow" },
  purple: { label: "Purple", value: "#8b5cf6", cssVar: "--primary-purple" },
  teal: { label: "Teal", value: "#14b8a6", cssVar: "--primary-teal" },
  rose: { label: "Rose", value: "#f43f5e", cssVar: "--primary-rose" },
  sky: { label: "Sky", value: "#0ea5e9", cssVar: "--primary-sky" },
};

// Store selected theme color in localStorage
const THEME_KEY = "vynyl-theme-color";
const DEFAULT_THEME = "yellow";

function useThemeColor() {
  const [themeColor, setThemeColor] = useState(() => {
    const stored = localStorage.getItem(THEME_KEY);
    return stored ? stored : DEFAULT_THEME;
  });

  useEffect(() => {
    // Apply CSS variable based on selected theme
    const color = THEME_COLORS[themeColor];
    if (color) {
      document.documentElement.style.setProperty(color.cssVar, color.value);
    }
    // Also set default --primary if needed
    document.documentElement.style.setProperty("--primary", color?.value || THEME_COLORS.yellow.value);
  }, [themeColor]);

  return themeColor;
}

type SettingsTab = "profile" | "playback" | "about" | "developer";

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className={cn(
        "relative w-11 h-6 rounded-full transition-colors duration-200 flex-shrink-0",
        checked ? "bg-primary" : "bg-white/15"
      )}
    >
      <span className={cn(
        "absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-200",
        checked ? "translate-x-5" : "translate-x-0"
      )} />
    </button>
  );
}

function Section({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      {title && (
        <p className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.15em] px-1 mb-2">{title}</p>
      )}
      <div className="rounded-2xl overflow-hidden border border-white/6 divide-y divide-white/5"
        style={{ background: "rgba(255,255,255,0.03)" }}>
        {children}
      </div>
    </div>
  );
}

function Row({
  icon: Icon,
  label,
  description,
  children,
  danger,
  onClick,
  href,
}: {
  icon: React.ElementType;
  label: string;
  description?: string;
  children?: React.ReactNode;
  danger?: boolean;
  onClick?: () => void;
  href?: string;
}) {
  const content = (
    <div className={cn(
      "flex items-center gap-3.5 px-4 py-3.5 transition-colors",
      (onClick || href) && "cursor-pointer hover:bg-white/4",
    )}>
      <div className={cn(
        "w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0",
        danger ? "bg-red-500/12" : "bg-white/7"
      )}>
        <Icon className={cn("w-4 h-4", danger ? "text-red-400" : "text-muted-foreground")} />
      </div>
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm font-medium leading-tight", danger ? "text-red-400" : "text-foreground")}>{label}</p>
        {description && <p className="text-xs text-muted-foreground/60 mt-0.5">{description}</p>}
      </div>
      {children ? (
        <div className="flex-shrink-0">{children}</div>
      ) : (onClick || href) ? (
        <ChevronRight className="w-4 h-4 text-muted-foreground/30 flex-shrink-0" />
      ) : null}
    </div>
  );

  if (href) return <Link href={href}>{content}</Link>;
  if (onClick) return <button className="w-full text-left" onClick={onClick}>{content}</button>;
  return content;
}

function StatCard({ icon: Icon, value, label, color }: { icon: React.ElementType; value: string | number; label: string; color: string }) {
  return (
    <div className="rounded-2xl p-4 border border-white/6 flex items-center gap-3.5"
      style={{ background: "rgba(255,255,255,0.03)" }}>
      <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: `${color}18` }}>
        <Icon className="w-5 h-5" style={{ color }} />
      </div>
      <div>
        <div className="text-xl font-extrabold text-foreground leading-none">{value}</div>
        <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
      </div>
    </div>
  );
}

function FaqItem({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-white/5 last:border-0">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3.5 text-left hover:bg-white/[0.02] transition-colors"
      >
        <span className="text-sm font-medium text-foreground pr-2">{question}</span>
        {open
          ? <ChevronUp className="w-4 h-4 text-muted-foreground/40 flex-shrink-0" />
          : <ChevronDown className="w-4 h-4 text-muted-foreground/40 flex-shrink-0" />
        }
      </button>
      {open && (
        <div className="px-4 pb-3.5">
          <p className="text-xs text-muted-foreground/60 leading-relaxed">{answer}</p>
        </div>
      )}
    </div>
  );
}

export default function Profile() {
  const prefs = getPrefs();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");

  const [name, setName] = useState(() => {
    return prefs?.name || usGet(PROFILE_KEY) || "Music Lover";
  });
  const [editing, setEditing] = useState(false);
  const [editVal, setEditVal] = useState(name);

  const [avatarUrl, setAvatarUrl] = useState<string | null>(() => usGetRaw(AVATAR_KEY));
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [accent, setAccent] = useState(() => usGet(ACCENT_KEY) || "amber");
  const [quality, setQuality] = useState(() => usGet(QUALITY_KEY) || "high");
  const [privateMode, setPrivateMode] = useState(() => usGet(PRIVATE_MODE_KEY) === "true");
  const [rated, setRated] = useState(0);

  const { data: stats, isLoading: loadingStats } = useGetDiscoveryStats();
  const { data: likedTracks, isLoading: loadingLiked } = useGetLikedTracks();
  const { data: playlists, isLoading: loadingPlaylists } = useListPlaylists();
  const {
    recentlyPlayed,
    autoplayEnabled, setAutoplayEnabled, likedYtTracks, totalLocalPlays,
    sleepTimer, setSleepTimer, sleepRemainingMs,
    updatePrivateMode, updateQuality,
  } = usePlayer();

  // Scroll to top on mount
  useEffect(() => {
    const el = document.getElementById("main-scroll-container");
    if (el) el.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  // Achievement popup
  const [selectedBadge, setSelectedBadge] = useState<any>(null);

  // Hidden admin access — tap version 5 times
  const [versionTaps, setVersionTaps] = useState(0);

  const handleVersionTap = useCallback(() => {
    setVersionTaps(prev => {
      const next = prev + 1;
      if (next >= 5) {
        window.location.href = "/admin";
        return 0;
      }
      setTimeout(() => setVersionTaps(0), 2000);
      return next;
    });
  }, []);

  useEffect(() => { setEditVal(name); }, [name]);

  const save = () => {
    const trimmed = editVal.trim() || "Music Lover";
    usSet(PROFILE_KEY, trimmed);
    if (prefs) savePrefs({ ...prefs, name: trimmed });
    setName(trimmed);
    setEditing(false);
    syncSettings({ username: trimmed });
  };

  const cancel = () => { setEditVal(name); setEditing(false); };

  const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml"];
const MAX_AVATAR_SIZE = 2 * 1024 * 1024; // 2MB client cap
const SUPPABASE_AVATAR_LIMIT = 80_000; // ~78KB cap for Supabase (matches user-data-sync.ts)

const isValidImageType = (file: File): boolean => {
  const type = file.type.toLowerCase();
  // Allow if type is explicitly in allowed list
  if (ALLOWED_IMAGE_TYPES.includes(type)) return true;
  // Allow if type starts with "image/" (browser wildcard match)
  if (type.startsWith("image/")) return true;
  // Reject if type is set but not image/*
  if (type && !type.startsWith("image/")) return false;
  // No type set - will verify via content signature below
  return false;
};

const hasValidImageSignature = (file: File): boolean => {
  return new Promise<(boolean | null)>((resolve) => {
    const reader = new FileReader();
    reader.readAsArrayBuffer(file);
    reader.onload = (e) => {
      const buffer = new Uint8Array(e.target?.result as ArrayBuffer);
      const header = buffer.slice(0, 8);
      // JPEG: starts with FF D8 FF
      if (header[0] === 0xFF && header[1] === 0xD8 && header[2] === 0xFF) return resolve(true);
      // PNG: starts with 89 50 4E 47 0D 0A 1A 0A
      if (
        header[0] === 0x89 &&
        header[1] === 0x50 &&
        header[2] === 0x4E &&
        header[3] === 0x47 &&
        header[4] === 0x0D &&
        header[5] === 0x0A &&
        header[6] === 0x1A &&
        header[7] === 0x0A
      )
        return resolve(true);
      // GIF: starts with 47 49 46 38 37 61 or 47 49 46 38 39 61
      if (
        (header[0] === 0x47 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x38 && header[4] === 0x37 && header[5] === 0x61) ||
        (header[0] === 0x47 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x38 && header[4] === 0x39 && header[5] === 0x61)
      )
        return resolve(true);
      // WebP: RIFF header "RIFF" followed by "WEBP"
      if (
        header[0] === 0x52 &&
        header[1] === 0x49 &&
        header[2] === 0x46 &&
        header[3] === 0x46 &&
        header[8] === 0x57 &&
        header[9] === 0x45 &&
        header[10] === 0x42 &&
        header[11] === 0x50
      )
        return resolve(true);
      // SVG: starts with <?xml or <svg
      const firstChars = new TextDecoder().decode(header.slice(0, 1024));
      if (firstChars.includes("<svg") || firstChars.includes("<?xml")) return resolve(true);
      resolve(null);
    };
    reader.onerror = () => resolve(null);
  });
};

const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 1. Client-side size check
    if (file.size > MAX_AVATAR_SIZE) {
      // Show user feedback
      return;
    }

    // 2. Type check - browser level
    if (!isValidImageType(file)) {
      return;
    }

    // 3. Content signature verification (async)
    const valid = await hasValidImageSignature(file);
    if (valid !== true) {
      // Invalid or unknown file type - reject
      usRemove(AVATAR_KEY);
      setAvatarUrl(null);
      syncAvatar(null);
      return;
    }

    // 4. Supabase size check before upload
    if (file.size > SUPPABASE_AVATAR_LIMIT) {
      // Show user compressed version warning or compress
      // For now, proceed but will be rejected by Supabase cap
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      // Double-check data URL size doesn't exceed Supabase cap
      if (dataUrl.length > SUPPABASE_AVATAR_LIMIT) {
        usRemove(AVATAR_KEY);
        setAvatarUrl(null);
        syncAvatar(null);
        return;
      }
      usSet(AVATAR_KEY, dataUrl);
      setAvatarUrl(dataUrl);
      syncAvatar(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const removeAvatar = () => {
    usRemove(AVATAR_KEY);
    setAvatarUrl(null);
    syncAvatar(null);
  };

  const avatarLetter = name.charAt(0).toUpperCase();
  const gradient = generateGradient(name);

  const userArtists = prefs?.artists ?? [];
  const userLanguages = prefs?.languages ?? [];

  const totalLikedDb = likedTracks?.length ?? 0;
  const totalLikedYt = likedYtTracks.size;
  const totalLiked = totalLikedDb + totalLikedYt;
  const totalPlaylists = playlists?.length ?? 0;
  const totalTracks = stats?.totalTracks ?? 0;
  const totalPlays = totalLocalPlays;

  // ── Play history data ────────────────────────────────────────────────────
  type PlayEntry = { ts: number; artist?: string };
  const playHistory = useMemo<PlayEntry[]>(() => {
    try {
      return JSON.parse(usGetRaw(PLAY_HISTORY_KEY) || "[]");
    } catch { return []; }
  }, [totalLocalPlays]);

  // Compute unique artists explored from play history + liked tracks (per-user)
  const totalArtists = useMemo(() => {
    const artistSet = new Set<string>();
    // From play history
    playHistory.forEach(e => {
      const a = (e.artist || "").trim().toLowerCase();
      if (a) artistSet.add(a);
    });
    // From DB liked tracks
    (likedTracks ?? []).forEach(t => {
      const a = (t.artistName || "").trim().toLowerCase();
      if (a) artistSet.add(a);
    });
    // From YT liked tracks
    try {
      const allMeta = JSON.parse(usGetRaw("vynyl_liked_yt_meta") || "{}") as Record<string, { artistName: string }>;
      Object.values(allMeta).forEach(m => {
        const a = (m.artistName || "").trim().toLowerCase();
        if (a) artistSet.add(a);
      });
    } catch {}
    return artistSet.size;
  }, [playHistory, likedTracks, likedYtTracks]);

  const estimatedMinutes = Math.round((totalPlays * 3.5));

  const handleExportData = () => {
    const exportData = {
      profile: { name, avatar: avatarUrl ? "[avatar data]" : null },
      stats: { totalLiked, totalPlaylists, totalTracks, totalPlays, totalArtists },
      preferences: { accent, quality, autoplayEnabled },
      recentlyPlayed: recentlyPlayed.map(t => ({ title: t.title, artistName: t.artistName })),
      exportDate: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vynyl-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearHistory = () => {
    if (window.confirm("Are you sure you want to clear your play history? This cannot be undone.")) {
      usRemove(PLAY_HISTORY_KEY);
      usRemove("vynyl_recently_played");
      window.location.reload();
    }
  };

  // ── Top Artists ──────────────────────────────────────────────────────────
  const topArtists = useMemo(() => {
    const artistCount: Record<string, { count: number; artwork?: string | null }> = {};
    // Count from DB liked tracks
    (likedTracks ?? []).forEach(t => {
      const key = (t.artistName || "").toLowerCase();
      if (!key) return;
      if (!artistCount[key]) artistCount[key] = { count: 0, artwork: t.artworkUrl };
      artistCount[key].count++;
    });
    // Count from YT liked tracks
    try {
      const allMeta = JSON.parse(usGetRaw("vynyl_liked_yt_meta") || "{}") as Record<string, { artistName: string; artworkUrl?: string }>;
      Object.values(allMeta).forEach(m => {
        const key = (m.artistName || "").toLowerCase();
        if (!key) return;
        if (!artistCount[key]) artistCount[key] = { count: 0, artwork: m.artworkUrl };
        artistCount[key].count++;
      });
    } catch {}
    return Object.entries(artistCount)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [likedTracks, likedYtTracks]);

  // ── Top Genres (from languages) ──────────────────────────────────────────
  const topGenres = useMemo(() => {
    const genreCount: Record<string, number> = {};
    userLanguages.forEach(lang => { genreCount[lang] = (genreCount[lang] || 0) + 3; });
    (likedTracks ?? []).forEach(t => {
      const lang = userLanguages.find(l => (t.artistName || "").toLowerCase().includes(l.toLowerCase()));
      if (lang) genreCount[lang] = (genreCount[lang] || 0) + 1;
    });
    return Object.entries(genreCount)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [likedTracks, userLanguages]);

  // ── Listening Streak ─────────────────────────────────────────────────────
  const listeningStreak = useMemo(() => {
    if (playHistory.length === 0) return 0;
    const pad = (n: number) => String(n).padStart(2, "0");
    const daySet = new Set<string>();
    playHistory.forEach(e => {
      const d = new Date(e.ts);
      daySet.add(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
    });
    const days = [...daySet].sort().reverse();
    if (days.length === 0) return 0;
    let streak = 1;
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    if (days[0] !== todayKey) {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      const yKey = `${yesterday.getFullYear()}-${pad(yesterday.getMonth() + 1)}-${pad(yesterday.getDate())}`;
      if (days[0] !== yKey) return 0;
    }
    for (let i = 1; i < days.length; i++) {
      const curr = new Date(days[i - 1]);
      const prev = new Date(days[i]);
      const diff = curr.getTime() - prev.getTime();
      if (diff <= 86400000 * 1.5) streak++;
      else break;
    }
    return streak;
  }, [playHistory]);

  // ── Favourite Time of Day ────────────────────────────────────────────────
  const favTimeOfDay = useMemo(() => {
    if (playHistory.length === 0) return { label: "Unknown", icon: Clock, sub: "No data yet" };
    const hours = playHistory.map(e => new Date(e.ts).getHours());
    const counts = [0, 0, 0, 0]; // morning, afternoon, evening, night
    hours.forEach(h => {
      if (h >= 5 && h < 12) counts[0]++;
      else if (h >= 12 && h < 17) counts[1]++;
      else if (h >= 17 && h < 21) counts[2]++;
      else counts[3]++;
    });
    const maxIdx = counts.indexOf(Math.max(...counts));
    const options = [
      { label: "Morning", icon: Sunrise, sub: "5 AM - 12 PM" },
      { label: "Afternoon", icon: Sun, sub: "12 PM - 5 PM" },
      { label: "Evening", icon: Sunset, sub: "5 PM - 9 PM" },
      { label: "Night", icon: MoonIcon, sub: "9 PM - 5 AM" },
    ];
    return options[maxIdx];
  }, [playHistory]);

  // ── Member Since ─────────────────────────────────────────────────────────
  const memberSince = useMemo(() => {
    if (playHistory.length === 0) return null;
    const earliest = Math.min(...playHistory.map(e => e.ts));
    return new Date(earliest);
  }, [playHistory]);

  // ── Achievements / Badges ────────────────────────────────────────────────
  type Badge = { icon: React.ElementType; label: string; desc: string; color: string; unlocked: boolean; rarity: "common" | "rare" | "epic" | "legendary" };
  const badges = useMemo<Badge[]>(() => {
    const hour = new Date().getHours();
    const isNight = hour >= 21 || hour < 5;
    const isMorning = hour >= 5 && hour < 12;
    const day = new Date().getDay();
    const isWeekend = day === 0 || day === 6;
    const uniqueArtists = new Set<string>();
    (likedTracks ?? []).forEach(t => { if (t.artistName) uniqueArtists.add(t.artistName.toLowerCase()); });
    try {
      const allMeta = JSON.parse(usGetRaw("vynyl_liked_yt_meta") || "{}") as Record<string, { artistName: string }>;
      Object.values(allMeta).forEach(m => { if (m.artistName) uniqueArtists.add(m.artistName.toLowerCase()); });
    } catch {}

    return [
      // ── Play milestones ────────────────────────────────────────────
      { icon: Play, label: "First Play", desc: "Played your first track", color: "#10b981", unlocked: totalPlays >= 1, rarity: "common" },
      { icon: Play, label: "Getting Started", desc: "Played 10 tracks", color: "#10b981", unlocked: totalPlays >= 10, rarity: "common" },
      { icon: Flame, label: "On Fire", desc: "Played 50 tracks", color: "#f97316", unlocked: totalPlays >= 50, rarity: "common" },
      { icon: Zap, label: "Power Listener", desc: "Played 100 tracks", color: "#f59e0b", unlocked: totalPlays >= 100, rarity: "rare" },
      { icon: Zap, label: "Unstoppable", desc: "Played 250 tracks", color: "#f59e0b", unlocked: totalPlays >= 250, rarity: "rare" },
      { icon: Trophy, label: "Music Addict", desc: "Played 500 tracks", color: "#8b5cf6", unlocked: totalPlays >= 500, rarity: "epic" },
      { icon: Trophy, label: "Vinyl Legend", desc: "Played 1000 tracks", color: "#f43f5e", unlocked: totalPlays >= 1000, rarity: "legendary" },
      // ── Like milestones ────────────────────────────────────────────
      { icon: Heart, label: "First Love", desc: "Liked your first song", color: "#f43f5e", unlocked: totalLiked >= 1, rarity: "common" },
      { icon: Heart, label: "Crush", desc: "Liked 10 songs", color: "#f43f5e", unlocked: totalLiked >= 10, rarity: "common" },
      { icon: Heart, label: "Heart Collector", desc: "Liked 25 songs", color: "#f43f5e", unlocked: totalLiked >= 25, rarity: "common" },
      { icon: Heart, label: "Devoted", desc: "Liked 50 songs", color: "#f43f5e", unlocked: totalLiked >= 50, rarity: "rare" },
      { icon: Heart, label: "Superfan", desc: "Liked 100 songs", color: "#f43f5e", unlocked: totalLiked >= 100, rarity: "epic" },
      { icon: Heart, label: "Heart of Gold", desc: "Liked 200 songs", color: "#f43f5e", unlocked: totalLiked >= 200, rarity: "legendary" },
      // ── Playlist milestones ────────────────────────────────────────
      { icon: ListMusic, label: "Curator", desc: "Created your first playlist", color: "#0ea5e9", unlocked: totalPlaylists >= 1, rarity: "common" },
      { icon: ListMusic, label: "Organizer", desc: "Created 3 playlists", color: "#0ea5e9", unlocked: totalPlaylists >= 3, rarity: "common" },
      { icon: ListMusic, label: "Playlist Pro", desc: "Created 5 playlists", color: "#0ea5e9", unlocked: totalPlaylists >= 5, rarity: "rare" },
      { icon: ListMusic, label: "Mix Master", desc: "Created 10 playlists", color: "#0ea5e9", unlocked: totalPlaylists >= 10, rarity: "epic" },
      // ── Streak milestones ──────────────────────────────────────────
      { icon: Flame, label: "Warm Up", desc: "2-day listening streak", color: "#f97316", unlocked: listeningStreak >= 2, rarity: "common" },
      { icon: Flame, label: "On Streak", desc: "3-day listening streak", color: "#f97316", unlocked: listeningStreak >= 3, rarity: "common" },
      { icon: Flame, label: "Dedicated", desc: "7-day listening streak", color: "#f43f5e", unlocked: listeningStreak >= 7, rarity: "rare" },
      { icon: Flame, label: "Committed", desc: "14-day listening streak", color: "#f43f5e", unlocked: listeningStreak >= 14, rarity: "epic" },
      { icon: Flame, label: "Obsessed", desc: "30-day listening streak", color: "#f43f5e", unlocked: listeningStreak >= 30, rarity: "legendary" },
      // ── Artist exploration ─────────────────────────────────────────
      { icon: Star, label: "Curious", desc: "Explored 5 artists", color: "#f59e0b", unlocked: uniqueArtists.size >= 5, rarity: "common" },
      { icon: Star, label: "Explorer", desc: "Explored 10 artists", color: "#f59e0b", unlocked: uniqueArtists.size >= 10, rarity: "common" },
      { icon: Star, label: "Tastemaker", desc: "Explored 20 artists", color: "#f59e0b", unlocked: uniqueArtists.size >= 20, rarity: "rare" },
      { icon: Star, label: "Connoisseur", desc: "Explored 50 artists", color: "#8b5cf6", unlocked: uniqueArtists.size >= 50, rarity: "epic" },
      // ── Time-based ─────────────────────────────────────────────────
      { icon: MoonIcon, label: "Night Owl", desc: "Listened after 9 PM", color: "#6366f1", unlocked: isNight, rarity: "common" },
      { icon: Sunrise, label: "Early Bird", desc: "Listened before 6 AM", color: "#f97316", unlocked: isMorning && totalPlays > 0, rarity: "rare" },
      { icon: Sun, label: "Weekend Vibes", desc: "Listening on a weekend", color: "#10b981", unlocked: isWeekend, rarity: "common" },
      // ── Library size ───────────────────────────────────────────────
      { icon: Music2, label: "Collector", desc: "Library has 20+ tracks", color: "#0ea5e9", unlocked: totalTracks >= 20, rarity: "common" },
      { icon: Music2, label: "Hoarder", desc: "Library has 50+ tracks", color: "#0ea5e9", unlocked: totalTracks >= 50, rarity: "rare" },
      { icon: Music2, label: "Archive", desc: "Library has 100+ tracks", color: "#8b5cf6", unlocked: totalTracks >= 100, rarity: "epic" },
    ];
  }, [totalPlays, totalLiked, totalPlaylists, listeningStreak, totalArtists, totalTracks, likedTracks, likedYtTracks]);

  const TABS: { id: SettingsTab; label: string; icon: React.ElementType }[] = [
    { id: "profile", label: "Profile", icon: User },
    { id: "playback", label: "Playback", icon: Headphones },
    { id: "about", label: "About", icon: Info },
    { id: "developer", label: "Developer", icon: Code },
  ];

  // Show loading animation while profile data is being fetched
  const profileLoading = loadingStats || loadingLiked || loadingPlaylists;
  if (profileLoading) return <PageLoader />;

  return (
    <div ref={scrollRef} className="max-w-2xl mx-auto pb-6">

      {/* ── HERO HEADER ──────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative rounded-3xl overflow-hidden mb-6"
        style={{ minHeight: 260 }}
      >
        <div className="absolute inset-0" style={{ background: gradient, opacity: 0.18 }} />
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(8,8,8,0) 0%, rgba(8,8,8,0.85) 100%)" }} />
        {/* Ambient glow orb */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 rounded-full opacity-15 blur-3xl pointer-events-none"
          style={{ background: gradient }} />

        <div className="relative z-10 p-6 md:p-8 flex flex-col sm:flex-row items-center sm:items-end gap-5">
          {/* Avatar with photo upload */}
          <div className="relative flex-shrink-0">
            <motion.div
              whileHover={{ scale: 1.03 }}
              className="w-32 h-32 md:w-36 md:h-36 rounded-full overflow-hidden flex items-center justify-center text-5xl md:text-6xl font-extrabold text-white shadow-2xl border-[3px] border-white/15 ring-4 ring-black/30 cursor-pointer"
              style={{ background: avatarUrl ? undefined : gradient }}
              onClick={() => avatarInputRef.current?.click()}
            >
              {avatarUrl
                ? <img src={avatarUrl} className="w-full h-full object-cover" alt="Your avatar" />
                : avatarLetter
              }
            </motion.div>
            {/* Ambient glow behind avatar */}
            <div className="absolute inset-0 -z-10 rounded-full blur-2xl opacity-30 pointer-events-none"
              style={{ background: gradient, transform: "scale(1.4)" }} />
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => avatarInputRef.current?.click()}
              className="absolute bottom-1 right-1 w-9 h-9 rounded-full bg-primary/90 flex items-center justify-center shadow-lg border-2 border-background hover:bg-primary transition-colors"
              title="Change photo"
            >
              <Camera className="w-4 h-4 text-primary-foreground" />
            </motion.button>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarChange}
            />
          </div>

          <div className="flex-1 text-center sm:text-left">
            <p className="text-[10px] font-black text-white/25 uppercase tracking-[0.2em] mb-1.5">Your Profile</p>

            {editing ? (
              <div className="flex items-center gap-2 justify-center sm:justify-start">
                <input
                  autoFocus
                  value={editVal}
                  onChange={e => setEditVal(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") save(); if (e.key === "Escape") cancel(); }}
                  className="bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-2xl font-extrabold text-white focus:outline-none focus:border-white/40 w-full max-w-[240px] backdrop-blur-sm"
                  maxLength={32}
                />
                <button onClick={save} className="w-9 h-9 rounded-xl bg-primary/20 text-primary flex items-center justify-center hover:bg-primary/30 transition-colors border border-primary/20">
                  <Check className="w-4 h-4" />
                </button>
                <button onClick={cancel} className="w-9 h-9 rounded-xl bg-white/8 text-white/50 flex items-center justify-center hover:bg-white/12 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3 justify-center sm:justify-start">
                <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight leading-none">{name}</h1>
                <button onClick={() => setEditing(true)}
                  className="w-8 h-8 rounded-lg bg-white/8 text-white/40 flex items-center justify-center hover:bg-white/15 hover:text-white/70 transition-all">
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Stats row */}
            <div className="flex items-center gap-1.5 mt-4 justify-center sm:justify-start flex-wrap">
              {[
                { value: totalLiked, label: "Liked", icon: Heart, color: "text-red-400" },
                { value: totalPlaylists, label: "Playlists", icon: ListMusic, color: "text-sky-400" },
                { value: totalPlays.toLocaleString(), label: "Plays", icon: Play, color: "text-emerald-400" },
              ].map(s => (
                <div key={s.label} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-white/[0.07]" style={{ background: "rgba(255,255,255,0.04)" }}>
                  <s.icon className={cn("w-3 h-3", s.color)} />
                  <span className="text-[11px] font-bold text-foreground/70">{s.value}</span>
                  <span className="text-[9px] text-white/30">{s.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>

      {/* ── TAB BAR ──────────────────────────────────────────────── */}
      <div className="flex gap-5 border-b border-white/[0.07] overflow-x-auto pb-0 mb-5" style={{ scrollbarWidth: "none" }}>
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "relative flex items-center gap-1.5 py-2.5 px-1 text-sm font-bold whitespace-nowrap transition-all flex-shrink-0 border-b-2",
              activeTab === tab.id
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground/50 hover:text-muted-foreground"
            )}
          >
            <tab.icon className="w-3.5 h-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── TAB CONTENT ─────────────────────────────────────────── */}
      <AnimatePresence mode="wait">

        {/* PROFILE TAB */}
        {activeTab === "profile" && (
          <motion.div key="profile"
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }} className="space-y-5">

            {/* Listening Summary */}
            <div className="rounded-2xl p-5 border border-white/[0.06] relative overflow-hidden"
              style={{ background: "linear-gradient(135deg, rgba(255,77,77,0.1) 0%, rgba(255,140,50,0.07) 50%, rgba(120,80,220,0.08) 100%)" }}>
              <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent" />
              <div className="absolute top-0 right-0 w-32 h-32 rounded-full opacity-12 blur-3xl pointer-events-none"
                style={{ background: "var(--primary)" }} />
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-4">
                  <Clock className="w-4 h-4 text-primary" />
                  <p className="text-[10px] font-black text-muted-foreground/50 uppercase tracking-[0.15em]">Listening Summary</p>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-4">
                  <div>
                    <div className="text-2xl font-extrabold text-foreground leading-none">{totalPlays.toLocaleString()}</div>
                    <div className="text-[11px] text-muted-foreground/60 mt-1">Total plays</div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-foreground leading-none">~{estimatedMinutes.toLocaleString()}</div>
                    <div className="text-[11px] text-muted-foreground/60 mt-1">Minutes listened</div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-foreground leading-none">{totalArtists}</div>
                    <div className="text-[11px] text-muted-foreground/60 mt-1">Artists explored</div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-foreground leading-none">{totalLiked}</div>
                    <div className="text-[11px] text-muted-foreground/60 mt-1">Songs saved</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Member Since + Streak + Fav Time Row */}
            <div className="grid grid-cols-3 gap-2">
              {/* Member Since */}
              <div className="rounded-2xl p-3.5 border border-white/[0.06] text-center" style={{ background: "rgba(255,255,255,0.03)" }}>
                <Calendar className="w-4 h-4 text-primary mx-auto mb-1.5" />
                <div className="text-sm font-extrabold text-foreground leading-none">
                  {memberSince ? memberSince.toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "—"}
                </div>
                <div className="text-[9px] text-muted-foreground/50 mt-1 uppercase tracking-wider">Member since</div>
              </div>
              {/* Listening Streak */}
              <div className="rounded-2xl p-3.5 border border-white/[0.06] text-center" style={{ background: "rgba(255,255,255,0.03)" }}>
                <Flame className={cn("w-4 h-4 mx-auto mb-1.5", listeningStreak > 0 ? "text-orange-400" : "text-muted-foreground/40")} />
                <div className="text-sm font-extrabold text-foreground leading-none">
                  {listeningStreak > 0 ? `${listeningStreak}d` : "—"}
                </div>
                <div className="text-[9px] text-muted-foreground/50 mt-1 uppercase tracking-wider">Day streak</div>
              </div>
              {/* Fav Time */}
              <div className="rounded-2xl p-3.5 border border-white/[0.06] text-center" style={{ background: "rgba(255,255,255,0.03)" }}>
                <favTimeOfDay.icon className="w-4 h-4 text-primary mx-auto mb-1.5" />
                <div className="text-sm font-extrabold text-foreground leading-none">{favTimeOfDay.label}</div>
                <div className="text-[9px] text-muted-foreground/50 mt-1 uppercase tracking-wider">Peak time</div>
              </div>
            </div>

            {/* Top Artists */}
            {topArtists.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-2.5 px-1">
                  <Mic2 className="w-3.5 h-3.5 text-primary/60" />
                  <span className="text-[10px] font-black text-muted-foreground/50 uppercase tracking-[0.15em]">Top Artists</span>
                </div>
                <div className="flex gap-2.5 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
                  {topArtists.map((artist, i) => (
                    <div key={artist.name} className="flex-shrink-0 w-[100px] text-center group">
                      <div className="relative w-[80px] h-[80px] rounded-full mx-auto mb-2 overflow-hidden ring-2 ring-white/[0.06] group-hover:ring-primary/30 transition-all">
                        {artist.artwork
                          ? <img src={artist.artwork} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          : <div className="w-full h-full flex items-center justify-center" style={{ background: generateGradient(artist.name) }}>
                              <span className="text-xl font-extrabold text-white">{artist.name.charAt(0).toUpperCase()}</span>
                            </div>
                        }
                        <div className="absolute top-0 left-0 w-5 h-5 rounded-full bg-primary flex items-center justify-center -ml-1 -mt-1 shadow-md">
                          <span className="text-[9px] font-black text-primary-foreground">#{i + 1}</span>
                        </div>
                      </div>
                      <p className="text-[11px] font-semibold text-foreground/80 truncate">{artist.name}</p>
                      <p className="text-[9px] text-muted-foreground/40">{artist.count} liked</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Top Genres */}
            {topGenres.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-2.5 px-1">
                  <Globe className="w-3.5 h-3.5 text-primary/60" />
                  <span className="text-[10px] font-black text-muted-foreground/50 uppercase tracking-[0.15em]">Top Genres</span>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
                  {topGenres.map((genre, i) => (
                    <div key={genre.name} className="flex-shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl border border-white/[0.06] hover:border-white/10 transition-colors" style={{ background: "rgba(255,255,255,0.03)" }}>
                      <span className="text-[10px] font-black text-primary/60">#{i + 1}</span>
                      <span className="text-[12px] font-bold text-foreground">{genre.name}</span>
                      <span className="text-[9px] text-muted-foreground/40">{genre.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Achievements */}
            <div>
              <div className="flex items-center gap-2 mb-2.5 px-1">
                <Trophy className="w-3.5 h-3.5 text-primary/60" />
                <span className="text-[10px] font-black text-muted-foreground/50 uppercase tracking-[0.15em]">Achievements</span>
                <span className="text-[9px] text-muted-foreground/30 ml-auto">{badges.filter(b => b.unlocked).length}/{badges.length}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {badges.map(badge => {
                  const rarityColor = badge.rarity === "legendary" ? "#f43f5e" : badge.rarity === "epic" ? "#8b5cf6" : badge.rarity === "rare" ? "#f59e0b" : "#6b7280";
                  return (
                    <button key={badge.label} onClick={() => setSelectedBadge(badge)} className={cn(
                      "flex items-center gap-2.5 px-3 py-2.5 rounded-xl border transition-all text-left",
                      badge.unlocked ? "border-white/[0.06] hover:border-white/15 hover:bg-white/[0.04] active:scale-[0.97]" : "border-white/[0.03] opacity-40 hover:opacity-55"
                    )} style={{ background: badge.unlocked ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.01)" }}>
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 relative" style={{ background: badge.unlocked ? `${badge.color}18` : "rgba(255,255,255,0.04)" }}>
                        <badge.icon className="w-4 h-4" style={{ color: badge.unlocked ? badge.color : "#555" }} />
                        {badge.unlocked && (
                          <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-green-500 flex items-center justify-center">
                            <Check className="w-2 h-2 text-white" strokeWidth={3} />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="text-[11px] font-bold text-foreground truncate">{badge.label}</p>
                          <span className="text-[7px] font-black uppercase px-1 py-0.5 rounded" style={{ color: rarityColor, background: `${rarityColor}15` }}>{badge.rarity}</span>
                        </div>
                        <p className="text-[9px] text-muted-foreground/40 truncate">{badge.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Music Taste */}
            {(userArtists.length > 0 || userLanguages.length > 0) && (
              <>
                <div className="flex items-center gap-3 py-1">
                  <div className="flex-1 h-px bg-gradient-to-r from-transparent via-white/[0.08] to-transparent" />
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[0.06]" style={{ background: "rgba(255,255,255,0.02)" }}>
                    <Sparkles className="w-2.5 h-2.5 text-primary/50" />
                    <span className="text-[8px] font-black uppercase tracking-[0.25em] text-muted-foreground/30">Taste</span>
                  </div>
                  <div className="flex-1 h-px bg-gradient-to-r from-transparent via-white/[0.08] to-transparent" />
                </div>
                <Section title="Music Taste">
                {userLanguages.length > 0 && (
                  <div className="px-4 py-3.5">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-8 h-8 rounded-xl bg-white/7 flex items-center justify-center flex-shrink-0">
                        <Globe className="w-4 h-4 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">Languages</p>
                        <p className="text-xs text-muted-foreground/60">Your preferred music languages</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-2 pl-10">
                      {userLanguages.map(lang => (
                        <span key={lang} className="px-2.5 py-1 rounded-full bg-white/5 text-[10px] font-black uppercase tracking-widest text-foreground/70 border border-white/10 shadow-sm">
                          {lang}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {userArtists.length > 0 && (
                  <div className="px-4 py-3.5">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-8 h-8 rounded-xl bg-white/7 flex items-center justify-center flex-shrink-0">
                        <Mic2 className="w-4 h-4 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">Favourite Artists</p>
                        <p className="text-xs text-muted-foreground/60">Selected during setup</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-2 pl-10">
                      {userArtists.map(artist => (
                        <span key={artist} className="px-2.5 py-1 rounded-full bg-primary/10 text-[10px] font-black uppercase tracking-widest text-primary border border-primary/18 shadow-sm">
                          {artist}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </Section>
              </>
            )}

            {/* Photo management */}
            {avatarUrl && (
              <Section title="Profile Photo">
                <div className="flex items-center gap-3.5 px-4 py-3.5">
                  <img src={avatarUrl} className="w-12 h-12 rounded-full object-cover flex-shrink-0 border border-white/15" alt="Avatar" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">Current photo</p>
                    <p className="text-xs text-muted-foreground/60">Tap your avatar above to change it</p>
                  </div>
                  <button onClick={removeAvatar}
                    className="text-xs font-semibold text-red-400 hover:text-red-300 transition-colors px-3 py-1.5 rounded-lg hover:bg-red-500/10">
                    Remove
                  </button>
                </div>
              </Section>
            )}
          </motion.div>
        )}

        {/* PLAYBACK TAB */}
        {activeTab === "playback" && (
          <motion.div key="playback"
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }} className="space-y-4">

            <Section title="Audio Quality">
              {QUALITY_OPTIONS.map(opt => (
                <button key={opt.value} className="w-full text-left"
                  onClick={() => { setQuality(opt.value); usSet(QUALITY_KEY, opt.value); updateQuality(opt.value); syncSettings({ quality: opt.value }); }}>
                  <div className="flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/4 transition-colors">
                    <div className="w-8 h-8 rounded-xl bg-white/7 flex items-center justify-center flex-shrink-0">
                      <Volume2 className="w-4 h-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{opt.label}</p>
                      <p className="text-xs text-muted-foreground/60">{opt.sub}</p>
                    </div>
                    {quality === opt.value && (
                      <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                        <Check className="w-3 h-3 text-primary-foreground" />
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </Section>

            {/* Sleep Timer */}
            <Section title="Sleep Timer">
              <div className="px-4 py-3.5">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-xl bg-white/7 flex items-center justify-center flex-shrink-0">
                    <Clock className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-foreground">Auto-stop playback</p>
                    <p className="text-xs text-muted-foreground/60">
                      {sleepTimer ? `Stops in ${sleepRemainingMs ? Math.ceil(sleepRemainingMs / 60000) : sleepTimer} min` : "Not active"}
                    </p>
                  </div>
                  {sleepTimer && (
                    <button onClick={() => setSleepTimer(null)}
                      className="text-xs font-semibold text-red-400 hover:text-red-300 px-2 py-1 rounded-lg hover:bg-red-500/10 transition-colors">
                      Cancel
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {([15, 30, 45, 60] as const).map(mins => (
                    <button
                      key={mins}
                      onClick={() => setSleepTimer(sleepTimer === mins ? null : mins)}
                      className={cn(
                        "py-2.5 rounded-xl text-xs font-bold border transition-all",
                        sleepTimer === mins
                          ? "bg-primary/15 border-primary/30 text-primary"
                          : "border-white/[0.06] text-muted-foreground hover:bg-white/[0.04] hover:border-white/10"
                      )}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>
            </Section>

            <Section title="Playback">
              <Row icon={Zap} label="Autoplay" description="Continue with similar tracks when queue ends">
                <Toggle checked={autoplayEnabled} onChange={setAutoplayEnabled} />
              </Row>
            </Section>

            <Section title="Privacy">
              <Row icon={Shield} label="Private Listening Mode" description="Don't record plays to history">
                <Toggle checked={privateMode} onChange={(v) => { setPrivateMode(v); usSet(PRIVATE_MODE_KEY, String(v)); updatePrivateMode(v); syncSettings({ privateMode: v }); }} />
              </Row>
            </Section>

            <div className="rounded-2xl border border-white/[0.06] px-4 py-3.5" style={{ background: "rgba(255,255,255,0.02)" }}>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-primary/12 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Volume2 className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">System Volume</p>
                  <p className="text-xs text-muted-foreground/60 mt-0.5 leading-relaxed">
                    Use your device's hardware volume buttons to control playback volume. The app volume slider in the player maps directly to system audio.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* ABOUT TAB */}
        {activeTab === "about" && (
          <motion.div key="about"
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }} className="space-y-4">

            <div className="relative rounded-3xl border border-white/[0.06] p-6 text-center overflow-hidden"
              style={{ background: "linear-gradient(135deg, rgba(255,77,77,0.08) 0%, rgba(14,165,233,0.06) 50%, rgba(139,92,246,0.08) 100%)" }}>
              <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent" />
              <div className="absolute top-0 right-0 w-40 h-40 rounded-full opacity-10 blur-3xl pointer-events-none"
                style={{ background: "var(--primary)" }} />
              <div className="relative z-10">
                <div className="w-14 h-14 rounded-2xl bg-primary/15 text-primary flex items-center justify-center mx-auto mb-3">
                  <Disc3 className="w-7 h-7" />
                </div>
                <h2 className="text-2xl font-serif font-bold text-foreground">vynyl</h2>
                <button
                  onClick={handleVersionTap}
                  className="text-sm text-muted-foreground mt-1 hover:text-foreground transition-colors cursor-pointer"
                >
                  Version 1.5.3
                </button>
                <p className="text-xs text-muted-foreground/50 mt-3 max-w-xs mx-auto leading-relaxed">
                  A premium personal music streaming experience with a warm, vinyl-inspired aesthetic.
                </p>
              </div>
            </div>

            <Section title="What's New">
              <div className="px-4 py-3.5">
                <div className="flex items-center gap-2 mb-2">
                  <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary text-[10px] font-bold uppercase">New</span>
                  <span className="text-xs text-muted-foreground/50">July 2026</span>
                </div>
                <ul className="space-y-1.5">
                  {[
                    "Profile with avatar, stats & listening history",
                    "Smart shuffle that avoids recently played tracks",
                    "Share tracks, playlists, albums & artists",
                    "Sleep timer with auto-stop",
                  ].map((item, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground/70">
                      <span className="w-1 h-1 rounded-full bg-primary/60 mt-1.5 flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </Section>

            <Section title="Legal">
              <Row icon={Shield} label="Privacy Policy" description="How your data is handled" href="/privacy" />
              <Row icon={Info} label="Terms of Service" description="Usage terms and conditions" href="/terms" />
            </Section>

            {/* Rate the App */}
            <Section title="Rate the App">
              <div className="p-4 text-center">
                <p className="text-xs text-muted-foreground/50 mb-3">Love Vynyl? Leave a rating — it really helps!</p>
                <div className="flex items-center justify-center gap-1 mb-3">
                  {[1, 2, 3, 4, 5].map(s => (
                    <button
                      key={s}
                      onClick={() => { setRated(s); }}
                    >
                      <Star
                        className={cn(
                          "w-8 h-8 transition-colors",
                          s <= rated ? "text-amber-400 fill-amber-400" : "text-white/15"
                        )}
                      />
                    </button>
                  ))}
                </div>
                {rated === 0 && <p className="text-[10px] text-muted-foreground/30">Tap a star to rate</p>}
                {rated > 0 && (
                  <p className="text-xs text-primary font-medium">
                    {rated < 3 ? "Thanks for your feedback!" : rated < 5 ? "Glad you like it!" : "You're awesome! Thanks!"}
                  </p>
                )}
              </div>
            </Section>

            {/* FAQ */}
            <Section title="Frequently Asked Questions">
              {[
                {
                  q: "Where does the music come from?",
                  a: "Vynyl has its own curated music catalog with millions of tracks spanning every genre and era. Our library is constantly growing with new releases and classics.",
                },
                {
                  q: "Is Vynyl free?",
                  a: "Yes! Vynyl is completely free to use. There are no hidden charges, premium tiers, or paywalls. Just open the app and enjoy.",
                },
                {
                  q: "Do I need an account?",
                  a: "Yes. You'll need to create an account on our website first before you can use the app. Your account keeps your liked tracks, playlists, and preferences in sync across sessions.",
                },
                {
                  q: "Can I use Vynyl offline?",
                  a: "Vynyl requires an active internet connection to stream music. Your liked tracks and playlists are synced to your account so they're ready when you come back online.",
                },
                {
                  q: "Why do some tracks not play?",
                  a: "Occasionally a track may be temporarily unavailable due to licensing or regional restrictions. Vynyl will notify you and suggest alternatives when this happens.",
                },
                {
                  q: "How do I report a bug?",
                  a: "Go to the Developer tab and tap 'Report a Bug' or email sidhuxgodofficial@gmail.com directly.",
                },
              ].map((faq, i) => (
                <FaqItem key={i} question={faq.q} answer={faq.a} />
              ))}
            </Section>
          </motion.div>
        )}

        {/* DEVELOPER TAB */}
        {activeTab === "developer" && (
          <motion.div key="developer"
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }} className="space-y-4">

            {/* Hero */}
            <div className="relative rounded-3xl border border-white/[0.06] p-6 text-center overflow-hidden"
              style={{ background: "linear-gradient(135deg, rgba(249,115,22,0.08) 0%, rgba(239,68,68,0.06) 50%, rgba(245,158,11,0.08) 100%)" }}>
              <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent" />
              <div className="absolute top-0 right-0 w-40 h-40 rounded-full opacity-10 blur-3xl pointer-events-none"
                style={{ background: "var(--primary)" }} />
              <div className="relative z-10">
                <div className="w-16 h-16 rounded-2xl overflow-hidden border border-white/10 mx-auto mb-3 shadow-lg">
                  <img src="/developer-avatar.jpg" alt="SIDHUxGOD" className="w-full h-full object-cover" />
                </div>
                <h2 className="text-xl font-serif font-bold text-foreground">SIDHUxGOD</h2>
                <p className="text-xs text-muted-foreground/60 mt-1">Solo developer, building Vynyl for the love of music</p>
                <p className="text-xs text-muted-foreground/50 mt-3 max-w-xs mx-auto leading-relaxed">
                  Hey! I'm <span className="text-foreground font-semibold">SIDHUxGOD</span> — the person behind Vynyl.
                  I built this app because I wanted a cleaner, more personal way to enjoy music.
                  Every feature is shaped by real listening habits, not algorithms.
                </p>
              </div>
            </div>

            {/* Social Links */}
            <Section title="Social Links">
              <a href="https://github.com/SIDHUxGOD" target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/4 transition-colors group">
                <div className="w-8 h-8 rounded-xl bg-white/7 flex items-center justify-center flex-shrink-0">
                  <svg className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">GitHub</p>
                  <p className="text-xs text-muted-foreground/50 truncate">github.com/SIDHUxGOD</p>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground/30 flex-shrink-0" />
              </a>
              <a href="https://x.com/SIDHUxGOD" target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/4 transition-colors group">
                <div className="w-8 h-8 rounded-xl bg-white/7 flex items-center justify-center flex-shrink-0">
                  <svg className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">Twitter / X</p>
                  <p className="text-xs text-muted-foreground/50 truncate">@SIDHUxGOD</p>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground/30 flex-shrink-0" />
              </a>
              <a href="https://instagram.com/realsidhuxgod" target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/4 transition-colors group">
                <div className="w-8 h-8 rounded-xl bg-white/7 flex items-center justify-center flex-shrink-0">
                  <svg className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">Instagram</p>
                  <p className="text-xs text-muted-foreground/50 truncate">@realsidhuxgod</p>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground/30 flex-shrink-0" />
              </a>
              <a href="https://t.me/SIDHUxGOD" target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/4 transition-colors group">
                <div className="w-8 h-8 rounded-xl bg-white/7 flex items-center justify-center flex-shrink-0">
                  <svg className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">Telegram</p>
                  <p className="text-xs text-muted-foreground/50 truncate">@SIDHUxGOD</p>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground/30 flex-shrink-0" />
              </a>
<a href="https://discord.gg/4fbeHtvcw" target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/4 transition-colors group">
                  <div className="w-8 h-8 rounded-xl bg-white/7 flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189z"/>
</svg>
</div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">Discord</p>
                  <p className="text-xs text-muted-foreground/50 truncate">discord.gg/4fbeHtvcw</p>
</div>
                <ChevronRight className="w-4 h-4 text-muted-foreground/30 flex-shrink-0" />
              </a>
            </Section>

            {/* Community */}
            <Section title="Community">
              <a href="https://t.me/vynylapp" target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/4 transition-colors group">
                <div className="w-8 h-8 rounded-xl bg-white/7 flex items-center justify-center flex-shrink-0">
                  <svg className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">Telegram Channel</p>
                  <p className="text-xs text-muted-foreground/50 truncate">t.me/vynylapp</p>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground/30 flex-shrink-0" />
              </a>
              <a href="https://discord.gg/4fbeHtvcw" target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/4 transition-colors group">
                <div className="w-8 h-8 rounded-xl bg-white/7 flex items-center justify-center flex-shrink-0">
                  <svg className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189z"/>
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">Discord Server</p>
                  <p className="text-xs text-muted-foreground/50 truncate">discord.gg/4fbeHtvcw</p>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground/30 flex-shrink-0" />
              </a>
            </Section>

            {/* Support */}
            <Section title="Support the Project">
              <a href="https://buymeachai.in/sidhuxgod" target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/4 transition-colors group">
                <div className="w-8 h-8 rounded-xl bg-white/7 flex items-center justify-center flex-shrink-0">
                  <svg className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M20.216 6.997l.003.003c.356.36.585.86.585 1.407v7.2c0 1.17-.94 2.113-2.098 2.113H5.298C4.148 17.72 3.21 16.776 3.21 15.607v-7.2c0-.548.23-1.05.587-1.41a2.096 2.096 0 0 1 1.51-.627h13.4c.567 0 1.097.235 1.509.627zM5.298 16.53h13.404c.397 0 .72-.324.72-.72v-7.2c0-.396-.323-.72-.72-.72H5.298c-.397 0-.72.324-.72.72v7.2c0 .396.323.72.72.72zM7.68 10.298c-.552 0-1-.448-1-1s.448-1 1-1 1 .448 1 1-.448 1-1 1zm4.56 0c-.552 0-1-.448-1-1s.448-1 1-1 1 .448 1 1-.448 1-1 1zm4.56 0c-.552 0-1-.448-1-1s.448-1 1-1 1 .448 1 1-.448 1-1 1zM12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2z"/>
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">Buy Me a Chai</p>
                  <p className="text-xs text-muted-foreground/50 truncate">Support with a small donation</p>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground/30 flex-shrink-0" />
              </a>
            </Section>

            {/* Contact */}
            <Section title="Contact">
              <a href="mailto:sidhuxgodofficial@gmail.com"
                className="flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/4 transition-colors group">
                <div className="w-8 h-8 rounded-xl bg-white/7 flex items-center justify-center flex-shrink-0">
                  <svg className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">Email</p>
                  <p className="text-xs text-muted-foreground/50 truncate">sidhuxgodofficial@gmail.com</p>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground/30 flex-shrink-0" />
              </a>
            </Section>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── END OF PAGE ─────────────────────────────────────────────── */}
      <div className="flex flex-col items-center gap-3 pt-8 pb-4">
        <div className="w-10 h-10 rounded-full bg-white/[0.04] border border-white/[0.06] flex items-center justify-center">
          <Disc3 className="w-4 h-4 text-white/20" />
        </div>
        <div className="text-center">
          <p className="text-[11px] font-bold text-foreground/25">That's everything</p>
          <p className="text-[10px] text-muted-foreground/15 mt-0.5">You've reached the end</p>
        </div>
      </div>

      {/* ── ACHIEVEMENT POPUP ─────────────────────────────────────────── */}
      <AnimatePresence>
        {selectedBadge && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6"
            style={{ background: "rgba(0,0,0,0.75)", backdropFilter: "blur(10px)" }}
            onClick={() => setSelectedBadge(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              className="w-full max-w-sm rounded-3xl border border-white/10 overflow-hidden shadow-2xl"
              style={{ background: "rgba(13,13,13,0.98)" }}
              onClick={e => e.stopPropagation()}
            >
              {/* Header with icon */}
              <div className="relative px-6 pt-8 pb-6 text-center">
                <div className="absolute inset-0 opacity-10" style={{ background: `linear-gradient(135deg, ${selectedBadge.color}40, transparent)` }} />
                <div className="relative">
                  <div className="w-20 h-20 rounded-2xl mx-auto mb-4 flex items-center justify-center relative"
                    style={{ background: selectedBadge.unlocked ? `${selectedBadge.color}20` : "rgba(255,255,255,0.05)", border: `2px solid ${selectedBadge.unlocked ? `${selectedBadge.color}40` : "rgba(255,255,255,0.08)"}` }}>
                    <selectedBadge.icon className="w-9 h-9" style={{ color: selectedBadge.unlocked ? selectedBadge.color : "#555" }} />
                    {selectedBadge.unlocked && (
                      <div className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-green-500 flex items-center justify-center shadow-lg">
                        <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />
                      </div>
                    )}
                  </div>
                  <h3 className="text-xl font-black text-foreground mb-1">{selectedBadge.label}</h3>
                  <div className="flex items-center justify-center gap-2 mb-3">
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full"
                      style={{ color: selectedBadge.rarity === "legendary" ? "#f43f5e" : selectedBadge.rarity === "epic" ? "#8b5cf6" : selectedBadge.rarity === "rare" ? "#f59e0b" : "#6b7280",
                        background: `${selectedBadge.rarity === "legendary" ? "#f43f5e" : selectedBadge.rarity === "epic" ? "#8b5cf6" : selectedBadge.rarity === "rare" ? "#f59e0b" : "#6b7280"}18` }}>
                      {selectedBadge.rarity}
                    </span>
                  </div>
                </div>
              </div>

              {/* Details */}
              <div className="px-6 pb-6 space-y-4">
                <p className="text-sm text-muted-foreground text-center">{selectedBadge.desc}</p>

                {/* Status */}
                <div className="flex items-center gap-3 p-3 rounded-xl border" style={{ background: selectedBadge.unlocked ? "rgba(34,197,94,0.08)" : "rgba(255,255,255,0.03)", borderColor: selectedBadge.unlocked ? "rgba(34,197,94,0.2)" : "rgba(255,255,255,0.06)" }}>
                  <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ background: selectedBadge.unlocked ? "rgba(34,197,94,0.15)" : "rgba(255,255,255,0.06)" }}>
                    {selectedBadge.unlocked
                      ? <Check className="w-5 h-5 text-green-400" />
                      : <div className="w-2.5 h-2.5 rounded-full bg-white/20" />
                    }
                  </div>
                  <div>
                    <p className="text-sm font-bold" style={{ color: selectedBadge.unlocked ? "#4ade80" : "rgba(255,255,255,0.4)" }}>
                      {selectedBadge.unlocked ? "Achievement Unlocked" : "Still Pending"}
                    </p>
                    <p className="text-[11px] text-muted-foreground/50 mt-0.5">
                      {selectedBadge.unlocked ? "You've earned this badge!" : "Keep using Vynyl to unlock this"}
                    </p>
                  </div>
                </div>

                {/* Close button */}
                <button onClick={() => setSelectedBadge(null)}
                  className="w-full py-3 rounded-xl bg-white/[0.06] text-sm font-bold text-foreground/60 hover:bg-white/[0.10] hover:text-foreground transition-colors border border-white/[0.07]">
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
