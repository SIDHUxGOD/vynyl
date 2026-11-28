import { Router, type IRouter } from "express";
import { eq, desc, count, and } from "drizzle-orm";
import { db, playlistsTable, playlistTracksTable, tracksTable, artistsTable, albumsTable } from "@workspace/db";
import {
  ListPlaylistsResponse,
  GetPlaylistParams,
  CreatePlaylistBody,
  UpdatePlaylistParams,
  UpdatePlaylistBody,
  DeletePlaylistParams,
  AddTrackToPlaylistParams,
  AddTrackToPlaylistBody,
  RemoveTrackFromPlaylistParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function getUserId(req: any): string | null {
  return req.user?.id ?? null;
}

router.get("/playlists", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) { res.json([]); return; }
  const playlists = await db
    .select({
      id: playlistsTable.id,
      title: playlistsTable.title,
      description: playlistsTable.description,
      artworkUrl: playlistsTable.artworkUrl,
      isPublic: playlistsTable.isPublic,
      createdAt: playlistsTable.createdAt,
      trackCount: count(playlistTracksTable.id),
    })
    .from(playlistsTable)
    .leftJoin(playlistTracksTable, eq(playlistTracksTable.playlistId, playlistsTable.id))
    .where(eq(playlistsTable.userId, userId))
    .groupBy(playlistsTable.id)
    .orderBy(desc(playlistsTable.createdAt));

  res.json(playlists.map(p => ({
    id: p.id,
    title: p.title,
    description: p.description ?? null,
    artworkUrl: p.artworkUrl ?? null,
    isPublic: p.isPublic,
    trackCount: p.trackCount,
    tracks: [],
    createdAt: p.createdAt.toISOString(),
  })));
});

router.post("/playlists", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) { res.status(401).json({ error: "Unauthenticated" }); return; }
  const parsed = CreatePlaylistBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [playlist] = await db.insert(playlistsTable).values({ ...parsed.data, userId }).returning();
  res.status(201).json({
    id: playlist.id,
    title: playlist.title,
    description: playlist.description ?? null,
    artworkUrl: playlist.artworkUrl ?? null,
    isPublic: playlist.isPublic,
    trackCount: 0,
    tracks: [],
    createdAt: playlist.createdAt.toISOString(),
  });
});

router.get("/playlists/:id", async (req, res): Promise<void> => {
  const userId = getUserId(req) ?? "";
  const params = GetPlaylistParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const playlist = await getFullPlaylist(params.data.id, userId);
  if (!playlist) {
    res.status(404).json({ error: "Playlist not found" });
    return;
  }
  res.json(playlist);
});

router.patch("/playlists/:id", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) { res.status(401).json({ error: "Unauthenticated" }); return; }
  const params = UpdatePlaylistParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = UpdatePlaylistBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  await db.update(playlistsTable).set(body.data).where(and(eq(playlistsTable.id, params.data.id), eq(playlistsTable.userId, userId)));
  const playlist = await getFullPlaylist(params.data.id, userId);
  if (!playlist) {
    res.status(404).json({ error: "Playlist not found" });
    return;
  }
  res.json(playlist);
});

router.delete("/playlists/:id", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) { res.status(401).json({ error: "Unauthenticated" }); return; }
  const params = DeletePlaylistParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [deleted] = await db.delete(playlistsTable).where(and(eq(playlistsTable.id, params.data.id), eq(playlistsTable.userId, userId))).returning();
  if (!deleted) {
    res.status(404).json({ error: "Playlist not found" });
    return;
  }
  res.sendStatus(204);
});

router.post("/playlists/:id/tracks", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) { res.status(401).json({ error: "Unauthenticated" }); return; }
  const params = AddTrackToPlaylistParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = AddTrackToPlaylistBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  // Verify playlist belongs to user
  const [pl] = await db.select({ id: playlistsTable.id }).from(playlistsTable).where(and(eq(playlistsTable.id, params.data.id), eq(playlistsTable.userId, userId)));
  if (!pl) {
    res.status(404).json({ error: "Playlist not found" });
    return;
  }
  const maxPosResult = await db
    .select({ pos: playlistTracksTable.position })
    .from(playlistTracksTable)
    .where(eq(playlistTracksTable.playlistId, params.data.id))
    .orderBy(desc(playlistTracksTable.position))
    .limit(1);
  const nextPos = maxPosResult.length > 0 ? (maxPosResult[0]?.pos ?? 0) + 1 : 0;

  await db.insert(playlistTracksTable).values({
    playlistId: params.data.id,
    trackId: body.data.trackId,
    position: nextPos,
  }).onConflictDoNothing();

  if (nextPos === 0) {
    const [pl2] = await db.select({ artworkUrl: playlistsTable.artworkUrl }).from(playlistsTable).where(eq(playlistsTable.id, params.data.id));
    if (pl2 && !pl2.artworkUrl) {
      const [track] = await db.select({ artworkUrl: tracksTable.artworkUrl }).from(tracksTable).where(eq(tracksTable.id, body.data.trackId));
      if (track?.artworkUrl) {
        await db.update(playlistsTable).set({ artworkUrl: track.artworkUrl }).where(eq(playlistsTable.id, params.data.id));
      }
    }
  }

  const playlist = await getFullPlaylist(params.data.id, userId);
  if (!playlist) {
    res.status(404).json({ error: "Playlist not found" });
    return;
  }
  res.json(playlist);
});

router.delete("/playlists/:id/tracks/:trackId", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) { res.status(401).json({ error: "Unauthenticated" }); return; }
  const params = RemoveTrackFromPlaylistParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  // Verify playlist belongs to user
  const [pl] = await db.select({ id: playlistsTable.id }).from(playlistsTable).where(and(eq(playlistsTable.id, params.data.id), eq(playlistsTable.userId, userId)));
  if (!pl) {
    res.status(404).json({ error: "Playlist not found" });
    return;
  }
  await db.delete(playlistTracksTable).where(
    and(
      eq(playlistTracksTable.playlistId, params.data.id),
      eq(playlistTracksTable.trackId, params.data.trackId),
    )
  );
  const playlist = await getFullPlaylist(params.data.id, userId);
  if (!playlist) {
    res.status(404).json({ error: "Playlist not found" });
    return;
  }
  res.json(playlist);
});

async function getFullPlaylist(id: number, userId: string) {
  const [pl] = await db.select().from(playlistsTable).where(
    eq(playlistsTable.id, id)
  );
  if (!pl) return null;
  if (pl.userId !== userId && !pl.isPublic) return null;

  const trackRows = await db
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
      position: playlistTracksTable.position,
    })
    .from(playlistTracksTable)
    .leftJoin(tracksTable, eq(playlistTracksTable.trackId, tracksTable.id))
    .leftJoin(artistsTable, eq(tracksTable.artistId, artistsTable.id))
    .leftJoin(albumsTable, eq(tracksTable.albumId, albumsTable.id))
    .where(eq(playlistTracksTable.playlistId, id))
    .orderBy(playlistTracksTable.position);

  const tracks = trackRows.filter(r => r.id !== null).map(r => ({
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
    liked: r.liked ?? false,
    createdAt: r.createdAt?.toISOString() ?? new Date().toISOString(),
  }));

  return {
    id: pl.id,
    title: pl.title,
    description: pl.description ?? null,
    artworkUrl: pl.artworkUrl ?? null,
    isPublic: pl.isPublic,
    trackCount: tracks.length,
    tracks,
    createdAt: pl.createdAt.toISOString(),
  };
}

export default router;
