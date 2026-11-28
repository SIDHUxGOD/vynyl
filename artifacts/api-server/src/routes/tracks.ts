import { Router, type IRouter } from "express";
import { eq, desc, ilike, sql, and } from "drizzle-orm";
import { db, tracksTable, artistsTable, albumsTable, playEventsTable, userLikedTracksTable } from "@workspace/db";
import {
  ListTracksQueryParams,
  CreateTrackBody,
  GetTrackParams,
  UpdateTrackParams,
  UpdateTrackBody,
  DeleteTrackParams,
  LikeTrackParams,
  RecordPlayParams,
  RecordPlayBody,
} from "@workspace/api-zod";
import { logger } from "../lib/logger";

const router: IRouter = Router();

function getUserId(req: any): string | null {
  return req.user?.id ?? null;
}

router.get("/tracks", async (req, res): Promise<void> => {
  const parsed = ListTracksQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { page = 1, limit = 20, genre } = parsed.data;
  const offset = (page - 1) * limit;
  const userId = req.user?.id;

  const query = db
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
      liked: userId ? userLikedTracksTable.id : tracksTable.liked,
      createdAt: tracksTable.createdAt,
    })
    .from(tracksTable)
    .leftJoin(artistsTable, eq(tracksTable.artistId, artistsTable.id))
    .leftJoin(albumsTable, eq(tracksTable.albumId, albumsTable.id))
    .leftJoin(userLikedTracksTable, and(eq(userLikedTracksTable.trackId, tracksTable.id), eq(userLikedTracksTable.userId, userId ?? "")))
    .orderBy(desc(tracksTable.createdAt))
    .limit(limit)
    .offset(offset);

  if (genre) {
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
        liked: userId ? userLikedTracksTable.id : tracksTable.liked,
        createdAt: tracksTable.createdAt,
      })
      .from(tracksTable)
      .leftJoin(artistsTable, eq(tracksTable.artistId, artistsTable.id))
      .leftJoin(albumsTable, eq(tracksTable.albumId, albumsTable.id))
      .leftJoin(userLikedTracksTable, and(eq(userLikedTracksTable.trackId, tracksTable.id), eq(userLikedTracksTable.userId, userId ?? "")))
      .where(ilike(tracksTable.genre, `%${genre}%`))
      .orderBy(desc(tracksTable.createdAt))
      .limit(limit)
      .offset(offset);

    res.json(tracks.map(r => formatTrack(r, userId)));
    return;
  }

  const tracks = await query;
  res.json(tracks.map(r => formatTrack(r, userId)));
});

router.post("/tracks", async (req, res): Promise<void> => {
  const parsed = CreateTrackBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [track] = await db.insert(tracksTable).values(parsed.data).returning();
  const full = await getFullTrack(track.id);
  if (!full) {
    res.status(500).json({ error: "Failed to fetch created track" });
    return;
  }
  res.status(201).json(full);
});

router.get("/tracks/:id", async (req, res): Promise<void> => {
  const userId = req.user?.id;
  const params = GetTrackParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const track = await getFullTrack(params.data.id, userId);
  if (!track) {
    res.status(404).json({ error: "Track not found" });
    return;
  }
  res.json(track);
});

router.patch("/tracks/:id", async (req, res): Promise<void> => {
  const params = UpdateTrackParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = UpdateTrackBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  await db.update(tracksTable).set(body.data).where(eq(tracksTable.id, params.data.id));
  const track = await getFullTrack(params.data.id, req.user?.id);
  if (!track) {
    res.status(404).json({ error: "Track not found" });
    return;
  }
  res.json(track);
});

router.delete("/tracks/:id", async (req, res): Promise<void> => {
  const params = DeleteTrackParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [deleted] = await db.delete(tracksTable).where(eq(tracksTable.id, params.data.id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Track not found" });
    return;
  }
  res.sendStatus(204);
});

router.post("/tracks/:id/like", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) { res.status(401).json({ error: "Unauthenticated" }); return; }
  const params = LikeTrackParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const trackId = params.data.id;
  
  const [existing] = await db.select().from(tracksTable).where(eq(tracksTable.id, trackId));
  if (!existing) {
    res.status(404).json({ error: "Track not found" });
    return;
  }

  // Check if user already liked this track
  const [userLike] = await db.select().from(userLikedTracksTable).where(and(eq(userLikedTracksTable.userId, userId), eq(userLikedTracksTable.trackId, trackId)));
  
  if (userLike) {
    // Unlike
    await db.delete(userLikedTracksTable).where(and(eq(userLikedTracksTable.userId, userId), eq(userLikedTracksTable.trackId, trackId)));
    res.json({ liked: false, trackId });
  } else {
    // Like
    await db.insert(userLikedTracksTable).values({ userId, trackId }).onConflictDoNothing();
    res.json({ liked: true, trackId });
  }
});

