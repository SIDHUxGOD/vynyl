import { Router, type IRouter } from "express";
import { eq, desc, count, and } from "drizzle-orm";
import { db, albumsTable, artistsTable, tracksTable, userSavedAlbumsTable } from "@workspace/db";
import {
  ListAlbumsQueryParams,
  CreateAlbumBody,
  GetAlbumParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function getUserId(req: any): string | null {
  return req.user?.id ?? null;
}

router.get("/albums", async (req, res): Promise<void> => {
  const parsed = ListAlbumsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { page = 1, limit = 20 } = parsed.data;
  const offset = (page - 1) * limit;
  const userId = req.user?.id;

  const albums = await db
    .select({
      id: albumsTable.id,
      title: albumsTable.title,
      artistId: albumsTable.artistId,
      artistName: artistsTable.name,
      artworkUrl: albumsTable.artworkUrl,
      releaseYear: albumsTable.releaseYear,
      genre: albumsTable.genre,
      browseId: albumsTable.browseId,
      saved: albumsTable.saved,
      userSavedId: userSavedAlbumsTable.id,
      createdAt: albumsTable.createdAt,
      trackCount: count(tracksTable.id),
    })
    .from(albumsTable)
    .leftJoin(artistsTable, eq(albumsTable.artistId, artistsTable.id))
    .leftJoin(tracksTable, eq(tracksTable.albumId, albumsTable.id))
    .leftJoin(userSavedAlbumsTable, and(eq(userSavedAlbumsTable.albumId, albumsTable.id), eq(userSavedAlbumsTable.userId, userId ?? "")))
    .groupBy(albumsTable.id, artistsTable.name, userSavedAlbumsTable.id)
    .orderBy(desc(albumsTable.createdAt))
    .limit(limit)
    .offset(offset);

  res.json(albums.map(a => formatAlbum(a, userId)));
});

router.post("/albums", async (req, res): Promise<void> => {
  const parsed = CreateAlbumBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [album] = await db.insert(albumsTable).values(parsed.data).returning();
  const full = await getFullAlbum(album.id, req.user?.id);
  if (!full) {
    res.status(500).json({ error: "Failed to fetch created album" });
    return;
  }
  res.status(201).json(full);
});

// Static routes BEFORE :id param routes to avoid mismatch
router.post("/albums/save-by-browse", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) { res.status(401).json({ error: "Unauthenticated" }); return; }
  const { browseId, title, artistName, artistBrowseId, artworkUrl, year, type } = req.body;
  if (!browseId) { res.status(400).json({ error: "browseId required" }); return; }

  let artistId: number;
  const [existingArtist] = artistBrowseId
    ? await db.select().from(artistsTable).where(eq(artistsTable.browseId, artistBrowseId))
    : await db.select().from(artistsTable).where(eq(artistsTable.name, artistName ?? "Unknown"));
  if (existingArtist) {
    artistId = existingArtist.id;
  } else {
    const [created] = await db.insert(artistsTable).values({
      name: artistName ?? "Unknown",
      browseId: artistBrowseId ?? null,
      followers: 0,
    }).returning();
    artistId = created.id;
  }

  let [existing] = await db.select().from(albumsTable).where(eq(albumsTable.browseId, browseId));

  if (existing) {
    // Check if user already saved this album
    const [userSave] = await db.select().from(userSavedAlbumsTable).where(and(eq(userSavedAlbumsTable.userId, userId), eq(userSavedAlbumsTable.albumId, existing.id)));
    
    if (userSave) {
      // Unsave
      await db.delete(userSavedAlbumsTable).where(and(eq(userSavedAlbumsTable.userId, userId), eq(userSavedAlbumsTable.albumId, existing.id)));
      res.json({ saved: false, id: existing.id });
    } else {
      // Save
      await db.insert(userSavedAlbumsTable).values({ userId, albumId: existing.id }).onConflictDoNothing();
      await db.update(albumsTable).set({ artworkUrl: artworkUrl ?? existing.artworkUrl }).where(eq(albumsTable.id, existing.id));
      res.json({ saved: true, id: existing.id });
    }
  } else {
    const [created] = await db.insert(albumsTable).values({
      title: title ?? "Unknown Album",
      artistId,
      browseId,
      artworkUrl: artworkUrl ?? null,
      releaseYear: year ? parseInt(year, 10) : null,
      genre: type ?? null,
      saved: false,
    }).returning();
    await db.insert(userSavedAlbumsTable).values({ userId, albumId: created.id }).onConflictDoNothing();
    res.json({ saved: true, id: created.id });
  }
});

