import { Router, type IRouter } from "express";
import { eq, desc, and } from "drizzle-orm";
import { db, artistsTable, tracksTable, albumsTable, userFollowedArtistsTable } from "@workspace/db";
import {
  ListArtistsQueryParams,
  CreateArtistBody,
  GetArtistParams,
  GetArtistTracksParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function getUserId(req: any): string | null {
  return req.user?.id ?? null;
}

router.get("/artists", async (req, res): Promise<void> => {
  const parsed = ListArtistsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { page = 1, limit = 20 } = parsed.data;
  const offset = (page - 1) * limit;
  const userId = req.user?.id;

  const artists = await db
    .select({
      id: artistsTable.id,
      name: artistsTable.name,
      bio: artistsTable.bio,
      imageUrl: artistsTable.imageUrl,
      genre: artistsTable.genre,
      browseId: artistsTable.browseId,
      subscribers: artistsTable.subscribers,
      followers: artistsTable.followers,
      followed: userId ? userFollowedArtistsTable.id : artistsTable.followed,
      createdAt: artistsTable.createdAt,
    })
    .from(artistsTable)
    .leftJoin(userFollowedArtistsTable, and(eq(userFollowedArtistsTable.artistId, artistsTable.id), eq(userFollowedArtistsTable.userId, userId ?? "")))
    .orderBy(desc(artistsTable.followers))
    .limit(limit)
    .offset(offset);

  res.json(artists.map(a => formatArtist(a, userId)));
});

router.post("/artists", async (req, res): Promise<void> => {
  const parsed = CreateArtistBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [artist] = await db.insert(artistsTable).values(parsed.data).returning();
  res.status(201).json(formatArtist(artist, undefined));
});

// Static routes BEFORE :id param routes to avoid mismatch
router.post("/artists/follow-by-browse", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) { res.status(401).json({ error: "Unauthenticated" }); return; }
  const { browseId, name, imageUrl, subscribers } = req.body;
  if (!browseId) { res.status(400).json({ error: "browseId required" }); return; }

  let [existing] = await db.select().from(artistsTable).where(eq(artistsTable.browseId, browseId));

  if (existing) {
    // Check if user already follows this artist
    const [userFollow] = await db.select().from(userFollowedArtistsTable).where(and(eq(userFollowedArtistsTable.userId, userId), eq(userFollowedArtistsTable.artistId, existing.id)));
    
    if (userFollow) {
      // Unfollow
      await db.delete(userFollowedArtistsTable).where(and(eq(userFollowedArtistsTable.userId, userId), eq(userFollowedArtistsTable.artistId, existing.id)));
      const newFollowers = Math.max(0, existing.followers - 1);
      await db.update(artistsTable).set({ followers: newFollowers, imageUrl: imageUrl ?? existing.imageUrl }).where(eq(artistsTable.id, existing.id));
      res.json({ followed: false, followers: newFollowers, id: existing.id });
    } else {
      // Follow
      await db.insert(userFollowedArtistsTable).values({ userId, artistId: existing.id }).onConflictDoNothing();
      const newFollowers = existing.followers + 1;
      await db.update(artistsTable).set({ followers: newFollowers, imageUrl: imageUrl ?? existing.imageUrl }).where(eq(artistsTable.id, existing.id));
      res.json({ followed: true, followers: newFollowers, id: existing.id });
    }
  } else {
    const [created] = await db.insert(artistsTable).values({
      name: name ?? "Unknown",
      browseId,
      imageUrl: imageUrl ?? null,
      subscribers: subscribers ?? null,
      followed: true,
      followers: 1,
    }).returning();
    await db.insert(userFollowedArtistsTable).values({ userId, artistId: created.id }).onConflictDoNothing();
    res.json({ followed: true, followers: 1, id: created.id });
  }
});

router.get("/artists/check-follow/:browseId", async (req, res): Promise<void> => {
  const userId = req.user?.id;
  const { browseId } = req.params;
  if (!browseId) { res.status(400).json({ error: "browseId required" }); return; }
  const [existing] = await db.select().from(artistsTable).where(eq(artistsTable.browseId, browseId));
  if (!existing) {
    res.json({ followed: false, id: null });
    return;
  }
  let followed = existing.followed;
  if (userId) {
    const [userFollow] = await db.select().from(userFollowedArtistsTable).where(and(eq(userFollowedArtistsTable.userId, userId), eq(userFollowedArtistsTable.artistId, existing.id)));
    followed = !!userFollow;
  }
  res.json({ followed, id: existing.id });
});

