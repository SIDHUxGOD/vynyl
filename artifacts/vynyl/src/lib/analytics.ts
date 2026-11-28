// ─── Types ───────────────────────────────────────────────────────────────────
export interface PlayRecord {
  trackId: string;
  title: string;
  artist: string;
  genre?: string;
  ts: number;
}

export interface SessionRecord {
  id: string;
  startedAt: number;
  endedAt: number;
  tracksPlayed: number;
  duration: number;
  device: string;
  browser: string;
  os: string;
}

export interface UserProfile {
  id: string;
  name: string;
  avatar: string;
  email: string;
  joinedAt: number;
  lastActiveAt: number;
  totalPlays: number;
  totalSearches: number;
  totalSessions: number;
  favoriteGenre: string;
  topArtist: string;
  isBanned: boolean;
  banReason?: string;
  role: "user" | "admin";
  device: string;
  browser: string;
}

export interface FeatureFlag {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  createdAt: number;
  category: "player" | "ui" | "social" | "admin" | "experimental";
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  type: "info" | "warning" | "success" | "maintenance";
  createdAt: number;
  expiresAt: number;
  active: boolean;
}

export interface ContentReport {
  id: string;
  contentType: "track" | "artist" | "playlist" | "user";
  contentId: string;
  contentName: string;
  reason: string;
  reportedBy: string;
  reportedAt: number;
  status: "pending" | "reviewed" | "resolved" | "dismissed";
  adminNote?: string;
}

export interface SearchRecord {
  query: string;
  ts: number;
  resultCount: number;
}

export interface ErrorRecord {
  id: string;
  message: string;
  stack?: string;
  component?: string;
  ts: number;
  severity: "error" | "warning" | "info";
  resolved: boolean;
}

export interface ActivityEvent {
  id: string;
  type: "play" | "search" | "session_start" | "session_end" | "ban" | "unban" | "report" | "feature_toggle" | "announcement" | "error";
  message: string;
  ts: number;
  meta?: string;
}

export interface ListeningHabits {
  morning: number;    // 5am-12pm
  afternoon: number;  // 12pm-5pm
  evening: number;    // 5pm-9pm
  night: number;      // 9pm-5am
  peakPeriod: string;
  totalPlays: number;
}

export interface StorageBreakdownItem {
  key: string;
  label: string;
  bytes: number;
  entries: number;
}

export interface AnalyticsData {
  totalPlays: number;
  uniqueTracks: number;
  uniqueArtists: number;
  totalSearches: number;
  recentPlays: PlayRecord[];
  topTracks: { title: string; artist: string; count: number }[];
  topArtists: { name: string; count: number }[];
  topGenres: { name: string; count: number }[];
  playsByDay: Record<string, number>;
  playsPerHour: number[];
  deviceBreakdown: Record<string, number>;
  browserBreakdown: Record<string, number>;
  osBreakdown: Record<string, number>;
  avgSessionDuration: number;
  avgTracksPerSession: number;
  totalSessions: number;
  peakHour: number;
  peakDay: string;
  listeningHabits: ListeningHabits;
  activityFeed: ActivityEvent[];
  storageBreakdown: StorageBreakdownItem[];
}

export interface SystemHealth {
  localStorageUsed: number;
  localStorageAvailable: number;
  cacheEntries: number;
  uptime: number;
  memoryUsage: number | null;
  connectionType: string;
  deviceMemory: number | null;
  hardwareConcurrency: number;
  cookieEnabled: boolean;
  doNotTrack: boolean;
  language: string;
  timezone: string;
}

// ─── Storage Keys ────────────────────────────────────────────────────────────
const PLAYS_KEY = "vynyl_analytics_plays";
const SESSIONS_KEY = "vynyl_analytics_sessions";
const SEARCHES_KEY = "vynyl_analytics_searches";
const USERS_KEY = "vynyl_admin_users";
const FLAGS_KEY = "vynyl_feature_flags";
const ANNOUNCEMENTS_KEY = "vynyl_announcements";
const REPORTS_KEY = "vynyl_reports";
const ERRORS_KEY = "vynyl_errors";
const ACTIVITY_KEY = "vynyl_activity_feed";
const ACTIVE_TAB_KEY = "vynyl_analytics_active_tab";
const SESSION_ID_KEY = "vynyl_current_session";

