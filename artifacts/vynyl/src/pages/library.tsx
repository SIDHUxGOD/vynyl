import { useState, useMemo } from "react";
import {
  useGetLikedTracks, useGetSavedAlbums, useGetFollowedArtists,
  useListPlaylists, useCreatePlaylist,
  Track, getListPlaylistsQueryKey,
} from "@workspace/api-client-react";
import { generateGradient, formatDuration } from "@/lib/format";
import { Link, useLocation } from "wouter";
import {
  Plus, ListMusic, X, Heart, Play, Pause, Disc3, Mic2, Clock, SortAsc,
  ChevronRight, Sparkles,
  TrendingUp, History,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { usGetRaw } from "@/lib/user-storage";
import { cn } from "@/lib/utils";
import { PageLoader } from "@/components/ui/page-loader";
import { usePlayer } from "@/lib/player-context";

const LIKED_YT_META_KEY = "vynyl_liked_yt_meta";

// ─── Modals ───────────────────────────────────────────────────────────────────

function CreatePlaylistModal({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const queryClient = useQueryClient();
  const createMutation = useCreatePlaylist();
  const { data: existingPlaylists } = useListPlaylists({ query: { queryKey: getListPlaylistsQueryKey() } });

  const duplicateName = title.trim() && existingPlaylists?.some(
    pl => pl.title.toLowerCase() === title.trim().toLowerCase()
  );

  const handleCreate = () => {
    if (!title.trim() || duplicateName) return;
    createMutation.mutate(
      { data: { title: title.trim(), description: description.trim() || undefined, isPublic: false } },
      { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListPlaylistsQueryKey() }); onClose(); } }
    );
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.75)", backdropFilter: "blur(10px)" }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <motion.div initial={{ opacity: 0, scale: 0.92, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, y: 20 }} transition={{ type: "spring", stiffness: 380, damping: 30 }}
        className="w-full max-w-md rounded-3xl border border-white/10 overflow-hidden shadow-2xl"
        style={{ background: "rgba(13,13,13,0.98)" }}>
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/[0.07]">
          <h2 className="text-base font-bold">New Playlist</h2>
          <button onClick={onClose} className="w-7 h-7 rounded-full bg-white/[0.06] flex items-center justify-center text-muted-foreground hover:bg-white/10 transition-colors">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div className="flex justify-center mb-1">
            <div className="w-20 h-20 rounded-2xl flex items-center justify-center shadow-xl"
              style={{ background: title ? generateGradient(title) : "rgba(255,255,255,0.06)" }}>
              {!title ? <ListMusic className="w-8 h-8 text-white/20" /> : <span className="text-2xl font-extrabold text-white">{title.charAt(0).toUpperCase()}</span>}
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest text-muted-foreground/50 mb-2">Playlist name</label>
            <input autoFocus value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => e.key === "Enter" && handleCreate()}
              placeholder="My awesome playlist" maxLength={80}
              className={cn(
                "w-full bg-white/[0.05] border rounded-xl px-4 py-3 text-foreground text-sm placeholder:text-muted-foreground/35 focus:outline-none focus:bg-white/[0.07] transition-all",
                duplicateName ? "border-red-500/50 focus:border-red-500/70" : "border-white/10 focus:border-primary/45"
              )} />
            {duplicateName && (
              <p className="text-xs text-red-400 mt-1.5">A playlist with this name already exists</p>
            )}
          </div>
          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest text-muted-foreground/50 mb-2">Description <span className="normal-case font-medium text-muted-foreground/30">(optional)</span></label>
            <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="What's this playlist about?" rows={2} maxLength={200}
              className="w-full bg-white/[0.05] border border-white/10 rounded-xl px-4 py-3 text-foreground text-sm placeholder:text-muted-foreground/35 focus:outline-none focus:border-primary/45 focus:bg-white/[0.07] transition-all resize-none" />
          </div>
        </div>
        <div className="px-6 pb-6 flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 rounded-xl border border-white/10 text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-white/[0.05] transition-colors">Cancel</button>
          <button onClick={handleCreate} disabled={!title.trim() || !!duplicateName || createMutation.isPending}
            className={cn("flex-1 py-3 rounded-xl text-sm font-bold transition-all",
              title.trim() && !duplicateName ? "bg-primary text-primary-foreground hover:brightness-110 shadow-lg shadow-primary/20" : "bg-white/[0.06] text-muted-foreground cursor-not-allowed")}>
            {createMutation.isPending ? "Creating…" : "Create Playlist"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Tab button ───────────────────────────────────────────────────────────────

function TabBtn({ active, onClick, children, count }: { active: boolean; onClick: () => void; children: React.ReactNode; count?: number }) {
  return (
    <button onClick={onClick}
      className={cn("relative flex items-center gap-1.5 py-2.5 px-1 text-sm font-bold transition-all border-b-2 whitespace-nowrap",
        active ? "border-primary text-foreground" : "border-transparent text-muted-foreground/50 hover:text-muted-foreground"
      )}>
      {children}
      {count !== undefined && count > 0 && (
        <span className={cn("text-[9px] font-black px-1.5 py-0.5 rounded-full min-w-[18px] text-center",
          active ? "bg-primary/15 text-primary" : "bg-white/[0.06] text-muted-foreground/40")}>
          {count}
        </span>
      )}
    </button>
  );
}

type SortMode = "default" | "az" | "duration" | "played";
type YtMeta = { videoId: string; title: string; artistName: string; artworkUrl?: string | null; durationMs?: number };

// ─── Library Page ─────────────────────────────────────────────────────────────

export default function Library() {
  const [location] = useLocation();
  const urlTab = new URLSearchParams(location.split("?")[1] || "").get("tab");
  const validTabs = ["tracks", "playlists", "albums", "artists"] as const;
  type LibraryTab = typeof validTabs[number];
  const initialTab: LibraryTab = validTabs.includes(urlTab as LibraryTab) ? (urlTab as LibraryTab) : "tracks";

  const { data: likedTracks, isLoading: loadingLiked } = useGetLikedTracks();
  const { data: savedAlbums, isLoading: loadingAlbums } = useGetSavedAlbums();
  const { data: followedArtists, isLoading: loadingArtists } = useGetFollowedArtists();
  const { data: playlists, isLoading: loadingPlaylists } = useListPlaylists();
  const [showCreate, setShowCreate] = useState(false);
  const [activeTab, setActiveTab] = useState<LibraryTab>(initialTab);
  const [sortMode, setSortMode] = useState<SortMode>("default");
  const [showAllLiked, setShowAllLiked] = useState(false);
  const { likedYtTracks, playMixedQueue, playTrack, currentTrack, isPlaying, recentlyPlayed } = usePlayer();

  const ytLikedList = useMemo<YtMeta[]>(() => {
    try {
      const allMeta = JSON.parse(usGetRaw(LIKED_YT_META_KEY) || "{}") as Record<string, YtMeta>;
      return [...likedYtTracks].map(id => allMeta[id]).filter(Boolean);
    } catch { return []; }
  }, [likedYtTracks]);

  const allLikedTracks = useMemo(() => {
    const ytTracks = ytLikedList.map(t => ({ id: t.videoId, title: t.title, artistName: t.artistName, artworkUrl: t.artworkUrl, durationMs: t.durationMs ?? 0, _isYt: true as const, _dbTrack: undefined as Track | undefined, _playCount: 0 }));
    const dbTracks = (likedTracks ?? []).map(t => ({ id: String(t.id), title: t.title, artistName: t.artistName, artworkUrl: t.artworkUrl, durationMs: t.durationMs ?? 0, _isYt: false as const, _dbTrack: t, _playCount: t.playCount ?? 0 }));
    const merged = [...dbTracks, ...ytTracks];
    const seen = new Set<string>();
    const deduped = merged.filter(t => {
      const key = `${t.title}|||${t.artistName}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (sortMode === "az") return [...deduped].sort((a, b) => a.title.localeCompare(b.title));
    if (sortMode === "duration") return [...deduped].sort((a, b) => (b.durationMs ?? 0) - (a.durationMs ?? 0));
    if (sortMode === "played") return [...deduped].sort((a, b) => b._playCount - a._playCount);
    return deduped.reverse();
  }, [likedTracks, ytLikedList, sortMode]);

  // All recently played (up to 10)
  const recentlyPlayedLiked = useMemo(() => {
    return recentlyPlayed.slice(0, 10);
  }, [recentlyPlayed]);

  // Most played from liked list
  const mostPlayedLiked = useMemo(() => {
    return [...allLikedTracks].sort((a, b) => b._playCount - a._playCount).slice(0, 10);
  }, [allLikedTracks]);

  const totalLiked = allLikedTracks.length;
  const totalPlaylists = playlists?.length ?? 0;
  const totalAlbums = savedAlbums?.length ?? 0;
  const totalArtists = followedArtists?.length ?? 0;

  const playAll = () => {
    if (allLikedTracks.length === 0) return;
    const items = allLikedTracks.map(t =>
      t._isYt
        ? { type: "yt" as const, meta: { videoId: t.id, title: t.title, artistName: t.artistName, artworkUrl: t.artworkUrl, durationMs: t.durationMs } }
        : { type: "db" as const, track: t._dbTrack! }
    );
    playMixedQueue(items);
  };

  const playSingleTrack = (t: typeof allLikedTracks[number], index: number) => {
    const items = allLikedTracks.map(x =>
      x._isYt
        ? { type: "yt" as const, meta: { videoId: x.id, title: x.title, artistName: x.artistName, artworkUrl: x.artworkUrl, durationMs: x.durationMs } }
        : { type: "db" as const, track: x._dbTrack! }
    );
    const reordered = [...items.slice(index), ...items.slice(0, index)];
    playMixedQueue(reordered);
  };

  const totalDuration = useMemo(() => {
    const ms = allLikedTracks.reduce((acc, t) => acc + (t.durationMs ?? 0), 0);
    const hrs = Math.floor(ms / 3600000);
    const mins = Math.floor((ms % 3600000) / 60000);
    if (hrs > 0) return `${hrs}h ${mins}m`;
    return `${mins} min`;
  }, [allLikedTracks]);

  // Show loading animation while library data is being fetched
  const libLoading = loadingLiked || loadingAlbums || loadingArtists || loadingPlaylists;
  if (libLoading) return <PageLoader />;

  return (
    <div className="space-y-5 max-w-3xl mx-auto pb-20 md:pb-6">

      {/* ── HEADER ─────────────────────────────────────────────────────── */}
      <div className="space-y-3">
        <div>
          <h1 className="text-[22px] font-black tracking-tight">Your Library</h1>
          <p className="text-[11px] text-muted-foreground/40 mt-0.5">Everything you've saved</p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {totalLiked > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/15">
              <Heart className="w-3 h-3 text-primary fill-primary" />
              <span className="text-[11px] font-bold text-primary">{totalLiked}</span>
              <span className="text-[10px] text-primary/60">liked</span>
            </div>
          )}
          {totalPlaylists > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/[0.07]" style={{ background: "rgba(255,255,255,0.03)" }}>
              <ListMusic className="w-3 h-3 text-muted-foreground/40" />
              <span className="text-[11px] font-bold text-foreground/50">{totalPlaylists}</span>
            </div>
          )}
          {totalAlbums > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/[0.07]" style={{ background: "rgba(255,255,255,0.03)" }}>
              <Disc3 className="w-3 h-3 text-muted-foreground/40" />
              <span className="text-[11px] font-bold text-foreground/50">{totalAlbums}</span>
            </div>
          )}
          {totalArtists > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/[0.07]" style={{ background: "rgba(255,255,255,0.03)" }}>
              <Mic2 className="w-3 h-3 text-muted-foreground/40" />
              <span className="text-[11px] font-bold text-foreground/50">{totalArtists}</span>
            </div>
          )}
        </div>
      </div>

      {/* ── TABS ───────────────────────────────────────────────────────── */}
      <div className="flex gap-6 border-b border-white/[0.07] overflow-x-auto" style={{ scrollbarWidth: "none" }}>
        <TabBtn active={activeTab === "tracks"} onClick={() => setActiveTab("tracks")} count={totalLiked}>
          <Heart className="w-3.5 h-3.5" /> Liked
        </TabBtn>
        <TabBtn active={activeTab === "playlists"} onClick={() => setActiveTab("playlists")} count={totalPlaylists}>
          <ListMusic className="w-3.5 h-3.5" /> Playlists
        </TabBtn>
        <TabBtn active={activeTab === "albums"} onClick={() => setActiveTab("albums")} count={totalAlbums}>
          <Disc3 className="w-3.5 h-3.5" /> Albums
        </TabBtn>
        <TabBtn active={activeTab === "artists"} onClick={() => setActiveTab("artists")} count={totalArtists}>
          <Mic2 className="w-3.5 h-3.5" /> Artists
        </TabBtn>
      </div>

      <AnimatePresence mode="wait">

        {/* ── LIKED TRACKS ─────────────────────────────────────────────── */}
        {activeTab === "tracks" && (
          <motion.div key="tracks" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-5">
            {totalLiked > 0 && (
              <>
                {/* Hero card */}
                <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
                  className="relative overflow-hidden rounded-2xl p-4 border border-white/[0.06]"
                  style={{ background: "linear-gradient(135deg, rgba(255,77,77,0.12) 0%, rgba(255,140,50,0.08) 50%, rgba(120,80,220,0.1) 100%)" }}>
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent" />
                  <div className="relative flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-xl"
                      style={{ background: "linear-gradient(135deg, #ff4d4d, #ff8c32)" }}>
                      <Heart className="w-7 h-7 text-white fill-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h2 className="text-[15px] font-black text-foreground">Liked Songs</h2>
                      <p className="text-[11px] text-muted-foreground/50 mt-0.5">{totalLiked} tracks · {totalDuration}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                        onClick={playAll}
                        className="w-12 h-12 rounded-full bg-primary flex items-center justify-center shadow-lg shadow-primary/30 hover:brightness-110 transition-all">
                        <Play className="w-5 h-5 fill-current text-primary-foreground ml-0.5" />
                      </motion.button>
                    </div>
                  </div>
                </motion.div>

                {/* Recently played */}
                {recentlyPlayedLiked.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-2.5">
                      <History className="w-3.5 h-3.5 text-primary/60" />
                      <span className="text-[13px] font-bold text-foreground/70">Recently played</span>
                    </div>
                    <div className="flex gap-3 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
                      {recentlyPlayedLiked.map((track, i) => {
                        const id = (track as any)._ytVideoId ?? String(track.id);
                        const isActive = (currentTrack as any)?._ytVideoId === id || (currentTrack as any)?.id === Number(id);
                        return (
                          <motion.div key={id + i} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }}
                            className="flex-shrink-0 w-[130px] cursor-pointer group" onClick={() => playTrack(track)}>
                            <div className="w-[130px] h-[130px] rounded-xl overflow-hidden mb-2 relative shadow-lg ring-1 ring-white/[0.06]">
                              {track.artworkUrl
                                ? <img src={track.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                                : <div className="w-full h-full" style={{ background: generateGradient(track.title) }} />
                              }
                              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                                <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center shadow-xl opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all duration-200">
                                  {isActive && isPlaying ? <Pause className="w-3.5 h-3.5 fill-current text-primary-foreground" /> : <Play className="w-3.5 h-3.5 fill-current text-primary-foreground ml-0.5" />}
                                </div>
                              </div>
                            </div>
                            <p className="text-[11px] font-semibold truncate text-foreground/80">{track.title}</p>
                            <p className="text-[10px] text-muted-foreground/40 truncate">{track.artistName}</p>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Most played */}
                {mostPlayedLiked.length > 0 && mostPlayedLiked[0]._playCount > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-2.5">
                      <TrendingUp className="w-3.5 h-3.5 text-primary/60" />
                      <span className="text-[13px] font-bold text-foreground/70">Most played</span>
                    </div>
                    <div className="flex gap-3 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
                      {mostPlayedLiked.filter(t => t._playCount > 0).slice(0, 10).map((t, i) => {
                        const isActive = t._isYt
                          ? (currentTrack as any)?._ytVideoId === t.id
                          : (currentTrack as any)?.id === Number(t.id);
                        return (
                          <motion.div key={t.id + i} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }}
                            className="flex-shrink-0 w-[130px] cursor-pointer group" onClick={() => playSingleTrack(t, i)}>
                            <div className="w-[130px] h-[130px] rounded-xl overflow-hidden mb-2 relative shadow-lg ring-1 ring-white/[0.06]">
                              {t.artworkUrl
                                ? <img src={t.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                                : <div className="w-full h-full" style={{ background: generateGradient(t.title) }} />
                              }
                              <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/60 backdrop-blur-sm">
                                <span className="text-[9px] font-black text-white/80">{t._playCount}x</span>
                              </div>
                              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                                <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center shadow-xl opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all duration-200">
                                  {isActive && isPlaying ? <Pause className="w-3.5 h-3.5 fill-current text-primary-foreground" /> : <Play className="w-3.5 h-3.5 fill-current text-primary-foreground ml-0.5" />}
                                </div>
                              </div>
                            </div>
                            <p className="text-[11px] font-semibold truncate text-foreground/80">{t.title}</p>
                            <p className="text-[10px] text-muted-foreground/40 truncate">{t.artistName}</p>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Sort pills */}
                <div className="flex items-center gap-2">
                    {(["az", "duration", "played"] as SortMode[]).map(mode => (
                      <button key={mode} onClick={() => setSortMode(m => m === mode ? "default" : mode)}
                        className={cn("flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-all",
                          sortMode === mode ? "bg-primary/15 border-primary/25 text-primary" : "bg-white/[0.04] border-white/[0.07] text-muted-foreground/60 hover:text-foreground hover:bg-white/[0.06]")}>
                        {mode === "az" && <><SortAsc className="w-3 h-3" /> A–Z</>}
                        {mode === "duration" && <><Clock className="w-3 h-3" /> Duration</>}
                        {mode === "played" && <><TrendingUp className="w-3 h-3" /> Most played</>}
                      </button>
                    ))}
                    {sortMode !== "default" && (
                      <button onClick={() => setSortMode("default")}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold border border-primary/20 text-primary/70 hover:text-primary hover:bg-primary/10 transition-all">
                        Reset
                      </button>
                    )}
                  </div>

                {/* Track list */}
                <div className="space-y-0.5">
                  {(showAllLiked ? allLikedTracks : allLikedTracks.slice(0, 10)).map((t, i) => {
                    const isActive = t._isYt
                      ? (currentTrack as any)?._ytVideoId === t.id
                      : (currentTrack as any)?.id === Number(t.id);
                    return (
                      <motion.div key={t.id}
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(i * 0.02, 0.25) }}
                        whileHover={{ x: 3 }}
                        onClick={() => playSingleTrack(t, i)}
                        className={cn(
                          "flex items-center gap-3 px-2 py-2 rounded-xl cursor-pointer group transition-all",
                          isActive ? "bg-primary/8 border border-primary/12" : "hover:bg-white/[0.045] border border-transparent"
                        )}>
                        <div className="w-6 text-center flex-shrink-0">
                          {isActive && isPlaying ? (
                            <div className="flex items-end gap-[2px] justify-center">
                              <div className="w-[2px] h-[8px] rounded-full bg-primary animate-bar-1" />
                              <div className="w-[2px] h-[11px] rounded-full bg-primary animate-bar-2" />
                              <div className="w-[2px] h-[6px] rounded-full bg-primary animate-bar-3" />
                            </div>
                          ) : (
                            <>
                              <span className="text-xs font-bold text-muted-foreground/25 group-hover:hidden tabular-nums">{i + 1}</span>
                              <Play className="w-3 h-3 fill-current hidden group-hover:block mx-auto text-foreground/60" />
                            </>
                          )}
                        </div>
                        <div className="w-11 h-11 rounded-xl overflow-hidden flex-shrink-0 ring-1 ring-white/[0.06] relative">
                          {t.artworkUrl
                            ? <img src={t.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt={t.title} />
                            : <div className="w-full h-full" style={{ background: generateGradient(t.title) }} />
                          }
                          <div className={cn("absolute inset-0 bg-black/40 flex items-center justify-center transition-opacity", isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100")}>
                            {isActive && isPlaying ? <Pause className="w-4 h-4 fill-white text-white" /> : <Play className="w-4 h-4 fill-white text-white ml-0.5" />}
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className={cn("text-[13px] font-semibold truncate leading-tight", isActive ? "text-primary" : "text-foreground")}>{t.title}</div>
                          <div className="text-[11px] text-muted-foreground/45 truncate mt-0.5">{t.artistName}</div>
                        </div>
                        {t._playCount > 0 && (
                          <span className="text-[9px] font-black text-muted-foreground/20 tabular-nums">{t._playCount}x</span>
                        )}
                        {t.durationMs ? <span className="text-[10px] text-muted-foreground/30 font-mono flex-shrink-0 tabular-nums">{formatDuration(t.durationMs)}</span> : null}
                      </motion.div>
                    );
                  })}
                  {allLikedTracks.length > 10 && (
                    <button onClick={() => setShowAllLiked(s => !s)}
                      className="w-full py-3 rounded-xl text-[11px] font-bold text-primary/60 hover:text-primary hover:bg-white/[0.03] transition-colors flex items-center justify-center gap-1">
                      {showAllLiked ? "Show less" : `Show all (${allLikedTracks.length})`}
                      <ChevronRight className={cn("w-3 h-3 transition-transform", showAllLiked && "rotate-90")} />
                    </button>
                  )}
                </div>
              </>
            )}

            {totalLiked === 0 && (
              <div className="flex flex-col items-center gap-4 py-20 text-center">
                <div className="w-20 h-20 rounded-3xl flex items-center justify-center" style={{ background: "linear-gradient(135deg, rgba(255,77,77,0.15), rgba(120,80,220,0.1))" }}>
                  <Heart className="w-9 h-9 text-muted-foreground/25" />
                </div>
                <div>
                  <p className="text-[15px] font-bold text-foreground/40">No liked songs yet</p>
                  <p className="text-[12px] text-muted-foreground/30 mt-1">Tap the heart on any track to save it here and build your collection</p>
                </div>
                <Link href="/" className="flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-white/[0.06] text-[12px] font-bold text-foreground/60 hover:bg-white/[0.10] transition-colors border border-white/[0.07]">
                  <Sparkles className="w-3 h-3" /> Discover music
                </Link>
              </div>
            )}

            {/* End of page */}
            <div className="flex flex-col items-center gap-2 pt-8 pb-2">
              <div className="w-8 h-8 rounded-full bg-white/[0.04] border border-white/[0.06] flex items-center justify-center">
                <Heart className="w-3.5 h-3.5 text-white/20" />
              </div>
              <div className="text-center">
                <p className="text-[11px] font-bold text-foreground/25">That's everything</p>
                <p className="text-[10px] text-muted-foreground/15 mt-0.5">You've reached the end</p>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── PLAYLISTS ─────────────────────────────────────────────────── */}
        {activeTab === "playlists" && (
          <motion.div key="playlists" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="flex items-center justify-between mb-4">
              <span className="text-[12px] text-muted-foreground/40 font-semibold">{totalPlaylists} playlist{totalPlaylists !== 1 ? "s" : ""}</span>
              <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }}
                onClick={() => setShowCreate(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-primary text-primary-foreground text-[12px] font-bold shadow-lg shadow-primary/20 hover:brightness-110 transition-all">
                <Plus className="w-3 h-3" /> New Playlist
              </motion.button>
            </div>

            {playlists && playlists.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {playlists.map((pl, i) => (
                  <motion.div key={pl.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                    <div className="group relative">
                      <Link href={`/playlists/${pl.id}`} className="block">
                        <div className="aspect-square rounded-xl overflow-hidden mb-2.5 relative shadow-lg">
                          {pl.artworkUrl
                            ? <img src={pl.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-400" />
                            : <div className="w-full h-full group-hover:scale-105 transition-transform duration-400 flex items-center justify-center" style={{ background: generateGradient(pl.title) }}>
                                <ListMusic className="w-8 h-8 text-white/30" />
                              </div>
                          }
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                            <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center shadow-xl opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all duration-200">
                              <Play className="w-3.5 h-3.5 fill-current text-primary-foreground ml-0.5" />
                            </div>
                          </div>
                        </div>
                      </Link>
                      <Link href={`/playlists/${pl.id}`} className="block">
                        <h3 className="text-[13px] font-semibold truncate group-hover:text-primary transition-colors">{pl.title}</h3>
                        <p className="text-[11px] text-muted-foreground/45 mt-0.5">{pl.trackCount} tracks</p>
                      </Link>
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4 py-20 text-center">
                <div className="w-20 h-20 rounded-3xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.04)" }}>
                  <ListMusic className="w-9 h-9 text-muted-foreground/25" />
                </div>
                <div>
                  <p className="text-[15px] font-bold text-foreground/40">No playlists yet</p>
                  <p className="text-[12px] text-muted-foreground/30 mt-1">Create playlists to organize and personalize your music</p>
                </div>
                <button onClick={() => setShowCreate(true)} className="flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-primary text-primary-foreground text-[13px] font-bold shadow-lg shadow-primary/20">
                  <Plus className="w-3.5 h-3.5" /> Create playlist
                </button>
              </div>
            )}

            {/* End of page */}
            <div className="flex flex-col items-center gap-2 pt-8 pb-2">
              <div className="w-8 h-8 rounded-full bg-white/[0.04] border border-white/[0.06] flex items-center justify-center">
                <ListMusic className="w-3.5 h-3.5 text-white/20" />
              </div>
              <div className="text-center">
                <p className="text-[11px] font-bold text-foreground/25">That's everything</p>
                <p className="text-[10px] text-muted-foreground/15 mt-0.5">You've reached the end</p>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── ALBUMS ────────────────────────────────────────────────────── */}
        {activeTab === "albums" && (
          <motion.div key="albums" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {savedAlbums && savedAlbums.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {savedAlbums.map((album, i) => (
                  <motion.div key={album.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                    <Link href={`/albums/${(album as any).browseId || album.id}`} className="group block">
                      <div className="aspect-square rounded-xl overflow-hidden mb-2.5 relative shadow-lg">
                        {album.artworkUrl
                          ? <img src={album.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-400" />
                          : <div className="w-full h-full" style={{ background: generateGradient(album.title) }} />
                        }
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                          <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center shadow-xl opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all duration-200">
                            <Play className="w-3.5 h-3.5 fill-current text-primary-foreground ml-0.5" />
                          </div>
                        </div>
                      </div>
                      <h3 className="text-[13px] font-semibold truncate group-hover:text-primary transition-colors">{album.title}</h3>
                      <p className="text-[11px] text-muted-foreground/45 mt-0.5">{album.artistName}</p>
                    </Link>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4 py-20 text-center">
                <div className="w-20 h-20 rounded-3xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.04)" }}>
                  <Disc3 className="w-9 h-9 text-muted-foreground/25" />
                </div>
                <div>
                  <p className="text-[15px] font-bold text-foreground/40">No saved albums</p>
                  <p className="text-[12px] text-muted-foreground/30 mt-1">Browse albums and save your favorites to see them here</p>
                </div>
              </div>
            )}

            {/* End of page */}
            <div className="flex flex-col items-center gap-2 pt-8 pb-2">
              <div className="w-8 h-8 rounded-full bg-white/[0.04] border border-white/[0.06] flex items-center justify-center">
                <Disc3 className="w-3.5 h-3.5 text-white/20" />
              </div>
              <div className="text-center">
                <p className="text-[11px] font-bold text-foreground/25">That's everything</p>
                <p className="text-[10px] text-muted-foreground/15 mt-0.5">You've reached the end</p>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── ARTISTS ───────────────────────────────────────────────────── */}
        {activeTab === "artists" && (
          <motion.div key="artists" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {followedArtists && followedArtists.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {followedArtists.map((artist, i) => (
                  <motion.div key={artist.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                    <Link href={`/artists/${(artist as any).browseId || artist.id}`} className="group block">
                      <div className="aspect-square rounded-xl overflow-hidden mb-2.5 relative shadow-lg">
                        {artist.imageUrl
                          ? <img src={artist.imageUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-400" />
                          : <div className="w-full h-full flex items-center justify-center" style={{ background: generateGradient(artist.name) }}>
                              <Mic2 className="w-10 h-10 text-white/30" />
                            </div>
                        }
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                          <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center shadow-xl opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all duration-200">
                            <Play className="w-3.5 h-3.5 fill-current text-primary-foreground ml-0.5" />
                          </div>
                        </div>
                      </div>
                      <h3 className="text-[13px] font-semibold truncate group-hover:text-primary transition-colors">{artist.name}</h3>
                      {(artist as any).subscribers && (
                        <p className="text-[11px] text-muted-foreground/45 mt-0.5">{(artist as any).subscribers}</p>
                      )}
                    </Link>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4 py-20 text-center">
                <div className="w-20 h-20 rounded-3xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.04)" }}>
                  <Mic2 className="w-9 h-9 text-muted-foreground/25" />
                </div>
                <div>
                  <p className="text-[15px] font-bold text-foreground/40">Not following anyone yet</p>
                  <p className="text-[12px] text-muted-foreground/30 mt-1">Browse artists and follow your favorites to see them here</p>
                </div>
              </div>
            )}

            {/* End of page */}
            <div className="flex flex-col items-center gap-2 pt-8 pb-2">
              <div className="w-8 h-8 rounded-full bg-white/[0.04] border border-white/[0.06] flex items-center justify-center">
                <Mic2 className="w-3.5 h-3.5 text-white/20" />
              </div>
              <div className="text-center">
                <p className="text-[11px] font-bold text-foreground/25">That's everything</p>
                <p className="text-[10px] text-muted-foreground/15 mt-0.5">You've reached the end</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── MODALS ───────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showCreate && <CreatePlaylistModal onClose={() => setShowCreate(false)} />}
      </AnimatePresence>
    </div>
  );
}
