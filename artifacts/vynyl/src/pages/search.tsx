import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useSearch, getSearchQueryKey, useListTracks, getListTracksQueryKey, useGetFollowedArtists, getGetFollowedArtistsQueryKey, useGetSavedAlbums, getGetSavedAlbumsQueryKey } from "@workspace/api-client-react";
import { Search as SearchIcon, Music2, Mic2, Disc3, ListMusic, Loader2, Play, Pause, ListEnd, ListStart, Clock, X, TrendingUp, ChevronRight, Flame, Sparkles, Mic, Shuffle } from "lucide-react";
import { useDebounce } from "@/hooks/use-debounce";
import { generateGradient, formatDuration } from "@/lib/format";
import { Link, useLocation } from "wouter";
import { usePlayer } from "@/lib/player-context";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { ContextMenuButton, useContextMenuHandlers } from "@/components/track-context-menu";
import { getPrefs } from "@/lib/user-prefs";
import { trackSearch } from "@/lib/analytics";
import { usSet, usRemove, usGetRaw } from "@/lib/user-storage";
import { syncSearches } from "@/lib/user-data-sync";

// ─── Constants ───────────────────────────────────────────────────────────────

const RECENT_SEARCHES_KEY = "vynyl_recent_searches";
const LIKED_YT_META_KEY = "vynyl_liked_yt_meta";
const MAX_RECENT = 8;

const GENRE_CHIPS = [
  { label: "Hype", emoji: "🔥", query: "hype bangers 2025",          color: "#f97316" },
  { label: "Sad",  emoji: "💔", query: "sad emotional songs 2025",   color: "#818cf8" },
  { label: "Chill",emoji: "😌", query: "chill mellow playlist",      color: "#38bdf8" },
  { label: "Love", emoji: "❤️", query: "romantic love songs 2025",  color: "#f43f5e" },
  { label: "Gym",  emoji: "💪", query: "gym workout motivation",      color: "#f59e0b" },
  { label: "Hip-Hop",emoji:"🎤",query: "hip hop rap hits 2025",      color: "#a3a3a3" },
  { label: "R&B",  emoji: "🎷", query: "R&B soul songs 2025",        color: "#7c3aed" },
  { label: "Lofi", emoji: "🎧", query: "lofi beats study chill",     color: "#6366f1" },
  { label: "Party",emoji: "🎉", query: "party dance songs 2025",     color: "#ec4899" },
  { label: "Indie",emoji: "🎸", query: "indie alternative 2025",     color: "#4ade80" },
  { label: "Punjabi",emoji:"🥁",query: "top Punjabi songs 2025",     color: "#d97706" },
  { label: "Bollywood",emoji:"🎬",query:"top Bollywood songs 2025",  color: "#e11d48" },
  { label: "K-Pop",emoji: "💃", query: "K-Pop songs 2025",           color: "#a855f7" },
  { label: "Latin",emoji: "💃", query: "Latin hits 2025",            color: "#14b8a6" },
  { label: "Rock", emoji: "🤘", query: "rock songs hits",            color: "#64748b" },
  { label: "Classical",emoji:"🎻",query:"classical music masterpieces",color:"#92400e"},
];

// ─── Local storage helpers ────────────────────────────────────────────────────

function getRecentSearches(): string[] {
  try { return JSON.parse(usGetRaw(RECENT_SEARCHES_KEY) ?? "[]"); }
  catch { return []; }
}
function saveSearch(term: string) {
  const existing = getRecentSearches().filter(s => s !== term);
  const updated = [term, ...existing].slice(0, MAX_RECENT);
  usSet(RECENT_SEARCHES_KEY, updated);
  syncSearches(updated);
}
function removeSearch(term: string) {
  const updated = getRecentSearches().filter(s => s !== term);
  usSet(RECENT_SEARCHES_KEY, updated);
  syncSearches(updated);
}
function clearSearches() {
  usRemove(RECENT_SEARCHES_KEY);
  syncSearches([]);
}

// ─── YT Track Card ───────────────────────────────────────────────────────────

interface YtResult {
  videoId: string; title: string; artistName: string;
  artistBrowseId?: string | null;
  albumTitle: string | null; artworkUrl: string | null; durationMs: number; year: number | null;
}

const searchStagger = {
  hidden: { opacity: 0, y: 10 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { duration: 0.28, delay: i * 0.035, ease: "easeOut" as const },
  }),
};

function YtTrackCard({ result, index, allResults }: { result: YtResult; index: number; allResults: YtResult[] }) {
  const { playYtTrack, addToQueue, playNext, currentTrack, isPlaying } = usePlayer();
  const isActive = (currentTrack as any)?._ytVideoId === result.videoId;

  const meta = {
    videoId: result.videoId, title: result.title, artistName: result.artistName,
    artistBrowseId: result.artistBrowseId,
    albumTitle: result.albumTitle, artworkUrl: result.artworkUrl, durationMs: result.durationMs,
  };
  const queue = allResults.map(r => ({
    videoId: r.videoId, title: r.title, artistName: r.artistName,
    artistBrowseId: r.artistBrowseId,
    albumTitle: r.albumTitle, artworkUrl: r.artworkUrl, durationMs: r.durationMs,
  }));
  const ctxHandlers = useContextMenuHandlers({ kind: "yt" as const, meta, queue });

  return (
    <motion.div
      custom={index}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true }}
      variants={searchStagger}
      whileHover={{ x: 3 }}
      className={cn(
        "flex items-center gap-3 px-2 py-1.5 rounded-xl cursor-pointer group transition-colors relative",
        isActive ? "bg-primary/8 border border-primary/12" : "hover:bg-white/[0.045]"
      )}
      onClick={() => playYtTrack(meta, queue)}
      {...ctxHandlers}
    >
      {/* Ambient artwork glow */}
      {result.artworkUrl && (
        <div className="absolute -left-2 top-0 bottom-0 w-16 blur-2xl opacity-20 pointer-events-none">
          <img src={result.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt="" />
        </div>
      )}
      {/* Rank */}
      <div className="w-5 text-center flex-shrink-0 relative z-10">
        {isActive && isPlaying ? (
          <div className="flex items-end gap-[2px] justify-center">
            <div className="w-[2px] h-[8px] rounded-full bg-primary animate-bar-1" />
            <div className="w-[2px] h-[11px] rounded-full bg-primary animate-bar-2" />
            <div className="w-[2px] h-[6px] rounded-full bg-primary animate-bar-3" />
          </div>
        ) : (
          <>
            <span className="text-xs font-bold text-muted-foreground/25 group-hover:hidden tabular-nums">{index + 1}</span>
            <Play className="w-2.5 h-2.5 fill-current hidden group-hover:block mx-auto text-foreground/60" />
          </>
        )}
      </div>

      {/* Artwork */}
      <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 relative ring-1 ring-white/[0.06] z-10">
        {result.artworkUrl
          ? <img src={result.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt={result.title} />
          : <div className="w-full h-full" style={{ background: generateGradient(result.title) }} />
        }
        <div className={cn("absolute inset-0 bg-black/45 flex items-center justify-center transition-opacity", isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100")}>
          {isActive && isPlaying
            ? <Pause className="w-3.5 h-3.5 fill-white text-white" />
            : <Play className="w-3.5 h-3.5 fill-white text-white ml-0.5" />
          }
        </div>
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0 relative z-10">
        <div className={cn("text-[13px] font-semibold truncate", isActive ? "text-primary" : "text-foreground")}>{result.title}</div>
        <div className="text-[11px] text-muted-foreground/55 truncate mt-0.5">
          {result.artistName}
          {result.albumTitle && <span className="text-muted-foreground/30"> · {result.albumTitle}</span>}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity relative z-10" onClick={e => e.stopPropagation()}>
        <button onClick={e => { e.stopPropagation(); playNext(meta); }}
          className="p-1.5 rounded-lg text-muted-foreground/40 hover:text-primary hover:bg-primary/10 transition-all" title="Play next">
          <ListStart className="w-3 h-3" />
        </button>
        <button onClick={e => { e.stopPropagation(); addToQueue(meta); }}
          className="p-1.5 rounded-lg text-muted-foreground/40 hover:text-primary hover:bg-primary/10 transition-all" title="Add to queue">
          <ListEnd className="w-3 h-3" />
        </button>
        <ContextMenuButton track={{ kind: "yt" as const, meta, queue }} className="p-1.5 rounded-lg text-muted-foreground/40 hover:text-muted-foreground/70 transition-all" />
      </div>

      <div className="text-[10px] text-muted-foreground/30 font-mono flex-shrink-0 tabular-nums relative z-10">{formatDuration(result.durationMs)}</div>
    </motion.div>
  );
}

// ─── Artist circle ────────────────────────────────────────────────────────────
const artistImageCache = new Map<string, string>();
const pendingFetch = new Set<string>();

function preloadArtistImages(artists: { name: string; imageUrl?: string | null }[]) {
  const missing = artists
    .filter(a => !a.imageUrl && !artistImageCache.has(a.name) && !pendingFetch.has(a.name))
    .map(a => a.name);
  if (missing.length === 0) return;
  missing.forEach(n => pendingFetch.add(n));
  fetch("/api/ytmusic/artist-images", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ names: missing }),
  })
    .then(r => r.ok ? r.json() : {})
    .then((data: Record<string, string | null>) => {
      for (const [name, url] of Object.entries(data)) {
        if (url) artistImageCache.set(name, url);
      }
    })
    .catch(() => {})
    .finally(() => missing.forEach(n => pendingFetch.delete(n)));
}

