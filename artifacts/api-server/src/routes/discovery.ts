import { Router, type IRouter } from "express";
import { eq, desc, count, sql, ne, and } from "drizzle-orm";
import { db, tracksTable, artistsTable, albumsTable, playlistsTable } from "@workspace/db";

const router: IRouter = Router();

const TRACK_SELECT = {
  id: tracksTable.id,
  title: tracksTable.title,
  artistId: tracksTable.artistId,
  artistName: artistsTable.name,
  albumId: tracksTable.albumId,
  albumTitle: albumsTable.title,
  artworkUrl: tracksTable.artworkUrl,
  audioUrl: tracksTable.audioUrl,
  durationMs: tracksTable.durationMs,
  genre: tracksTable.genre,
  year: tracksTable.year,
  playCount: tracksTable.playCount,
  liked: tracksTable.liked,
  createdAt: tracksTable.createdAt,
};

router.get("/discovery/featured", async (_req, res): Promise<void> => {
  const tracks = await db
    .select(TRACK_SELECT)
    .from(tracksTable)
    .leftJoin(artistsTable, eq(tracksTable.artistId, artistsTable.id))
    .leftJoin(albumsTable, eq(tracksTable.albumId, albumsTable.id))
    .orderBy(desc(tracksTable.createdAt))
    .limit(10);

  res.json(tracks.map(formatTrack));
});

router.get("/discovery/trending", async (_req, res): Promise<void> => {
  const tracks = await db
    .select(TRACK_SELECT)
    .from(tracksTable)
    .leftJoin(artistsTable, eq(tracksTable.artistId, artistsTable.id))
    .leftJoin(albumsTable, eq(tracksTable.albumId, albumsTable.id))
    .orderBy(desc(tracksTable.playCount))
    .limit(15);

  res.json(tracks.map(formatTrack));
});

router.get("/discovery/new-releases", async (_req, res): Promise<void> => {
  const albums = await db
    .select({
      id: albumsTable.id,
      title: albumsTable.title,
      artistId: albumsTable.artistId,
      artistName: artistsTable.name,
      artworkUrl: albumsTable.artworkUrl,
      releaseYear: albumsTable.releaseYear,
      genre: albumsTable.genre,
      createdAt: albumsTable.createdAt,
      trackCount: count(tracksTable.id),
    })
    .from(albumsTable)
    .leftJoin(artistsTable, eq(albumsTable.artistId, artistsTable.id))
    .leftJoin(tracksTable, eq(tracksTable.albumId, albumsTable.id))
    .groupBy(albumsTable.id, artistsTable.name)
    .orderBy(desc(albumsTable.createdAt))
    .limit(12);

  res.json(albums.map(a => ({
    id: a.id,
    title: a.title,
    artistId: a.artistId,
    artistName: a.artistName ?? "Unknown",
    artworkUrl: a.artworkUrl ?? null,
    releaseYear: a.releaseYear ?? null,
    genre: a.genre ?? null,
    trackCount: a.trackCount,
    createdAt: a.createdAt.toISOString(),
  })));
});

function formatTrack(r: any) {
  return {
    id: r.id,
    title: r.title,
    artistId: r.artistId,
    artistName: r.artistName ?? "Unknown",
    albumId: r.albumId ?? null,
    albumTitle: r.albumTitle ?? null,
    artworkUrl: r.artworkUrl ?? null,
    audioUrl: r.audioUrl ?? null,
    durationMs: r.durationMs,
    genre: r.genre ?? null,
    year: r.year ?? null,
    playCount: r.playCount,
    liked: r.liked,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
  };
}

router.get("/discovery/similar/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const [source] = await db
    .select({ genre: tracksTable.genre, artistId: tracksTable.artistId })
    .from(tracksTable)
    .where(eq(tracksTable.id, id))
    .limit(1);

  if (!source) { res.status(404).json({ error: "Track not found" }); return; }

  const LIMIT = 10;
  const seenIds = new Set([id]);
  const similar: any[] = [];

  // 1. Same genre
  if (source.genre) {
    const rows = await db
      .select(TRACK_SELECT)
      .from(tracksTable)
      .leftJoin(artistsTable, eq(tracksTable.artistId, artistsTable.id))
      .leftJoin(albumsTable, eq(tracksTable.albumId, albumsTable.id))
      .where(and(sql`lower(${tracksTable.genre}) = lower(${source.genre})`, ne(tracksTable.id, id)))
      .orderBy(desc(tracksTable.playCount))
      .limit(LIMIT);
    for (const r of rows) {
      if (!seenIds.has(r.id)) { seenIds.add(r.id); similar.push(r); }
    }
  }

  // 2. Same artist (top up)
  if (similar.length < LIMIT) {
    const rows = await db
      .select(TRACK_SELECT)
      .from(tracksTable)
      .leftJoin(artistsTable, eq(tracksTable.artistId, artistsTable.id))
      .leftJoin(albumsTable, eq(tracksTable.albumId, albumsTable.id))
      .where(and(eq(tracksTable.artistId, source.artistId), ne(tracksTable.id, id)))
      .orderBy(desc(tracksTable.playCount))
      .limit(LIMIT);
    for (const r of rows) {
      if (!seenIds.has(r.id)) { seenIds.add(r.id); similar.push(r); }
      if (similar.length >= LIMIT) break;
    }
  }

  // 3. Popular fallback
  if (similar.length < LIMIT) {
    const rows = await db
      .select(TRACK_SELECT)
      .from(tracksTable)
      .leftJoin(artistsTable, eq(tracksTable.artistId, artistsTable.id))
      .leftJoin(albumsTable, eq(tracksTable.albumId, albumsTable.id))
      .where(ne(tracksTable.id, id))
      .orderBy(desc(tracksTable.playCount))
      .limit(LIMIT * 2);
    for (const r of rows) {
      if (!seenIds.has(r.id)) { seenIds.add(r.id); similar.push(r); }
      if (similar.length >= LIMIT) break;
    }
  }

  res.json(similar.slice(0, LIMIT).map(formatTrack));
});

router.get("/discovery/stats", async (_req, res): Promise<void> => {
  const [[{ totalTracks }], [{ totalArtists }], [{ totalAlbums }], [{ totalPlaylists }], [{ totalPlays }]] =
    await Promise.all([
      db.select({ totalTracks: count() }).from(tracksTable),
      db.select({ totalArtists: count() }).from(artistsTable),
      db.select({ totalAlbums: count() }).from(albumsTable),
      db.select({ totalPlaylists: count() }).from(playlistsTable),
      db.select({ totalPlays: sql<number>`coalesce(sum(${tracksTable.playCount}), 0)` }).from(tracksTable),
    ]);

  res.json({ totalTracks, totalArtists, totalAlbums, totalPlaylists, totalPlays: Number(totalPlays) });
});

export default router;
