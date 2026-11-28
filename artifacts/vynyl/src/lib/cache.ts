const cache = new Map<string, { data: any; ts: number }>();
const CACHE_TTL = 300_000; // 5 minutes

export async function cachedFetch<T>(url: string, ttl = CACHE_TTL): Promise<T | null> {
  const now = Date.now();
  const hit = cache.get(url);
  if (hit && now - hit.ts < ttl) return hit.data as T;
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const data = await r.json();
    cache.set(url, { data, ts: now });
    return data as T;
  } catch {
    return hit ? (hit.data as T) : null;
  }
}

export function clearCachedUrl(url: string) {
  cache.delete(url);
}

export function clearAllCache() {
  cache.clear();
}

export function preloadHomeFeed(params?: URLSearchParams) {
  const url = `/api/ytmusic/home${params ? `?${params}` : ""}`;
  cachedFetch(url, 120_000);
}
