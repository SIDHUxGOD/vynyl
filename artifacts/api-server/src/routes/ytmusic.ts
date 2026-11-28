import { Router, type IRouter } from "express";
import { db, tracksTable, artistsTable, albumsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import YTMusic from "ytmusic-api";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const YTDLP_DAEMON_URL = process.env.YTDLP_DAEMON_URL || "http://localhost:8080";

// ── HTTP yt-dlp daemon client ─────────────────────────────────────────────────
// Calls external yt-dlp HTTP service (Render worker)

async function resolveStreamViaDaemon(videoId: string, priority = true, quality = "high"): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  
  try {
    const res = await fetch(`${YTDLP_DAEMON_URL}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videoId, quality }),
      signal: controller.signal,
    });
    
    clearTimeout(timeout);
    
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: "Unknown error" }));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
    
    const data = await res.json();
    if (!data.url) throw new Error("No URL returned from daemon");
    return data.url;
  } catch (e: any) {
    clearTimeout(timeout);
    if (e.name === "AbortError") throw new Error("yt-dlp timed out");
    throw e;
  }
}

// ── Singleton YTMusic client (initialized once, persistent HTTP keep-alive) ──
let _yt: YTMusic | null = null;
let _ytInit: Promise<YTMusic> | null = null;

async function getYT(): Promise<YTMusic> {
  if (_yt) return _yt;
  if (_ytInit) return _ytInit;
  _ytInit = (async () => {
    const yt = new YTMusic();
    await yt.initialize();
    _yt = yt;
    return yt;
  })();
  return _ytInit;
}

// ── Stream URL cache (3h TTL) ──────────────────────────────────────────────
const streamCache = new Map<string, { url: string; expiresAt: number }>();
const CACHE_TTL_MS = 3 * 60 * 60 * 1000;

// ── Generic response cache with LRU eviction ──────────────────────────────
const responseCache = new Map<string, { data: any; expiresAt: number }>();
const RESPONSE_CACHE_MAX = 120;

function responseCacheGet(key: string): any | undefined {
  const entry = responseCache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) { responseCache.delete(key); return undefined; }
  responseCache.delete(key);
  responseCache.set(key, entry);
  return entry.data;
}

function responseCacheSet(key: string, data: any, ttlMs: number): void {
  if (responseCache.size >= RESPONSE_CACHE_MAX) {
    const oldest = responseCache.keys().next().value;
    if (oldest !== undefined) responseCache.delete(oldest);
  }
  responseCache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

function lastThumb(thumbnails: { url: string }[]): string | null {
  return thumbnails?.length ? thumbnails[thumbnails.length - 1].url : null;
}

// Shared cached search — deduplicates + caches individual search queries
// so overlapping queries across requests return instantly instead of
// re-hitting YouTube every time. 8-min TTL keeps results reasonably fresh.
const searchCache = new Map<string, { data: any[] | null; expiresAt: number }>();
async function cachedSearchSongs(yt: any, query: string, timeoutMs = 12000): Promise<any[]> {
  const key = `search:${query}`;
  const entry = searchCache.get(key);
  if (entry && Date.now() < entry.expiresAt && entry.data) return entry.data;
  try {
    const results = await Promise.race([
      yt.searchSongs(query).catch(() => null as any[] | null),
      new Promise<any[] | null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
    if (results) {
      searchCache.set(key, { data: results, expiresAt: Date.now() + 8 * 60 * 1000 });
    }
    return results ?? [];
  } catch {
    return [];
  }
}

function upgradeThumb(url: string | null, videoId?: string): string | null {
  if (!url) {
    // No thumbnail at all — derive one from the video itself. i.ytimg.com
    // URLs are reliable in the browser when the img uses referrerPolicy.
    return videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null;
  }
  // YouTube Music thumbnails look like ".../xxxx=w300-h300-l90-rj". Upgrade to
  // a larger, consistent size. If the URL doesn't match that shape (e.g. an
  // i.ytimg.com or lh3 URL), leave it untouched — it's already usable.
  return url.replace(/=w\d+-h\d+-l90-rj.*$/, "=w500-h500-l90-rj");
}

function parseSec(raw: any): number {
  if (typeof raw === "number" && raw > 0) return raw * 1000;
  if (typeof raw === "string" && raw.includes(":")) {
    const parts = raw.split(":").map(Number);
    if (parts.length === 2 && parts.every(n => !Number.isNaN(n))) return (parts[0] * 60 + parts[1]) * 1000;
    if (parts.length === 3 && parts.every(n => !Number.isNaN(n))) return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
  }
  return 0;
}

function toTrack(r: { videoId: string; name: string; artist: { name: string; artistId: string | null }; album?: { name: string; albumId: string } | null; duration?: number | string | null; thumbnails: { url: string }[] }): YtTrackMeta {
  return {
    videoId: r.videoId,
    title: r.name,
    artistName: r.artist?.name ?? "Unknown",
    artistBrowseId: r.artist?.artistId ?? null,
    albumTitle: r.album?.name ?? null,
    artworkUrl: upgradeThumb(lastThumb(r.thumbnails), r.videoId),
    durationMs: parseSec(r.duration),
  };
}

// Map a ytmusic-api "Up Next" item to a track. The v5.3.1 RUNTIME returns a
// different shape than the (wrong) .d.ts claims:
//   artists   → string name       (d.ts says { artistId, name } object)
//   thumbnail → single URL string (d.ts says thumbnails: array)
//   duration  → "M:SS" string     (d.ts says number seconds)
// So we normalize both shapes defensively.
function radioTrackToYtTrackMeta(r: any): YtTrackMeta | null {
  const videoId = r?.videoId;
  if (!videoId || !/^[a-zA-Z0-9_-]{6,16}$/.test(videoId)) return null;
  const title = r?.title ?? r?.name ?? "";
  if (!title || title === "Unknown") return null;

  const thumbUrl =
    typeof r?.thumbnail === "string" && r.thumbnail !== "Unknown" ? r.thumbnail
    : typeof r?.thumbnails === "string" ? r.thumbnails
    : lastThumb(Array.isArray(r?.thumbnails) ? r.thumbnails : null);

  const artistName =
    typeof r?.artists === "string" && r.artists !== "Unknown" ? r.artists
    : r?.artists?.name ?? r?.artist?.name ?? "Unknown";

  let durationMs = 0;
  const d = r?.duration;
  if (typeof d === "number") {
    durationMs = d * 1000;
  } else if (typeof d === "string" && d !== "Unknown") {
    const parts = d.split(":").map(Number);
    if (parts.length === 2 && parts.every(n => !Number.isNaN(n))) {
      durationMs = (parts[0] * 60 + parts[1]) * 1000;
    } else if (parts.length === 3 && parts.every(n => !Number.isNaN(n))) {
      durationMs = (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
    }
  }

  return {
    videoId,
    title,
    artistName,
    artistBrowseId: r?.artists?.artistId ?? r?.artist?.artistId ?? null,
    albumTitle: r?.album?.name ?? null,
    artworkUrl: upgradeThumb(thumbUrl, videoId),
    durationMs,
  };
}

interface YtTrackMeta {
  videoId: string; title: string; artistName: string;
  artistBrowseId?: string | null; albumTitle?: string | null;
  artworkUrl?: string | null; durationMs: number; year?: number | null;
}

// ── Stream URL resolution via persistent yt-dlp daemon ───────────────────────
async function resolveStreamUrl(videoId: string, priority = true, quality = "high"): Promise<string> {
  const cacheKey = `${videoId}:${quality}`;
  const cached = streamCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.url;
  const url = await resolveStreamViaDaemon(videoId, priority, quality);
  streamCache.set(cacheKey, { url, expiresAt: Date.now() + CACHE_TTL_MS });
  return url;
}

// ── Stream URL endpoint ─────────────────────────────────────────────────────
router.get("/ytmusic/stream/:videoId", async (req, res): Promise<void> => {
  const { videoId } = req.params;
  const quality = (req.query.quality as string) || "high";
  if (!videoId || !/^[a-zA-Z0-9_-]{6,16}$/.test(videoId)) {
    res.status(400).json({ error: "Invalid videoId" }); return;
  }
  try {
    const url = await resolveStreamUrl(videoId, true, quality);
    res.json({ streamUrl: url, cached: streamCache.has(`${videoId}:${quality}`) });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Prefetch ────────────────────────────────────────────────────────────────
router.post("/ytmusic/prefetch", async (req, res): Promise<void> => {
  const { videoIds } = req.body;
  if (!Array.isArray(videoIds) || videoIds.length === 0) { res.json({ ok: true }); return; }
  res.json({ ok: true, queued: videoIds.length });
  for (const vid of videoIds.slice(0, 5)) {
    if (typeof vid !== "string" || !/^[a-zA-Z0-9_-]{6,16}$/.test(vid)) continue;
    if (streamCache.has(vid) && streamCache.get(vid)!.expiresAt > Date.now()) continue;
    void resolveStreamUrl(vid, false).catch(() => {});
  }
});

// ── Search ──────────────────────────────────────────────────────────────────
router.get("/ytmusic/search", async (req, res): Promise<void> => {
  const q = (req.query.q as string || "").trim();
  if (!q) { res.json({ songs: [], artists: [], albums: [] }); return; }
  const cacheKey = `search:${q.toLowerCase()}`;
  const cached = responseCacheGet(cacheKey);
  if (cached) { res.json(cached); return; }
  try {
    const yt = await getYT();
    const [songResults, albumResults] = await Promise.all([
      yt.searchSongs(q).catch(() => []),
      yt.searchAlbums(q).catch(() => []),
    ]);
    const songs = (songResults ?? []).map((r: any) => ({
      videoId: r.videoId,
      title: r.name,
      artistName: r.artist?.name ?? "Unknown",
      artistBrowseId: r.artist?.artistId ?? null,
      albumTitle: r.album?.name ?? null,
      artworkUrl: upgradeThumb(lastThumb(r.thumbnails), r.videoId),
      durationMs: parseSec(r.duration),
    }));
    const artists = await yt.searchArtists(q).then(ars =>
      ars.map((r: any) => ({
        browseId: r.artistId,
        name: r.name,
        artworkUrl: upgradeThumb(lastThumb(r.thumbnails)),
        subscribers: "",
      })),
    ).catch(() => []);
    const albums = (albumResults ?? []).map((r: any) => ({
      browseId: r.albumId,
      title: r.name,
      artistName: r.artist?.name ?? "Unknown",
      artworkUrl: upgradeThumb(lastThumb(r.thumbnails)),
      year: r.year ?? null,
      type: "Album",
    }));
    const result = { songs, artists, albums };
    responseCacheSet(cacheKey, result, 5 * 60 * 1000);
    res.json(result);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Artist ──────────────────────────────────────────────────────────────────
router.get("/ytmusic/artist/:browseId", async (req, res): Promise<void> => {
  const { browseId } = req.params;
  if (!browseId || !/^[a-zA-Z0-9_-]{10,30}$/.test(browseId)) {
    res.status(400).json({ error: "Invalid browseId" }); return;
  }
  const cacheKey = `artist:${browseId}`;
  const cached = responseCacheGet(cacheKey);
  if (cached) { res.json(cached); return; }
  try {
    const yt = await getYT();
    const artist = await yt.getArtist(browseId);
    const artistName = artist.name ?? "";

    function parseDuration(raw: any): number {
      if (typeof raw === "number" && raw > 0) return raw * 1000;
      if (typeof raw === "string" && raw.includes(":")) {
        const parts = raw.split(":").map(Number);
        if (parts.length === 2) return (parts[0] * 60 + parts[1]) * 1000;
        if (parts.length === 3) return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
      }
      return 0;
    }

    // Get ALL artist songs but cap at 20 for "See more"
    let allSongsRaw: any[] = [];
    try {
      allSongsRaw = (await yt.getArtistSongs(browseId) as any[]).slice(0, 20);
    } catch {
      allSongsRaw = (artist.topSongs ?? []).slice(0, 20);
    }

    // Fetch duration for each song individually
    const songResults = await Promise.allSettled(
      allSongsRaw.map(async (r: any) => {
        let durationMs = parseDuration(r.duration);
        if (durationMs === 0 && r.videoId) {
          try {
            const full = await yt.getSong(r.videoId);
            durationMs = parseDuration(full?.duration);
          } catch {}
        }
        return {
          videoId: r.videoId,
          title: r.name,
          artistName: r.artist?.name ?? artistName,
          albumTitle: r.album?.name ?? null,
          albumId: r.album?.albumId ?? null,
          artworkUrl: upgradeThumb(lastThumb(r.thumbnails), r.videoId),
          durationMs,
        };
      })
    );
    const songs = songResults.map(r => r.status === "fulfilled" ? r.value : null).filter(Boolean) as any[];

    // Show ALL albums sorted newest first
    const albums = (artist.topAlbums ?? [])
      .map((r: any) => ({
        browseId: r.albumId,
        title: r.name,
        year: r.year ?? null,
        artworkUrl: upgradeThumb(lastThumb(r.thumbnails)),
      }))
      .sort((a: any, b: any) => (b.year ?? 0) - (a.year ?? 0));

    // Show ALL singles sorted newest first
    const singles = (artist.topSingles ?? [])
      .map((r: any) => ({
        browseId: r.albumId,
        title: r.name,
        year: r.year ?? null,
        artworkUrl: upgradeThumb(lastThumb(r.thumbnails)),
      }))
      .sort((a: any, b: any) => (b.year ?? 0) - (a.year ?? 0));

    // EPs empty (ytmusic-api doesn't separate)
    const eps: { browseId: string; title: string; year: string | null; artworkUrl: string | null }[] = [];

    // Get related artists - ensure at least 5
    let related: { browseId: string; name: string; subscribers: string; artworkUrl: string | null }[] = [];
    try {
      const artistNameLower = artistName.toLowerCase();
      const artistWords = artistNameLower.split(/\s+/).filter((w: string) => w.length > 3);
      const existingIds = new Set<string>();
      existingIds.add(browseId);

      const addArtists = (results: any[]) => {
        for (const r of results) {
          if (r.artistId && !existingIds.has(r.artistId) && r.artistId.startsWith("UC")) {
            const nameLower = (r.name ?? "").toLowerCase();
            if (!artistWords.some((w: string) => nameLower.includes(w))) {
              related.push({
                browseId: r.artistId,
                name: r.name ?? "",
                subscribers: "",
                artworkUrl: upgradeThumb(lastThumb(r.thumbnails ?? [])),
              });
              existingIds.add(r.artistId);
            }
          }
        }
      };

      // Multiple searches to find enough artists — run all in parallel
      const searches = [artistName, artistName + " similar", artistName + " feat"];
      const searchResults = await Promise.all(searches.map(q => yt.search(q, "artists").catch(() => [])));
      for (const results of searchResults) {
        if (related.length >= 5) break;
        addArtists(results as any[]);
      }
      related = related.slice(0, 10);
    } catch {}

    const description = (artist as any).description ?? (artist as any).bio ?? "";

    const payload = {
      name: artistName,
      description,
      artworkUrl: upgradeThumb(lastThumb(artist.thumbnails)),
      subscribers: (artist as any).subscribers ?? "",
      monthlyListeners: (artist as any).monthlyListeners ?? "",
      songs, albums, singles, eps, relatedArtists: related,
    };
    responseCacheSet(cacheKey, payload, 10 * 60 * 1000);
    res.json(payload);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Album ───────────────────────────────────────────────────────────────────
router.get("/ytmusic/album/:browseId", async (req, res): Promise<void> => {
  const { browseId } = req.params;
  if (!browseId || !/^[a-zA-Z0-9_-]{10,30}$/.test(browseId)) {
    res.status(400).json({ error: "Invalid browseId" }); return;
  }
  try {
    const yt = await getYT();
    const album = await yt.getAlbum(browseId);
    const tracks = (album.songs ?? []).map((r: any, i: number) => ({
      index: i + 1,
      videoId: r.videoId,
      title: r.name,
      artistName: r.artist?.name ?? album.artist?.name ?? "Unknown",
      artworkUrl: upgradeThumb(lastThumb(r.thumbnails)),
      durationMs: parseSec(r.duration),
    }));
    res.json({
      browseId: album.albumId,
      title: album.name,
      artistName: album.artist?.name ?? "Unknown",
      year: album.year ?? null,
      artworkUrl: upgradeThumb(lastThumb(album.thumbnails)),
      tracks,
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Home feed ───────────────────────────────────────────────────────────────
// Pool-based caching: build a large pool (40+ tracks/section), cache for 10 min.
// Each request shuffles the pool and picks a random subset = different every time.
router.get("/ytmusic/home", async (req, res): Promise<void> => {
  const artistsRaw = (req.query.artists as string || "").trim();
  const languagesRaw = (req.query.languages as string || "").trim();
  const mood = (req.query.mood as string || "").trim() || undefined;

  const userArtists = artistsRaw ? artistsRaw.split(",") : [];
  const userLanguages = languagesRaw ? languagesRaw.split(",") : [];
  const primaryLang = userLanguages[0] || "";

  const today = new Date().toISOString().slice(0, 10);
  const profileHash = [...new Set(userArtists)].sort().slice(0, 5).join("|");
  // Pool cache: key by profile, not by minute — refreshed every 10 min
  const poolCacheKey = `home-pool:${today}:${primaryLang}:${profileHash}:${mood ?? ""}`;
  // Throttle forced rebuilds to once per minute so rapid refreshes can't hammer
  // YouTube into rate-limiting (which produces empty pools → missing sections).
  const lastForce = responseCacheGet(poolCacheKey + ":forced") as number | undefined;
  const nowMs = Date.now();
  const force = !!req.query.t && (lastForce === undefined || nowMs - lastForce > 60 * 1000);
  if (force) responseCacheSet(poolCacheKey + ":forced", nowMs, 60 * 1000);

  const now = new Date();
  const month = now.toLocaleString("en-US", { month: "long" });
  const year = now.getFullYear();
  const dayOfWeek = now.toLocaleString("en-US", { weekday: "long" });
  const hourOfDay = now.getHours();
  const timeOfDay: "morning" | "afternoon" | "evening" | "night" =
    hourOfDay < 12 ? "morning" : hourOfDay < 17 ? "afternoon" : hourOfDay < 21 ? "evening" : "night";

  // Try to get existing pool. When force=true we still keep the old pool as a
  // fallback in case the fresh build comes up empty (YouTube rate-limiting).
  const cachedPool = responseCacheGet(poolCacheKey) as Record<string, YtTrackMeta[]> | null;
  let pool = force ? null : cachedPool;

  if (!pool) {
    // ── Build fresh pool from ytmusic-api ──
    console.log(`[HOME] Building fresh pool for profile=${profileHash || "default"}`);
    const yt = await getYT();
    const seenAll = new Set<string>();
    const seenTrending = new Set<string>();
    const seenTopCharts = new Set<string>();

    function addTrackGlobal(t: YtTrackMeta, arr: YtTrackMeta[], max: number): boolean {
      if (!t.videoId || seenAll.has(t.videoId) || arr.length >= max) return false;
      seenAll.add(t.videoId);
      arr.push(t);
      return true;
    }

    const allKnownArtists = [...new Set(userArtists)];

    const skipPatterns = /\b(remix|mashup|mix|non-stop|non stop|mega mix|megamix|compilation|medley|dj mix|club mix|extended mix|full mix|all mix|best of|collection|volume|mega|bhangra\s*\d|non[\s-]*stop|lyrics? video|official video|full video|4k|1080p|audio\s*only)\b/i;
    function isRealSong(title: string): boolean {
      return !skipPatterns.test(title);
    }

    // Strict recency check for new releases: skip songs with old years in title
    const currentYear = new Date().getFullYear();
    function isNewRelease(title: string): boolean {
      if (!isRealSong(title)) return false;
      // Check for year patterns like "2020", "2019", etc. — skip if >1 year old
      const yearMatch = title.match(/\b(20\d{2})\b/);
      if (yearMatch) {
        const songYear = parseInt(yearMatch[1]);
        if (songYear < currentYear - 1) return false;
      }
      return true;
    }

    // ── Known trending/chart/new-release playlist IDs per language ──
    const TRENDING_PLAYLISTS: Record<string, string[]> = {
      "Punjabi": ["PL-Wt-7SQSZ6o7h91o4-8KaQD8XElywb-n", "PLdSCVZbBP-Pw6YVFQwzSe5g_MmNgUn11m"],
      "Hindi": ["PLrJTh6YF7eBzuQfEr7lBDusv8CA4rg1sN", "PLCdtSauNugPl6C9DaE40K3PkANOlvtjWI"],
      "Tamil": ["PLrJTh6YF7eBzuQfEr7lBDusv8CA4rg1sN"],
      "Telugu": ["PLrJTh6YF7eBzuQfEr7lBDusv8CA4rg1sN"],
      "English": ["PLrJTh6YF7eBzuQfEr7lBDusv8CA4rg1sN"],
    };
    const CHART_PLAYLISTS: Record<string, string[]> = {
      "Punjabi": ["PLdSCVZbBP-Pw6YVFQwzSe5g_MmNgUn11m", "PL-Wt-7SQSZ6o7h91o4-8KaQD8XElywb-n"],
      "Hindi": ["PLCdtSauNugPl6C9DaE40K3PkANOlvtjWI", "PLrJTh6YF7eBzuQfEr7lBDusv8CA4rg1sN"],
      "Tamil": ["PLrJTh6YF7eBzuQfEr7lBDusv8CA4rg1sN"],
      "Telugu": ["PLrJTh6YF7eBzuQfEr7lBDusv8CA4rg1sN"],
      "English": ["PLrJTh6YF7eBzuQfEr7lBDusv8CA4rg1sN"],
    };
    // New music playlists — curated by YouTube Music, only genuinely new songs
    const NEW_MUSIC_PLAYLISTS: Record<string, string[]> = {
      "Punjabi": ["PL5Z2QoEW7AUFBKlf3KXmE6F8iYQ8xRc2G", "PLrJTh6YF7eBzuQfEr7lBDusv8CA4rg1sN"],
      "Hindi": ["PL5Z2QoEW7AUFBKlf3KXmE6F8iYQ8xRc2G", "PLrJTh6YF7eBzuQfEr7lBDusv8CA4rg1sN"],
      "Tamil": ["PLrJTh6YF7eBzuQfEr7lBDusv8CA4rg1sN"],
      "Telugu": ["PLrJTh6YF7eBzuQfEr7lBDusv8CA4rg1sN"],
      "English": ["PL5Z2QoEW7AUFBKlf3KXmE6F8iYQ8xRc2G"],
    };

    // Try fetching from official playlists, fallback to search
    // Timeout each playlist fetch so it fails fast instead of hanging when rate-limited
    async function fetchFromPlaylists(playlistIds: string[], max: number): Promise<YtTrackMeta[]> {
      const tracks: YtTrackMeta[] = [];
      const seen = new Set<string>();
      for (const plId of playlistIds) {
        if (tracks.length >= max) break;
        try {
          const videos = await Promise.race([
            yt.getPlaylistVideos(plId),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
          ]);
          if (!videos) continue;
          for (const v of videos as any[]) {
            const t = toTrack(v as any);
            if (t.videoId && !seen.has(t.videoId) && isRealSong(t.title) && tracks.length < max) {
              seen.add(t.videoId); tracks.push(t);
            }
          }
        } catch { /* skip failed playlists */ }
      }
      return tracks;
    }

    // ── Build ALL search queries upfront, fire them ALL in parallel ──
    const trendingQueries: string[] = [];
    const topChartsQueries: string[] = [];
    const forYouArtistNames = allKnownArtists.slice(0, 8);
    const newReleaseQueries: string[] = [];
    const trendingForYouQueries: string[] = [];
    const rediscoverArtistNames = userArtists.slice(0, 4);
    const risingQueries: string[] = [];
    const moodQueries: string[] = [];

    // Trending: use specific "new/viral" queries, not old chart queries
    if (primaryLang) {
      trendingQueries.push(
        `${primaryLang} trending songs this week`,
        `new ${primaryLang} songs released this week`,
        `${primaryLang} viral songs right now`,
        `${primaryLang} songs blowing up`,
      );
      topChartsQueries.push(
        `${primaryLang} top 50 songs this week`,
        `${primaryLang} most played songs right now`,
        `${primaryLang} biggest hits right now`,
        `${primaryLang} chart toppers this week`,
      );
      newReleaseQueries.push(
        `new ${primaryLang} songs released this week`,
        `brand new ${primaryLang} songs just released`,
        `${primaryLang} new music this week ${year}`,
        `${primaryLang} fresh releases this week`,
      );
      trendingForYouQueries.push(`${primaryLang} hits ${month} ${year}`);
      risingQueries.push(`underground ${primaryLang} hits`);
      moodQueries.push(`${timeOfDay} ${primaryLang} songs`, `${timeOfDay} ${primaryLang} music playlist`);
    }
    userArtists.slice(0, 3).forEach(name => {
      trendingQueries.push(`${name} new songs ${year}`, `${name} latest release`);
      topChartsQueries.push(`${name} most popular songs`, `${name} greatest hits`);
      newReleaseQueries.push(`${name} new song ${year}`, `${name} just released`);
    });
    trendingQueries.push(`trending songs this week ${year}`);
    topChartsQueries.push(`top 50 songs this week`);

    if (userArtists.length > 0) {
      trendingForYouQueries.push(`${userArtists[0]} similar artists songs`, `${userArtists[0]} style music ${year}`);
    }
    trendingForYouQueries.push(`viral songs ${dayOfWeek}`, `songs people are listening to right now`);
    risingQueries.push("hidden gems music", "underrated songs worth listening");
    moodQueries.push(`${timeOfDay} vibes songs`, `${timeOfDay} mood music`);
    if (mood) moodQueries.push(`${mood} ${primaryLang || "english"} songs`);

    // Collect ALL search promises with labels
    const allSearches: { label: string; promise: Promise<any[]> }[] = [];

    // Trending: try playlist first, search as supplement
    const trendingPlaylistIds = (primaryLang && TRENDING_PLAYLISTS[primaryLang]) || [];
    const trendingPlaylistPromise = trendingPlaylistIds.length > 0
      ? fetchFromPlaylists(trendingPlaylistIds, 40).catch(() => [] as YtTrackMeta[])
      : Promise.resolve([] as YtTrackMeta[]);

    // TopCharts: try playlist first, search as supplement
    const topChartsPlaylistIds = (primaryLang && CHART_PLAYLISTS[primaryLang]) || [];
    const topChartsPlaylistPromise = topChartsPlaylistIds.length > 0
      ? fetchFromPlaylists(topChartsPlaylistIds, 40).catch(() => [] as YtTrackMeta[])
      : Promise.resolve([] as YtTrackMeta[]);

    // New Releases: try official new music playlists first
    const newMusicPlaylistIds = (primaryLang && NEW_MUSIC_PLAYLISTS[primaryLang]) || [];
    const newMusicPlaylistPromise = newMusicPlaylistIds.length > 0
      ? fetchFromPlaylists(newMusicPlaylistIds, 40).catch(() => [] as YtTrackMeta[])
      : Promise.resolve([] as YtTrackMeta[]);

    // Also fire search queries as supplement/fallback
    // Each search has a 12s timeout so rate-limited calls fail fast instead of hanging
    const searchSongsSafe = (q: string) => cachedSearchSongs(yt, q, 12000);
    trendingQueries.forEach(q => allSearches.push({ label: "trending", promise: searchSongsSafe(q) }));
    topChartsQueries.forEach(q => allSearches.push({ label: "topCharts", promise: searchSongsSafe(q) }));
    forYouArtistNames.forEach(name => allSearches.push({ label: "forYou", promise: searchSongsSafe(`${name} best songs`) }));
    newReleaseQueries.forEach(q => allSearches.push({ label: "newReleases", promise: searchSongsSafe(q) }));
    trendingForYouQueries.forEach(q => allSearches.push({ label: "trendingForYou", promise: searchSongsSafe(q) }));
    rediscoverArtistNames.forEach(name => allSearches.push({ label: "rediscover", promise: searchSongsSafe(`${name} deep cuts album tracks`) }));
    risingQueries.forEach(q => allSearches.push({ label: "rising", promise: searchSongsSafe(q) }));
    moodQueries.forEach(q => allSearches.push({ label: "moodMix", promise: searchSongsSafe(q) }));
    userArtists.forEach(name => {
      allSearches.push({ label: `artist:${name}`, promise: searchSongsSafe(`${name} best songs`) });
      allSearches.push({ label: `artist:${name}`, promise: searchSongsSafe(`${name} popular`) });
    });

    // FIRE ALL IN PARALLEL (searches + playlists)
    const t0 = Date.now();
    const [trendingPlaylistTracks, topChartsPlaylistTracks, newMusicPlaylistTracks, ...searchResults] = await Promise.all([
      trendingPlaylistPromise,
      topChartsPlaylistPromise,
      newMusicPlaylistPromise,
      ...allSearches.map(s => s.promise),
    ]);
    console.log(`[HOME] ${allSearches.length} searches + 3 playlist fetches done in ${Date.now() - t0}ms`);
    const allResults = searchResults;

    // Distribute results into pools
    const trendingPool: YtTrackMeta[] = [];
    const topChartsPool: YtTrackMeta[] = [];
    const forYouPool: YtTrackMeta[] = [];
    const newReleasesPool: YtTrackMeta[] = [];
    const trendingForYouPool: YtTrackMeta[] = [];
    const rediscoverPool: YtTrackMeta[] = [];
    const risingPool: YtTrackMeta[] = [];
    const moodMixPool: YtTrackMeta[] = [];
    const artistTrackBuffers: Record<string, YtTrackMeta[]> = {};
    userArtists.forEach(name => { artistTrackBuffers[name] = []; });

    // ── 1. TRENDING: prefer playlist tracks, fill with search results ──
    for (const t of trendingPlaylistTracks) {
      if (!seenTrending.has(t.videoId) && trendingPool.length < 40) {
        seenTrending.add(t.videoId); seenAll.add(t.videoId); trendingPool.push(t);
      }
    }
    // ── 2. TOP CHARTS: prefer playlist tracks, fill with search results ──
    for (const t of topChartsPlaylistTracks) {
      if (!seenTopCharts.has(t.videoId) && topChartsPool.length < 40) {
        seenTopCharts.add(t.videoId); topChartsPool.push(t);
      }
    }
    // ── NEW RELEASES: prefer official new music playlists first ──
    for (const t of newMusicPlaylistTracks) {
      if (!seenAll.has(t.videoId) && newReleasesPool.length < 30) {
        seenAll.add(t.videoId); newReleasesPool.push(t);
      }
    }

    for (let i = 0; i < allSearches.length; i++) {
      const label = allSearches[i].label;
      const results = allResults[i];

      if (label === "trending") {
        for (const r of results) {
          const t = toTrack(r as any);
          if (t.videoId && !seenTrending.has(t.videoId) && trendingPool.length < 40 && isRealSong(t.title)) {
            seenTrending.add(t.videoId); seenAll.add(t.videoId); trendingPool.push(t);
          }
        }
      } else if (label === "topCharts") {
        for (const r of results) {
          const t = toTrack(r as any);
          if (t.videoId && !seenTopCharts.has(t.videoId) && topChartsPool.length < 40 && isRealSong(t.title)) {
            seenTopCharts.add(t.videoId); topChartsPool.push(t);
          }
        }
      } else if (label === "forYou") {
        let count = 0;
        for (const r of results) {
          if (count >= 3) break;
          const t = toTrack(r as any);
          if (addTrackGlobal(t, forYouPool, 30)) count++;
        }
      } else if (label === "newReleases") {
        for (const r of results) {
          const t = toTrack(r as any);
          if (t.videoId && !seenAll.has(t.videoId) && newReleasesPool.length < 30 && isNewRelease(t.title)) {
            seenAll.add(t.videoId); newReleasesPool.push(t);
          }
        }
      } else if (label === "trendingForYou") {
        for (const r of results) addTrackGlobal(toTrack(r as any), trendingForYouPool, 30);
      } else if (label === "rediscover") {
        let count = 0;
        for (const r of results) {
          if (count >= 3) break;
          const t = toTrack(r as any);
          if (addTrackGlobal(t, rediscoverPool, 30)) count++;
        }
      } else if (label === "rising") {
        for (const r of results) addTrackGlobal(toTrack(r as any), risingPool, 30);
      } else if (label === "moodMix") {
        for (const r of results) addTrackGlobal(toTrack(r as any), moodMixPool, 30);
      } else if (label.startsWith("artist:")) {
        const artistName = label.slice(7);
        const buf = artistTrackBuffers[artistName];
        if (buf) {
          for (const r of results) {
            const t = toTrack(r as any);
            if (t.videoId && buf.length < 20) buf.push(t);
          }
        }
      }
    }

    // Dedupe artist mix tracks
    const artistMixPools: Record<string, YtTrackMeta[]> = {};
    const artistSeen = new Set<string>();
    for (const [name, tracks] of Object.entries(artistTrackBuffers)) {
      const deduped: YtTrackMeta[] = [];
      for (const t of tracks) {
        if (t.videoId && !artistSeen.has(t.videoId) && deduped.length < 20) {
          artistSeen.add(t.videoId); deduped.push(t);
        }
      }
      if (deduped.length > 0) artistMixPools[name] = deduped;
    }

    pool = {
      trendingPool,
      topChartsPool,
      forYouPool,
      newReleasesPool,
      trendingForYouPool,
      rediscoverPool,
      risingPool,
      moodMixPool,
    } as any;
    // Store artist mix pools inside
    (pool as any)._artistMixPools = artistMixPools;

    console.log(`[HOME] Pool built: trending=${trendingPool.length} topCharts=${topChartsPool.length} artistMixes=${Object.keys(artistMixPools).length}`);
    // Only cache the new pool if it actually produced content. A rate-limited build
    // returns empty sections — falling back to the previous good pool instead.
    const totalNew = trendingPool.length + topChartsPool.length + forYouPool.length + newReleasesPool.length
      + trendingForYouPool.length + rediscoverPool.length + risingPool.length + moodMixPool.length;
    if (totalNew >= 10 || !cachedPool) {
      responseCacheSet(poolCacheKey, pool, 10 * 60 * 1000);
    } else {
      console.log(`[HOME] New pool nearly empty (${totalNew} tracks) — reusing cached pool`);
      pool = cachedPool;
    }
  } else {
    console.log(`[HOME] Serving from pool cache`);
  }

  // ── Sample from pool: shuffle and pick random subset ──
  function shufflePick<T>(arr: T[], count: number): T[] {
    const shuffled = [...arr].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, Math.min(count, shuffled.length));
  }

  const trendingPool = (pool as any).trendingPool as YtTrackMeta[] || [];
  const topChartsPool = (pool as any).topChartsPool as YtTrackMeta[] || [];
  const forYouPool = (pool as any).forYouPool as YtTrackMeta[] || [];
  const newReleasesPool = (pool as any).newReleasesPool as YtTrackMeta[] || [];
  const trendingForYouPool = (pool as any).trendingForYouPool as YtTrackMeta[] || [];
  const rediscoverPool = (pool as any).rediscoverPool as YtTrackMeta[] || [];
  const risingPool = (pool as any).risingPool as YtTrackMeta[] || [];
  const moodMixPool = (pool as any).moodMixPool as YtTrackMeta[] || [];
  const artistMixPools = (pool as any)._artistMixPools as Record<string, YtTrackMeta[]> || {};

  const featured = shufflePick([...trendingPool, ...topChartsPool], 1)[0] ?? null;

  const payload = {
    featured,
    trending: shufflePick(trendingPool, 10),
    topCharts: shufflePick(topChartsPool, 10),
    newReleases: shufflePick(newReleasesPool, 12),
    genreMixes: Object.fromEntries(
      Object.entries(artistMixPools).map(([name, tracks]) => [name, shufflePick(tracks, 8)])
    ),
    forYou: shufflePick(forYouPool, 12),
    trendingForYou: shufflePick(trendingForYouPool, 12),
    rediscover: shufflePick(rediscoverPool, 12),
    rising: shufflePick(risingPool, 12),
    moodMix: shufflePick(moodMixPool, 12),
  };
  res.json(payload);
});

// ── Radio (Up Next / related songs) ────────────────────────────────────────
router.get("/ytmusic/radio", async (req, res): Promise<void> => {
  const videoId = (req.query.videoId as string || "").trim();
  const excludeRaw = (req.query.exclude as string || "").trim();
  const limit = Math.min(Number(req.query.limit) || 25, 40);
  if (!videoId) { res.json([]); return; }
  const cacheKey = `radio:${videoId}:${excludeRaw}:${limit}`;
  const cached = responseCacheGet(cacheKey);
  if (cached) { res.json(cached); return; }
  try {
    const yt = await getYT();
    const excludeSet = new Set(excludeRaw.split(",").filter(Boolean));
    const upNexts = await yt.getUpNexts(videoId).catch(() => []);
    const tracks: YtTrackMeta[] = [];
    for (const r of upNexts ?? []) {
      const t = radioTrackToYtTrackMeta(r);
      if (t && t.videoId && !excludeSet.has(t.videoId) && tracks.length < limit) {
        tracks.push(t);
      }
    }
    // Fallback: search for similar
    if (tracks.length < 3) {
      const results = await yt.searchSongs(`similar to ${videoId}`).catch(() => []);
      for (const r of results) {
        const t = toTrack(r as any);
        if (t.videoId && !excludeSet.has(t.videoId) && tracks.length < limit) {
          tracks.push(t);
        }
      }
    }
    responseCacheSet(cacheKey, tracks, 3 * 60 * 1000);
    res.json(tracks);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Discover ────────────────────────────────────────────────────────────────
router.get("/ytmusic/discover", async (req, res): Promise<void> => {
  const seed = (req.query.seed as string || "").trim();
  const languages = (req.query.languages as string || "").trim();
  const excludeRaw = (req.query.exclude as string || "").trim();
  const limit = Math.min(Number(req.query.limit) || 20, 40);
  const excludeSet = new Set(excludeRaw.split(",").filter(Boolean));
  const cacheKey = `discover:${seed}:${languages}:${excludeRaw}:${limit}`;
  const cached = responseCacheGet(cacheKey);
  if (cached) { res.json(cached); return; }
  try {
    const yt = await getYT();
    const month = new Date().toLocaleString("en-US", { month: "long" });
    const year = new Date().getFullYear();
    const queries = seed
      ? [`${seed} songs`, `best ${seed}`, `${seed} popular`]
      : [`trending songs ${month} ${year}`, `new music ${month} ${year}`, `popular songs ${year}`];
    const resultsArrays = await Promise.all(queries.slice(0, 2).map(q => yt.searchSongs(q).catch(() => [])));
    const tracks: YtTrackMeta[] = [];
    for (const results of resultsArrays) {
      for (const r of results) {
        const t = toTrack(r as any);
        if (t.videoId && !excludeSet.has(t.videoId) && tracks.length < limit) {
          tracks.push(t);
        }
      }
    }
    responseCacheSet(cacheKey, tracks, 10 * 60 * 1000);
    res.json(tracks);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Personalized daily feed ─────────────────────────────────────────────────
// Accepts user's listening profile and returns tailored sections.
// Cached per-user per-day (24h TTL) so the feed refreshes daily.
router.post("/ytmusic/personalized-feed", async (req, res): Promise<void> => {
  const { topArtists, likedArtists, languages, exclude, timeOfDay } = req.body as {
    topArtists?: { name: string; playCount: number }[];
    likedArtists?: string[];
    languages?: string[];
    exclude?: string[];
    timeOfDay?: "morning" | "afternoon" | "evening" | "night";
  };

  const primaryLang = languages?.[0] || "";
  const excludeSet = new Set(exclude ?? []);

  // Pool-based caching: build a large pool, cache for 5 min, sample per request
  // (same pattern as the home feed — different songs on every request)
  const profileHash = (topArtists ?? []).slice(0, 5).map(a => a.name).join("|");
  const poolCacheKey = `personalized-pool:${primaryLang}:${profileHash}:${timeOfDay}`;
  let pool = responseCacheGet(poolCacheKey) as Record<string, YtTrackMeta[]> | null;

  if (!pool) {
  try {
    const yt = await getYT();
    const seen = new Set<string>(excludeSet);

    function addTrack(t: YtTrackMeta, arr: YtTrackMeta[], max: number): boolean {
      if (!t.videoId || seen.has(t.videoId) || arr.length >= max) return false;
      seen.add(t.videoId);
      arr.push(t);
      return true;
    }

    // ── Section 1: "For You" — mix of top artists' songs ────────────────
    const forYou: YtTrackMeta[] = [];
    const topNames = (topArtists ?? []).slice(0, 6).map(a => a.name);
    const likedNames = (likedArtists ?? []).slice(0, 4);
    // Merge: top artists first, then liked artists (deduplicated)
    const forYouArtists = [...new Set([...topNames, ...likedNames])].slice(0, 8);

    // Fire 2 queries per artist (best songs + popular) to build a larger pool
    const forYouSearches = forYouArtists.flatMap(name => [
      cachedSearchSongs(yt, `${name} best songs`, 10000),
      cachedSearchSongs(yt, `${name} popular`, 10000),
    ]);
    const forYouResults = await Promise.all(forYouSearches);
    forYouResults.forEach((results) => {
      // Take 3 songs per query to build a larger pool
      let count = 0;
      for (const r of results) {
        if (count >= 3) break;
        const t = toTrack(r as any);
        if (addTrack(t, forYou, 30)) count++;
      }
    });

    // ── Section 2: "New Releases" — fresh tracks in user's languages ────
    const newReleases: YtTrackMeta[] = [];
    const newReleaseQueries = primaryLang
      ? [
          `new ${primaryLang} songs ${new Date().getFullYear()}`,
          `latest ${primaryLang} releases`,
          `fresh ${primaryLang} music`,
          `just released ${primaryLang} songs`,
          `${primaryLang} new music this week`,
        ]
      : ["new music releases", "fresh songs this week", "just released songs", "new singles this week"];
    const newReleaseResults = await Promise.all(
      newReleaseQueries.map(q => cachedSearchSongs(yt, q, 10000)),
    );
    for (const results of newReleaseResults) {
      for (const r of results) {
        const t = toTrack(r as any);
        addTrack(t, newReleases, 25);
      }
    }

    // ── Section 3: "Trending for You" — trending weighted by taste ──────
    const trendingForYou: YtTrackMeta[] = [];
    // Build queries from top artist genres + languages
    const trendingQueries = [
      ...(primaryLang ? [`${primaryLang} hits ${new Date().getFullYear()}`, `trending ${primaryLang} songs`] : []),
      ...(topNames.length > 0 ? [`${topNames[0]} new songs`] : []),
      "viral songs right now",
      "songs people are listening to right now",
      "popular songs this week",
    ];
    const trendingResults = await Promise.all(
      trendingQueries.map(q => cachedSearchSongs(yt, q, 10000)),
    );
    for (const results of trendingResults) {
      for (const r of results) {
        const t = toTrack(r as any);
        addTrack(t, trendingForYou, 25);
      }
    }

    // ── Section 4: "Rediscover" — artists user hasn't heard recently ────
    // Pick artists from top list but search for deeper cuts
    const rediscover: YtTrackMeta[] = [];
    const rediscoverArtists = topNames.slice(0, 4);
    // Fire 2 queries per artist (deep cuts + album tracks + b-sides)
    const rediscoverSearches = rediscoverArtists.flatMap(name => [
      cachedSearchSongs(yt, `${name} deep cuts album tracks`, 10000),
      cachedSearchSongs(yt, `${name} b-sides rare tracks`, 10000),
    ]);
    const rediscoverResults = await Promise.all(rediscoverSearches);
    rediscoverResults.forEach((results) => {
      let count = 0;
      for (const r of results) {
        if (count >= 3) break;
        const t = toTrack(r as any);
        if (addTrack(t, rediscover, 20)) count++;
      }
    });

    // ── Section 5: "Rising Picks" — discovery / lesser-known tracks ─────
    const rising: YtTrackMeta[] = [];
    const risingQueries = [
      ...(topNames.length > 0 ? [`rising artists like ${topNames[0]}`, `underground ${primaryLang || "music"} hits`] : []),
      "underrated songs worth listening",
      "hidden gems music",
      "songs you probably haven't heard",
      "best kept secret songs",
    ];
    const risingResults = await Promise.all(
      risingQueries.map(q => cachedSearchSongs(yt, q, 10000)),
    );
    for (const results of risingResults) {
      for (const r of results) {
        const t = toTrack(r as any);
        addTrack(t, rising, 20);
      }
    }

    // ── Section 6: "Mood Mix" — time-of-day appropriate tracks ──────────
    const moodMix: YtTrackMeta[] = [];
    const moodMap: Record<string, string[]> = {
      morning: [`${primaryLang || ""} morning chill vibes`.trim(), "acoustic calm breakfast music", "soft morning songs", "peaceful start music"],
      afternoon: [`${primaryLang || ""} upbeat energy`.trim(), "workout motivation songs", "high energy playlist", "pump up music"],
      evening: [`${primaryLang || ""} evening relax`.trim(), "sunset chill music", "golden hour vibes", "wind down songs"],
      night: [`${primaryLang || ""} night drive songs`.trim(), "late night vibes music", "midnight mood songs", "nighttime listening"],
    };
    const moodQueries = moodMap[timeOfDay ?? "afternoon"] ?? moodMap.afternoon;
    const moodResults = await Promise.all(
      moodQueries.map(q => cachedSearchSongs(yt, q, 10000)),
    );
    for (const results of moodResults) {
      for (const r of results) {
        const t = toTrack(r as any);
        addTrack(t, moodMix, 20);
      }
    }

    // Store built sections as the pool, cache for 5 min
    pool = { forYou, newReleases, trendingForYou, rediscover, rising, moodMix };
    const totalNew = forYou.length + newReleases.length + trendingForYou.length + rediscover.length + rising.length + moodMix.length;
    if (totalNew > 0) {
      responseCacheSet(poolCacheKey, pool, 5 * 60 * 1000);
    }
  } catch (e: any) {
    res.status(500).json({ error: e.message });
    return;
  }
  } // end if (!pool)

  // Sample random subset from the pool (different on every request)
  function shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  function sample<T>(arr: T[], count: number): T[] {
    return shuffle([...arr]).slice(0, Math.min(count, arr.length));
  }

  const payload = {
    forYou: sample(pool.forYou, 16),
    newReleases: sample(pool.newReleases, 15),
    trendingForYou: sample(pool.trendingForYou, 15),
    rediscover: sample(pool.rediscover, 12),
    rising: sample(pool.rising, 12),
    moodMix: sample(pool.moodMix, 12),
  };
  res.json(payload);
});

// ── Artist images ───────────────────────────────────────────────────────────
router.post("/ytmusic/artist-images", async (req, res): Promise<void> => {
  const names: string[] = req.body?.names ?? [];
  if (!names.length) { res.json({}); return; }
  try {
    const yt = await getYT();
    const result: Record<string, string | null> = {};
    await Promise.all(names.map(async (name) => {
      try {
        const artists = await yt.searchArtists(name);
        if (artists?.length) {
          result[name] = upgradeThumb(lastThumb(artists[0].thumbnails));
        } else {
          result[name] = null;
        }
      } catch { result[name] = null; }
    }));
    res.json(result);
  } catch {
    res.json({});
  }
});

// ── Import song to local DB ─────────────────────────────────────────────────
router.post("/ytmusic/import", async (req, res): Promise<void> => {
  const { videoId, title, artistName, albumTitle, artworkUrl, durationMs, genre, year } = req.body;
  if (!videoId || !title || !artistName) {
    res.status(400).json({ error: "videoId, title, artistName are required" }); return;
  }
  try {
    let artist = (await db.select().from(artistsTable).where(eq(artistsTable.name, artistName)))[0];
    if (!artist) {
      [artist] = await db.insert(artistsTable).values({ name: artistName, genre: genre ?? null, imageUrl: artworkUrl ?? null }).returning();
    }
    let albumId: number | null = null;
    if (albumTitle) {
      let album = (await db.select().from(albumsTable).where(eq(albumsTable.title, albumTitle)))[0];
      if (!album) {
        [album] = await db.insert(albumsTable).values({ title: albumTitle, artistId: artist.id, artworkUrl: artworkUrl ?? null, releaseYear: year ? Number(year) : null }).returning();
      }
      albumId = album.id;
    }
    const [track] = await db.insert(tracksTable).values({
      title, artistId: artist.id, albumId, artworkUrl: artworkUrl ?? null,
      audioUrl: null, durationMs: durationMs ?? 0, genre: genre ?? null, year: year ? Number(year) : null,
    }).returning();
    res.json({ success: true, track, artist });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Artist lookup by name ────────────────────────────────────────────────────
router.get("/ytmusic/artist-lookup", async (req, res): Promise<void> => {
  const name = (req.query.name as string || "").trim();
  if (!name) { res.json({ browseId: null }); return; }
  try {
    const yt = await getYT();
    const results = await yt.searchArtists(name).catch(() => []);
    if (results?.length) {
      res.json({ browseId: results[0].artistId, name: results[0].name });
    } else {
      res.json({ browseId: null });
    }
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Startup warmup ──────────────────────────────────────────────────────────
export async function warmupYT(): Promise<void> {
  await Promise.allSettled([getYT()]);
}

export default router;