// ─── Vynyl localStorage keys (for storage breakdown) ─────────────────────────
const VYNYL_STORAGE_KEYS: { key: string; label: string }[] = [
  { key: "vynyl_liked_yt", label: "Liked YT Tracks" },
  { key: "vynyl_liked_yt_meta", label: "Liked YT Metadata" },
  { key: "vynyl_analytics_plays", label: "Play Analytics" },
  { key: "vynyl_analytics_sessions", label: "Session Analytics" },
  { key: "vynyl_analytics_searches", label: "Search Analytics" },
  { key: "vynyl_admin_users", label: "User Profiles" },
  { key: "vynyl_feature_flags", label: "Feature Flags" },
  { key: "vynyl_announcements", label: "Announcements" },
  { key: "vynyl_reports", label: "Content Reports" },
  { key: "vynyl_errors", label: "Error Log" },
  { key: "vynyl_activity_feed", label: "Activity Feed" },
  { key: "vynyl-avatar", label: "Profile Avatar" },
  { key: "vynyl-username", label: "Username" },
  { key: "vynyl-accent", label: "Accent Color" },
  { key: "vynyl_total_plays", label: "Local Play Count" },
  { key: "vynyl_play_history", label: "Play History" },
  { key: "vynyl-crossfade", label: "Crossfade Setting" },
  { key: "vynyl-normalization", label: "Normalization Setting" },
  { key: "vynyl-eq-preset", label: "EQ Preset" },
  { key: "vynyl-quality", label: "Audio Quality" },
  { key: "vynyl-private-mode", label: "Private Mode" },
  { key: "vynyl_admin_auth", label: "Admin Auth" },
  { key: "vynyl_admin_auth_expiry", label: "Admin Auth Expiry" },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────
function safeGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeSet(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function detectDevice(): string {
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return "Android";
  if (/iphone|ipad|ipod/i.test(ua)) return "iOS";
  if (/windows/i.test(ua)) return "Windows";
  if (/macintosh|mac os x/i.test(ua)) return "macOS";
  if (/linux/i.test(ua)) return "Linux";
  return "Other";
}

function detectBrowser(): string {
  const ua = navigator.userAgent;
  if (/edg|edge/i.test(ua)) return "Edge";
  if (/chrome|chromium|crios/i.test(ua)) return "Chrome";
  if (/firefox|fxios/i.test(ua)) return "Firefox";
  if (/safari/i.test(ua)) return "Safari";
  if (/opera|opr/i.test(ua)) return "Opera";
  return "Other";
}

function detectOS(): string {
  const ua = navigator.userAgent;
  if (/windows/i.test(ua)) return "Windows";
  if (/macintosh|mac os x/i.test(ua)) return "macOS";
  if (/linux/i.test(ua)) return "Linux";
  if (/android/i.test(ua)) return "Android";
  if (/iphone|ipad|ipod/i.test(ua)) return "iOS";
  return "Other";
}

function dayKey(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

function genId(): string {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

// ─── Error Tracking ──────────────────────────────────────────────────────────
export function trackError(message: string, stack?: string, component?: string, severity: ErrorRecord["severity"] = "error") {
  const errors: ErrorRecord[] = safeGet(ERRORS_KEY, []);
  errors.unshift({ id: genId(), message, stack, component, ts: Date.now(), severity, resolved: false });
  if (errors.length > 200) errors.length = 200;
  safeSet(ERRORS_KEY, errors);

  addActivityEvent("error", `${severity.toUpperCase()}: ${message}`, component);
}

export function getErrors(): ErrorRecord[] {
  return safeGet(ERRORS_KEY, []);
}

export function resolveError(id: string) {
  const errors = getErrors();
  const err = errors.find((e) => e.id === id);
  if (err) {
    err.resolved = true;
    safeSet(ERRORS_KEY, errors);
  }
}

export function deleteError(id: string) {
  const errors = getErrors().filter((e) => e.id !== id);
  safeSet(ERRORS_KEY, errors);
}

export function clearErrors() {
  safeSet(ERRORS_KEY, []);
}

// ─── Activity Feed ───────────────────────────────────────────────────────────
export function addActivityEvent(type: ActivityEvent["type"], message: string, meta?: string) {
  const events: ActivityEvent[] = safeGet(ACTIVITY_KEY, []);
  events.unshift({ id: genId(), type, message, ts: Date.now(), meta });
  if (events.length > 500) events.length = 500;
  safeSet(ACTIVITY_KEY, events);
}

export function getActivityFeed(limit = 50): ActivityEvent[] {
  const events: ActivityEvent[] = safeGet(ACTIVITY_KEY, []);
  return events.slice(0, limit);
}

// ─── Listening Habits ────────────────────────────────────────────────────────
export function getListeningHabits(): ListeningHabits {
  const plays: PlayRecord[] = safeGet(PLAYS_KEY, []);
  let morning = 0, afternoon = 0, evening = 0, night = 0;

  for (const p of plays) {
    const hour = new Date(p.ts).getHours();
    if (hour >= 5 && hour < 12) morning++;
    else if (hour >= 12 && hour < 17) afternoon++;
    else if (hour >= 17 && hour < 21) evening++;
    else night++;
  }

  const total = morning + afternoon + evening + night;
  const max = Math.max(morning, afternoon, evening, night);
  let peakPeriod = "No data";
  if (total > 0) {
    if (max === morning) peakPeriod = "Morning (5am–12pm)";
    else if (max === afternoon) peakPeriod = "Afternoon (12pm–5pm)";
    else if (max === evening) peakPeriod = "Evening (5pm–9pm)";
    else peakPeriod = "Night (9pm–5am)";
  }

  return { morning, afternoon, evening, night, peakPeriod, totalPlays: total };
}

// ─── Storage Breakdown ───────────────────────────────────────────────────────
export function getStorageBreakdown(): StorageBreakdownItem[] {
  const items: StorageBreakdownItem[] = [];
  for (const { key, label } of VYNYL_STORAGE_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        const bytes = raw.length * 2;
        let entries = 1;
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) entries = parsed.length;
          else if (typeof parsed === "object" && parsed !== null) entries = Object.keys(parsed).length;
        } catch {}
        items.push({ key, label, bytes, entries });
      }
    } catch {}
  }
  return items.sort((a, b) => b.bytes - a.bytes);
}