router.get("/albums/check-saved/:browseId", async (req, res): Promise<void> => {
  const userId = req.user?.id;
  const { browseId } = req.params;
  if (!browseId) { res.status(400).json({ error: "browseId required" }); return; }
  const [existing] = await db.select().from(albumsTable).where(eq(albumsTable.browseId, browseId));
  if (!existing) {
    res.json({ saved: false, id: null });
    return;
  }
  let saved = existing.saved;
  if (userId) {
    const [userSave] = await db.select().from(userSavedAlbumsTable).where(and(eq(userSavedAlbumsTable.userId, userId), eq(userSavedAlbumsTable.albumId, existing.id)));
    saved = !!userSave;
  }
  res.json({ saved, id: existing.id });
});

router.delete("/albums/:id", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) { res.status(401).json({ error: "Unauthenticated" }); return; }
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  // Only delete if user owns it (but albums are shared, so just remove user's save)
  const [userSave] = await db.select().from(userSavedAlbumsTable).where(and(eq(userSavedAlbumsTable.userId, userId), eq(userSavedAlbumsTable.albumId, id)));
  if (userSave) {
    await db.delete(userSavedAlbumsTable).where(and(eq(userSavedAlbumsTable.userId, userId), eq(userSavedAlbumsTable.albumId, id)));
  }
  res.json({ success: true });
});

router.get("/albums/:id", async (req, res): Promise<void> => {
  const userId = req.user?.id;
  const params = GetAlbumParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const album = await getFullAlbum(params.data.id, userId);
  if (!album) {
    res.status(404).json({ error: "Album not found" });
    return;
  }
  res.json(album);
});

async function getFullAlbum(id: number, userId?: string) {
  const [row] = await db
    .select({
      id: albumsTable.id,
      title: albumsTable.title,
      artistId: albumsTable.artistId,
      artistName: artistsTable.name,
      artworkUrl: albumsTable.artworkUrl,
      releaseYear: albumsTable.releaseYear,
      genre: albumsTable.genre,
      browseId: albumsTable.browseId,
      saved: albumsTable.saved,
      userSavedId: userSavedAlbumsTable.id,
      createdAt: albumsTable.createdAt,
      trackCount: count(tracksTable.id),
    })
    .from(albumsTable)
    .leftJoin(artistsTable, eq(albumsTable.artistId, artistsTable.id))
    .leftJoin(tracksTable, eq(tracksTable.albumId, albumsTable.id))
    .leftJoin(userSavedAlbumsTable, and(eq(userSavedAlbumsTable.albumId, albumsTable.id), eq(userSavedAlbumsTable.userId, userId ?? "")))
    .groupBy(albumsTable.id, artistsTable.name, userSavedAlbumsTable.id)
    .where(eq(albumsTable.id, id));
  if (!row) return null;
  return formatAlbum(row, userId);
}

function formatAlbum(a: {
  id: number;
  title: string;
  artistId: number;
  artistName: string | null;
  artworkUrl: string | null;
  releaseYear: number | null;
  genre: string | null;
  browseId: string | null;
  saved: boolean | null;
  userSavedId?: number | null;
  createdAt: Date;
  trackCount: number;
}, userId?: string) {
  return {
    id: a.id,
    title: a.title,
    artistId: a.artistId,
    artistName: a.artistName ?? "Unknown",
    artworkUrl: a.artworkUrl ?? null,
    releaseYear: a.releaseYear ?? null,
    genre: a.genre ?? null,
    browseId: a.browseId ?? null,
    saved: userId ? !!a.userSavedId : a.saved,
    trackCount: a.trackCount,
    createdAt: a.createdAt.toISOString(),
  };
}

export default router;