router.post("/tracks/:id/play", async (req, res): Promise<void> => {
  const params = RecordPlayParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = RecordPlayBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  await db.update(tracksTable)
    .set({ playCount: sql`${tracksTable.playCount} + 1` })
    .where(eq(tracksTable.id, params.data.id));

  const [event] = await db.insert(playEventsTable).values({
    trackId: params.data.id,
    durationListenedMs: body.data.durationListenedMs,
    positionMs: body.data.positionMs ?? 0,
  }).returning();

  res.json({
    id: event.id,
    trackId: event.trackId,
    durationListenedMs: event.durationListenedMs,
    positionMs: event.positionMs,
    createdAt: event.createdAt.toISOString(),
  });
});

async function getFullTrack(id: number, userId?: string) {
  const [row] = await db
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
      liked: userId ? userLikedTracksTable.id : tracksTable.liked,
      createdAt: tracksTable.createdAt,
    })
    .from(tracksTable)
    .leftJoin(artistsTable, eq(tracksTable.artistId, artistsTable.id))
    .leftJoin(albumsTable, eq(tracksTable.albumId, albumsTable.id))
    .leftJoin(userLikedTracksTable, and(eq(userLikedTracksTable.trackId, tracksTable.id), eq(userLikedTracksTable.userId, userId ?? "")))
    .where(eq(tracksTable.id, id));
  if (!row) return null;
  return formatTrack(row, userId);
}

function formatTrack(row: {
  id: number;
  title: string;
  artistId: number;
  artistName: string | null;
  albumId: number | null;
  albumTitle: string | null;
  artworkUrl: string | null;
  audioUrl: string | null;
  durationMs: number;
  genre: string | null;
  year: number | null;
  playCount: number;
  liked: number | boolean | null;
  createdAt: Date;
}, userId?: string) {
  return {
    id: row.id,
    title: row.title,
    artistId: row.artistId,
    artistName: row.artistName ?? "Unknown",
    albumId: row.albumId ?? null,
    albumTitle: row.albumTitle ?? null,
    artworkUrl: row.artworkUrl ?? null,
    audioUrl: row.audioUrl ?? null,
    durationMs: row.durationMs,
    genre: row.genre ?? null,
    year: row.year ?? null,
    playCount: row.playCount,
    liked: userId ? !!row.liked : row.liked,
    createdAt: row.createdAt.toISOString(),
  };
}

router.post("/tracks/sync-yt", async (req, res): Promise<void> => {
  try {
    const { videoId, title, artistName, artworkUrl, durationMs } = req.body;
    if (!videoId || !title || !artistName) {
      res.status(400).json({ error: "Missing required fields" });
      return;
    }

    const audioUrl = `yt:${videoId}`;

    // Check if track already exists
    const [existing] = await db.select().from(tracksTable).where(eq(tracksTable.audioUrl, audioUrl));
    if (existing) {
      res.json({ trackId: existing.id });
      return;
    }

    // Check if artist exists
    let artistId: number;
    const [existingArtist] = await db.select().from(artistsTable).where(eq(artistsTable.name, artistName));
    if (existingArtist) {
      artistId = existingArtist.id;
    } else {
      const [newArtist] = await db.insert(artistsTable).values({ name: artistName, bio: null }).returning();
      artistId = newArtist.id;
    }

    // Create the track
    const [newTrack] = await db.insert(tracksTable).values({
      title,
      artistId,
      albumId: null,
      artworkUrl: artworkUrl || null,
      audioUrl,
      durationMs: durationMs || 0,
      genre: null,
      year: new Date().getFullYear(),
    }).returning();

    res.json({ trackId: newTrack.id });
  } catch (err) {
    logger.error("Failed to sync yt track:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});


export default router;