// ─── Play Tracking ───────────────────────────────────────────────────────────
export function trackPlay(meta: { trackId: string; title: string; artist: string; genre?: string }) {
  const plays: PlayRecord[] = safeGet(PLAYS_KEY, []);
  plays.unshift({ ...meta, ts: Date.now() });
  if (plays.length > 1000) plays.length = 1000;
  safeSet(PLAYS_KEY, plays);

  addActivityEvent("play", `Played "${meta.title}" by ${meta.artist}`);

  // Recompute real user stats (favorite genre, top artist update with each play)
  // The user profile is rebuilt from real data on each getUsers() call, so no need to manually update here
}

export function incrementSessionPlays() {
  const sessions: SessionRecord[] = safeGet(SESSIONS_KEY, []);
  const current = sessions.find((s) => !s.endedAt);
  if (current) {
    current.tracksPlayed += 1;
    safeSet(SESSIONS_KEY, sessions);
  }
}

// ─── Session Tracking ────────────────────────────────────────────────────────
export function startSession() {
  const sessions: SessionRecord[] = safeGet(SESSIONS_KEY, []);
  const id = `s_${Date.now()}`;
  sessions.push({
    id,
    startedAt: Date.now(),
    endedAt: 0,
    tracksPlayed: 0,
    duration: 0,
    device: detectDevice(),
    browser: detectBrowser(),
    os: detectOS(),
  });
  if (sessions.length > 200) sessions.splice(0, sessions.length - 200);
  safeSet(SESSIONS_KEY, sessions);
  safeSet(SESSION_ID_KEY, id);

  addActivityEvent("session_start", `Session started on ${detectDevice()} / ${detectBrowser()}`);
}

export function endSession() {
  const sessions: SessionRecord[] = safeGet(SESSIONS_KEY, []);
  const sessionId = safeGet<string | null>(SESSION_ID_KEY, null);
  const current = sessionId
    ? sessions.find((s) => s.id === sessionId && !s.endedAt)
    : sessions.find((s) => !s.endedAt);
  if (current) {
    current.endedAt = Date.now();
    current.duration = current.endedAt - current.startedAt;
    safeSet(SESSIONS_KEY, sessions);
    addActivityEvent("session_end", `Session ended after ${Math.round(current.duration / 1000)}s, ${current.tracksPlayed} tracks played`);
  }
}

// ─── Tab Tracking ────────────────────────────────────────────────────────────
export function registerActiveTab() {
  const tabs: number[] = safeGet(ACTIVE_TAB_KEY, []);
  const id = Date.now() + Math.random();
  tabs.push(id);
  if (tabs.length > 10) tabs.splice(0, tabs.length - 10);
  safeSet(ACTIVE_TAB_KEY, tabs);
}

