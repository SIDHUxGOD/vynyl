import { Router, type IRouter } from "express";
import { eq, ilike, or, desc, count } from "drizzle-orm";
import { db, tracksTable, artistsTable, albumsTable } from "@workspace/db";
import { SearchQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/search", async (req, res): Promise<void> => {
  const parsed = SearchQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { q, type = "all" } = parsed.data;
  const pattern = `%${q}%`;

  const [tracks, artists, albums] = await Promise.all([
    (type === "all" || type === "track") ? db
      .select({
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
      })
      .from(tracksTable)
      .leftJoin(artistsTable, eq(tracksTable.artistId, artistsTable.id))
      .leftJoin(albumsTable, eq(tracksTable.albumId, albumsTable.id))
      .where(or(ilike(tracksTable.title, pattern), ilike(tracksTable.genre, pattern)))
      .orderBy(desc(tracksTable.playCount))
      .limit(10) : Promise.resolve([]),

    (type === "all" || type === "artist") ? db
      .select()
      .from(artistsTable)
      .where(or(ilike(artistsTable.name, pattern), ilike(artistsTable.genre, pattern)))
      .orderBy(desc(artistsTable.followers))
      .limit(10) : Promise.resolve([]),

    (type === "all" || type === "album") ? db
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
      .where(or(ilike(albumsTable.title, pattern), ilike(albumsTable.genre, pattern)))
      .groupBy(albumsTable.id, artistsTable.name)
      .orderBy(desc(albumsTable.createdAt))
      .limit(10) : Promise.resolve([]),
  ]);

  res.json({
    tracks: (tracks as any[]).map((r: any) => ({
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
    })),
    artists: (artists as any[]).map((a: any) => ({
      id: a.id,
      name: a.name,
      bio: a.bio ?? null,
      imageUrl: a.imageUrl ?? null,
      genre: a.genre ?? null,
      browseId: a.browseId ?? null,
      followers: a.followers,
      createdAt: a.createdAt instanceof Date ? a.createdAt.toISOString() : a.createdAt,
    })),
    albums: (albums as any[]).map((a: any) => ({
      id: a.id,
      title: a.title,
      artistId: a.artistId,
      artistName: a.artistName ?? "Unknown",
      artworkUrl: a.artworkUrl ?? null,
      releaseYear: a.releaseYear ?? null,
      genre: a.genre ?? null,
      trackCount: a.trackCount,
      createdAt: a.createdAt instanceof Date ? a.createdAt.toISOString() : a.createdAt,
    })),
    playlists: [],
  });
});

export default router;
