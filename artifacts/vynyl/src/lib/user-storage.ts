/**
 * Per-user localStorage namespacing.
 * Each user gets a unique ID; all data keys are prefixed with it.
 * Old un-namespaced keys are migrated transparently on first read.
 */

const USER_ID_KEY = "vynyl_user_id";

let _cachedUserId: string | null = null;

/** Get (or create) the current user's unique ID. */
export function getUserId(): string {
  if (_cachedUserId) return _cachedUserId;
  let id = localStorage.getItem(USER_ID_KEY);
  if (!id) {
    id = crypto.randomUUID?.() ?? `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(USER_ID_KEY, id);
  }
  _cachedUserId = id;
  return id;
}

/** Build a user-scoped key: `v_{userId}_{key}` */
function scopedKey(key: string): string {
  return `v_${getUserId()}_${key}`;
}

/**
 * Read a user-scoped value.
 * On first read, migrates from the old un-namespaced key if it exists.
 */
export function usGet<T = string>(key: string, fallback: T | null = null): T | null {
  const scoped = scopedKey(key);
  let val = localStorage.getItem(scoped);
  if (val !== null) {
    try { return JSON.parse(val) as T; } catch { return val as T as any; }
  }
  // Migration: check old un-namespaced key
  const old = localStorage.getItem(key);
  if (old !== null) {
    localStorage.setItem(scoped, old);
    localStorage.removeItem(key);
    try { return JSON.parse(old) as T; } catch { return old as T as any; }
  }
  return fallback;
}

/** Write a user-scoped value. */
export function usSet(key: string, value: unknown): void {
  const scoped = scopedKey(key);
  if (value === undefined || value === null) {
    localStorage.removeItem(scoped);
  } else {
    localStorage.setItem(scoped, typeof value === "string" ? value : JSON.stringify(value));
  }
}

/** Remove a user-scoped key. */
export function usRemove(key: string): void {
  localStorage.removeItem(scopedKey(key));
}

/** Get the raw (non-parsed) user-scoped string. */
export function usGetRaw(key: string): string | null {
  const scoped = scopedKey(key);
  let val = localStorage.getItem(scoped);
  if (val !== null) return val;
  // Migration
  const old = localStorage.getItem(key);
  if (old !== null) {
    localStorage.setItem(scoped, old);
    localStorage.removeItem(key);
    return old;
  }
  return null;
}
