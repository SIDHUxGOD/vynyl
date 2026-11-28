import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, Link, useLocation } from "wouter";
import { Users, Play, Music2, ListEnd, ListStart, ChevronLeft, ChevronRight, Disc3, UserCheck, UserPlus, Loader2 } from "lucide-react";
import { generateGradient, formatDuration } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { usePlayer } from "@/lib/player-context";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { PageLoader } from "@/components/ui/page-loader";
import { cachedFetch } from "@/lib/cache";
import { useGetArtist, getGetArtistQueryKey } from "@workspace/api-client-react";
import { ShareButton } from "@/components/share-sheet";
import { getAuthHeaders } from "@/lib/auth-headers";

interface YtTrack {
  videoId: string;
  title: string;
  artistName: string;
  albumTitle: string | null;
  artworkUrl: string | null;
  durationMs: number;
  year?: number;
}

interface YtAlbum {
  browseId: string;
  title: string;
  year?: string;
  artworkUrl: string | null;
}

interface YtRelatedArtist {
  browseId: string;
  name: string;
  subscribers: string;
  artworkUrl: string | null;
}

interface YtArtistData {
  name: string;
  description: string;
  artworkUrl: string | null;
  subscribers: string;
  monthlyListeners: string;
  songs: YtTrack[];
  albums: YtAlbum[];
  singles: YtAlbum[];
  eps: YtAlbum[];
  relatedArtists: YtRelatedArtist[];
}

function ScrollRow({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(true);

  const check = () => {
    const el = ref.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 10);
    setCanRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
  };

  useEffect(() => { check(); }, [children]);

  const scroll = (dir: number) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * 260, behavior: "smooth" });
    setTimeout(check, 350);
  };

  return (
    <div className={cn("relative group/scroll", className)}>
      {canLeft && (
        <button onClick={() => scroll(-1)}
          className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-black/70 backdrop-blur flex items-center justify-center opacity-0 group-hover/scroll:opacity-100 transition-opacity shadow-lg border border-white/10">
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}
      <div ref={ref} onScroll={check}
        className="flex gap-3 overflow-x-auto overflow-y-hidden pb-2 scroll-smooth"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}>
        {children}
      </div>
      {canRight && (
        <button onClick={() => scroll(1)}
          className="absolute right-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-black/70 backdrop-blur flex items-center justify-center opacity-0 group-hover/scroll:opacity-100 transition-opacity shadow-lg border border-white/10">
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

function YtSongRow({ track, allTracks, index }: { track: YtTrack; allTracks: YtTrack[]; index: number }) {
  const { playYtTrack, addToQueue, playNext } = usePlayer();
  const [hover, setHover] = useState(false);
  const queue = allTracks.map(t => ({ videoId: t.videoId, title: t.title, artistName: t.artistName, albumTitle: t.albumTitle, artworkUrl: t.artworkUrl, durationMs: t.durationMs }));
  const meta = { videoId: track.videoId, title: track.title, artistName: track.artistName, albumTitle: track.albumTitle, artworkUrl: track.artworkUrl, durationMs: track.durationMs };

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.03, 0.6) }}
      className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.04] transition-colors group cursor-pointer"
      onClick={() => playYtTrack(meta, queue)}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <div className="w-5 text-center text-xs text-muted-foreground/40 font-mono flex-shrink-0">
        {hover ? <Play className="w-3.5 h-3.5 fill-current text-primary" /> : <span>{index + 1}</span>}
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
        {track.albumTitle && <div className="text-[11px] text-muted-foreground truncate">{track.albumTitle}</div>}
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
      <span className="text-xs text-muted-foreground font-mono flex-shrink-0 ml-1">{track.durationMs > 0 ? formatDuration(track.durationMs) : "—"}</span>
    </motion.div>
  );
}

