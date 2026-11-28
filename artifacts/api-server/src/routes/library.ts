import { Router, type IRouter } from "express";
import { eq, desc, count } from "drizzle-orm";
import { db, tracksTable, artistsTable, albumsTable, userLikedTracksTable, userSavedAlbumsTable, userFollowedArtistsTable } from "@workspace/db";

const router: IRouter = Router();

function getUserId(req: any): string | null {
  return req.user?.id ?? null;
}

router.get("/library/liked-tracks", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) { res.json([]); return; }
  const tracks = await db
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
      createdAt: tracksTable.createdAt,
    })
    .from(userLikedTracksTable)
    .leftJoin(tracksTable, eq(userLikedTracksTable.trackId, tracksTable.id))
    .leftJoin(artistsTable, eq(tracksTable.artistId, artistsTable.id))
    .leftJoin(albumsTable, eq(tracksTable.albumId, albumsTable.id))
    .where(eq(userLikedTracksTable.userId, userId))
    .orderBy(desc(userLikedTracksTable.createdAt));

  res.json(tracks.filter(r => r.id !== null).map(r => ({
    id: r.id!,
    title: r.title!,
    artistId: r.artistId!,
    artistName: r.artistName ?? "Unknown",
    albumId: r.albumId ?? null,
    albumTitle: r.albumTitle ?? null,
    artworkUrl: r.artworkUrl ?? null,
    audioUrl: r.audioUrl ?? null,
    durationMs: r.durationMs ?? 0,
    genre: r.genre ?? null,
    year: r.year ?? null,
    playCount: r.playCount ?? 0,
    liked: true,
    createdAt: r.createdAt?.toISOString() ?? new Date().toISOString(),
  })));
});

router.get("/library/saved-albums", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) { res.json([]); return; }
  const albums = await db
    .select({
      id: albumsTable.id,
      title: albumsTable.title,
      artistId: albumsTable.artistId,
      artistName: artistsTable.name,
      browseId: albumsTable.browseId,
      artworkUrl: albumsTable.artworkUrl,
      releaseYear: albumsTable.releaseYear,
      genre: albumsTable.genre,
      createdAt: albumsTable.createdAt,
      trackCount: count(tracksTable.id),
    })
    .from(userSavedAlbumsTable)
    .leftJoin(albumsTable, eq(userSavedAlbumsTable.albumId, albumsTable.id))
    .leftJoin(artistsTable, eq(albumsTable.artistId, artistsTable.id))
    .leftJoin(tracksTable, eq(tracksTable.albumId, albumsTable.id))
    .where(eq(userSavedAlbumsTable.userId, userId))
    .groupBy(albumsTable.id, artistsTable.name, userSavedAlbumsTable.createdAt)
    .orderBy(desc(userSavedAlbumsTable.createdAt));

  res.json(albums.filter(a => a.id !== null).map(a => ({
    id: a.id!,
    title: a.title!,
    artistId: a.artistId!,
    artistName: a.artistName ?? "Unknown",
    browseId: a.browseId ?? null,
    artworkUrl: a.artworkUrl ?? null,
    releaseYear: a.releaseYear ?? null,
    genre: a.genre ?? null,
    saved: true,
    trackCount: a.trackCount,
    createdAt: a.createdAt.toISOString(),
  })));
});

router.get("/library/followed-artists", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) { res.json([]); return; }
  const artists = await db
    .select({
      id: artistsTable.id,
      name: artistsTable.name,
      bio: artistsTable.bio,
      imageUrl: artistsTable.imageUrl,
      genre: artistsTable.genre,
      browseId: artistsTable.browseId,
      followers: artistsTable.followers,
      createdAt: artistsTable.createdAt,
    })
    .from(userFollowedArtistsTable)
    .leftJoin(artistsTable, eq(userFollowedArtistsTable.artistId, artistsTable.id))
    .where(eq(userFollowedArtistsTable.userId, userId))
    .orderBy(desc(userFollowedArtistsTable.createdAt));

  res.json(artists.filter(a => a.id !== null).map(a => ({
    id: a.id!,
    name: a.name!,
    bio: a.bio ?? null,
    imageUrl: a.imageUrl ?? null,
    genre: a.genre ?? null,
    browseId: a.browseId ?? null,
    followers: a.followers ?? 0,
    followed: true,
    createdAt: a.createdAt.toISOString(),
  })));
});

export default router;