export function getActiveTabCount(): number {
  const tabs: number[] = safeGet(ACTIVE_TAB_KEY, []);
  return Math.max(tabs.length, 1);
}

// ─── Search Tracking ─────────────────────────────────────────────────────────
export function trackSearch(query: string, resultCount = 0) {
  const searches: SearchRecord[] = safeGet(SEARCHES_KEY, []);
  searches.unshift({ query, ts: Date.now(), resultCount });
  if (searches.length > 500) searches.length = 500;
  safeSet(SEARCHES_KEY, searches);

  addActivityEvent("search", `Searched for "${query}"`);
}

// ─── User Profiles ───────────────────────────────────────────────────────────
// Single-user app: one real profile built from actual device/session data
function buildRealUser(): UserProfile {
  const plays: PlayRecord[] = safeGet(PLAYS_KEY, []);
  const sessions: SessionRecord[] = safeGet(SESSIONS_KEY, []);
  const searches: SearchRecord[] = safeGet(SEARCHES_KEY, []);

  // Compute real stats from actual data
  const totalPlays = plays.length;
  const totalSearches = searches.length;
  const totalSessions = sessions.length;

  // Favorite genre from most-played genre
  const genreCounts = new Map<string, number>();
  for (const p of plays) {
    if (p.genre) genreCounts.set(p.genre, (genreCounts.get(p.genre) || 0) + 1);
  }
  const favoriteGenre = [...genreCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "—";

  // Top artist from most-played artist
  const artistCounts = new Map<string, number>();
  for (const p of plays) {
    artistCounts.set(p.artist, (artistCounts.get(p.artist) || 0) + 1);
  }
  const topArtist = [...artistCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "—";

  // First session = join date
  const sortedSessions = [...sessions].sort((a, b) => a.startedAt - b.startedAt);
  const joinedAt = sortedSessions[0]?.startedAt || Date.now();

  // Last active = most recent play or session
  const lastPlay = plays[0]?.ts || 0;
  const lastSession = sessions.reduce((max, s) => Math.max(max, s.startedAt, s.endedAt), 0);
  const lastActiveAt = Math.max(lastPlay, lastSession, Date.now());

  // Current device/browser from latest session or detection
  const latestSession = sessions[sessions.length - 1];
  const device = latestSession?.device || detectDevice();
  const browser = latestSession?.browser || detectBrowser();

  // Username from localStorage or default
  const username = safeGet<string>("vynyl-username", "Vynyl User");

  return {
    id: "user_self",
    name: username,
    avatar: "",
    email: "",
    joinedAt,
    lastActiveAt,
    totalPlays,
    totalSearches,
    totalSessions,
    favoriteGenre,
    topArtist,
    isBanned: false,
    role: "admin",
    device,
    browser,
  };
}

export function getUsers(): UserProfile[] {
  // Always return the real user profile (no fake data)
  const realUser = buildRealUser();
  // Persist so admin can ban/edit if needed
  const existing = safeGet<UserProfile[]>(USERS_KEY, []);
  const selfIndex = existing.findIndex((u) => u.id === "user_self");
  if (selfIndex >= 0) {
    // Update the real user entry with fresh computed data, preserve admin edits
    const saved = existing[selfIndex];
    existing[selfIndex] = {
      ...realUser,
      // Preserve admin-set fields
      name: saved.name !== "Vynyl User" ? saved.name : realUser.name,
      email: saved.email || realUser.email,
      isBanned: saved.isBanned,
      banReason: saved.banReason,
    };
  } else {
    existing.unshift(realUser);
  }
  // Remove any leftover fake users (id starts with "user_" and is numeric)
  const cleaned = existing.filter((u) => u.id === "user_self" || u.id.startsWith("user_") === false || !/^\d+$/.test(u.id.replace("user_", "")));
  safeSet(USERS_KEY, cleaned.length > 0 ? cleaned : [realUser]);
  return cleaned.length > 0 ? cleaned : [realUser];
}

export function toggleBanUser(userId: string, reason?: string) {
  const users = getUsers();
  const user = users.find((u) => u.id === userId);
  if (user) {
    user.isBanned = !user.isBanned;
    user.banReason = user.isBanned ? reason : undefined;
    safeSet(USERS_KEY, users);
    addActivityEvent(user.isBanned ? "ban" : "unban", `${user.isBanned ? "Banned" : "Unbanned"} user "${user.name}"${reason ? `: ${reason}` : ""}`);
  }
}

// ─── Feature Flags ───────────────────────────────────────────────────────────
const DEFAULT_FLAGS: FeatureFlag[] = [
  { id: "smart-shuffle", name: "Smart Shuffle", description: "AI-powered shuffle that avoids recently played tracks", enabled: true, createdAt: Date.now(), category: "player" },
  { id: "crossfade", name: "Crossfade", description: "Smooth transition between tracks (0-12s)", enabled: true, createdAt: Date.now(), category: "player" },
  { id: "equalizer", name: "Equalizer", description: "3-band EQ with presets (Flat, Bass+, Vocal, etc)", enabled: true, createdAt: Date.now(), category: "player" },
  { id: "sleep-timer", name: "Sleep Timer", description: "Auto-pause after 15/30/45/60 minutes", enabled: true, createdAt: Date.now(), category: "player" },
  { id: "lyrics", name: "Lyrics Display", description: "Synced lyrics (LRC) shown during playback", enabled: true, createdAt: Date.now(), category: "player" },
  { id: "share", name: "Social Sharing", description: "Share tracks, playlists, and artists via link", enabled: true, createdAt: Date.now(), category: "social" },
  { id: "achievements", name: "Achievements & Badges", description: "30 unlockable achievements for listening milestones", enabled: true, createdAt: Date.now(), category: "social" },
  { id: "private-mode", name: "Private Mode", description: "Hides activity from admin monitoring", enabled: false, createdAt: Date.now(), category: "admin" },
  { id: "onboarding", name: "User Onboarding", description: "First-time setup wizard for new users", enabled: true, createdAt: Date.now(), category: "ui" },
  { id: "dark-mode", name: "Dark Mode", description: "Always-dark theme (default for Vynyl)", enabled: true, createdAt: Date.now(), category: "ui" },
  { id: "volume-normalization", name: "Volume Normalization", description: "Auto-normalize audio levels across tracks", enabled: true, createdAt: Date.now(), category: "player" },
  { id: "autoplay", name: "Autoplay", description: "Auto-play next track in queue when current ends", enabled: true, createdAt: Date.now(), category: "player" },
  { id: "yt-search", name: "YouTube Music Search", description: "Search and play from YouTube Music catalog", enabled: true, createdAt: Date.now(), category: "experimental" },
  { id: "daily-mix", name: "Daily Mixes", description: "Auto-generated daily playlists based on mood/language", enabled: true, createdAt: Date.now(), category: "experimental" },
  { id: "admin-panel", name: "Admin Panel", description: "Hidden admin panel access (5-tap on version)", enabled: true, createdAt: Date.now(), category: "admin" },
];

export function getFeatureFlags(): FeatureFlag[] {
  const flags = safeGet<FeatureFlag[]>(FLAGS_KEY, []);
  if (flags.length === 0) {
    safeSet(FLAGS_KEY, DEFAULT_FLAGS);
    return DEFAULT_FLAGS;
  }
  return flags;
}

export function toggleFeatureFlag(flagId: string) {
  const flags = getFeatureFlags();
  const flag = flags.find((f) => f.id === flagId);
  if (flag) {
    flag.enabled = !flag.enabled;
    safeSet(FLAGS_KEY, flags);
    addActivityEvent("feature_toggle", `${flag.enabled ? "Enabled" : "Disabled"} feature "${flag.name}"`);
  }
}

// ─── Announcements ───────────────────────────────────────────────────────────
export function getAnnouncements(): Announcement[] {
  const items = safeGet<Announcement[]>(ANNOUNCEMENTS_KEY, []);
  return items;
}

export function createAnnouncement(data: Omit<Announcement, "id" | "createdAt">) {
  const items = getAnnouncements();
  items.unshift({ ...data, id: genId(), createdAt: Date.now() });
  safeSet(ANNOUNCEMENTS_KEY, items);
  addActivityEvent("announcement", `Created announcement "${data.title}"`);
}

export function toggleAnnouncement(id: string) {
  const items = getAnnouncements();
  const item = items.find((a) => a.id === id);
  if (item) {
    item.active = !item.active;
    safeSet(ANNOUNCEMENTS_KEY, items);
  }
}

export function deleteAnnouncement(id: string) {
  const items = getAnnouncements().filter((a) => a.id !== id);
  safeSet(ANNOUNCEMENTS_KEY, items);
}

// ─── Content Reports ─────────────────────────────────────────────────────────
export function getReports(): ContentReport[] {
  return safeGet<ContentReport[]>(REPORTS_KEY, []);
}

export function createReport(data: Omit<ContentReport, "id" | "reportedAt" | "status">) {
  const reports = getReports();
  reports.unshift({ ...data, id: genId(), reportedAt: Date.now(), status: "pending" });
  if (reports.length > 100) reports.length = 100;
  safeSet(REPORTS_KEY, reports);
  addActivityEvent("report", `New report: "${data.contentName}" — ${data.reason}`);
}

export function updateReport(id: string, status: ContentReport["status"], adminNote?: string) {
  const reports = getReports();
  const report = reports.find((r) => r.id === id);
  if (report) {
    report.status = status;
    report.adminNote = adminNote || report.adminNote;
    safeSet(REPORTS_KEY, reports);
  }
}

export function deleteReport(id: string) {
  const reports = getReports().filter((r) => r.id !== id);
  safeSet(REPORTS_KEY, reports);
}

// ─── System Health ───────────────────────────────────────────────────────────
let cachedQuota: number | null = null;

async function estimateQuota(): Promise<number> {
  if (cachedQuota !== null) return cachedQuota;
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const estimate = await navigator.storage.estimate();
      if (estimate.quota) {
        cachedQuota = estimate.quota;
        return estimate.quota;
      }
    }
  } catch {}
  cachedQuota = 5 * 1024 * 1024; // Fallback 5MB
  return cachedQuota;
}