function AlbumCard({ item }: { item: YtAlbum }) {
  return (
    <Link href={`/albums/${item.browseId}`} className="flex-shrink-0 w-[130px] group">
      <div className="w-[130px] h-[130px] rounded-xl overflow-hidden mb-2 bg-secondary shadow-md relative">
        {item.artworkUrl ? (
          <img src={item.artworkUrl} referrerPolicy="no-referrer" alt={item.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        ) : (
          <div className="w-full h-full flex items-center justify-center" style={{ background: generateGradient(item.title) }}>
            <Disc3 className="w-8 h-8 text-white/40" />
          </div>
        )}
      </div>
      <p className="text-[13px] font-semibold truncate group-hover:text-primary transition-colors">{item.title}</p>
      <p className="text-[11px] text-muted-foreground">{item.year ?? "—"}</p>
    </Link>
  );
}

function RelatedArtistCard({ artist }: { artist: YtRelatedArtist }) {
  return (
    <Link href={`/artists/${artist.browseId}`} className="flex-shrink-0 w-[130px] group">
      <div className="w-[130px] h-[130px] rounded-full overflow-hidden mb-2 bg-secondary shadow-md mx-auto">
        {artist.artworkUrl ? (
          <img src={artist.artworkUrl} referrerPolicy="no-referrer" alt={artist.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-2xl font-bold text-white/40" style={{ background: generateGradient(artist.name) }}>
            {artist.name.charAt(0)}
          </div>
        )}
      </div>
      <p className="text-[13px] font-semibold truncate text-center group-hover:text-primary transition-colors">{artist.name}</p>
      <p className="text-[11px] text-muted-foreground text-center truncate">{artist.subscribers || "Artist"}</p>
    </Link>
  );
}

function ArtistDetailRedirect({ browseId }: { browseId: string }) {
  const [, navigate] = useLocation();
  useEffect(() => {
    navigate(`/artists/${browseId}`, { replace: true });
  }, [browseId, navigate]);
  return <PageLoader />;
}

export default function ArtistDetail() {
  const params = useParams();
  const rawId = params.id || "";
  const isYtBrowse = /^[a-zA-Z0-9_-]{10,30}$/.test(rawId);
  const { playYtTrack } = usePlayer();

  const [ytArtist, setYtArtist] = useState<YtArtistData | null>(null);
  const [ytLoading, setYtLoading] = useState(true);
  const [showAllTracks, setShowAllTracks] = useState(false);

  // Follow state
  const [followed, setFollowed] = useState(false);
  const [followPending, setFollowPending] = useState(false);
  const [dbArtistId, setDbArtistId] = useState<number | null>(null);

  // Local DB artist - hooks must be called before any early returns
  const id = parseInt(rawId || "0", 10);
  const { data: localArtist, isLoading: loadingLocal } = useGetArtist(id, {
    query: { enabled: !isYtBrowse && !!id, queryKey: getGetArtistQueryKey(id) }
  });

  useEffect(() => {
    if (!isYtBrowse) return;
    let cancelled = false;
    setYtLoading(true);
    cachedFetch<YtArtistData>(`/api/ytmusic/artist/${rawId}`, 120_000)
      .then(data => { if (!cancelled) setYtArtist(data); })
      .catch(() => { if (!cancelled) setYtArtist(null); })
      .finally(() => { if (!cancelled) setYtLoading(false); });
    return () => { cancelled = true; };
  }, [rawId, isYtBrowse]);

  // Check follow status
  useEffect(() => {
    if (!isYtBrowse || !rawId) return;
    getAuthHeaders().then(headers =>
      fetch(`/api/artists/check-follow/${rawId}`, { headers })
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          if (data) {
            setFollowed(data.followed);
            setDbArtistId(data.id);
          }
        })
        .catch(() => {})
    );
  }, [rawId, isYtBrowse]);

  const handleFollow = useCallback(async () => {
    if (followPending || !ytArtist) return;
    setFollowPending(true);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/artists/follow-by-browse", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          browseId: rawId,
          name: ytArtist.name,
          imageUrl: ytArtist.artworkUrl,
          subscribers: ytArtist.subscribers,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setFollowed(data.followed);
        setDbArtistId(data.id);
      }
    } finally {
      setFollowPending(false);
    }
  }, [rawId, ytArtist, followPending]);

  if (isYtBrowse) {
    if (ytLoading) return <PageLoader />;
    if (!ytArtist) return <div className="py-20 text-center text-muted-foreground">Artist not found</div>;

    const tracks = ytArtist.songs;
    const INITIAL_TRACKS = 5;
    const MAX_TRACKS = 20;
    const displayTracks = showAllTracks ? tracks.slice(0, MAX_TRACKS) : tracks.slice(0, INITIAL_TRACKS);

    return (
      <div className="space-y-8">
        {/* ── HERO ─────────────────────────────────────────────────── */}
        <div className="relative rounded-3xl overflow-hidden p-6 md:p-10">
          <div className="absolute inset-0 z-0">
            {ytArtist.artworkUrl ? (
              <img src={ytArtist.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover blur-2xl saturate-150 scale-110 opacity-20" alt="" />
            ) : (
              <div className="w-full h-full opacity-20" style={{ background: generateGradient(ytArtist.name) }} />
            )}
            <div className="absolute inset-0 bg-black/60" />
          </div>
          <div className="relative z-10 flex flex-col sm:flex-row gap-6 items-center sm:items-end">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4 }}
              className="w-36 h-36 md:w-44 md:h-44 rounded-full overflow-hidden shadow-2xl flex-shrink-0 ring-4 ring-white/10"
            >
              {ytArtist.artworkUrl ? (
                <img src={ytArtist.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt={ytArtist.name} />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-3xl font-bold text-white/40" style={{ background: generateGradient(ytArtist.name) }}>
                  {ytArtist.name.charAt(0)}
                </div>
              )}
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }}
              className="flex-1 text-center sm:text-left">
              <div className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest mb-3 border border-white/15"
                style={{ background: "rgba(255,255,255,0.08)", backdropFilter: "blur(8px)" }}>Artist</div>
              <h1 className="text-4xl md:text-5xl font-serif font-bold mb-3 leading-none">{ytArtist.name}</h1>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-muted-foreground text-xs mb-4">
                {ytArtist.subscribers && <span className="flex items-center gap-1"><Users className="w-3 h-3" />{ytArtist.subscribers}</span>}
                {ytArtist.monthlyListeners && <><span className="text-white/20">·</span><span>{ytArtist.monthlyListeners} listeners</span></>}
                {tracks.length > 0 && <><span className="text-white/20">·</span><span>{tracks.length} songs</span></>}
                {ytArtist.albums.length > 0 && <><span className="text-white/20">·</span><span>{ytArtist.albums.length} albums</span></>}
                {ytArtist.eps.length > 0 && <><span className="text-white/20">·</span><span>{ytArtist.eps.length} EPs</span></>}
                {ytArtist.singles.length > 0 && <><span className="text-white/20">·</span><span>{ytArtist.singles.length} singles</span></>}
              </div>
              <div className="flex items-center gap-3 justify-center sm:justify-start">
                <Button size="sm" className="rounded-full px-6 font-bold shadow-lg shadow-primary/20"
                  onClick={() => {
                    if (!tracks.length) return;
                    const queue = tracks.map(t => ({ videoId: t.videoId, title: t.title, artistName: t.artistName, albumTitle: t.albumTitle, artworkUrl: t.artworkUrl, durationMs: t.durationMs }));
                    playYtTrack(queue[0], queue);
                  }}>
                  <Play className="w-3.5 h-3.5 fill-current mr-1" /> Play All
                </Button>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={handleFollow}
                  disabled={followPending}
                  className={cn(
                    "flex items-center gap-2 px-5 py-2 rounded-full font-semibold text-sm border transition-all duration-200 shadow-lg",
                    followed
                      ? "bg-primary/15 border-primary/40 text-primary hover:bg-red-500/10 hover:border-red-500/40 hover:text-red-400"
                      : "bg-white/8 border-white/15 text-white hover:bg-white/15"
                  )}
                >
                  {followPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : followed ? (
                    <UserCheck className="w-4 h-4" />
                  ) : (
                    <UserPlus className="w-4 h-4" />
                  )}
                  {followed ? "Following" : "Follow"}
                </motion.button>
                <ShareButton
                  data={{
                    type: "artist",
                    id: rawId,
                    title: ytArtist.name,
                    subtitle: ytArtist.subscribers || undefined,
                    artworkUrl: ytArtist.artworkUrl,
                  }}
                  size="sm"
                  variant="outline"
                  className="border-white/15 text-white hover:bg-white/15"
                />
              </div>
            </motion.div>
          </div>
        </div>

        {/* ── TOP SONGS ────────────────────────────────────────────── */}
        {tracks.length > 0 && (
          <section>
            <h2 className="text-lg font-bold mb-3">Popular</h2>
            <div className="space-y-0.5">
              {displayTracks.map((track, i) => (
                <YtSongRow key={track.videoId} track={track} allTracks={tracks} index={i} />
              ))}
            </div>
            {tracks.length > INITIAL_TRACKS && (
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => setShowAllTracks(s => !s)}
                className="mt-4 w-full py-2.5 rounded-xl text-xs font-bold text-primary/70 hover:text-primary hover:bg-white/[0.03] transition-colors border border-white/[0.06] hover:border-primary/20"
              >
                {showAllTracks ? "Show less" : `See more (${Math.min(tracks.length, MAX_TRACKS)} songs)`}
              </motion.button>
            )}
          </section>
        )}

        {/* ── ALBUMS (horizontal scroll) ───────────────────────────── */}
        {ytArtist.albums.length > 0 && (
          <section>
            <h2 className="text-lg font-bold mb-3">Albums</h2>
            <ScrollRow>
              {ytArtist.albums.map(album => (
                <AlbumCard key={album.browseId} item={album} />
              ))}
            </ScrollRow>
          </section>
        )}

        {/* ── EPs (horizontal scroll) ──────────────────────────────── */}
        {ytArtist.eps.length > 0 && (
          <section>
            <h2 className="text-lg font-bold mb-3">EPs</h2>
            <ScrollRow>
              {ytArtist.eps.map(ep => (
                <AlbumCard key={ep.browseId} item={ep} />
              ))}
            </ScrollRow>
          </section>
        )}

        {/* ── SINGLES (horizontal scroll) ──────────────────────────── */}
        {ytArtist.singles.length > 0 && (
          <section>
            <h2 className="text-lg font-bold mb-3">Singles</h2>
            <ScrollRow>
              {ytArtist.singles.map(single => (
                <AlbumCard key={single.browseId} item={single} />
              ))}
            </ScrollRow>
          </section>
        )}

        {/* ── FANS ALSO LIKE (horizontal scroll) ───────────────────── */}
        {ytArtist.relatedArtists.length > 0 && (
          <section>
            <h2 className="text-lg font-bold mb-3">Fans also like</h2>
            <ScrollRow>
              {ytArtist.relatedArtists.map(artist => (
                <RelatedArtistCard key={artist.browseId} artist={artist} />
              ))}
            </ScrollRow>
          </section>
        )}
      </div>
    );
  }

  // Local DB artist - check if it has a browseId to redirect to YT Music
  if (!isYtBrowse) {
    if (loadingLocal) return <PageLoader />;
    if (!localArtist) return <div className="py-20 text-center text-muted-foreground">Artist not found</div>;

    // If artist has a browseId, redirect to YT Music path for full data
    const artistBrowseId = (localArtist as any).browseId;
    if (artistBrowseId) {
      return <ArtistDetailRedirect browseId={artistBrowseId} />;
    }

    // Fallback: show local artist info without mentioning any external API
    return (
      <div className="space-y-8">
        <div className="relative rounded-3xl overflow-hidden p-6 md:p-10">
          <div className="absolute inset-0 z-0">
            {localArtist.imageUrl ? (
              <img src={localArtist.imageUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover blur-2xl saturate-150 scale-110 opacity-20" alt="" />
            ) : (
              <div className="w-full h-full opacity-20" style={{ background: generateGradient(localArtist.name) }} />
            )}
            <div className="absolute inset-0 bg-black/60" />
          </div>
          <div className="relative z-10 flex flex-col sm:flex-row gap-6 items-center sm:items-end">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4 }}
              className="w-36 h-36 md:w-44 md:h-44 rounded-full overflow-hidden shadow-2xl flex-shrink-0 ring-4 ring-white/10"
            >
              {localArtist.imageUrl ? (
                <img src={localArtist.imageUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt={localArtist.name} />
              ) : (
                <div className="w-full h-full flex items-center justify-center" style={{ background: generateGradient(localArtist.name) }}>
                  <Disc3 className="w-16 h-16 text-white/30" />
                </div>
              )}
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }}
              className="flex-1 text-center sm:text-left">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40 mb-2">Artist</p>
              <h1 className="text-3xl md:text-5xl font-serif font-bold mb-3 leading-tight tracking-tight">{localArtist.name}</h1>
            </motion.div>
          </div>
        </div>
      </div>
    );
  }

  return <PageLoader />;
}