router.get("/artists/:id", async (req, res): Promise<void> => {
  const userId = req.user?.id;
  const params = GetArtistParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [artist] = await db
    .select({
      id: artistsTable.id,
      name: artistsTable.name,
      bio: artistsTable.bio,
      imageUrl: artistsTable.imageUrl,
      genre: artistsTable.genre,
      browseId: artistsTable.browseId,
      subscribers: artistsTable.subscribers,
      followers: artistsTable.followers,
      followed: userId ? userFollowedArtistsTable.id : artistsTable.followed,
      createdAt: artistsTable.createdAt,
    })
    .from(artistsTable)
    .leftJoin(userFollowedArtistsTable, and(eq(userFollowedArtistsTable.artistId, artistsTable.id), eq(userFollowedArtistsTable.userId, userId ?? "")))
    .where(eq(artistsTable.id, params.data.id));
  if (!artist) {
    res.status(404).json({ error: "Artist not found" });
    return;
  }
  res.json(formatArtist(artist, userId));
});

router.delete("/artists/:id", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) { res.status(401).json({ error: "Unauthenticated" }); return; }
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(artistsTable).where(eq(artistsTable.id, id));
  res.json({ success: true });
});

router.post("/artists/:id/follow", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) { res.status(401).json({ error: "Unauthenticated" }); return; }
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [current] = await db.select().from(artistsTable).where(eq(artistsTable.id, id));
  if (!current) { res.status(404).json({ error: "Artist not found" }); return; }

  const [userFollow] = await db.select().from(userFollowedArtistsTable).where(and(eq(userFollowedArtistsTable.userId, userId), eq(userFollowedArtistsTable.artistId, id)));
  
  if (userFollow) {
    // Unfollow
    await db.delete(userFollowedArtistsTable).where(and(eq(userFollowedArtistsTable.userId, userId), eq(userFollowedArtistsTable.artistId, id)));
    const newFollowers = Math.max(0, current.followers - 1);
    await db.update(artistsTable).set({ followers: newFollowers }).where(eq(artistsTable.id, id));
    res.json({ followed: false, followers: newFollowers });
  } else {
    // Follow
    await db.insert(userFollowedArtistsTable).values({ userId, artistId: id }).onConflictDoNothing();
    const newFollowers = current.followers + 1;
    await db.update(artistsTable).set({ followers: newFollowers }).where(eq(artistsTable.id, id));
    res.json({ followed: true, followers: newFollowers });
  }
});

router.get("/artists/:id/tracks", async (req, res): Promise<void> => {
  const params = GetArtistTracksParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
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
      liked: tracksTable.liked,
      createdAt: tracksTable.createdAt,
    })
    .from(tracksTable)
    .leftJoin(artistsTable, eq(tracksTable.artistId, artistsTable.id))
    .leftJoin(albumsTable, eq(tracksTable.albumId, albumsTable.id))
    .where(eq(tracksTable.artistId, params.data.id))
    .orderBy(desc(tracksTable.playCount));

  res.json(tracks.map(row => ({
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
    liked: row.liked,
    createdAt: row.createdAt.toISOString(),
  })));
});

function formatArtist(a: {
  id: number;
  name: string;
  bio: string | null;
  imageUrl: string | null;
  genre: string | null;
  browseId: string | null;
  subscribers: string | null;
  followers: number;
  followed: number | boolean | null;
  createdAt: Date;
}, userId?: string) {
  return {
    id: a.id,
    name: a.name,
    bio: a.bio ?? null,
    imageUrl: a.imageUrl ?? null,
    genre: a.genre ?? null,
    browseId: a.browseId ?? null,
    subscribers: a.subscribers ?? null,
    followers: a.followers,
    followed: userId ? !!a.followed : a.followed,
    createdAt: a.createdAt.toISOString(),
  };
}

export default router;
