import { supabase } from "./supabase";
import { usSet, usGetRaw, usRemove } from "./user-storage";

// ── Keys used across the app ────────────────────────────────────────────────
const KEYS = {
  likedYt: "vynyl_liked_yt",
  likedYtMeta: "vynyl_liked_yt_meta",
  playHistory: "vynyl_play_history",
  recentlyPlayed: "vynyl_recently_played",
  playCount: "vynyl_total_plays",
  volume: "vynyl_volume",
  autoplay: "vynyl_autoplay",
  quality: "vynyl-quality",
  privateMode: "vynyl-private-mode",
  accent: "vynyl-accent",
  avatar: "vynyl-avatar",
  username: "vynyl-username",
  recentSearches: "vynyl_recent_searches",
  prefs: "vynyl_prefs",
  welcomeSeen: "vynyl_welcome_seen",
} as const;

// ── Shape of data stored in Supabase user_metadata.vynyl_data ───────────────
export interface VynylCloudData {
  likedYt?: string[];                 // video IDs
  likedYtMeta?: Record<string, unknown>; // video metadata
  playHistory?: Array<{ ts: number; artist?: string }>;
  recentlyPlayed?: unknown[];
  playCount?: number;
  volume?: number;
  autoplay?: boolean;
  quality?: string;
  privateMode?: boolean;
  accent?: string;
  avatar?: string;                    // Supabase Storage path reference (small URL path, not data URL)
  username?: string;
  recentSearches?: string[];
  prefs?: unknown;
  welcomeSeen?: boolean;
}

const META_KEY = "vynyl_data";
const MAX_HISTORY = 300;              // keep last N play events
const MAX_RECENT = 50;                // keep last N recently played
// Avatars are stored in Supabase Storage; metadata only holds a small path reference
// This prevents 431 Request Header Too Large errors since the cookie only gets a short path string

// ── Debounced save ──────────────────────────────────────────────────────────
let _saveTimeout: ReturnType<typeof setTimeout> | null = null;
let _pendingData: Partial<VynylCloudData> = {};
let _isSaving = false;

function scheduleSave(data: Partial<VynylCloudData>) {
  Object.assign(_pendingData, data);
  if (_saveTimeout) clearTimeout(_saveTimeout);
  _saveTimeout = setTimeout(flushSave, 2000);
}

async function flushSave() {
  if (_isSaving) return;
  _isSaving = true;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const existing = (user.user_metadata?.[META_KEY] as VynylCloudData) || {};
    const merged = { ...existing, ..._pendingData };
    // Remove undefined keys
    for (const k of Object.keys(merged)) {
      if (merged[k as keyof VynylCloudData] === undefined) {
        delete merged[k as keyof VynylCloudData];
      }
    }
    await supabase.auth.updateUser({ data: { [META_KEY]: merged } });
    _pendingData = {};
  } catch (e) {
    console.warn("[vynyl] Failed to sync data to Supabase:", e);
  } finally {
    _isSaving = false;
  }
}

/** Force an immediate save (e.g. on logout or explicit sync). */
export async function forceSyncNow(extra?: Partial<VynylCloudData>) {
  if (_saveTimeout) clearTimeout(_saveTimeout);
  if (extra) Object.assign(_pendingData, extra);
  await flushSave();
}