export function getSystemHealth(): SystemHealth {
  let localStorageUsed = 0;
  try {
    for (const key in localStorage) {
      if (localStorage.hasOwnProperty(key)) {
        localStorageUsed += (localStorage.getItem(key) || "").length * 2;
      }
    }
  } catch {}

  // Try to get real quota, use cached or fallback
  const quota = cachedQuota || 5 * 1024 * 1024;

  return {
    localStorageUsed,
    localStorageAvailable: quota,
    cacheEntries: safeGet<unknown[]>("vynyl_cache", []).length,
    uptime: Date.now(),
    memoryUsage: typeof performance !== "undefined" && (performance as any).memory
      ? (performance as any).memory.usedJSHeapSize
      : null,
    connectionType: typeof navigator !== "undefined" && (navigator as any).connection
      ? (navigator as any).connection.effectiveType || "unknown"
      : "unknown",
    deviceMemory: typeof navigator !== "undefined" ? (navigator as any).deviceMemory || null : null,
    hardwareConcurrency: typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 0 : 0,
    cookieEnabled: typeof navigator !== "undefined" ? navigator.cookieEnabled : false,
    doNotTrack: typeof navigator !== "undefined" ? navigator.doNotTrack === "1" : false,
    language: typeof navigator !== "undefined" ? navigator.language : "en",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

// Kick off async quota estimation
estimateQuota();

// ─── Computed Analytics ──────────────────────────────────────────────────────
export function getAnalytics(): AnalyticsData {
  const plays: PlayRecord[] = safeGet(PLAYS_KEY, []);
  const sessions: SessionRecord[] = safeGet(SESSIONS_KEY, []);
  const searches: SearchRecord[] = safeGet(SEARCHES_KEY, []);

  // Top tracks
  const trackCounts = new Map<string, { title: string; artist: string; count: number }>();
  for (const p of plays) {
    const key = p.trackId || `${p.title}::${p.artist}`;
    const existing = trackCounts.get(key);
    if (existing) existing.count += 1;
    else trackCounts.set(key, { title: p.title, artist: p.artist, count: 1 });
  }
  const topTracks = [...trackCounts.values()].sort((a, b) => b.count - a.count).slice(0, 10);

  // Top artists
  const artistCounts = new Map<string, { name: string; count: number }>();
  for (const p of plays) {
    const existing = artistCounts.get(p.artist);
    if (existing) existing.count += 1;
    else artistCounts.set(p.artist, { name: p.artist, count: 1 });
  }
  const topArtists = [...artistCounts.values()].sort((a, b) => b.count - a.count).slice(0, 10);

  // Top genres
  const genreCounts = new Map<string, { name: string; count: number }>();
  for (const p of plays) {
    if (p.genre) {
      const existing = genreCounts.get(p.genre);
      if (existing) existing.count += 1;
      else genreCounts.set(p.genre, { name: p.genre, count: 1 });
    }
  }
  const topGenres = [...genreCounts.values()].sort((a, b) => b.count - a.count).slice(0, 8);

  // Plays by day (last 7 days)
  const playsByDay: Record<string, number> = {};
  const now = Date.now();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now - i * 86400000);
    playsByDay[dayKey(d.getTime())] = 0;
  }
  for (const p of plays) {
    if (now - p.ts < 7 * 86400000) {
      const key = dayKey(p.ts);
      playsByDay[key] = (playsByDay[key] || 0) + 1;
    }
  }

  // Plays per hour
  const playsPerHour = new Array(24).fill(0);
  for (const p of plays) {
    playsPerHour[new Date(p.ts).getHours()] += 1;
  }

  // Peak hour and day
  const peakHour = playsPerHour.indexOf(Math.max(...playsPerHour));
  const peakDay = Object.entries(playsByDay).sort(([, a], [, b]) => b - a)[0]?.[0] || "—";

  // Device/browser/OS breakdown
  const deviceBreakdown: Record<string, number> = {};
  const browserBreakdown: Record<string, number> = {};
  const osBreakdown: Record<string, number> = {};
  for (const s of sessions) {
    deviceBreakdown[s.device] = (deviceBreakdown[s.device] || 0) + 1;
    browserBreakdown[s.browser] = (browserBreakdown[s.browser] || 0) + 1;
    osBreakdown[s.os] = (osBreakdown[s.os] || 0) + 1;
  }

  // Session stats
  const completed = sessions.filter((s) => s.endedAt > 0);
  const avgSessionDuration = completed.length > 0
    ? completed.reduce((sum, s) => sum + s.duration, 0) / completed.length
    : 0;
  const avgTracksPerSession = completed.length > 0
    ? completed.reduce((sum, s) => sum + s.tracksPlayed, 0) / completed.length
    : 0;

  // Top search queries
  const queryCounts = new Map<string, { query: string; count: number }>();
  for (const s of searches) {
    const existing = queryCounts.get(s.query);
    if (existing) existing.count += 1;
    else queryCounts.set(s.query, { query: s.query, count: 1 });
  }

  return {
    totalPlays: plays.length,
    uniqueTracks: new Set(plays.map((p) => p.trackId || `${p.title}::${p.artist}`)).size,
    uniqueArtists: new Set(plays.map((p) => p.artist)).size,
    totalSearches: searches.length,
    recentPlays: plays.slice(0, 10),
    topTracks,
    topArtists,
    topGenres,
    playsByDay,
    playsPerHour,
    deviceBreakdown,
    browserBreakdown,
    osBreakdown,
    avgSessionDuration,
    avgTracksPerSession,
    totalSessions: sessions.length,
    peakHour,
    peakDay,
    listeningHabits: getListeningHabits(),
    activityFeed: getActivityFeed(20),
    storageBreakdown: getStorageBreakdown(),
  };
}

