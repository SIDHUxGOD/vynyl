import { Router, type Request, type Response } from "express";

const router = Router();

// Simple memory cache: key -> { data, timestamp }
const lyricsCache = new Map<string, { data: any, timestamp: number }>();
const CACHE_TTL = 1000 * 60 * 60; // 1 hour

router.get("/lyrics", async (req: Request, res: Response) => {
  try {
    const { track_name, artist_name, duration } = req.query;

    if (!track_name || !artist_name) {
      return res.status(400).json({ error: "track_name and artist_name are required" });
    }

    const cacheKey = `${track_name}-${artist_name}-${duration || ""}`.toLowerCase();
    
    // Check cache
    const cached = lyricsCache.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp < CACHE_TTL)) {
      return res.json(cached.data);
    }

    // Build LRCLIB URL
    const url = new URL("https://lrclib.net/api/get");
    url.searchParams.append("track_name", String(track_name));
    url.searchParams.append("artist_name", String(artist_name));
    
    // We can also pass duration to help matching if we want to, but it expects seconds.
    // Let's just use track_name and artist_name for higher match rate initially.

    const response = await fetch(url.toString(), {
      headers: {
        "User-Agent": "Vynyl (https://github.com/vynyl/vynyl)"
      }
    });

    if (!response.ok) {
      if (response.status === 404) {
        return res.status(404).json({ error: "Lyrics not found" });
      }
      throw new Error(`LRCLIB returned status ${response.status}`);
    }

    const data = await response.json();
    
    // Cache the result
    lyricsCache.set(cacheKey, { data, timestamp: Date.now() });

    res.json(data);
  } catch (error: any) {
    console.error("Lyrics API Error:", error.message);
    res.status(500).json({ error: "Failed to fetch lyrics" });
  }
});

export default router;