// ── Read helpers (from localStorage) ────────────────────────────────────────
function readJson<T>(key: string): T | null {
  try {
    const raw = usGetRaw(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function readString(key: string): string | null {
  return usGetRaw(key);
}

// ── Collect all current localStorage data into a cloud payload ──────────────
export function collectCloudData(): Partial<VynylCloudData> {
  const data: Partial<VynylCloudData> = {};

  const likedYt = readJson<string[]>(KEYS.likedYt);
  if (likedYt) data.likedYt = likedYt;

  const likedYtMeta = readJson<Record<string, unknown>>(KEYS.likedYtMeta);
  if (likedYtMeta) data.likedYtMeta = likedYtMeta;

  const playHistory = readJson<Array<{ ts: number; artist?: string }>>(KEYS.playHistory);
  if (playHistory) data.playHistory = playHistory.slice(-MAX_HISTORY);

  const recentlyPlayed = readJson<unknown[]>(KEYS.recentlyPlayed);
  if (recentlyPlayed) data.recentlyPlayed = recentlyPlayed.slice(-MAX_RECENT);

  const playCount = readString(KEYS.playCount);
  if (playCount) data.playCount = Number(playCount) || 0;

  const volume = readString(KEYS.volume);
  if (volume !== null) data.volume = Number(volume);

  const autoplay = readString(KEYS.autoplay);
  if (autoplay !== null) data.autoplay = autoplay === "true";

  const quality = readString(KEYS.quality);
  if (quality) data.quality = quality;

  const privateMode = readString(KEYS.privateMode);
  if (privateMode !== null) data.privateMode = privateMode === "true";

  const accent = readString(KEYS.accent);
  if (accent) data.accent = accent;

  const avatar = readString(KEYS.avatar);
  // Avatar is already in localStorage via profile.tsx handleAvatarChange
  // Store ONLY a small path reference in metadata; full data URL stays in localStorage only
  // This prevents 431 Request Header Too Large errors
  if (avatar) {
    // If it's a data URL (starts with data:), store "local" marker
    // Otherwise it's already a path reference, store as-is truncated if needed
    if (avatar.startsWith('data:')) {
      data.avatar = "local";
    } else {
      data.avatar = avatar.length > 100 ? avatar.slice(0, 100) + "..." : avatar;
    }
  }

  const username = readString(KEYS.username);
  if (username) data.username = username;

  const recentSearches = readJson<string[]>(KEYS.recentSearches);
  if (recentSearches) data.recentSearches = recentSearches;

  const prefs = readJson<unknown>(KEYS.prefs);
  if (prefs) data.prefs = prefs;

  const welcomeSeen = readString(KEYS.welcomeSeen);
  if (welcomeSeen !== null) data.welcomeSeen = welcomeSeen === "true";

  return data;
}

// ── Restore data from Supabase metadata into localStorage ───────────────────
export function restoreFromCloud(cloudData: VynylCloudData | undefined | null) {
  if (!cloudData) return;

  if (cloudData.likedYt) usSet(KEYS.likedYt, cloudData.likedYt);
  if (cloudData.likedYtMeta) usSet(KEYS.likedYtMeta, cloudData.likedYtMeta);
  if (cloudData.playHistory) usSet(KEYS.playHistory, cloudData.playHistory);
  if (cloudData.recentlyPlayed) usSet(KEYS.recentlyPlayed, cloudData.recentlyPlayed);
  if (cloudData.playCount != null) usSet(KEYS.playCount, String(cloudData.playCount));
  if (cloudData.volume != null) usSet(KEYS.volume, String(cloudData.volume));
  if (cloudData.autoplay != null) usSet(KEYS.autoplay, String(cloudData.autoplay));
  if (cloudData.quality) usSet(KEYS.quality, cloudData.quality);
  if (cloudData.privateMode != null) usSet(KEYS.privateMode, String(cloudData.privateMode));
  if (cloudData.accent) usSet(KEYS.accent, cloudData.accent);
  if (cloudData.avatar) {
      // Avatar: try localStorage first (full data URL), then fall back to Supabase Storage path reference
      const localAvatar = usGetRaw(KEYS.avatar);
      if (localAvatar) {
        usSet(KEYS.avatar, localAvatar);  // restore from localStorage
      } else if (cloudData.avatar.startsWith("http") || cloudData.avatar.includes("storage")) {
        // It's a Supabase Storage path/reference - we could construct a full URL here
        // For now, store the path reference; the profile component will use it with Supabase Storage
        usSet(KEYS.avatar, cloudData.avatar);
      } else {
        // Old "local" marker or unknown format - try localStorage
        usSet(KEYS.avatar, localAvatar || cloudData.avatar);
      }
    }
  if (cloudData.username) usSet(KEYS.username, cloudData.username);
  if (cloudData.recentSearches) usSet(KEYS.recentSearches, cloudData.recentSearches);
  if (cloudData.prefs) usSet(KEYS.prefs, cloudData.prefs);
  if (cloudData.welcomeSeen != null) usSet(KEYS.welcomeSeen, String(cloudData.welcomeSeen));
}

// ── Merge: prefer localStorage if newer, otherwise use cloud ─────────────────
export function mergeOnLogin(cloudData: VynylCloudData | undefined | null) {
  if (!cloudData) return;
  // For each key, only restore from cloud if localStorage has no value
  // This ensures local edits take precedence over stale cloud data
  for (const [localKey, cloudVal] of Object.entries(cloudData) as Array<[string, unknown]>) {
    if (cloudVal === undefined || cloudVal === null) continue;
    const mapping = KEY_MAPPING[localKey as keyof VynylCloudData];
    if (!mapping) continue;
    const localRaw = usGetRaw(mapping);
    if (localRaw === null || localRaw === undefined) {
      // No local value — restore from cloud
      if (typeof cloudVal === "string") {
        usSet(mapping, cloudVal);
      } else {
        usSet(mapping, cloudVal);
      }
    }
  }
}

const KEY_MAPPING: Partial<Record<keyof VynylCloudData, string>> = {
  likedYt: KEYS.likedYt,
  likedYtMeta: KEYS.likedYtMeta,
  playHistory: KEYS.playHistory,
  recentlyPlayed: KEYS.recentlyPlayed,
  playCount: KEYS.playCount,
  volume: KEYS.volume,
  autoplay: KEYS.autoplay,
  quality: KEYS.quality,
  privateMode: KEYS.privateMode,
  accent: KEYS.accent,
  avatar: KEYS.avatar,
  username: KEYS.username,
  recentSearches: KEYS.recentSearches,
  prefs: KEYS.prefs,
  welcomeSeen: KEYS.welcomeSeen,
};

// ── Sync individual items (called from components) ──────────────────────────
export function syncLikedYt(likedIds: string[], meta: Record<string, unknown>) {
  scheduleSave({ likedYt: likedIds, likedYtMeta: meta });
}

export function syncPlayHistory(history: Array<{ ts: number; artist?: string }>) {
  scheduleSave({ playHistory: history.slice(-MAX_HISTORY) });
}

export function syncRecentlyPlayed(tracks: unknown[]) {
  scheduleSave({ recentlyPlayed: tracks.slice(-MAX_RECENT) });
}

export function syncPlayCount(count: number) {
  scheduleSave({ playCount: count });
}

export function syncSettings(settings: {
  volume?: number;
  autoplay?: boolean;
  quality?: string;
  privateMode?: boolean;
  accent?: string;
  username?: string;
}) {
  scheduleSave(settings);
}

export function syncAvatar(avatarDataUrl: string | null) {
  // Avatar is already stored in localStorage via profile.tsx handleAvatarChange
  // Don't store data URL in Supabase user_metadata - it causes 431 Request Header Too Large errors
  // The localStorage copy handles display; metadata stays tiny
  scheduleSave({});
}

export function syncSearches(searches: string[]) {
  scheduleSave({ recentSearches: searches });
}

export function syncWelcomeSeen() {
  scheduleSave({ welcomeSeen: true });
}
