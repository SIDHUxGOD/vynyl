import { useState, useEffect } from "react";
import { useParams, Link, useLocation } from "wouter";
import { Disc3, Play, Shuffle, ListEnd, ListStart, Music2, Bookmark, BookmarkCheck, Loader2 } from "lucide-react";
import { generateGradient, formatDuration } from "@/lib/format";
import { useGetAlbum, getGetAlbumQueryKey, useListTracks } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { usePlayer } from "@/lib/player-context";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { PageLoader } from "@/components/ui/page-loader";
import { cachedFetch } from "@/lib/cache";
import { ShareButton } from "@/components/share-sheet";
import { getAuthHeaders } from "@/lib/auth-headers";

interface YtTrack {
  videoId: string;
  title: string;
  artistName: string;
  trackNumber: number;
  artworkUrl: string | null;
  durationMs: number;
  isExplicit: boolean;
}

interface YtAlbumData {
  title: string;
  type: string;
  description: string;
  year: string | null;
  artworkUrl: string | null;
  artistName: string;
  artistBrowseId: string | null;
  trackCount: number;
  duration: string;
  durationSeconds: number;
  tracks: YtTrack[];
}

function YtTrackRow({ track, allTracks, index }: { track: YtTrack; allTracks: YtTrack[]; index: number }) {
  const { playYtTrack, addToQueue, playNext } = usePlayer();
  const [hover, setHover] = useState(false);
  const queue = allTracks.map(t => ({ videoId: t.videoId, title: t.title, artistName: t.artistName, artworkUrl: t.artworkUrl, durationMs: t.durationMs, albumTitle: null }));
  const meta = { videoId: track.videoId, title: track.title, artistName: track.artistName, albumTitle: null, artworkUrl: track.artworkUrl, durationMs: track.durationMs };

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.03, 0.5) }}
      className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.04] transition-colors group cursor-pointer"
      onClick={() => playYtTrack(meta, queue)}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <div className="w-6 text-center text-xs text-muted-foreground/40 font-mono flex-shrink-0">
        {hover ? <Play className="w-3.5 h-3.5 fill-current text-primary" /> : <span>{track.trackNumber || index + 1}</span>}
      </div>
      <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-secondary shadow-sm">
        {track.artworkUrl ? (
          <img src={track.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt="" />
        ) : (
          <div className="w-full h-full flex items-center justify-center" style={{ background: generateGradient(track.title) }}>
            <Music2 className="w-3.5 h-3.5 text-white/40" />
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold truncate group-hover:text-primary transition-colors">{track.title}</div>
        {track.artistName && <div className="text-[11px] text-muted-foreground truncate">{track.artistName}</div>}
      </div>
      <AnimatePresence>
        {hover && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex items-center gap-0.5 flex-shrink-0" onClick={e => e.stopPropagation()}>
            <button onClick={e => { e.stopPropagation(); playNext(meta); }}
              className="p-1.5 rounded-lg text-muted-foreground/50 hover:text-primary hover:bg-primary/10 transition-all">
              <ListStart className="w-3.5 h-3.5" />
            </button>
            <button onClick={e => { e.stopPropagation(); addToQueue(meta); }}
              className="p-1.5 rounded-lg text-muted-foreground/50 hover:text-primary hover:bg-primary/10 transition-all">
              <ListEnd className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <span className="text-xs text-muted-foreground font-mono flex-shrink-0 ml-1">{formatDuration(track.durationMs)}</span>
    </motion.div>
  );
}

export default function AlbumDetail() {
  const params = useParams();
  const rawId = params.id || "";
  const isYtBrowse = /^[a-zA-Z0-9_-]{10,30}$/.test(rawId);
  const id = parseInt(rawId || "0", 10);

  const { playYtTrack, playTrack } = usePlayer();

  // YT Music album
  const [ytAlbum, setYtAlbum] = useState<YtAlbumData | null>(null);
  const [ytLoading, setYtLoading] = useState(true);

  // Save state
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  // Local DB album (always call hooks)
  const { data: album, isLoading: loadingAlbum } = useGetAlbum(id, { query: { enabled: !!id && !isYtBrowse, queryKey: getGetAlbumQueryKey(id) } });
  const { data: allTracks, isLoading: loadingTracks } = useListTracks({ limit: 500 });
  const localTracks = allTracks?.filter(t => t.albumId === id) || [];

  const albumBrowseId = (album as any)?.browseId;
  const shouldFetchYt = !isYtBrowse && albumBrowseId && localTracks.length === 0 && !loadingAlbum;

  useEffect(() => {
    if (!shouldFetchYt || !albumBrowseId) { if (shouldFetchYt) setYtLoading(false); return; }
    let cancelled = false;
    setYtLoading(true);
    cachedFetch<YtAlbumData>(`/api/ytmusic/album/${albumBrowseId}`, 120_000)
      .then(data => { if (!cancelled) setYtAlbum(data); })
      .catch(() => { if (!cancelled) setYtAlbum(null); })
      .finally(() => { if (!cancelled) setYtLoading(false); });
    return () => { cancelled = true; };
  }, [albumBrowseId, shouldFetchYt]);

  useEffect(() => {
    if (!isYtBrowse) { setYtLoading(false); return; }
    let cancelled = false;
    setYtLoading(true);
    cachedFetch<YtAlbumData>(`/api/ytmusic/album/${rawId}`, 120_000)
      .then(data => { if (!cancelled) setYtAlbum(data); })
      .catch(() => { if (!cancelled) setYtAlbum(null); })
      .finally(() => { if (!cancelled) setYtLoading(false); });
    return () => { cancelled = true; };
  }, [rawId, isYtBrowse]);

  // Check saved status for YT Music albums
  useEffect(() => {
    if (!isYtBrowse) return;
    getAuthHeaders().then(headers =>
      fetch(`/api/albums/check-saved/${rawId}`, { headers })
        .then(r => r.ok ? r.json() : null)
        .then((data: { saved: boolean } | null) => { if (data) setSaved(data.saved); })
        .catch(() => {})
    );
  }, [rawId, isYtBrowse]);

  const toggleSave = async () => {
    if (saving || !isYtBrowse) return;
    setSaving(true);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/albums/save-by-browse", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          browseId: rawId,
          title: ytAlbum?.title,
          artistName: ytAlbum?.artistName,
          artistBrowseId: ytAlbum?.artistBrowseId,
          artworkUrl: ytAlbum?.artworkUrl,
          year: ytAlbum?.year,
          type: ytAlbum?.type,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setSaved(data.saved);
      }
    } finally {
      setSaving(false);
    }
  };

  if (isYtBrowse) {
    if (ytLoading) return <PageLoader />;
    if (!ytAlbum) return <div className="py-20 text-center text-muted-foreground">Album not found</div>;

    const typeLabel = ytAlbum.type || "Album";
    const totalMs = ytAlbum.tracks.reduce((acc, t) => acc + t.durationMs, 0);

    return (
      <div className="space-y-8">
        <div className="relative rounded-3xl overflow-hidden">
          <div className="absolute inset-0 z-0">
            {ytAlbum.artworkUrl ? (
              <img src={ytAlbum.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover scale-110 blur-2xl saturate-150 opacity-25" alt="" />
            ) : (
              <div className="w-full h-full opacity-20" style={{ background: generateGradient(ytAlbum.title) }} />
            )}
            <div className="absolute inset-0 bg-background/70 backdrop-blur-sm" />
          </div>
          <div className="relative z-10 flex flex-col items-center sm:flex-row sm:items-end gap-6 p-6 md:p-10">
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }}
              className="w-52 h-52 sm:w-60 sm:h-60 md:w-72 md:h-72 rounded-2xl overflow-hidden shadow-2xl flex-shrink-0 ring-1 ring-white/10 mx-auto sm:mx-0">
              {ytAlbum.artworkUrl ? (
                <img src={ytAlbum.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt={ytAlbum.title} />
              ) : (
                <div className="w-full h-full flex items-center justify-center" style={{ background: generateGradient(ytAlbum.title) }}>
                  <Disc3 className="w-20 h-20 text-white/30" />
                </div>
              )}
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }}
              className="flex-1 text-center sm:text-left">
              <div className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest mb-3 border border-white/15"
                style={{ background: "rgba(255,255,255,0.08)" }}>{typeLabel}</div>
              <h1 className="text-3xl md:text-5xl font-serif font-bold mb-3 leading-tight tracking-tight">{ytAlbum.title}</h1>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-sm text-muted-foreground mb-5">
                {ytAlbum.artistBrowseId ? (
                  <Link href={`/artists/${ytAlbum.artistBrowseId}`} className="font-semibold text-foreground hover:text-primary transition-colors">
                    {ytAlbum.artistName}
                  </Link>
                ) : (
                  <span className="font-semibold text-foreground">{ytAlbum.artistName}</span>
                )}
                <span className="text-white/25">·</span>
                <span>{ytAlbum.year || "Unknown Year"}</span>
                <span className="text-white/25">·</span>
                <span>{ytAlbum.tracks.length} tracks</span>
                {totalMs > 0 && <><span className="text-white/25">·</span><span>{formatDuration(totalMs)}</span></>}
              </div>
              <div className="flex items-center gap-3 justify-center sm:justify-start">
                <Button size="lg" className="rounded-full px-8 font-bold shadow-2xl shadow-primary/25"
                  onClick={() => {
                    if (!ytAlbum.tracks.length) return;
                    const queue = ytAlbum.tracks.map(t => ({ videoId: t.videoId, title: t.title, artistName: t.artistName, albumTitle: null, artworkUrl: t.artworkUrl, durationMs: t.durationMs }));
                    playYtTrack(queue[0], queue);
                  }}>
                  <Play className="w-4 h-4 fill-current mr-1" /> Play
                </Button>
                <motion.button whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    if (!ytAlbum.tracks.length) return;
                    const queue = ytAlbum.tracks.map(t => ({ videoId: t.videoId, title: t.title, artistName: t.artistName, albumTitle: null, artworkUrl: t.artworkUrl, durationMs: t.durationMs }));
                    const shuffled = [...queue].sort(() => Math.random() - 0.5);
                    playYtTrack(shuffled[0], shuffled);
                  }}
                  className="w-11 h-11 rounded-full border bg-white/8 border-white/15 text-muted-foreground hover:text-foreground hover:border-white/30 flex items-center justify-center transition-all">
                  <Shuffle className="w-4 h-4" />
                </motion.button>
                <motion.button whileTap={{ scale: 0.95 }} onClick={toggleSave} disabled={saving}
                  className={cn("w-11 h-11 rounded-full border flex items-center justify-center transition-all",
                    saved ? "bg-primary/15 border-primary/30 text-primary" : "bg-white/8 border-white/15 text-muted-foreground hover:text-foreground hover:border-white/30")}>
                  {saved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                </motion.button>
                <ShareButton
                  data={{
                    type: "album",
                    id: rawId,
                    title: ytAlbum.title,
                    subtitle: ytAlbum.artistName,
                    artworkUrl: ytAlbum.artworkUrl,
                  }}
                  size="lg"
                  variant="outline"
                  className="w-11 h-11 border-white/15 text-muted-foreground hover:text-foreground hover:border-white/30"
                />
              </div>
            </motion.div>
          </div>
        </div>
        <section>
          <div className="space-y-0.5">
            {ytAlbum.tracks.map((track, i) => (
              <YtTrackRow key={track.videoId} track={track} allTracks={ytAlbum.tracks} index={i} />
            ))}
          </div>
        </section>
      </div>
    );
  }

  // Local DB album
  const [, navigate] = useLocation();
  if (loadingAlbum || loadingTracks) return <PageLoader />;
  if (!album) return <div className="py-20 text-center text-muted-foreground">Album not found</div>;

  // If album has a browseId, redirect to YT Music path for full data
  if (albumBrowseId && !isYtBrowse) {
    navigate(`/albums/${albumBrowseId}`, { replace: true });
    return <PageLoader />;
  }

  const displayTracks = localTracks.length > 0 ? localTracks : [];
  const ytFallbackTracks = ytAlbum?.tracks || [];
  const hasYtFallback = localTracks.length === 0 && ytAlbum && ytFallbackTracks.length > 0;
  const totalDuration = hasYtFallback
    ? ytFallbackTracks.reduce((acc, t) => acc + t.durationMs, 0)
    : localTracks.reduce((acc, t) => acc + t.durationMs, 0);
  const trackCount = hasYtFallback ? ytFallbackTracks.length : localTracks.length;

  return (
    <div className="space-y-8">
      <div className="relative rounded-3xl overflow-hidden">
        <div className="absolute inset-0 z-0">
          {album.artworkUrl ? (
            <img src={album.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover scale-110 blur-2xl saturate-150 opacity-25" alt="" />
          ) : (
            <div className="w-full h-full opacity-20" style={{ background: generateGradient(album.title) }} />
          )}
          <div className="absolute inset-0 bg-background/70 backdrop-blur-sm" />
        </div>
        <div className="relative z-10 flex flex-col items-center sm:flex-row sm:items-end gap-6 p-6 md:p-10">
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }}
            className="w-52 h-52 sm:w-60 sm:h-60 md:w-72 md:h-72 rounded-2xl overflow-hidden shadow-2xl flex-shrink-0 ring-1 ring-white/10 mx-auto sm:mx-0">
            {album.artworkUrl ? (
              <img src={album.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt={album.title} />
            ) : (
              <div className="w-full h-full flex items-center justify-center" style={{ background: generateGradient(album.title) }}>
                <Disc3 className="w-20 h-20 text-white/30" />
              </div>
            )}
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }}
            className="flex-1 text-center sm:text-left">
            <div className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest mb-3 border border-white/15"
              style={{ background: "rgba(255,255,255,0.08)" }}>Album</div>
            <h1 className="text-3xl md:text-5xl font-serif font-bold mb-3 leading-tight tracking-tight">{album.title}</h1>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-sm text-muted-foreground mb-5">
              <Link href={`/artists/${album.artistId}`} className="font-semibold text-foreground hover:text-primary transition-colors">{album.artistName}</Link>
              <span className="text-white/25">·</span>
              <span>{album.releaseYear || "Unknown Year"}</span>
              <span className="text-white/25">·</span>
              <span>{trackCount} tracks</span>
              {totalDuration > 0 && <><span className="text-white/25">·</span><span>{formatDuration(totalDuration)}</span></>}
            </div>
            <div className="flex items-center gap-3 justify-center sm:justify-start">
              <Button size="lg" className="rounded-full px-8 font-bold shadow-2xl shadow-primary/25"
                onClick={() => {
                  if (hasYtFallback) {
                    const queue = ytFallbackTracks.map(t => ({ videoId: t.videoId, title: t.title, artistName: t.artistName, albumTitle: null, artworkUrl: t.artworkUrl, durationMs: t.durationMs }));
                    playYtTrack(queue[0], queue);
                  } else if (localTracks?.[0]) {
                    playTrack(localTracks[0], localTracks);
                  }
                }}>
                <Play className="w-4 h-4 fill-current mr-1" /> Play
              </Button>
              <ShareButton
                data={{
                  type: "album",
                  id: rawId,
                  title: album.title,
                  subtitle: album.artistName,
                  artworkUrl: album.artworkUrl,
                }}
                size="lg"
                variant="outline"
                className="w-11 h-11 border-white/15 text-muted-foreground hover:text-foreground hover:border-white/30"
              />
            </div>
          </motion.div>
        </div>
      </div>
      <section>
        {hasYtFallback ? (
          <div className="space-y-0.5">
            {ytFallbackTracks.map((track, i) => (
              <YtTrackRow key={track.videoId} track={track} allTracks={ytFallbackTracks} index={i} />
            ))}
          </div>
        ) : localTracks.length > 0 ? (
          <div className="space-y-0.5">
            {localTracks.map((track, i) => (
              <div key={track.id} className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.04] transition-colors cursor-pointer"
                onClick={() => playTrack(track, localTracks)}>
                <div className="w-6 text-center text-xs text-muted-foreground/40 font-mono flex-shrink-0">{i + 1}</div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold truncate">{track.title}</div>
                </div>
                <span className="text-xs text-muted-foreground font-mono">{formatDuration(track.durationMs)}</span>
              </div>
            ))}
          </div>
        ) : ytLoading || shouldFetchYt ? (
          <div className="py-16 text-center text-muted-foreground">
            <Loader2 className="w-6 h-6 mx-auto mb-3 animate-spin opacity-30" />
            <p>Loading tracks...</p>
          </div>
        ) : (
          <div className="py-16 text-center text-muted-foreground">
            <Disc3 className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>No tracks in this album yet</p>
          </div>
        )}
      </section>
    </div>
  );
}