function ArtistCircle({ name, imageUrl, id, browseId }: { name: string; imageUrl?: string | null; id: number; browseId?: string | null }) {
  const [imgSrc, setImgSrc] = useState<string | null>(imageUrl ?? artistImageCache.get(name) ?? null);

  useEffect(() => {
    if (imageUrl) { setImgSrc(imageUrl); return; }
    if (artistImageCache.has(name)) { setImgSrc(artistImageCache.get(name)!); return; }
    const check = setInterval(() => {
      if (artistImageCache.has(name)) {
        setImgSrc(artistImageCache.get(name)!);
        clearInterval(check);
      }
    }, 200);
    return () => clearInterval(check);
  }, [name, imageUrl]);

  const href = browseId ? `/artists/${browseId}` : `/artists/${id}`;

  return (
    <Link href={href} className="group flex flex-col items-center gap-1.5">
      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden ring-1 ring-white/10 group-hover:ring-primary/40 transition-all flex items-center justify-center"
        style={{ background: imgSrc ? "none" : "rgba(255,255,255,0.04)" }}>
        {imgSrc ? (
          <img src={imgSrc} referrerPolicy="no-referrer" alt={name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-400" />
        ) : (
          <Music2 className="w-5 h-5 text-white/20" />
        )}
      </div>
      <p className="text-[11px] font-semibold text-muted-foreground/70 group-hover:text-primary transition-colors truncate w-full text-center max-w-[72px]">{name}</p>
    </Link>
  );
}

// ─── Album card ───────────────────────────────────────────────────────────────
function AlbumCard({ id, title, artistName, artworkUrl, browseId }: { id: number; title: string; artistName?: string | null; artworkUrl?: string | null; browseId?: string | null }) {
  const href = browseId ? `/albums/${browseId}` : `/albums/${id}`;
  return (
    <Link href={href} className="group flex-shrink-0 w-[130px]">
      <div className="w-[130px] h-[130px] rounded-xl overflow-hidden mb-2 relative shadow-md">
        {artworkUrl
          ? <img src={artworkUrl} referrerPolicy="no-referrer" alt={title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-400" />
          : <div className="w-full h-full" style={{ background: generateGradient(title) }} />
        }
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
          <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center shadow-xl opacity-0 group-hover:opacity-100 transition-opacity translate-y-2 group-hover:translate-y-0 duration-200">
            <Play className="w-3.5 h-3.5 fill-current text-primary-foreground ml-0.5" />
          </div>
        </div>
      </div>
      <p className="text-[12px] font-semibold truncate group-hover:text-primary transition-colors">{title}</p>
      {artistName && <p className="text-[10px] text-muted-foreground/55 truncate mt-0.5">{artistName}</p>}
    </Link>
  );
}

// ─── Section header ───────────────────────────────────────────────────────────
function SecHead({ icon: Icon, title, href, count, accent }: { icon: React.ElementType; title: string; href?: string; count?: number; accent?: string }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <div className="flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: "hsl(35 92% 52% / 0.1)" }}>
          <Icon className="w-3.5 h-3.5 text-primary" />
        </div>
        <span className="text-[14px] font-black tracking-tight">{title}</span>
        {count !== undefined && <span className="text-[10px] text-muted-foreground/40 font-bold tabular-nums">{count}</span>}
      </div>
      {href && (
        <Link href={href} className="flex items-center gap-0.5 text-[10px] text-primary font-bold hover:underline opacity-70 hover:opacity-100 transition-opacity">
          See all <ChevronRight className="w-2.5 h-2.5" />
        </Link>
      )}
    </div>
  );
}

// ─── Search Page ─────────────────────────────────────────────────────────────

type FilterTab = "all" | "songs" | "artists";

export default function Search() {
  const prefs = getPrefs();
  const userLanguages = prefs?.languages ?? [];
  const [location, setLocation] = useLocation();

  // Read initial query from URL
  const urlParams = new URLSearchParams(location.split("?")[1] || "");
  const initialQuery = urlParams.get("q") || "";
  const initialGenre = urlParams.get("genre") || null;
  const initialGenreQuery = urlParams.get("gq") || null;

  const [query, setQuery] = useState(initialQuery);
  const [activeGenre, setActiveGenre] = useState<string | null>(initialGenre);
  const [activeGenreQuery, setActiveGenreQuery] = useState<string | null>(initialGenreQuery);
  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const [recentSearches, setRecentSearches] = useState<string[]>(getRecentSearches);
  const [ytResults, setYtResults] = useState<YtResult[]>([]);
  const [ytArtists, setYtArtists] = useState<{ browseId: string; name: string; artworkUrl: string | null; subscribers: string }[]>([]);
  const [ytAlbums, setYtAlbums] = useState<{ browseId: string; title: string; artistName: string; artworkUrl: string | null; year: string | null; type: string }[]>([]);
  const [ytLoading, setYtLoading] = useState(false);
  const [genreYtResults, setGenreYtResults] = useState<YtResult[]>([]);
  const [genreYtLoading, setGenreYtLoading] = useState(false);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [showAllTracks, setShowAllTracks] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState<boolean | null>(null);
  const [voiceError, setVoiceError] = useState("");
  const [voiceInterim, setVoiceInterim] = useState("");
  const [ytResultLimit, setYtResultLimit] = useState(8);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [decadeFilter, setDecadeFilter] = useState<number | null>(null);
  const [smartSuggestions, setSmartSuggestions] = useState<{ label: string; query: string; emoji: string }[]>([]);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [ytTopTracks, setYtTopTracks] = useState<YtResult[]>([]);
  const [ytTopTracksLoading, setYtTopTracksLoading] = useState(true);
  const [bufferIdx, setBufferIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const micRef = useRef<any>(null);
  const { playYtTrack, playTrack, likedYtTracks } = usePlayer();

  // Get liked YT track metadata from localStorage
  type YtMeta = { videoId: string; title: string; artistName: string; artworkUrl?: string | null; durationMs?: number };
  const likedYtList = useMemo<YtMeta[]>(() => {
    try {
      const allMeta = JSON.parse(usGetRaw(LIKED_YT_META_KEY) || "{}") as Record<string, YtMeta>;
      return [...likedYtTracks].map(id => allMeta[id]).filter(Boolean).reverse();
    } catch { return []; }
  }, [likedYtTracks]);

  // Sync search state to URL (replace, don't push — so back button works correctly)
  useEffect(() => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (activeGenre) params.set("genre", activeGenre);
    if (activeGenreQuery) params.set("gq", activeGenreQuery);
    const qs = params.toString();
    const newUrl = qs ? `/search?${qs}` : "/search";
    if (location !== newUrl) {
      setLocation(newUrl, { replace: true });
    }
  }, [query, activeGenre, activeGenreQuery]);

  // Check voice support on mount
  useEffect(() => {
    const hasSR = !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
    setVoiceSupported(hasSR);
  }, []);

  const debouncedQuery = useDebounce(query, 380);
  const isTyping = query.length > 0;
  const isTextSearching = debouncedQuery.length > 1;
  const isSearching = isTextSearching || !!activeGenre;

  // Track searches (debounced, 2+ chars)
  useEffect(() => {
    if (debouncedQuery.length >= 2) {
      trackSearch(debouncedQuery);
    }
  }, [debouncedQuery]);

  // Buffer text rotation while loading
  const bufferTexts = [
    "Searching for your interests…",
    "Curating top tracks…",
    "Finding fresh picks…",
    "Loading more music…",
    "Almost there…",
  ];
  useEffect(() => {
    if (!ytTopTracksLoading || isSearching) return;
    const id = setInterval(() => setBufferIdx(i => (i + 1) % bufferTexts.length), 1800);
    return () => clearInterval(id);
  }, [ytTopTracksLoading, isSearching]);

  useEffect(() => {
    if (isSearching) { setYtTopTracksLoading(false); return; }
    const langQuery = userLanguages.length > 0 ? userLanguages[0] : "punjabi";
    let cancelled = false;
    setYtTopTracksLoading(true);
    fetch(`/api/ytmusic/search?q=${encodeURIComponent(langQuery)}`)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => {
        if (cancelled) return;
        const songs = Array.isArray(data) ? data : (data?.songs ?? []);
        if (!cancelled) setYtTopTracks(songs.slice(0, 20));
      })
      .catch(() => { if (!cancelled) setYtTopTracks([]); })
      .finally(() => { if (!cancelled) setYtTopTracksLoading(false); });
    return () => { cancelled = true; };
  }, [isSearching, userLanguages.join(",")]);

  const searchParams = { q: debouncedQuery || activeGenreQuery || "", type: "all" as const };
  const { data: results, isLoading: libLoading } = useSearch(searchParams, {
    query: { enabled: isSearching, queryKey: getSearchQueryKey(searchParams) }
  });

  const { data: allTracksData } = useListTracks(undefined, { query: { enabled: !isSearching, queryKey: getListTracksQueryKey() } });
  const topTracks = useMemo(() => allTracksData?.filter(t => t.liked) || [], [allTracksData]);
  const { data: allArtists } = useGetFollowedArtists({ query: { enabled: !isSearching, queryKey: getGetFollowedArtistsQueryKey() } });
  const { data: allAlbums } = useGetSavedAlbums({ query: { enabled: !isSearching, queryKey: getGetSavedAlbumsQueryKey() } });

  // Batch pre-fetch artist images when artist list loads
  useEffect(() => {
    if (allArtists && allArtists.length > 0) {
      preloadArtistImages(allArtists);
    }
  }, [allArtists]);

  // Also pre-fetch for search result artists
  useEffect(() => {
    if (results?.artists && results.artists.length > 0) {
      preloadArtistImages(results.artists);
    }
  }, [results?.artists]);

  // YT search for typed queries
  const debouncedYtQuery = useDebounce(query, 500);
  useEffect(() => {
    if (debouncedYtQuery.length < 2) { setYtResults([]); setYtArtists([]); setYtAlbums([]); return; }
    let cancelled = false;
    setYtLoading(true);
    fetch(`/api/ytmusic/search?q=${encodeURIComponent(debouncedYtQuery)}`)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => {
        if (cancelled) return;
        if (Array.isArray(data)) {
          setYtResults(data);
          setYtArtists([]);
          setYtAlbums([]);
        } else {
          setYtResults(Array.isArray(data.songs) ? data.songs : []);
          setYtArtists(Array.isArray(data.artists) ? data.artists : []);
          setYtAlbums(Array.isArray(data.albums) ? data.albums : []);
        }
      })
      .catch(() => { if (!cancelled) { setYtResults([]); setYtArtists([]); setYtAlbums([]); } })
      .finally(() => { if (!cancelled) setYtLoading(false); });
    return () => { cancelled = true; };
  }, [debouncedYtQuery]);

  useEffect(() => {
    if (!query) { setYtResults([]); setYtArtists([]); setYtAlbums([]); setYtLoading(false); }
  }, [query]);

  // Save search to history when results arrive
  useEffect(() => {
    if (debouncedYtQuery.length > 1 && ytResults.length > 0) {
      saveSearch(debouncedYtQuery);
      setRecentSearches(getRecentSearches());
    }
  }, [ytResults, debouncedYtQuery]);

  // YT search for genre chips
  useEffect(() => {
    if (!activeGenreQuery) { setGenreYtResults([]); return; }
    let cancelled = false;
    setGenreYtLoading(true);
    fetch(`/api/ytmusic/search?q=${encodeURIComponent(activeGenreQuery)}`)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => {
        if (cancelled) return;
        const songs = Array.isArray(data) ? data : (data?.songs ?? []);
        if (!cancelled) setGenreYtResults(songs);
      })
      .catch(() => { if (!cancelled) setGenreYtResults([]); })
      .finally(() => { if (!cancelled) setGenreYtLoading(false); });
    return () => { cancelled = true; };
  }, [activeGenreQuery]);

  const handleGenreChip = useCallback((chip: typeof GENRE_CHIPS[0]) => {
    setQuery(""); setYtResults([]);
    if (activeGenre === chip.label) {
      setActiveGenre(null); setActiveGenreQuery(null);
    } else {
      setActiveGenre(chip.label); setActiveGenreQuery(chip.query);
    }
  }, [activeGenre]);

  // Reset limit when query changes
  useEffect(() => { setYtResultLimit(8); }, [debouncedYtQuery]);



  // Ref-based so callbacks always see the latest value
  const listeningRef = useRef(false);

  const handleVoice = async () => {
    setVoiceError("");
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setVoiceError("Speech recognition not available in this browser");
      setVoiceSupported(false);
      return;
    }

    if (listeningRef.current) {
      listeningRef.current = false;
      setListening(false);
      setVoiceInterim("");
      try { micRef.current?.stop(); } catch {}
      return;
    }

    // Request mic permission first if possible
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(t => t.stop());
        // Small delay to let tracks fully release before SpeechRecognition acquires its own
        await new Promise(r => setTimeout(r, 150));
      } catch (err: any) {
        if (import.meta.env.DEV) console.warn("[voice] getUserMedia error:", err.name, err.message);
        const name = err.name || "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
          setVoiceError("Microphone access denied. Allow mic access in your browser settings and try again.");
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setVoiceError("No microphone found. Connect a microphone and try again.");
        } else if (name === "NotReadableError" || name === "TrackStartError") {
          setVoiceError("Microphone is in use by another app. Close other apps using the mic and try again.");
        } else {
          setVoiceError(`Could not access microphone (${name}). Check your device settings.`);
        }
        return;
      }
    }

    let recognition: any;
    try {
      recognition = new SR();
    } catch (err) {
      if (import.meta.env.DEV) console.error("[voice] constructor failed:", err);
      setVoiceError("Failed to initialize speech recognition");
      return;
    }

    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let accumulated = "";
    micRef.current = recognition;

    recognition.onresult = (e: any) => {
      try {
        let interim = "";
        let final = "";
        for (let i = 0; i < e.results.length; i++) {
          const result = e.results[i];
          if (result.isFinal) {
            final += (final ? " " : "") + result[0].transcript;
          } else {
            interim += result[0].transcript;
          }
        }
        if (final) {
          accumulated += (accumulated ? " " : "") + final;
        }
        setQuery(accumulated);
        setVoiceInterim(interim);
      } catch (err) {
        if (import.meta.env.DEV) console.error("[voice] onresult error:", err);
      }
    };

    recognition.onaudiostart = () => {};
    recognition.onaudioend = () => {};
    recognition.onspeechstart = () => {};
    recognition.onspeechend = () => {};

    recognition.onerror = (err: any) => {
      if (import.meta.env.DEV) console.warn("[voice] error:", err.error, err.message);
      if (err.error === "no-speech" || err.error === "aborted") return;
      if (err.error === "not-allowed") {
        setVoiceError("Microphone blocked. Allow mic access and try again.");
      } else {
        setVoiceError(`Voice error: ${err.error}`);
      }
      listeningRef.current = false;
      setListening(false);
      setVoiceInterim("");
    };

    recognition.onend = () => {
      if (listeningRef.current) {
        try {
          recognition.start();
        } catch (err) {
          if (import.meta.env.DEV) console.warn("[voice] restart failed:", err);
        }
      } else {
        setVoiceInterim("");
      }
    };

    listeningRef.current = true;
    setListening(true);
    setVoiceInterim("");
    try {
      recognition.start();
    } catch (err) {
      if (import.meta.env.DEV) console.error("[voice] start failed:", err);
      setVoiceError("Failed to start voice recognition");
      setListening(false);
      listeningRef.current = false;
    }
  };

  useEffect(() => () => { try { micRef.current?.stop(); } catch {} }, []);

  // Global Ctrl+K / Cmd+K to focus search
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // ── Smart suggestions based on library + time of day ──────────────────────
  useEffect(() => {
    if (isSearching) return; // Don't show when searching

    const hour = new Date().getHours();
    const isWeekend = [0, 6].includes(new Date().getDay());
    const suggestions: { label: string; query: string; emoji: string }[] = [];

    // Time-based suggestion
    if (hour < 12) suggestions.push({ label: "Morning energy", query: "morning energy upbeat", emoji: "🌅" });
    else if (hour < 17) suggestions.push({ label: "Afternoon vibes", query: "chill afternoon", emoji: "🌤️" });
    else if (hour < 21) suggestions.push({ label: "Evening wind-down", query: "sunset chill relax", emoji: "🌆" });
    else suggestions.push({ label: "Night mode", query: "night drive music", emoji: "🌙" });

    // Library-based suggestions
    if (topTracks && topTracks.length > 0) {
      const topArtist = topTracks[0].artistName;
      if (topArtist) suggestions.push({ label: `More ${topArtist}`, query: topArtist, emoji: "🎵" });
    }
    if (allArtists && allArtists.length > 0) {
      const randomArtist = allArtists[Math.floor(Math.random() * allArtists.length)];
      suggestions.push({ label: `Discover ${randomArtist.name}`, query: randomArtist.name, emoji: "🎤" });
    }

    // Weekend extra
    if (isWeekend) suggestions.push({ label: "Weekend party", query: "party dance bangers", emoji: "🎉" });
    else suggestions.push({ label: "Focus mode", query: "deep focus instrumental", emoji: "🎯" });

    setSmartSuggestions(suggestions.slice(0, 6));
  }, [isSearching, topTracks, allArtists]);

  const handleClear = () => {
    setQuery(""); setActiveGenre(null); setActiveGenreQuery(null);
    setYtResults([]); setGenreYtResults([]);
    inputRef.current?.focus();
  };

  const handleRecentSearch = (term: string) => {
    setQuery(term);
    setActiveGenre(null); setActiveGenreQuery(null);
    inputRef.current?.focus();
  };

  const handleRemoveRecent = (e: React.MouseEvent, term: string) => {
    e.stopPropagation();
    removeSearch(term);
    setRecentSearches(getRecentSearches());
  };

  const handleClearAll = () => { clearSearches(); setRecentSearches([]); };

  // Filtered YT results (deduplicate against library)
  const libTrackTitles = new Set((results?.tracks ?? []).map(t => t.title.toLowerCase()));
  const filteredYtResults = ytResults.filter(r => !libTrackTitles.has(r.title.toLowerCase()));

  const rawYtResults = activeGenre ? genreYtResults : filteredYtResults;
  const activeYtResults = decadeFilter
    ? rawYtResults.filter(r => r.year && Math.floor(r.year / 10) * 10 === decadeFilter)
    : rawYtResults;
  const activeYtLoading = activeGenre ? genreYtLoading : ytLoading;

  const hasLibResults = results && (
    (results.tracks?.length ?? 0) > 0 || (results.artists?.length ?? 0) > 0
  );

  // Genre-aware chips: put user's languages first
  const sortedChips = [...GENRE_CHIPS].sort((a, b) => {
    const aIsUserLang = userLanguages.some(l => a.label === l || a.query.includes(l));
    const bIsUserLang = userLanguages.some(l => b.label === l || b.query.includes(l));
    return (bIsUserLang ? 1 : 0) - (aIsUserLang ? 1 : 0);
  });

  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-6">

      {/* ── SEARCH BAR ─────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative group"
      >
        {/* Glass backdrop */}
        <div className="absolute inset-0 rounded-2xl opacity-0 group-focus-within:opacity-100 transition-opacity duration-500"
          style={{ background: "linear-gradient(135deg, hsl(35 92% 52% / 0.08), transparent)", boxShadow: "0 0 40px hsl(35 92% 52% / 0.06)" }}
        />
        {/* Focus glow ring */}
        <div className="absolute -inset-[3px] rounded-2xl opacity-0 group-focus-within:opacity-100 transition-all duration-500 blur-sm pointer-events-none"
          style={{ background: "linear-gradient(135deg, hsl(35 92% 52% / 0.3), hsl(35 92% 52% / 0.06))" }}
        />
        {/* Inner border highlight */}
        <div className="absolute inset-0 rounded-2xl border border-white/[0.04] group-focus-within:border-white/[0.08] transition-all duration-300 pointer-events-none z-20" />
        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground/50 z-10 transition-colors duration-300 group-focus-within:text-primary/70">
          {ytLoading ? <Loader2 className="w-4.5 h-4.5 animate-spin" /> : <SearchIcon className="w-4.5 h-4.5" />}
        </div>
        <input
          ref={inputRef}
          value={query}
          onChange={e => { setQuery(e.target.value); setActiveGenre(null); setActiveGenreQuery(null); setGenreYtResults([]); setShowSuggestions(e.target.value.length > 0 && e.target.value.length < 3); }}
          onFocus={() => setShowSuggestions(query.length > 0 && query.length < 3 && !debouncedQuery)}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
          onKeyDown={e => { if (e.key === "Escape") handleClear(); if (e.key === "Enter") setShowSuggestions(false); }}
          placeholder="Songs, artists, albums…"
          className="relative w-full h-12 pl-11 pr-20 rounded-2xl text-sm font-medium text-foreground placeholder:text-muted-foreground/35 border border-white/[0.06] focus:outline-none focus:border-white/[0.15] transition-all duration-300"
          style={{ background: "rgba(255,255,255,0.04)", backdropFilter: "blur(16px)" }}
        />
        {/* Voice search */}
        <button
          onClick={handleVoice}
          className={cn(
            "absolute right-3.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center transition-all z-20",
            listening
              ? "bg-primary text-primary-foreground scale-110 shadow-lg shadow-primary/30"
              : "text-muted-foreground/40 hover:text-foreground hover:bg-white/[0.06]"
          )}
        >
          <Mic className={cn("w-3.5 h-3.5", listening && "animate-pulse")} />
        </button>
        <AnimatePresence>
          {(query || activeGenre) ? (
            <motion.button
              key="clear"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              onClick={handleClear}
              className="absolute right-11 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white/[0.06] flex items-center justify-center text-muted-foreground/50 hover:bg-white/15 hover:text-foreground transition-all z-20"
            >
              <X className="w-3 h-3" />
            </motion.button>
          ) : (
            <motion.div
              key="hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute right-11 top-1/2 -translate-y-1/2 z-20 pointer-events-none"
            >
              <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold text-muted-foreground/30 border border-white/[0.06] bg-white/[0.03]">
                {navigator.platform?.includes("Mac") ? "⌘" : "Ctrl"}K
              </kbd>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* ── SUGGESTIONS DROPDOWN ───────────────────────────────────── */}
      <AnimatePresence>
        {showSuggestions && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="rounded-2xl border border-white/[0.08] overflow-hidden"
            style={{ background: "rgba(20,20,25,0.95)", backdropFilter: "blur(24px)" }}
          >
            {recentSearches.length > 0 && (
              <div className="p-3">
                <div className="flex items-center gap-1.5 mb-2">
                  <Clock className="w-3 h-3 text-muted-foreground/40" />
                  <span className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-wider">Recent</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {recentSearches.slice(0, 5).map(term => (
                    <button
                      key={term}
                      onClick={() => { setQuery(term); setShowSuggestions(false); inputRef.current?.focus(); }}
                      className="px-3 py-1.5 rounded-lg text-[12px] font-medium text-muted-foreground/60 hover:text-foreground hover:bg-white/[0.06] transition-all"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="p-3 pt-0">
              <div className="flex items-center gap-1.5 mb-2">
                <TrendingUp className="w-3 h-3 text-muted-foreground/40" />
                <span className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-wider">Try searching</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sortedChips.slice(0, 6).map(chip => (
                  <button
                    key={chip.label}
                    onClick={() => { setActiveGenre(chip.label); setActiveGenreQuery(chip.query); setQuery(""); setShowSuggestions(false); }}
                    className="px-3 py-1.5 rounded-lg text-[12px] font-medium transition-all"
                    style={{ background: `${chip.color}18`, color: chip.color }}
                  >
                    {chip.emoji} {chip.label}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Voice listening indicator */}
      {listening && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          className="flex items-center gap-2 px-4 py-2 rounded-xl border border-primary/20"
          style={{ background: "hsl(35 92% 52% / 0.06)" }}
        >
          <div className="flex items-center gap-1">
            <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" style={{ animationDelay: "0.2s" }} />
            <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" style={{ animationDelay: "0.4s" }} />
          </div>
          <span className="text-[12px] font-medium text-foreground/60">
            {voiceInterim ? `"${query}${voiceInterim}"` : "Listening..."}
          </span>
          <button
            onClick={() => { listeningRef.current = false; micRef.current?.stop(); setListening(false); setVoiceInterim(""); setVoiceError(""); }}
            className="ml-auto w-5 h-5 rounded-full bg-white/[0.08] flex items-center justify-center hover:bg-white/15 transition-all"
          >
            <X className="w-2.5 h-2.5 text-muted-foreground/50" />
          </button>
        </motion.div>
      )}

      {/* Voice error + unsupported notice */}
      {voiceError && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-[11px] text-red-400/70 text-center py-1.5 px-3 rounded-xl border border-red-500/15"
          style={{ background: "rgba(239,68,68,0.06)" }}
        >
          {voiceError}
        </motion.div>
      )}
      {voiceSupported === false && !voiceError && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-[10px] text-muted-foreground/35 text-center py-0.5"
        >
          Voice search not supported in this browser (try Chrome or Edge)
        </motion.div>
      )}

      <AnimatePresence mode="wait">

        {/* ── RESULTS STATE ──────────────────────────────────────────────── */}
        {isSearching ? (
          <motion.div key="results" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-7">

            {/* Filter tabs — only when there are both lib and yt results */}
            {hasLibResults && activeYtResults.length > 0 && (
              <div className="flex gap-1 p-1 rounded-xl" style={{ background: "rgba(255,255,255,0.04)" }}>
                {(["all", "songs", "artists"] as FilterTab[]).map(tab => (
                  <button key={tab}
                    onClick={() => setFilterTab(tab)}
                    className={cn(
                      "flex-1 py-1.5 rounded-lg text-[11px] font-bold capitalize transition-all",
                      filterTab === tab ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground/60 hover:text-foreground"
                    )}
                  >{tab}</button>
                ))}
              </div>
            )}

            {/* Search stats */}
            {(hasLibResults || activeYtResults.length > 0) && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center gap-2.5 px-1"
              >
                {results?.tracks?.length ? <span className="text-[10px] text-muted-foreground/40 font-medium"><Music2 className="w-2.5 h-2.5 inline-block mr-0.5" />{results.tracks.length} tracks</span> : null}
                {results?.artists?.length ? <span className="text-[10px] text-muted-foreground/40 font-medium"><Mic2 className="w-2.5 h-2.5 inline-block mr-0.5" />{results.artists.length} artists</span> : null}
                {activeYtResults.length > 0 && (
                  <span className="text-[10px] text-muted-foreground/40 font-medium">
                    <Sparkles className="w-2.5 h-2.5 inline-block mr-0.5" />{activeYtResults.length} global
                    {decadeFilter && ` (${decadeFilter}s)`}
                  </span>
                )}
              </motion.div>
            )}

            {/* Top Result — album, artist, or song hero */}
            {(() => {
              if (filterTab !== "all") return null;
              const q = debouncedYtQuery.toLowerCase();
              const artistMatch = ytArtists.find(a => a.name.toLowerCase().includes(q) || q.includes(a.name.toLowerCase()));
              const albumMatch = ytAlbums.find(a => a.title.toLowerCase().includes(q) || q.includes(a.title.toLowerCase()));
              const topAlbum = albumMatch || ytAlbums[0];
              const albumArtist = topAlbum ? ytArtists.find(a => a.name.toLowerCase() === topAlbum.artistName.toLowerCase()) : null;
              const topArtist = artistMatch || albumArtist || ytArtists[0];
              const showArtistHero = topArtist && (artistMatch || (!albumMatch && ytArtists.length > 0));
              const showAlbumHero = !showArtistHero && topAlbum && ytAlbums.length > 0;
              const showSong = !showArtistHero && !showAlbumHero && activeYtResults.length > 0;
              if (!showArtistHero && !showAlbumHero && !showSong) return null;
              const artistAlbums = topArtist ? ytAlbums.filter(a => a.artistName.toLowerCase() === topArtist.name.toLowerCase()) : [];
              return (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
                  {showArtistHero && (
                    <>
                      <div className="flex items-center gap-2 mb-3">
                        <Mic2 className="w-3 h-3 text-primary" />
                        <span className="text-[9px] font-black uppercase tracking-[0.2em] text-primary/70">Artist</span>
                      </div>
                      <Link href={`/artists/${topArtist.browseId}`} className="relative rounded-2xl overflow-hidden group border border-white/[0.06] block" style={{ height: 140, background: "rgba(255,255,255,0.02)" }}>
                        {topArtist.artworkUrl && <div className="absolute inset-0 scale-110"><img src={topArtist.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover blur-2xl opacity-25" alt="" /></div>}
                        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-transparent" />
                        <div className="relative z-10 h-full flex items-center gap-4 px-5">
                          <div className="w-[88px] h-[88px] rounded-full overflow-hidden shadow-2xl ring-2 ring-white/15 flex-shrink-0">
                            {topArtist.artworkUrl ? <img src={topArtist.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center" style={{ background: generateGradient(topArtist.name) }}><Mic2 className="w-8 h-8 text-white/40" /></div>}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[20px] font-extrabold text-white drop-shadow-sm leading-tight mb-1 line-clamp-2">{topArtist.name}</p>
                            <p className="text-[12px] text-white/50 font-semibold">Artist{topArtist.subscribers ? ` · ${topArtist.subscribers}` : ""}</p>
                            <div className="flex items-center gap-2 mt-3">
                              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold border border-white/10 shadow-lg group-hover:scale-105 transition-transform">View profile</div>
                            </div>
                          </div>
                        </div>
                      </Link>
                      {artistAlbums.length > 0 && (
                        <div className="mt-4">
                          <div className="flex items-center gap-2 mb-2">
                            <Disc3 className="w-3 h-3 text-muted-foreground/50" />
                            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40">Albums by {topArtist.name}</span>
                          </div>
                          <div className="flex gap-3 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
                            {artistAlbums.slice(0, 6).map((a, i) => (
                              <Link key={a.browseId} href={`/albums/${a.browseId}`} className="flex-shrink-0 w-[120px] group">
                                <div className="w-[120px] h-[120px] rounded-xl overflow-hidden mb-2 shadow-md ring-1 ring-white/[0.06]">
                                  {a.artworkUrl ? <img src={a.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-400" /> : <div className="w-full h-full" style={{ background: generateGradient(a.title) }} />}
                                </div>
                                <p className="text-[11px] font-semibold truncate group-hover:text-primary transition-colors">{a.title}</p>
                                <p className="text-[9px] text-muted-foreground/40 mt-0.5">{a.type || "Album"}{a.year ? ` · ${a.year}` : ""}</p>
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                  {showAlbumHero && (
                    <>
                      <div className="flex items-center gap-2 mb-3">
                        <Disc3 className="w-3 h-3 text-primary" />
                        <span className="text-[9px] font-black uppercase tracking-[0.2em] text-primary/70">{topAlbum.type || "Album"}</span>
                      </div>
                      <Link href={`/albums/${topAlbum.browseId}`} className="relative rounded-2xl overflow-hidden group border border-white/[0.06] block" style={{ height: 140, background: "rgba(255,255,255,0.02)" }}>
                        {topAlbum.artworkUrl && <div className="absolute inset-0 scale-110"><img src={topAlbum.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover blur-2xl opacity-25" alt="" /></div>}
                        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-transparent" />
                        <div className="relative z-10 h-full flex items-center gap-4 px-5">
                          <div className="w-[88px] h-[88px] rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/10 flex-shrink-0">
                            {topAlbum.artworkUrl ? <img src={topAlbum.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" /> : <div className="w-full h-full" style={{ background: generateGradient(topAlbum.title) }} />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[20px] font-extrabold text-white drop-shadow-sm leading-tight mb-1 line-clamp-2">{topAlbum.title}</p>
                            <p className="text-[12px] text-white/50 font-semibold">{topAlbum.artistName}{topAlbum.year ? ` · ${topAlbum.year}` : ""}</p>
                            <div className="flex items-center gap-2 mt-3">
                              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold border border-white/10 shadow-lg group-hover:scale-105 transition-transform">Open {topAlbum.type || "Album"}</div>
                            </div>
                          </div>
                        </div>
                      </Link>
                      {albumArtist && (
                        <div className="mt-4">
                          <div className="flex items-center gap-2 mb-2">
                            <Mic2 className="w-3 h-3 text-muted-foreground/50" />
                            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40">Artist</span>
                          </div>
                          <Link href={`/artists/${albumArtist.browseId}`} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-white/[0.04] transition-colors">
                            <div className="w-12 h-12 rounded-full overflow-hidden ring-1 ring-white/[0.08] flex-shrink-0">
                              {albumArtist.artworkUrl ? <img src={albumArtist.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center" style={{ background: generateGradient(albumArtist.name) }}><Mic2 className="w-5 h-5 text-white/40" /></div>}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-[13px] font-bold truncate text-foreground/85">{albumArtist.name}</p>
                              <p className="text-[10px] text-muted-foreground/45">Artist{albumArtist.subscribers ? ` · ${albumArtist.subscribers}` : ""}</p>
                            </div>
                            <div className="px-3 py-1.5 rounded-full border border-white/[0.08] text-[10px] font-bold text-muted-foreground/50 hover:text-foreground hover:border-white/[0.15] transition-all">View</div>
                          </Link>
                        </div>
                      )}
                    </>
                  )}
                  {showSong && (
                    <>
                      <div className="flex items-center gap-2 mb-3">
                        <Sparkles className="w-3 h-3 text-amber-400" />
                        <span className="text-[9px] font-black uppercase tracking-[0.2em] text-amber-400/70">Top result</span>
                      </div>
                      <motion.div whileHover={{ scale: 1.01, y: -2 }} onClick={() => { const top = activeYtResults[0]; playYtTrack({ videoId: top.videoId, title: top.title, artistName: top.artistName, artistBrowseId: top.artistBrowseId, albumTitle: top.albumTitle, artworkUrl: top.artworkUrl, durationMs: top.durationMs }, activeYtResults); }} className="relative rounded-2xl overflow-hidden cursor-pointer group border border-white/[0.06]" style={{ height: 140, background: "rgba(255,255,255,0.02)" }}>
                        {activeYtResults[0].artworkUrl && <div className="absolute inset-0 scale-110"><img src={activeYtResults[0].artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover blur-2xl opacity-25" alt="" /></div>}
                        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-transparent" />
                        <div className="relative z-10 h-full flex items-center gap-4 px-5">
                          <div className="w-[88px] h-[88px] rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/10 flex-shrink-0">
                            {activeYtResults[0].artworkUrl ? <img src={activeYtResults[0].artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" /> : <div className="w-full h-full" style={{ background: generateGradient(activeYtResults[0].title) }} />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[20px] font-extrabold text-white drop-shadow-sm leading-tight mb-1 line-clamp-2">{activeYtResults[0].title}</p>
                            <p className="text-[13px] text-white/60 font-semibold">{activeYtResults[0].artistName}</p>
                            <div className="flex items-center gap-2 mt-3">
                              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold border border-white/10 shadow-lg"><Play className="w-3 h-3 fill-current" /> Play</div>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    </>
                  )}
                </motion.div>
              );
            })()}

            {/* Library tracks */}
            {(filterTab === "all" || filterTab === "songs") && results?.tracks && results.tracks.length > 0 && (
              <section>
                <SecHead icon={Music2} title="Library Tracks" count={results.tracks.length} />
                <div className="space-y-0.5">
                  {results.tracks.slice(0, 8).map((t, i) => (
                    <motion.div
                      key={t.id}
                      custom={i}
                      initial="hidden"
                      whileInView="visible"
                      viewport={{ once: true }}
                      variants={searchStagger}
                      whileHover={{ x: 3 }}
                      onClick={() => playYtTrack({
                        videoId: (t as any)._ytVideoId ?? "", title: t.title, artistName: t.artistName ?? "",
                        artistBrowseId: (t as any).artistBrowseId,
                        albumTitle: t.albumTitle, artworkUrl: t.artworkUrl, durationMs: t.durationMs ?? 0,
                      }, (results?.tracks ?? []).map(tt => ({
                        videoId: (tt as any)._ytVideoId ?? "", title: tt.title, artistName: tt.artistName ?? "",
                        artistBrowseId: (tt as any).artistBrowseId,
                        albumTitle: tt.albumTitle, artworkUrl: tt.artworkUrl, durationMs: tt.durationMs ?? 0,
                      })))}
                      className="flex items-center gap-3 px-3 py-2 rounded-xl cursor-pointer group hover:bg-white/[0.04] transition-colors"
                    >
                      <div className="w-5 text-center flex-shrink-0">
                        <span className="text-[11px] font-bold tabular-nums text-white/[0.15]">{i + 1}</span>
                      </div>
                      <div className="w-9 h-9 rounded-md overflow-hidden flex-shrink-0 ring-1 ring-white/[0.05]">
                        {t.artworkUrl
                          ? <img src={t.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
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
                </div>
              </section>
            )}

            {/* Divider before YT results */}
            {hasLibResults && activeYtResults.length > 0 && filterTab === "all" && (
              <div className="flex items-center gap-3 py-1">
                <div className="flex-1 h-px bg-white/[0.06]" />
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[0.07]" style={{ background: "rgba(255,255,255,0.025)" }}>
                  <Sparkles className="w-2.5 h-2.5 text-primary/60" />
                  <span className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground/40">Global Catalog</span>
                </div>
                <div className="flex-1 h-px bg-white/[0.06]" />
              </div>
            )}

            {/* YT Music songs */}
            {(filterTab === "all" || filterTab === "songs") && (
              <>
                {activeYtLoading && (
                  <div className="flex items-center gap-2 py-3">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground/40" />
                    <span className="text-[12px] text-muted-foreground/40">
                      {activeGenre ? `Loading ${activeGenre} songs.` : "Searching global catalog."}
                    </span>
                  </div>
                )}
                {!activeYtLoading && activeYtResults.length > 0 && (() => {
                  const q = debouncedYtQuery.toLowerCase();
                  const heroArtist = ytArtists.find(a => a.name.toLowerCase().includes(q) || q.includes(a.name.toLowerCase())) || ytArtists[0];
                  const heroAlbum = ytAlbums.find(a => a.title.toLowerCase().includes(q) || q.includes(a.title.toLowerCase())) || ytAlbums[0];
                  const songTitle = heroArtist && (heroArtist.name.toLowerCase().includes(q) || q.includes(heroArtist.name.toLowerCase()))
                    ? `Songs by ${heroArtist.name}`
                    : heroAlbum && (heroAlbum.title.toLowerCase().includes(q) || q.includes(heroAlbum.title.toLowerCase()))
                      ? `Songs from ${heroAlbum.title}`
                      : activeGenre ? `${activeGenre} Songs` : hasLibResults ? "More Songs" : "Songs";
                  return (
                  <section>
                    <div className="flex items-center justify-between mb-2">
                      <SecHead
                        icon={activeGenre ? Flame : Sparkles}
                        title={songTitle}
                        count={activeYtResults.length}
                      />
                    </div>
                    {/* Decade filter */}
                    {rawYtResults.length > 0 && (
                      <div className="flex gap-1.5 mb-3 overflow-x-auto pb-0.5" style={{ scrollbarWidth: "none" }}>
                        <button
                          onClick={() => setDecadeFilter(null)}
                          className={cn(
                            "px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all flex-shrink-0",
                            !decadeFilter
                              ? "bg-primary/15 text-primary border border-primary/20"
                              : "text-muted-foreground/40 hover:text-foreground border border-white/[0.06]"
                          )}
                        >All</button>
                        {Array.from(new Set(rawYtResults.map(r => r.year ? Math.floor(r.year / 10) * 10 : null).filter(Boolean)))
                          .sort((a, b) => (b as number) - (a as number))
                          .map(decade => (
                            <button
                              key={decade}
                              onClick={() => setDecadeFilter(decade === decadeFilter ? null : decade as number)}
                              className={cn(
                                "px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all flex-shrink-0",
                                decadeFilter === decade
                                  ? "bg-primary/15 text-primary border border-primary/20"
                                  : "text-muted-foreground/40 hover:text-foreground border border-white/[0.06]"
                              )}
                            >{decade}s</button>
                          ))}
                      </div>
                    )}
                    <div className="space-y-0.5">
                      {activeYtResults.slice(0, ytResultLimit).map((r, i) => (
                        <YtTrackCard key={`${r.videoId}-${i}`} result={r} index={i} allResults={activeYtResults} />
                      ))}
                    </div>
                    {activeYtResults.length > ytResultLimit && (
                      <motion.button
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        onClick={() => setYtResultLimit(activeYtResults.length)}
                        className="w-full mt-2 py-2.5 rounded-xl text-[12px] font-bold text-muted-foreground/50 hover:text-primary hover:bg-white/[0.04] border border-dashed border-white/[0.06] transition-all"
                      >
                        Show all {activeYtResults.length} results
                      </motion.button>
                    )}
                  </section>
                  );
                })()}
              </>
            )}

            {/* Empty state */}
            {!libLoading && !activeYtLoading && !hasLibResults && activeYtResults.length === 0 && (
              <div className="flex flex-col items-center gap-3 py-16 text-center">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.04)" }}>
                  <SearchIcon className="w-7 h-7 text-muted-foreground/30" />
                </div>
                <div>
                  <p className="text-[15px] font-bold text-foreground/50">No results found</p>
                  <p className="text-[12px] text-muted-foreground/35 mt-1">Try a different search term or genre</p>
                </div>
              </div>
            )}
          </motion.div>
        ) : (

          /* ── IDLE STATE ──────────────────────────────────────────────── */
          <motion.div key="idle" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-8">

            {/* Smart suggestions */}
            {smartSuggestions.length > 0 && (
              <motion.section
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.05 }}
              >
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-3.5 h-3.5 text-primary/60" />
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">Suggested for you</span>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
                  {smartSuggestions.map((s, i) => (
                    <motion.button
                      key={s.label}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: 0.08 + i * 0.03 }}
                      whileHover={{ scale: 1.03, y: -2 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => { setQuery(s.query); setActiveGenre(null); setActiveGenreQuery(null); }}
                      className="flex-shrink-0 flex items-center gap-2 px-3.5 py-2.5 rounded-2xl text-[12px] font-medium border border-white/[0.06] hover:border-white/[0.12] hover:bg-white/[0.04] transition-all"
                    >
                      <span className="text-[14px]">{s.emoji}</span>
                      <span className="text-foreground/60 group-hover:text-foreground">{s.label}</span>
                    </motion.button>
                  ))}
                </div>
              </motion.section>
            )}

            {/* Recent searches */}
            {recentSearches.length > 0 && (
              <section>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-muted-foreground/50" />
                    <span className="text-[13px] font-bold text-foreground/60">Recent searches</span>
                  </div>
                  <button onClick={handleClearAll} className="text-[11px] text-muted-foreground/40 hover:text-muted-foreground transition-colors">Clear all</button>
                </div>
                <div className="space-y-0.5">
                  {recentSearches.map(term => (
                    <motion.div
                      key={term}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.25 }}
                      whileHover={{ x: 3 }}
                      onClick={() => handleRecentSearch(term)}
                      className="flex items-center gap-3 px-2 py-2 rounded-xl cursor-pointer group hover:bg-white/[0.045] transition-colors"
                    >
                      <Clock className="w-3.5 h-3.5 text-muted-foreground/35 flex-shrink-0" />
                      <span className="flex-1 text-[13px] text-muted-foreground/65 group-hover:text-foreground transition-colors">{term}</span>
                      <button
                        onClick={e => handleRemoveRecent(e, term)}
                        className="w-5 h-5 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 text-muted-foreground/40 hover:text-foreground hover:bg-white/10 transition-all"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </motion.div>
                  ))}
                </div>
              </section>
            )}

            {/* ── TRENDING NOW ────────────────────────────────────────── */}
            <motion.section
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.1 }}
            >
              <div className="flex items-center gap-2 mb-3">
                <Flame className="w-3.5 h-3.5 text-orange-400" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">Trending now</span>
              </div>
              <div className="flex gap-2.5 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
                {sortedChips.slice(0, 6).map((chip, idx) => (
                  <motion.button
                    key={chip.label}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.12 + idx * 0.04 }}
                    whileHover={{ scale: 1.05, y: -2 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => { setQuery(""); setActiveGenre(chip.label); setActiveGenreQuery(chip.query); }}
                    className="flex-shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-2xl text-[12px] font-bold border border-white/[0.07] transition-all duration-300 relative overflow-hidden group"
                    style={{ background: `${chip.color}18`, boxShadow: `0 2px 12px ${chip.color}22` }}
                  >
                    <div className="absolute inset-0 rounded-2xl bg-gradient-to-t from-white/[0.04] to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                    <span className="relative z-10 text-[16px]">{chip.emoji}</span>
                    <span className="relative z-10 text-foreground/80 group-hover:text-foreground">{chip.label}</span>
                    <ChevronRight className="relative z-10 w-3 h-3 text-muted-foreground/30 group-hover:text-muted-foreground/60 transition-colors" />
                  </motion.button>
                ))}
              </div>
            </motion.section>

            {/* ── BROWSE ALL ────────────────────────────────────────────── */}
            <motion.section
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.15 }}
            >
              <div className="flex items-center gap-2 mb-3">
                <Disc3 className="w-3.5 h-3.5 text-primary/60" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">Browse yours</span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { label: "Tracks", icon: Music2, color: "from-violet-600/30 to-violet-900/20", data: likedYtList },
                  { label: "Artists", icon: Mic2, color: "from-sky-600/30 to-sky-900/20", data: allArtists },
                  { label: "Albums", icon: Disc3, color: "from-amber-600/30 to-amber-900/20", data: allAlbums },
                ].map((item, i) => (
                  <motion.button
                    key={item.label}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.18 + i * 0.05 }}
                    whileHover={{ scale: 1.03, y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => { setExpandedCategory(expandedCategory === item.label ? null : item.label); setShowAllTracks(false); }}
                    className="relative rounded-2xl overflow-hidden border border-white/[0.06] cursor-pointer group text-left h-24"
                    style={{ background: "rgba(255,255,255,0.025)" }}
                  >
                    <div className={`absolute inset-0 bg-gradient-to-br ${item.color} opacity-60 group-hover:opacity-80 transition-opacity ${expandedCategory === item.label ? "opacity-80" : ""}`} />
                    <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-white/10 flex items-center justify-center transition-transform duration-300 group-hover:rotate-180"
                      style={{ transform: expandedCategory === item.label ? "rotate(180deg)" : "rotate(0deg)" }}>
                      <ChevronRight className="w-2.5 h-2.5 text-white/60" />
                    </div>
                    <div className="relative z-10 p-4 flex flex-col justify-between h-full">
                      <item.icon className="w-5 h-5 text-white/60 group-hover:text-white/90 transition-colors" />
                      <div>
                        <p className="text-[13px] font-bold text-white/80 group-hover:text-white transition-colors">{item.label}</p>
                        {(item.data as any)?.length != null && (
                          <p className="text-[10px] text-white/40 mt-0.5">{(item.data as any[]).length} items</p>
                        )}
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>

              {/* Expanded content */}
              <AnimatePresence>
                {expandedCategory && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.25 }}
                    className="overflow-hidden mt-3"
                  >
                    {expandedCategory === "Tracks" && likedYtList.length > 0 && (
                      <div className="space-y-0.5">
                        {(showAllTracks ? likedYtList : likedYtList.slice(0, 10)).map((t, i) => (
                          <motion.div
                            key={t.videoId}
                            custom={i}
                            initial="hidden"
                            whileInView="visible"
                            viewport={{ once: true }}
                            variants={searchStagger}
                            whileHover={{ x: 3 }}
                            onClick={() => playYtTrack(t, likedYtList)}
                            className="flex items-center gap-3 px-3 py-2 rounded-xl cursor-pointer group hover:bg-white/[0.04] transition-colors"
                          >
                            <div className="w-5 text-center flex-shrink-0">
                              <span className="text-[11px] font-bold tabular-nums text-white/[0.15]">{i + 1}</span>
                            </div>
                            <div className="w-9 h-9 rounded-md overflow-hidden flex-shrink-0 ring-1 ring-white/[0.05]">
                              {t.artworkUrl
                                ? <img src={t.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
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
                            onClick={() => setShowAllTracks(s => !s)}
                            className="w-full py-2.5 rounded-xl text-[11px] font-bold text-primary/60 hover:text-primary hover:bg-white/[0.03] transition-colors"
                          >
                            {showAllTracks ? "Show less" : `Show all (${likedYtList.length})`}
                          </button>
                        )}
                      </div>
                    )}
                    {expandedCategory === "Artists" && (
                      <div className="flex flex-wrap gap-3">
                        {allArtists?.slice(0, 20).map((a, i) => (
                          <motion.div
                            key={a.id}
                            custom={i}
                            initial="hidden"
                            whileInView="visible"
                            viewport={{ once: true }}
                            variants={searchStagger}
                          >
                      <ArtistCircle id={a.id} name={a.name} imageUrl={a.imageUrl} browseId={(a as any).browseId} />
                          </motion.div>
                        ))}
                      </div>
                    )}
                    {expandedCategory === "Albums" && (
                      <div className="flex gap-3 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
                        {allAlbums?.slice(0, 12).map((a, i) => (
                          <motion.div
                            key={a.id}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3, delay: i * 0.04 }}
                          >
                            <AlbumCard id={a.id} title={a.title} artistName={a.artistName} artworkUrl={a.artworkUrl} browseId={(a as any).browseId} />
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.section>

            {/* ── QUICK PLAY ──────────────────────────────────────────── */}
            {topTracks && topTracks.length > 3 && (
              <motion.section
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.26 }}
              >
                <div className="flex items-center gap-2 mb-3">
                  <Play className="w-3.5 h-3.5 text-primary/60" />
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">Quick play</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {topTracks.slice(0, 4).map((t, i) => (
                    <motion.button
                      key={t.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: 0.28 + i * 0.04 }}
                      whileHover={{ scale: 1.02, y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => playYtTrack({
                        videoId: (t as any)._ytVideoId ?? "", title: t.title, artistName: t.artistName ?? "",
                        artistBrowseId: (t as any).artistBrowseId,
                        albumTitle: t.albumTitle, artworkUrl: t.artworkUrl, durationMs: t.durationMs ?? 0,
                      }, topTracks.map(tt => ({
                        videoId: (tt as any)._ytVideoId ?? "", title: tt.title, artistName: tt.artistName ?? "",
                        artistBrowseId: (tt as any).artistBrowseId,
                        albumTitle: tt.albumTitle, artworkUrl: tt.artworkUrl, durationMs: tt.durationMs ?? 0,
                      })))}
                      className="flex items-center gap-2.5 p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.04] transition-all text-left"
                    >
                      <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 ring-1 ring-white/[0.06]">
                        {t.artworkUrl
                          ? <img src={t.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          : <div className="w-full h-full" style={{ background: generateGradient(t.title) }} />
                        }
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-semibold truncate text-foreground/85">{t.title}</p>
                        <p className="text-[9px] text-muted-foreground/45 truncate">{t.artistName}</p>
                      </div>
                    </motion.button>
                  ))}
                </div>
              </motion.section>
            )}

            {/* ── TOP TRACKS ───────────────────────────────────────────── */}
            {ytTopTracks.length > 0 && (
              <motion.section
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.2 }}
              >
                <div className="flex items-center gap-2 mb-3">
                  <TrendingUp className="w-3.5 h-3.5 text-primary/60" />
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">Top tracks</span>
                  <span className="text-[10px] text-muted-foreground/40 font-bold tabular-nums ml-auto">{ytTopTracks.length}</span>
                </div>
                <div className="space-y-0.5">
                  {ytTopTracks.slice(0, 8).map((t, i) => (
                    <motion.div
                      key={`${t.videoId}-${i}`}
                      custom={i}
                      initial="hidden"
                      whileInView="visible"
                      viewport={{ once: true }}
                      variants={searchStagger}
                      whileHover={{ x: 3 }}
                      onClick={() => playYtTrack({
                        videoId: t.videoId, title: t.title, artistName: t.artistName,
                        artistBrowseId: t.artistBrowseId,
                        albumTitle: t.albumTitle, artworkUrl: t.artworkUrl, durationMs: t.durationMs,
                      }, ytTopTracks.map(tt => ({
                        videoId: tt.videoId, title: tt.title, artistName: tt.artistName,
                        artistBrowseId: tt.artistBrowseId,
                        albumTitle: tt.albumTitle, artworkUrl: tt.artworkUrl, durationMs: tt.durationMs,
                      })))}
                      className="flex items-center gap-3 px-3 py-2 rounded-xl cursor-pointer group hover:bg-white/[0.04] transition-colors"
                    >
                      <div className="w-5 text-center flex-shrink-0">
                        <span className="text-[11px] font-bold tabular-nums text-white/[0.15]">{i + 1}</span>
                      </div>
                      <div className="w-9 h-9 rounded-md overflow-hidden flex-shrink-0 ring-1 ring-white/[0.05]">
                        {t.artworkUrl
                          ? <img src={t.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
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
                </div>
              </motion.section>
            )}

            {/* ── SHUFFLE PICKS ─────────────────────────────────────────── */}
            {ytTopTracks.length > 5 && (
              <motion.section
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.3 }}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Shuffle className="w-3.5 h-3.5 text-primary/60" />
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">Shuffle picks</span>
                  </div>
                  <button
                    onClick={() => setShuffleSeed(s => s + 1)}
                    className="flex items-center gap-1 text-[10px] text-primary/60 hover:text-primary font-bold transition-colors"
                  >
                    <Shuffle className="w-3 h-3" /> Reshuffle
                  </button>
                </div>
                <div className="flex gap-3 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
                  {(() => {
                    const arr = [...ytTopTracks];
                    let seed = shuffleSeed * 9301 + 49297;
                    for (let i = arr.length - 1; i > 0; i--) {
                      seed = (seed * 9301 + 49297) % 233280;
                      const j = Math.floor((seed / 233280) * (i + 1));
                      [arr[i], arr[j]] = [arr[j], arr[i]];
                    }
                    return arr.slice(0, 8);
                  })().map((t, i) => (
                    <motion.div
                      key={`${t.videoId}-${i}`}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.3, delay: i * 0.04 }}
                    >
                      <button
                      onClick={() => playYtTrack({
                        videoId: t.videoId, title: t.title, artistName: t.artistName,
                        artistBrowseId: t.artistBrowseId,
                        albumTitle: t.albumTitle, artworkUrl: t.artworkUrl, durationMs: t.durationMs,
                      }, ytTopTracks.map(tt => ({
                        videoId: tt.videoId, title: tt.title, artistName: tt.artistName,
                        artistBrowseId: tt.artistBrowseId,
                        albumTitle: tt.albumTitle, artworkUrl: tt.artworkUrl, durationMs: tt.durationMs,
                        })))}
                        className="flex-shrink-0 w-[110px] group"
                      >
                        <div className="w-[110px] h-[110px] rounded-xl overflow-hidden mb-2 shadow-md relative">
                          {t.artworkUrl
                            ? <img src={t.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-400" />
                            : <div className="w-full h-full" style={{ background: generateGradient(t.title) }} />
                          }
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                            <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center shadow-xl opacity-0 group-hover:opacity-100 transition-opacity translate-y-2 group-hover:translate-y-0 duration-200">
                              <Play className="w-3.5 h-3.5 fill-current text-primary-foreground ml-0.5" />
                            </div>
                          </div>
                        </div>
                        <p className="text-[11px] font-semibold truncate text-foreground/80 group-hover:text-primary transition-colors text-left">{t.title}</p>
                        <p className="text-[9px] text-muted-foreground/45 truncate text-left">{t.artistName}</p>
                      </button>
                    </motion.div>
                  ))}
                </div>
              </motion.section>
            )}

            {/* ── QUICK PICKS ──────────────────────────────────────────── */}
            {ytTopTracks.length > 0 && (
              <motion.section
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.35 }}
              >
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400/60" />
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">Quick picks for you</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {ytTopTracks.slice(0, 4).map((t, i) => (
                    <motion.button
                      key={`${t.videoId}-qp-${i}`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: 0.38 + i * 0.04 }}
                      whileHover={{ scale: 1.02, y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => playYtTrack({
                        videoId: t.videoId, title: t.title, artistName: t.artistName,
                        artistBrowseId: t.artistBrowseId,
                        albumTitle: t.albumTitle, artworkUrl: t.artworkUrl, durationMs: t.durationMs,
                      }, ytTopTracks.map(tt => ({
                        videoId: tt.videoId, title: tt.title, artistName: tt.artistName,
                        artistBrowseId: tt.artistBrowseId,
                        albumTitle: tt.albumTitle, artworkUrl: tt.artworkUrl, durationMs: tt.durationMs,
                      })))}
                      className="flex items-center gap-2.5 p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.04] transition-all text-left"
                    >
                      <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 ring-1 ring-white/[0.06]">
                        {t.artworkUrl
                          ? <img src={t.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          : <div className="w-full h-full" style={{ background: generateGradient(t.title) }} />
                        }
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-semibold truncate text-foreground/85">{t.title}</p>
                        <p className="text-[9px] text-muted-foreground/45 truncate">{t.artistName}</p>
                      </div>
                    </motion.button>
                  ))}
                </div>
              </motion.section>
            )}

            {/* ── LOADING BUFFER ────────────────────────────────────────── */}
            {ytTopTracksLoading && !isSearching && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center gap-2.5 py-5 justify-center"
              >
                <div className="w-4 h-4 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
                <p className="text-[11px] text-muted-foreground/35">{bufferTexts[bufferIdx]}</p>
              </motion.div>
            )}

            {/* ── PAGE END ──────────────────────────────────────────────── */}
            {!ytTopTracksLoading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.4 }}
              className="flex flex-col items-center gap-4 py-12 text-center"
            >
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.03)" }}>
                <Music2 className="w-6 h-6 text-muted-foreground/20" />
              </div>
              <div>
                <p className="text-[14px] font-bold text-foreground/30">You've seen it all</p>
                <p className="text-[11px] text-muted-foreground/25 mt-1">Explore more with a new search</p>
              </div>
              <button
                onClick={() => document.getElementById("main-scroll-container")?.scrollTo({ top: 0, behavior: "smooth" })}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/[0.06] text-[11px] font-bold text-muted-foreground/40 hover:text-foreground hover:border-white/[0.12] transition-all"
              >
                <TrendingUp className="w-3 h-3" /> Back to top
              </button>
            </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