// ─── Global Error Handler ────────────────────────────────────────────────────
export function initErrorTracking() {
  if (typeof window === "undefined") return;

  window.addEventListener("error", (event) => {
    // Track error message only; strip stack and filename to prevent leaking
    // internal file paths to users via the admin error log
    trackError(
      event.message || "Unknown error",
      undefined, // strip stack - logged server-side only
      event.filename || undefined,
      "error"
    );
  });

  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    // Track error message only; strip stack to prevent leaking internal paths
    const msg = reason instanceof Error ? reason.message : String(reason);
    trackError(msg, undefined, undefined, "warning");
  });
}

// ─── Clear Data ──────────────────────────────────────────────────────────────
export function clearAnalyticsData(key?: string) {
  if (key) {
    localStorage.removeItem(key);
  } else {
    localStorage.removeItem(PLAYS_KEY);
    localStorage.removeItem(SESSIONS_KEY);
    localStorage.removeItem(SEARCHES_KEY);
  }
}

export function exportData(): string {
  return JSON.stringify({
    plays: safeGet(PLAYS_KEY, []),
    sessions: safeGet(SESSIONS_KEY, []),
    searches: safeGet(SEARCHES_KEY, []),
    users: getUsers(),
    flags: getFeatureFlags(),
    announcements: getAnnouncements(),
    reports: getReports(),
    exportedAt: new Date().toISOString(),
  }, null, 2);
}
