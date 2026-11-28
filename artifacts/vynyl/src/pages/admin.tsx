import { useState, useEffect } from "react";
import { useGetDiscoveryStats } from "@workspace/api-client-react";
import { generateGradient } from "@/lib/format";
import { cn } from "@/lib/utils";
import { usePlayer } from "@/lib/player-context";
import { motion, AnimatePresence } from "framer-motion";
import { usSet } from "@/lib/user-storage";
import {
  Plus, Trash2, Music2, Mic2, Disc3, ChevronDown, ChevronUp, X,
  Check, AlertCircle, Loader2, Lock, Eye, EyeOff, BarChart3,
  Users, Play, TrendingUp, Clock, Shield, Activity, RefreshCw,
  ListMusic, LogOut, Search, Download, Ban, UserCheck,
  Globe, Monitor, Zap,
  Flag, Megaphone, AlertTriangle, FileText, Settings, HardDrive,
  Cpu, Database, Trash, Send, ToggleLeft, ToggleRight, Info, Wrench,
  ShieldCheck, TrendingDown, ArrowUpRight,
  Calendar, Hash, Target, Gauge,
  Bug, Sun, Sunrise, Sunset, Moon, Layers,
} from "lucide-react";
import {
  getAnalytics, registerActiveTab, getActiveTabCount,
  getUsers, toggleBanUser,
  getFeatureFlags, toggleFeatureFlag,
  getAnnouncements, createAnnouncement, toggleAnnouncement, deleteAnnouncement, type Announcement,
  getReports, updateReport, deleteReport, createReport, type ContentReport,
  getErrors, resolveError, deleteError, clearErrors,
  getActivityFeed,
  getSystemHealth, clearAnalyticsData, exportData,
} from "@/lib/analytics";

// Re-export safeGet for internal use
function safeGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}

// NOTE: For production, this should be validated server-side, not in client code.
const ADMIN_PASSWORD = atob("dnlueWwyMDI0");
const AUTH_KEY = "vynyl_admin_auth";
const AUTH_EXPIRY_KEY = "vynyl_admin_auth_expiry";
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

type Tab = "dashboard" | "users" | "system" | "features" | "announcements" | "reports" | "searches" | "settings" | "errors" | "activity";

function isAuthed(): boolean {
  try {
    const expiry = localStorage.getItem(AUTH_EXPIRY_KEY);
    if (!expiry || Date.now() > Number(expiry)) return false;
    return localStorage.getItem(AUTH_KEY) === "1";
  } catch { return false; }
}

function setAuthed(val: boolean) {
  if (val) {
    localStorage.setItem(AUTH_KEY, "1");
    localStorage.setItem(AUTH_EXPIRY_KEY, String(Date.now() + SEVEN_DAYS));
  } else {
    localStorage.removeItem(AUTH_KEY);
    localStorage.removeItem(AUTH_EXPIRY_KEY);
  }
}

// ─── Reusable Components ─────────────────────────────────────────────────────
function PasswordGate({ onAuth }: { onAuth: () => void }) {
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState(false);
  const [shake, setShake] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pw === ADMIN_PASSWORD) { setAuthed(true); onAuth(); }
    else { setError(true); setShake(true); setPw(""); setTimeout(() => { setError(false); setShake(false); }, 600); }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center">
      <motion.div initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="w-full max-w-sm">
        <div className="rounded-3xl border border-white/10 p-8 shadow-2xl" style={{ background: "rgba(16,16,16,0.85)", backdropFilter: "blur(24px)" }}>
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-primary/15 border border-primary/25 flex items-center justify-center mb-4 shadow-lg shadow-primary/10">
              <Shield className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-2xl font-extrabold text-foreground tracking-tight">Admin Access</h2>
            <p className="text-sm text-muted-foreground mt-1">Enter your password to continue</p>
          </div>
          <motion.form animate={shake ? { x: [-8, 8, -6, 6, -4, 4, 0] } : { x: 0 }} transition={{ duration: 0.4 }} onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <input type={show ? "text" : "password"} value={pw} onChange={e => setPw(e.target.value)} placeholder="Password" autoFocus
                className={cn("w-full bg-white/5 border rounded-xl px-4 py-3 pr-11 text-sm text-foreground placeholder-muted-foreground/40 focus:outline-none transition-all",
                  error ? "border-red-500/60 focus:border-red-500" : "border-white/10 focus:border-primary/60")} />
              <button type="button" onClick={() => setShow(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/50 hover:text-muted-foreground transition-colors">
                {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {error && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs text-red-400 text-center flex items-center justify-center gap-1"><AlertCircle className="w-3 h-3" /> Incorrect password</motion.p>}
            <button type="submit" className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20">Unlock Admin Panel</button>
          </motion.form>
        </div>
      </motion.div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color = "primary", trend }: { icon: any; label: string; value: string | number; color?: string; trend?: { value: number; up: boolean } }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-white/8 p-4 flex items-center gap-4" style={{ background: "rgba(255,255,255,0.03)" }}>
      <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0",
        color === "primary" ? "bg-primary/15 text-primary" : color === "emerald" ? "bg-emerald-500/15 text-emerald-400" :
        color === "blue" ? "bg-blue-500/15 text-blue-400" : color === "red" ? "bg-red-500/15 text-red-400" :
        color === "amber" ? "bg-amber-500/15 text-amber-400" : "bg-purple-500/15 text-purple-400"
      )}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground font-medium">{label}</p>
        <p className="text-xl font-extrabold text-foreground leading-tight">{typeof value === "number" ? value.toLocaleString() : value}</p>
      </div>
      {trend && (
        <div className={cn("flex items-center gap-0.5 text-xs font-bold", trend.up ? "text-emerald-400" : "text-red-400")}>
          {trend.up ? <ArrowUpRight className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
          {trend.value}%
        </div>
      )}
    </motion.div>
  );
}

function SectionHeader({ icon: Icon, title, subtitle }: { icon: any; title: string; subtitle?: string }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center"><Icon className="w-4 h-4 text-primary" /></div>
      <div>
        <h3 className="text-sm font-bold text-foreground">{title}</h3>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </div>
    </div>
  );
}

function EmptyState({ icon: Icon, title, description }: { icon: any; title: string; description: string }) {
  return (
    <div className="text-center py-12 rounded-2xl border border-white/8" style={{ background: "rgba(255,255,255,0.02)" }}>
      <Icon className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
      <p className="text-sm font-medium text-muted-foreground">{title}</p>
      <p className="text-xs text-muted-foreground/50 mt-1">{description}</p>
    </div>
  );
}

function Badge({ children, variant = "default" }: { children: React.ReactNode; variant?: "default" | "success" | "warning" | "danger" | "info" }) {
  return (
    <span className={cn("px-2 py-0.5 rounded-full text-xs font-bold",
      variant === "default" && "bg-white/8 text-muted-foreground",
      variant === "success" && "bg-emerald-500/15 text-emerald-400",
      variant === "warning" && "bg-amber-500/15 text-amber-400",
      variant === "danger" && "bg-red-500/15 text-red-400",
      variant === "info" && "bg-blue-500/15 text-blue-400",
    )}>{children}</span>
  );
}

// ─── Dashboard Tab ───────────────────────────────────────────────────────────
function DashboardTab() {
  const { data: stats, refetch: refetchStats } = useGetDiscoveryStats();
  const { recentlyPlayed, currentTrack, isPlaying } = usePlayer();
  const [sessionStart] = useState(() => Date.now());
  const [uptime, setUptime] = useState(0);
  const [analytics, setAnalytics] = useState(() => getAnalytics());
  const [activeTabs, setActiveTabs] = useState(1);
  const reports = getReports();
  const pendingReports = reports.filter((r) => r.status === "pending").length;

  useEffect(() => {
    registerActiveTab();
    const timer = setInterval(() => {
      setUptime(Math.floor((Date.now() - sessionStart) / 1000));
      setAnalytics(getAnalytics());
      setActiveTabs(getActiveTabCount());
    }, 2000);
    return () => clearInterval(timer);
  }, [sessionStart]);

  const formatUptime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    if (m < 60) return `${m}m ${sec}s`;
    const h = Math.floor(m / 60);
    return `${h}h ${m % 60}m`;
  };

  const formatMs = (ms: number) => {
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    if (m < 60) return `${m}m ${s}s`;
    const h = Math.floor(m / 60);
    return `${h}h ${m % 60}m`;
  };

  const maxPlaysInDay = Math.max(...Object.values(analytics.playsByDay), 1);
  const maxPlaysPerHour = Math.max(...analytics.playsPerHour, 1);

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
      {/* Live status bar */}
      <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-3 h-3 rounded-full bg-emerald-400" />
            <div className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-60" />
          </div>
          <div>
            <p className="text-sm font-semibold text-emerald-400">System Online</p>
            <p className="text-xs text-muted-foreground">Uptime {formatUptime(uptime)} · {activeTabs} open tab{activeTabs !== 1 ? "s" : ""} · 1 user (you)</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {pendingReports > 0 && (
            <Badge variant="danger">{pendingReports} pending report{pendingReports !== 1 ? "s" : ""}</Badge>
          )}
          <button onClick={() => { refetchStats(); setAnalytics(getAnalytics()); }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-white/5 transition-all">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* Quick Stats */}
      <div>
        <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Overview</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard icon={Music2} label="Total Plays" value={analytics.totalPlays} color="primary" />
          <StatCard icon={Users} label="User" value="1 (You)" color="blue" />
          <StatCard icon={Music2} label="Unique Tracks" value={analytics.uniqueTracks} color="purple" />
          <StatCard icon={Search} label="Searches" value={analytics.totalSearches} color="emerald" />
        </div>
      </div>

      {/* Engagement Stats */}
      <div>
        <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Engagement</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard icon={Clock} label="Avg Session" value={formatMs(analytics.avgSessionDuration)} color="primary" />
          <StatCard icon={Zap} label="Avg Tracks/Session" value={analytics.avgTracksPerSession.toFixed(1)} color="blue" />
          <StatCard icon={Target} label="Peak Hour" value={`${analytics.peakHour}:00`} color="amber" />
          <StatCard icon={Calendar} label="Peak Day" value={analytics.peakDay.split(",")[0]} color="emerald" />
        </div>
      </div>

      {/* Library Stats */}
      <div>
        <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Library</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard icon={Music2} label="Tracks" value={stats?.totalTracks ?? 0} color="primary" />
          <StatCard icon={Mic2} label="Artists" value={stats?.totalArtists ?? 0} color="blue" />
          <StatCard icon={Disc3} label="Albums" value={stats?.totalAlbums ?? 0} color="purple" />
          <StatCard icon={ListMusic} label="Playlists" value={stats?.totalPlaylists ?? 0} color="emerald" />
        </div>
      </div>

      {/* Plays by Day Chart */}
      <div>
        <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Plays — Last 7 Days</h3>
        <div className="rounded-2xl border border-white/8 p-4" style={{ background: "rgba(255,255,255,0.02)" }}>
          <div className="flex items-end gap-2 h-32">
            {Object.entries(analytics.playsByDay).map(([day, count]) => (
              <div key={day} className="flex-1 flex flex-col items-center gap-1">
                <span className="text-[10px] font-bold text-muted-foreground/60">{count}</span>
                <div className="w-full rounded-t-md bg-primary/80 transition-all duration-500"
                  style={{ height: `${Math.max((count / maxPlaysInDay) * 100, 4)}%`, opacity: count > 0 ? 1 : 0.2 }} />
                <span className="text-[9px] text-muted-foreground/40 font-medium truncate w-full text-center">{day.split(",")[0]}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Plays per Hour Heatmap */}
      <div>
        <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Plays by Hour</h3>
        <div className="rounded-2xl border border-white/8 p-4" style={{ background: "rgba(255,255,255,0.02)" }}>
          <div className="flex items-end gap-[3px] h-20">
            {analytics.playsPerHour.map((count, hour) => (
              <div key={hour} className="flex-1 flex flex-col items-center gap-1 group relative">
                <div className="w-full rounded-t-sm transition-all duration-300"
                  style={{
                    height: `${Math.max((count / maxPlaysPerHour) * 100, 4)}%`,
                    background: count > 0 ? `hsl(var(--primary) / ${0.3 + (count / maxPlaysPerHour) * 0.7})` : "rgba(255,255,255,0.04)",
                  }} />
                <div className="opacity-0 group-hover:opacity-100 absolute -top-8 bg-black/90 border border-white/10 rounded-md px-2 py-1 text-[9px] text-white font-medium transition-opacity pointer-events-none whitespace-nowrap">
                  {hour}:00 · {count} plays
                </div>
                {hour % 6 === 0 && <span className="text-[8px] text-muted-foreground/30 mt-0.5">{hour}h</span>}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Device & Browser Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Devices</h3>
          <div className="rounded-2xl border border-white/8 p-4 space-y-2" style={{ background: "rgba(255,255,255,0.02)" }}>
            {Object.entries(analytics.deviceBreakdown).length === 0 && <p className="text-xs text-muted-foreground/40 text-center py-2">No data yet</p>}
            {Object.entries(analytics.deviceBreakdown).sort(([, a], [, b]) => b - a).map(([device, count]) => (
              <div key={device} className="flex items-center gap-3">
                <Globe className="w-3.5 h-3.5 text-muted-foreground/40" />
                <span className="text-sm text-foreground/80 flex-1">{device}</span>
                <span className="text-xs font-bold text-muted-foreground/60">{count}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Browsers</h3>
          <div className="rounded-2xl border border-white/8 p-4 space-y-2" style={{ background: "rgba(255,255,255,0.02)" }}>
            {Object.entries(analytics.browserBreakdown).length === 0 && <p className="text-xs text-muted-foreground/40 text-center py-2">No data yet</p>}
            {Object.entries(analytics.browserBreakdown).sort(([, a], [, b]) => b - a).map(([browser, count]) => (
              <div key={browser} className="flex items-center gap-3">
                <Monitor className="w-3.5 h-3.5 text-muted-foreground/40" />
                <span className="text-sm text-foreground/80 flex-1">{browser}</span>
                <span className="text-xs font-bold text-muted-foreground/60">{count}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Operating Systems</h3>
          <div className="rounded-2xl border border-white/8 p-4 space-y-2" style={{ background: "rgba(255,255,255,0.02)" }}>
            {Object.entries(analytics.osBreakdown).length === 0 && <p className="text-xs text-muted-foreground/40 text-center py-2">No data yet</p>}
            {Object.entries(analytics.osBreakdown).sort(([, a], [, b]) => b - a).map(([os, count]) => (
              <div key={os} className="flex items-center gap-3">
                <Cpu className="w-3.5 h-3.5 text-muted-foreground/40" />
                <span className="text-sm text-foreground/80 flex-1">{os}</span>
                <span className="text-xs font-bold text-muted-foreground/60">{count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Tracks & Artists */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {analytics.topTracks.length > 0 && (
          <div>
            <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Most Played Tracks</h3>
            <div className="rounded-2xl border border-white/8 overflow-hidden" style={{ background: "rgba(255,255,255,0.02)" }}>
              {analytics.topTracks.map((t, i) => (
                <div key={`${t.title}-${t.artist}`} className="flex items-center gap-3 p-3 border-b border-white/5 last:border-0 hover:bg-white/3 transition-colors">
                  <span className="text-xs text-muted-foreground/40 w-5 text-right font-mono flex-shrink-0">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{t.title}</p>
                    <p className="text-xs text-muted-foreground truncate">{t.artist}</p>
                  </div>
                  <span className="text-xs font-bold text-primary/80 bg-primary/10 px-2 py-0.5 rounded-full">{t.count}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {analytics.topArtists.length > 0 && (
          <div>
            <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Most Played Artists</h3>
            <div className="rounded-2xl border border-white/8 overflow-hidden" style={{ background: "rgba(255,255,255,0.02)" }}>
              {analytics.topArtists.map((a, i) => (
                <div key={a.name} className="flex items-center gap-3 p-3 border-b border-white/5 last:border-0 hover:bg-white/3 transition-colors">
                  <span className="text-xs text-muted-foreground/40 w-5 text-right font-mono flex-shrink-0">{i + 1}</span>
                  <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: generateGradient(a.name) }}>
                    <Mic2 className="w-3.5 h-3.5 text-white/70" />
                  </div>
                  <div className="flex-1 min-w-0"><p className="text-sm font-semibold text-foreground truncate">{a.name}</p></div>
                  <span className="text-xs font-bold text-primary/80 bg-primary/10 px-2 py-0.5 rounded-full">{a.count}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Top Genres */}
      {analytics.topGenres.length > 0 && (
        <div>
          <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Top Genres</h3>
          <div className="flex flex-wrap gap-2">
            {analytics.topGenres.map((g) => (
              <div key={g.name} className="px-3 py-1.5 rounded-full border border-white/10 bg-white/5 text-sm font-medium text-foreground/80">
                {g.name} <span className="text-muted-foreground/50 ml-1">{g.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Now Playing */}
      <div>
        <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Now Playing</h3>
        <div className="rounded-2xl border border-white/8 p-4" style={{ background: "rgba(255,255,255,0.03)" }}>
          {currentTrack ? (
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl overflow-hidden flex-shrink-0 shadow-lg">
                {currentTrack.artworkUrl ? <img src={currentTrack.artworkUrl} className="w-full h-full object-cover" /> : <div className="w-full h-full" style={{ background: generateGradient(currentTrack.title) }} />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-foreground truncate">{currentTrack.title}</p>
                <p className="text-sm text-muted-foreground truncate">{currentTrack.artistName}</p>
              </div>
              <div className={cn("flex items-end gap-0.5", isPlaying ? "opacity-100" : "opacity-30")}>
                <div className="w-[3px] rounded-full bg-primary animate-bar-1" style={{ height: 10 }} />
                <div className="w-[3px] rounded-full bg-primary animate-bar-2" style={{ height: 14 }} />
                <div className="w-[3px] rounded-full bg-primary animate-bar-3" style={{ height: 8 }} />
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">Nothing playing right now</p>
          )}
        </div>
      </div>

      {/* Listening Habits */}
      <div>
        <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Listening Habits</h3>
        <div className="rounded-2xl border border-white/8 p-5" style={{ background: "rgba(255,255,255,0.02)" }}>
          <div className="grid grid-cols-4 gap-3 mb-4">
            {[
              { label: "Morning", sub: "5am–12pm", value: analytics.listeningHabits.morning, icon: Sunrise, color: "amber" },
              { label: "Afternoon", sub: "12pm–5pm", value: analytics.listeningHabits.afternoon, icon: Sun, color: "primary" },
              { label: "Evening", sub: "5pm–9pm", value: analytics.listeningHabits.evening, icon: Sunset, color: "purple" },
              { label: "Night", sub: "9pm–5am", value: analytics.listeningHabits.night, icon: Moon, color: "blue" },
            ].map(({ label, sub, value, icon: Icon, color }) => (
              <div key={label} className="rounded-xl bg-white/5 p-3 text-center">
                <Icon className={cn("w-5 h-5 mx-auto mb-1.5",
                  color === "amber" && "text-amber-400",
                  color === "primary" && "text-primary",
                  color === "purple" && "text-purple-400",
                  color === "blue" && "text-blue-400",
                )} />
                <p className="text-lg font-extrabold text-foreground">{value}</p>
                <p className="text-[10px] text-muted-foreground uppercase">{label}</p>
                <p className="text-[9px] text-muted-foreground/40">{sub}</p>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Peak listening: <span className="text-foreground font-semibold">{analytics.listeningHabits.peakPeriod}</span></p>
            <p className="text-xs text-muted-foreground">{analytics.listeningHabits.totalPlays} total plays</p>
          </div>
          {/* Visual bar */}
          {analytics.listeningHabits.totalPlays > 0 && (
            <div className="flex h-2 rounded-full overflow-hidden mt-3 bg-white/5">
              {[
                { value: analytics.listeningHabits.morning, color: "bg-amber-400" },
                { value: analytics.listeningHabits.afternoon, color: "bg-primary" },
                { value: analytics.listeningHabits.evening, color: "bg-purple-400" },
                { value: analytics.listeningHabits.night, color: "bg-blue-400" },
              ].map(({ value, color }, i) => {
                const pct = (value / analytics.listeningHabits.totalPlays) * 100;
                return pct > 0 ? <div key={i} className={cn(color, "h-full transition-all duration-500")} style={{ width: `${pct}%` }} /> : null;
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Plays */}
      {analytics.recentPlays.length > 0 && (
        <div>
          <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Recent Plays</h3>
          <div className="space-y-1 rounded-2xl border border-white/8 overflow-hidden" style={{ background: "rgba(255,255,255,0.02)" }}>
            {analytics.recentPlays.slice(0, 10).map((play, i) => (
              <div key={`${play.trackId}-${play.ts}-${i}`} className="flex items-center gap-3 p-3 hover:bg-white/3 transition-colors border-b border-white/5 last:border-0">
                <span className="text-xs text-muted-foreground/40 w-5 text-right font-mono flex-shrink-0">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">{play.title}</p>
                  <p className="text-xs text-muted-foreground truncate">{play.artist}</p>
                </div>
                <span className="text-[10px] text-muted-foreground/30 font-mono">{new Date(play.ts).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ─── Users Tab ───────────────────────────────────────────────────────────────
function UsersTab() {
  const [users, setUsersState] = useState(() => getUsers());
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState("");

  const refresh = () => setUsersState(getUsers());
  const user = users[0]; // Single user

  useEffect(() => { refresh(); }, []);

  const handleSaveName = () => {
    if (!nameValue.trim()) return;
    try { usSet("vynyl-username", nameValue.trim()); } catch {}
    refresh();
    setEditingName(false);
  };

  const handleBan = (reason?: string) => {
    if (!user) return;
    toggleBanUser(user.id, reason);
    refresh();
  };

  const formatTimeAgo = (ts: number) => {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  if (!user) return <EmptyState icon={Users} title="No user data" description="Start using Vynyl to generate user data" />;

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* User Profile Card */}
      <div className="rounded-2xl border border-white/8 overflow-hidden" style={{ background: "rgba(255,255,255,0.03)" }}>
        {/* Header gradient */}
        <div className="h-24 relative" style={{ background: generateGradient(user.name) }}>
          <div className="absolute -bottom-8 left-5">
            <div className="w-16 h-16 rounded-2xl border-4 border-background flex items-center justify-center" style={{ background: generateGradient(user.name + "_avatar") }}>
              <span className="text-xl font-bold text-white">{user.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}</span>
            </div>
          </div>
        </div>

        <div className="pt-10 p-5 space-y-4">
          {/* Name */}
          <div className="flex items-center gap-3">
            {editingName ? (
              <div className="flex items-center gap-2 flex-1">
                <input value={nameValue} onChange={(e) => setNameValue(e.target.value)} autoFocus
                  onKeyDown={(e) => e.key === "Enter" && handleSaveName()}
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary/60" />
                <button onClick={handleSaveName} className="p-2 rounded-lg bg-primary/15 text-primary hover:bg-primary/25 transition-colors"><Check className="w-4 h-4" /></button>
                <button onClick={() => setEditingName(false)} className="p-2 rounded-lg bg-white/5 text-muted-foreground hover:bg-white/10 transition-colors"><X className="w-4 h-4" /></button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-extrabold text-foreground">{user.name}</h3>
                <button onClick={() => { setNameValue(user.name); setEditingName(true); }}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors">
                  <FileText className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Badges */}
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="info">{user.role}</Badge>
            <Badge variant="default">{user.device}</Badge>
            <Badge variant="default">{user.browser}</Badge>
            {user.isBanned && <Badge variant="danger">Banned</Badge>}
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-white/5 p-4 text-center">
              <Play className="w-4 h-4 text-primary mx-auto mb-1" />
              <p className="text-2xl font-extrabold text-foreground">{user.totalPlays.toLocaleString()}</p>
              <p className="text-[10px] text-muted-foreground uppercase">Plays</p>
            </div>
            <div className="rounded-xl bg-white/5 p-4 text-center">
              <Search className="w-4 h-4 text-blue-400 mx-auto mb-1" />
              <p className="text-2xl font-extrabold text-foreground">{user.totalSearches.toLocaleString()}</p>
              <p className="text-[10px] text-muted-foreground uppercase">Searches</p>
            </div>
            <div className="rounded-xl bg-white/5 p-4 text-center">
              <Clock className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
              <p className="text-2xl font-extrabold text-foreground">{user.totalSessions}</p>
              <p className="text-[10px] text-muted-foreground uppercase">Sessions</p>
            </div>
          </div>

          {/* Details */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-white/5 p-3">
              <p className="text-muted-foreground">Joined</p>
              <p className="font-semibold text-foreground mt-0.5">{new Date(user.joinedAt).toLocaleDateString()}</p>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <p className="text-muted-foreground">Last Active</p>
              <p className="font-semibold text-foreground mt-0.5">{formatTimeAgo(user.lastActiveAt)}</p>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <p className="text-muted-foreground">Favorite Genre</p>
              <p className="font-semibold text-foreground mt-0.5">{user.favoriteGenre}</p>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <p className="text-muted-foreground">Top Artist</p>
              <p className="font-semibold text-foreground mt-0.5 truncate">{user.topArtist}</p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            {!user.isBanned ? (
              <button onClick={() => handleBan("Self-imposed via admin")}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/15 text-red-400 border border-red-500/25 hover:bg-red-500/25 transition-colors text-sm font-semibold">
                <Ban className="w-4 h-4" /> Ban Self
              </button>
            ) : (
              <button onClick={() => handleBan()}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 hover:bg-emerald-500/25 transition-colors text-sm font-semibold">
                <UserCheck className="w-4 h-4" /> Unban Self
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ─── System Tab ──────────────────────────────────────────────────────────────
function SystemTab() {
  const [health, setHealth] = useState(() => getSystemHealth());
  const [analytics, setAnalytics] = useState(() => getAnalytics());

  useEffect(() => {
    const timer = setInterval(() => {
      setHealth(getSystemHealth());
      setAnalytics(getAnalytics());
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const storagePercent = Math.round((health.localStorageUsed / health.localStorageAvailable) * 100);

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Storage */}
      <div>
        <SectionHeader icon={HardDrive} title="Storage Usage" subtitle="localStorage consumption" />
        <div className="rounded-2xl border border-white/8 p-5" style={{ background: "rgba(255,255,255,0.02)" }}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-foreground">localStorage</span>
            <span className="text-xs text-muted-foreground">{(health.localStorageUsed / 1024).toFixed(1)} KB / {(health.localStorageAvailable / 1024 / 1024).toFixed(1)} MB</span>
          </div>
          <div className="w-full h-2 rounded-full bg-white/5 overflow-hidden">
            <div className="h-full rounded-full transition-all duration-500"
              style={{ width: `${storagePercent}%`, background: storagePercent > 80 ? "hsl(0 84% 60%)" : storagePercent > 50 ? "hsl(38 92% 50%)" : "hsl(142 71% 45%)" }} />
          </div>
          <p className="text-xs text-muted-foreground mt-2">{storagePercent}% used</p>
        </div>
      </div>

      {/* System Info */}
      <div>
        <SectionHeader icon={Cpu} title="System Information" subtitle="Client environment details" />
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="rounded-2xl border border-white/8 p-4" style={{ background: "rgba(255,255,255,0.02)" }}>
            <div className="flex items-center gap-2 mb-2"><Globe className="w-4 h-4 text-muted-foreground/50" /><span className="text-xs font-semibold text-muted-foreground uppercase">Connection</span></div>
            <p className="text-sm font-bold text-foreground capitalize">{health.connectionType}</p>
          </div>
          <div className="rounded-2xl border border-white/8 p-4" style={{ background: "rgba(255,255,255,0.02)" }}>
            <div className="flex items-center gap-2 mb-2"><Cpu className="w-4 h-4 text-muted-foreground/50" /><span className="text-xs font-semibold text-muted-foreground uppercase">CPU Cores</span></div>
            <p className="text-sm font-bold text-foreground">{health.hardwareConcurrency}</p>
          </div>
          <div className="rounded-2xl border border-white/8 p-4" style={{ background: "rgba(255,255,255,0.02)" }}>
            <div className="flex items-center gap-2 mb-2"><Database className="w-4 h-4 text-muted-foreground/50" /><span className="text-xs font-semibold text-muted-foreground uppercase">Device Memory</span></div>
            <p className="text-sm font-bold text-foreground">{health.deviceMemory ? `${health.deviceMemory} GB` : "N/A"}</p>
          </div>
          <div className="rounded-2xl border border-white/8 p-4" style={{ background: "rgba(255,255,255,0.02)" }}>
            <div className="flex items-center gap-2 mb-2"><Globe className="w-4 h-4 text-muted-foreground/50" /><span className="text-xs font-semibold text-muted-foreground uppercase">Language</span></div>
            <p className="text-sm font-bold text-foreground">{health.language}</p>
          </div>
          <div className="rounded-2xl border border-white/8 p-4" style={{ background: "rgba(255,255,255,0.02)" }}>
            <div className="flex items-center gap-2 mb-2"><Clock className="w-4 h-4 text-muted-foreground/50" /><span className="text-xs font-semibold text-muted-foreground uppercase">Timezone</span></div>
            <p className="text-sm font-bold text-foreground">{health.timezone}</p>
          </div>
          <div className="rounded-2xl border border-white/8 p-4" style={{ background: "rgba(255,255,255,0.02)" }}>
            <div className="flex items-center gap-2 mb-2"><Lock className="w-4 h-4 text-muted-foreground/50" /><span className="text-xs font-semibold text-muted-foreground uppercase">Cookies</span></div>
            <p className="text-sm font-bold text-foreground">{health.cookieEnabled ? "Enabled" : "Disabled"}</p>
          </div>
        </div>
      </div>

      {/* Memory Usage */}
      {health.memoryUsage && (
        <div>
          <SectionHeader icon={Gauge} title="Memory Usage" subtitle="JavaScript heap memory" />
          <div className="rounded-2xl border border-white/8 p-5" style={{ background: "rgba(255,255,255,0.02)" }}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold text-foreground">JS Heap</span>
              <span className="text-xs text-muted-foreground">{(health.memoryUsage / 1024 / 1024).toFixed(1)} MB</span>
            </div>
          </div>
        </div>
      )}

      {/* Analytics Summary */}
      <div>
        <SectionHeader icon={BarChart3} title="Analytics Summary" subtitle="Cumulative session data" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard icon={Play} label="Total Plays" value={analytics.totalPlays} color="primary" />
          <StatCard icon={Users} label="Total Sessions" value={analytics.totalSessions} color="blue" />
          <StatCard icon={Clock} label="Avg Session" value={`${Math.round(analytics.avgSessionDuration / 60000)}m`} color="purple" />
          <StatCard icon={Zap} label="Avg Tracks/Session" value={analytics.avgTracksPerSession.toFixed(1)} color="emerald" />
        </div>
      </div>

      {/* Storage Breakdown */}
      <div>
        <SectionHeader icon={Layers} title="Storage Breakdown" subtitle="Per-category localStorage usage" />
        <div className="rounded-2xl border border-white/8 overflow-hidden" style={{ background: "rgba(255,255,255,0.02)" }}>
          {analytics.storageBreakdown.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-6">No Vynyl data in localStorage</p>
          ) : (
            <>
              <div className="flex h-3 w-full">
                {analytics.storageBreakdown.map((item, i) => {
                  const pct = (item.bytes / Math.max(health.localStorageUsed, 1)) * 100;
                  const colors = ["bg-primary", "bg-blue-400", "bg-purple-400", "bg-emerald-400", "bg-amber-400", "bg-red-400", "bg-cyan-400", "bg-pink-400"];
                  return pct > 0 ? <div key={item.key} className={cn(colors[i % colors.length], "h-full transition-all duration-500")} style={{ width: `${pct}%` }} /> : null;
                })}
              </div>
              <div className="divide-y divide-white/5">
                {analytics.storageBreakdown.map((item, i) => {
                  const pct = (item.bytes / Math.max(health.localStorageUsed, 1)) * 100;
                  const colors = ["bg-primary", "bg-blue-400", "bg-purple-400", "bg-emerald-400", "bg-amber-400", "bg-red-400", "bg-cyan-400", "bg-pink-400"];
                  return (
                    <div key={item.key} className="flex items-center gap-3 px-4 py-2.5 hover:bg-white/3 transition-colors">
                      <div className={cn("w-2.5 h-2.5 rounded-full flex-shrink-0", colors[i % colors.length])} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground truncate">{item.label}</p>
                        <p className="text-[10px] text-muted-foreground/40 font-mono">{item.key}</p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-xs font-semibold text-foreground">{item.bytes >= 1024 ? `${(item.bytes / 1024).toFixed(1)} KB` : `${item.bytes} B`}</p>
                        <p className="text-[10px] text-muted-foreground/40">{item.entries} entries</p>
                      </div>
                      <span className="text-[10px] text-muted-foreground/40 w-12 text-right">{pct.toFixed(1)}%</span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div>
        <SectionHeader icon={Wrench} title="Quick Actions" subtitle="System maintenance tools" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button onClick={() => { clearAnalyticsData(); setAnalytics(getAnalytics()); }}
            className="flex items-center gap-3 p-4 rounded-2xl border border-white/8 bg-white/2 hover:bg-white/5 transition-colors text-left">
            <div className="w-10 h-10 rounded-xl bg-red-500/15 flex items-center justify-center flex-shrink-0"><Trash className="w-5 h-5 text-red-400" /></div>
            <div>
              <p className="text-sm font-semibold text-foreground">Clear Analytics</p>
              <p className="text-xs text-muted-foreground">Reset all play/search data</p>
            </div>
          </button>
          <button onClick={() => { const data = exportData(); const blob = new Blob([data], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `vynyl-admin-export-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(url); }}
            className="flex items-center gap-3 p-4 rounded-2xl border border-white/8 bg-white/2 hover:bg-white/5 transition-colors text-left">
            <div className="w-10 h-10 rounded-xl bg-blue-500/15 flex items-center justify-center flex-shrink-0"><Download className="w-5 h-5 text-blue-400" /></div>
            <div>
              <p className="text-sm font-semibold text-foreground">Export Data</p>
              <p className="text-xs text-muted-foreground">Download full JSON export</p>
            </div>
          </button>
          <button onClick={() => { localStorage.clear(); window.location.reload(); }}
            className="flex items-center gap-3 p-4 rounded-2xl border border-white/8 bg-white/2 hover:bg-white/5 transition-colors text-left">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center flex-shrink-0"><AlertTriangle className="w-5 h-5 text-amber-400" /></div>
            <div>
              <p className="text-sm font-semibold text-foreground">Nuclear Reset</p>
              <p className="text-xs text-muted-foreground">Clear ALL localStorage</p>
            </div>
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Features Tab ────────────────────────────────────────────────────────────
function FeaturesTab() {
  const [flags, setFlagsState] = useState(() => getFeatureFlags());
  const [filter, setFilter] = useState<"all" | "player" | "ui" | "social" | "admin" | "experimental">("all");

  const refresh = () => setFlagsState(getFeatureFlags());

  const toggle = (id: string) => {
    toggleFeatureFlag(id);
    refresh();
  };

  const filtered = flags.filter((f) => filter === "all" || f.category === filter);

  const enabledCount = flags.filter((f) => f.enabled).length;

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard icon={Flag} label="Total Features" value={flags.length} color="primary" />
        <StatCard icon={Check} label="Enabled" value={`${enabledCount}/${flags.length}`} color="emerald" />
      </div>

      {/* Category Filter */}
      <div className="flex gap-1 bg-secondary/40 rounded-xl p-1 flex-wrap">
        {(["all", "player", "ui", "social", "admin", "experimental"] as const).map((cat) => (
          <button key={cat} onClick={() => setFilter(cat)}
            className={cn("px-3 py-1.5 rounded-lg text-xs font-semibold transition-all capitalize",
              filter === cat ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-white/5")}>
            {cat}
          </button>
        ))}
      </div>

      {/* Feature Flags */}
      <div className="space-y-2">
        {filtered.map((flag, i) => (
          <motion.div key={flag.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.02 }}
            className="flex items-center gap-4 p-4 rounded-2xl border border-white/8 hover:bg-white/3 transition-colors"
            style={{ background: flag.enabled ? "rgba(255,255,255,0.03)" : "transparent" }}>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-foreground">{flag.name}</p>
                <Badge variant={flag.category === "experimental" ? "warning" : flag.category === "admin" ? "danger" : "default"}>{flag.category}</Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">{flag.description}</p>
            </div>
            <button onClick={() => toggle(flag.id)}
              className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                flag.enabled ? "bg-emerald-500/15 text-emerald-400" : "bg-white/5 text-muted-foreground hover:bg-white/10")}>
              {flag.enabled ? <><ToggleRight className="w-4 h-4" /> ON</> : <><ToggleLeft className="w-4 h-4" /> OFF</>}
            </button>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}

// ─── Announcements Tab ───────────────────────────────────────────────────────
function AnnouncementsTab() {
  const [items, setItemsState] = useState(() => getAnnouncements());
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: "", message: "", type: "info" as Announcement["type"], active: true, expiresIn: "7" });

  const refresh = () => setItemsState(getAnnouncements());

  const handleCreate = () => {
    if (!form.title.trim() || !form.message.trim()) return;
    createAnnouncement({
      title: form.title.trim(),
      message: form.message.trim(),
      type: form.type,
      active: form.active,
      expiresAt: Date.now() + parseInt(form.expiresIn) * 86400000,
    });
    setForm({ title: "", message: "", type: "info", active: true, expiresIn: "7" });
    setShowCreate(false);
    refresh();
  };

  const handleToggle = (id: string) => {
    toggleAnnouncement(id);
    refresh();
  };

  const handleDelete = (id: string) => {
    if (!confirm("Delete this announcement?")) return;
    deleteAnnouncement(id);
    refresh();
  };

  const typeColors = { info: "blue", warning: "amber", success: "emerald", maintenance: "red" } as const;

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Create Button */}
      <button onClick={() => setShowCreate(s => !s)}
        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary/15 text-primary border border-primary/25 hover:bg-primary/25 transition-colors text-sm font-semibold w-full justify-between">
        <div className="flex items-center gap-2"><Megaphone className="w-4 h-4" /> {showCreate ? "Close" : "New Announcement"}</div>
        {showCreate ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>

      {/* Create Form */}
      <AnimatePresence>
        {showCreate && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden rounded-2xl border border-white/8" style={{ background: "rgba(255,255,255,0.03)" }}>
            <div className="p-4 space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Title</label>
                <input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-foreground placeholder-muted-foreground/50 focus:outline-none focus:border-primary/60" placeholder="Announcement title" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Message</label>
                <textarea value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-foreground placeholder-muted-foreground/50 focus:outline-none focus:border-primary/60 h-24 resize-none" placeholder="Announcement message" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Type</label>
                  <select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as Announcement["type"] }))}
                    className="w-full bg-[#1a1a1a] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary/60">
                    <option value="info">Info</option>
                    <option value="warning">Warning</option>
                    <option value="success">Success</option>
                    <option value="maintenance">Maintenance</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Expires In</label>
                  <select value={form.expiresIn} onChange={(e) => setForm((f) => ({ ...f, expiresIn: e.target.value }))}
                    className="w-full bg-[#1a1a1a] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary/60">
                    <option value="1">1 day</option>
                    <option value="3">3 days</option>
                    <option value="7">7 days</option>
                    <option value="30">30 days</option>
                    <option value="999999">Never</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Active</label>
                  <button onClick={() => setForm((f) => ({ ...f, active: !f.active }))}
                    className={cn("w-full py-2.5 rounded-xl border text-sm font-semibold transition-all",
                      form.active ? "bg-emerald-500/15 border-emerald-500/25 text-emerald-400" : "bg-white/5 border-white/10 text-muted-foreground")}>
                    {form.active ? "Active" : "Draft"}
                  </button>
                </div>
              </div>
              <button onClick={handleCreate} disabled={!form.title.trim() || !form.message.trim()}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-colors disabled:opacity-50">
                <Send className="w-4 h-4" /> Publish Announcement
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Announcements List */}
      <div className="space-y-2">
        {items.length === 0 && <EmptyState icon={Megaphone} title="No announcements" description="Create your first announcement above" />}
        {items.map((item, i) => (
          <motion.div key={item.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.02 }}
            className="rounded-2xl border border-white/8 p-4 hover:bg-white/3 transition-colors"
            style={{ background: item.active ? "rgba(255,255,255,0.03)" : "transparent" }}>
            <div className="flex items-start gap-3">
              <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0",
                item.type === "info" && "bg-blue-500/15",
                item.type === "warning" && "bg-amber-500/15",
                item.type === "success" && "bg-emerald-500/15",
                item.type === "maintenance" && "bg-red-500/15",
              )}>
                {item.type === "info" && <Info className="w-4 h-4 text-blue-400" />}
                {item.type === "warning" && <AlertTriangle className="w-4 h-4 text-amber-400" />}
                {item.type === "success" && <Check className="w-4 h-4 text-emerald-400" />}
                {item.type === "maintenance" && <Wrench className="w-4 h-4 text-red-400" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-foreground">{item.title}</p>
                  <Badge variant={typeColors[item.type] as any}>{item.type}</Badge>
                  {!item.active && <Badge variant="default">Draft</Badge>}
                </div>
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{item.message}</p>
                <p className="text-[10px] text-muted-foreground/40 mt-2">
                  Created {new Date(item.createdAt).toLocaleDateString()} · Expires {new Date(item.expiresAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button onClick={() => handleToggle(item.id)}
                  className={cn("p-1.5 rounded-lg transition-all",
                    item.active ? "text-emerald-400 hover:bg-emerald-500/15" : "text-muted-foreground hover:bg-white/5")}>
                  {item.active ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                </button>
                <button onClick={() => handleDelete(item.id)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/15 transition-all">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}

// ─── Reports Tab ─────────────────────────────────────────────────────────────
function ReportsTab() {
  const [reports, setReportsState] = useState(() => getReports());
  const [filter, setFilter] = useState<"all" | "pending" | "reviewed" | "resolved" | "dismissed">("all");
  const [selectedReport, setSelectedReport] = useState<ContentReport | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ contentType: "track" as ContentReport["contentType"], contentName: "", reason: "" });

  const refresh = () => setReportsState(getReports());

  const filtered = reports.filter((r) => filter === "all" || r.status === filter);

  const handleCreate = () => {
    if (!createForm.contentName.trim() || !createForm.reason.trim()) return;
    createReport({
      contentType: createForm.contentType,
      contentId: `manual_${Date.now()}`,
      contentName: createForm.contentName.trim(),
      reason: createForm.reason.trim(),
      reportedBy: "Admin",
    });
    setCreateForm({ contentType: "track", contentName: "", reason: "" });
    setShowCreate(false);
    refresh();
  };

  const handleUpdate = (id: string, status: ContentReport["status"], note?: string) => {
    updateReport(id, status, note);
    refresh();
    setSelectedReport(null);
  };

  const handleDelete = (id: string) => {
    if (!confirm("Delete this report?")) return;
    deleteReport(id);
    refresh();
    setSelectedReport(null);
  };

  const statusColors = { pending: "warning", reviewed: "info", resolved: "success", dismissed: "default" } as const;
  const typeIcons = { track: Music2, artist: Mic2, playlist: ListMusic, user: Users };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={AlertTriangle} label="Total Reports" value={reports.length} color="primary" />
        <StatCard icon={Clock} label="Pending" value={reports.filter((r) => r.status === "pending").length} color="amber" />
        <StatCard icon={Check} label="Resolved" value={reports.filter((r) => r.status === "resolved").length} color="emerald" />
        <StatCard icon={Ban} label="Dismissed" value={reports.filter((r) => r.status === "dismissed").length} color="blue" />
      </div>

      {/* Create Report */}
      <button onClick={() => setShowCreate(s => !s)}
        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary/15 text-primary border border-primary/25 hover:bg-primary/25 transition-colors text-sm font-semibold w-full justify-between">
        <div className="flex items-center gap-2"><Plus className="w-4 h-4" /> {showCreate ? "Close" : "File New Report"}</div>
        {showCreate ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>
      <AnimatePresence>
        {showCreate && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden rounded-2xl border border-white/8" style={{ background: "rgba(255,255,255,0.03)" }}>
            <div className="p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Content Type</label>
                  <select value={createForm.contentType} onChange={(e) => setCreateForm((f) => ({ ...f, contentType: e.target.value as ContentReport["contentType"] }))}
                    className="w-full bg-[#1a1a1a] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary/60">
                    <option value="track">Track</option>
                    <option value="artist">Artist</option>
                    <option value="playlist">Playlist</option>
                    <option value="user">User</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Content Name</label>
                  <input value={createForm.contentName} onChange={(e) => setCreateForm((f) => ({ ...f, contentName: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-foreground placeholder-muted-foreground/50 focus:outline-none focus:border-primary/60"
                    placeholder="Name of the reported content" />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Reason</label>
                <textarea value={createForm.reason} onChange={(e) => setCreateForm((f) => ({ ...f, reason: e.target.value }))}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-foreground placeholder-muted-foreground/50 focus:outline-none focus:border-primary/60 h-20 resize-none"
                  placeholder="Why is this being reported?" />
              </div>
              <button onClick={handleCreate} disabled={!createForm.contentName.trim() || !createForm.reason.trim()}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-colors disabled:opacity-50">
                <Send className="w-4 h-4" /> Submit Report
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filter */}
      <div className="flex gap-1 bg-secondary/40 rounded-xl p-1 flex-wrap">
        {(["all", "pending", "reviewed", "resolved", "dismissed"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={cn("px-3 py-1.5 rounded-lg text-xs font-semibold transition-all capitalize",
              filter === f ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-white/5")}>
            {f}
          </button>
        ))}
      </div>

      {/* Reports List */}
      <div className="space-y-2">
        {filtered.length === 0 && <EmptyState icon={AlertTriangle} title="No reports" description={filter === "all" ? "No reports yet" : `No ${filter} reports`} />}
        {filtered.map((report, i) => {
          const TypeIcon = typeIcons[report.contentType] || FileText;
          return (
            <motion.div key={report.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.02 }}
              className="rounded-2xl border border-white/8 p-4 hover:bg-white/3 transition-colors cursor-pointer"
              onClick={() => setSelectedReport(selectedReport?.id === report.id ? null : report)}>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-500/15 flex items-center justify-center flex-shrink-0">
                  <TypeIcon className="w-4 h-4 text-amber-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">{report.contentName}</p>
                    <Badge variant={statusColors[report.status] as any}>{report.status}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">Reason: {report.reason}</p>
                  <p className="text-[10px] text-muted-foreground/40 mt-1">Reported by {report.reportedBy} · {new Date(report.reportedAt).toLocaleDateString()}</p>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Report Detail Panel */}
      <AnimatePresence>
        {selectedReport && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden rounded-2xl border border-white/10" style={{ background: "rgba(255,255,255,0.03)" }}>
            <div className="p-5 space-y-4">
              <h4 className="text-lg font-bold text-foreground">{selectedReport.contentName}</h4>
              <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                <div>Type: <span className="text-foreground capitalize">{selectedReport.contentType}</span></div>
                <div>Status: <span className="text-foreground capitalize">{selectedReport.status}</span></div>
                <div>Reported by: <span className="text-foreground">{selectedReport.reportedBy}</span></div>
                <div>Date: <span className="text-foreground">{new Date(selectedReport.reportedAt).toLocaleDateString()}</span></div>
              </div>
              <div className="rounded-xl bg-white/5 p-3">
                <p className="text-xs font-semibold text-muted-foreground mb-1">Reason</p>
                <p className="text-sm text-foreground">{selectedReport.reason}</p>
              </div>
              {selectedReport.adminNote && (
                <div className="rounded-xl bg-blue-500/5 border border-blue-500/15 p-3">
                  <p className="text-xs font-semibold text-blue-400 mb-1">Admin Note</p>
                  <p className="text-sm text-foreground">{selectedReport.adminNote}</p>
                </div>
              )}
              <div className="flex gap-2 flex-wrap">
                {selectedReport.status === "pending" && (
                  <>
                    <button onClick={() => handleUpdate(selectedReport.id, "reviewed")}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-500/15 text-blue-400 border border-blue-500/25 hover:bg-blue-500/25 text-xs font-semibold transition-all">
                      <Eye className="w-3.5 h-3.5" /> Mark Reviewed
                    </button>
                    <button onClick={() => handleUpdate(selectedReport.id, "resolved", "Content addressed")}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 hover:bg-emerald-500/25 text-xs font-semibold transition-all">
                      <Check className="w-3.5 h-3.5" /> Resolve
                    </button>
                    <button onClick={() => handleUpdate(selectedReport.id, "dismissed", "No action needed")}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 text-muted-foreground border border-white/10 hover:bg-white/10 text-xs font-semibold transition-all">
                      <Ban className="w-3.5 h-3.5" /> Dismiss
                    </button>
                  </>
                )}
                <button onClick={() => handleDelete(selectedReport.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/15 text-red-400 border border-red-500/25 hover:bg-red-500/25 text-xs font-semibold transition-all ml-auto">
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ─── Search Analytics Tab ────────────────────────────────────────────────────
function SearchAnalyticsTab() {
  const analytics = getAnalytics();
  const searches: { query: string; ts: number; resultCount: number }[] = safeGet("vynyl_analytics_searches", []);

  // Aggregate search queries
  const queryCounts = new Map<string, { query: string; count: number; lastSearched: number }>();
  for (const s of searches) {
    const existing = queryCounts.get(s.query.toLowerCase());
    if (existing) {
      existing.count += 1;
      if (s.ts > existing.lastSearched) existing.lastSearched = s.ts;
    } else {
      queryCounts.set(s.query.toLowerCase(), { query: s.query, count: 1, lastSearched: s.ts });
    }
  }
  const topQueries = [...queryCounts.values()].sort((a, b) => b.count - a.count).slice(0, 20);

  // Zero-result searches
  const zeroResultSearches = searches.filter((s) => s.resultCount === 0);
  const zeroResultCount = zeroResultSearches.length;

  // Searches per day
  const searchesByDay: Record<string, number> = {};
  const now = Date.now();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now - i * 86400000);
    const key = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    searchesByDay[key] = 0;
  }
  for (const s of searches) {
    if (now - s.ts < 7 * 86400000) {
      const d = new Date(s.ts);
      const key = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
      searchesByDay[key] = (searchesByDay[key] || 0) + 1;
    }
  }

  const maxSearchesInDay = Math.max(...Object.values(searchesByDay), 1);

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={Search} label="Total Searches" value={analytics.totalSearches} color="primary" />
        <StatCard icon={Hash} label="Unique Queries" value={queryCounts.size} color="blue" />
        <StatCard icon={AlertCircle} label="Zero Results" value={zeroResultCount} color="red" />
        <StatCard icon={TrendingUp} label="Avg Results/Query" value={searches.length > 0 ? (searches.reduce((sum, s) => sum + s.resultCount, 0) / searches.length).toFixed(1) : "0"} color="emerald" />
      </div>

      {/* Searches by Day */}
      <div>
        <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Searches — Last 7 Days</h3>
        <div className="rounded-2xl border border-white/8 p-4" style={{ background: "rgba(255,255,255,0.02)" }}>
          <div className="flex items-end gap-2 h-28">
            {Object.entries(searchesByDay).map(([day, count]) => (
              <div key={day} className="flex-1 flex flex-col items-center gap-1">
                <span className="text-[10px] font-bold text-muted-foreground/60">{count}</span>
                <div className="w-full rounded-t-md bg-blue-500/60 transition-all duration-500"
                  style={{ height: `${Math.max((count / maxSearchesInDay) * 100, 4)}%`, opacity: count > 0 ? 1 : 0.2 }} />
                <span className="text-[9px] text-muted-foreground/40 font-medium truncate w-full text-center">{day.split(",")[0]}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Search Queries */}
      <div>
        <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Top Search Queries</h3>
        {topQueries.length === 0 ? (
          <EmptyState icon={Search} title="No search data" description="Search queries will appear here once users start searching" />
        ) : (
          <div className="rounded-2xl border border-white/8 overflow-hidden" style={{ background: "rgba(255,255,255,0.02)" }}>
            {topQueries.map((q, i) => (
              <div key={q.query} className="flex items-center gap-3 p-3 border-b border-white/5 last:border-0 hover:bg-white/3 transition-colors">
                <span className="text-xs text-muted-foreground/40 w-5 text-right font-mono flex-shrink-0">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">{q.query}</p>
                  <p className="text-[10px] text-muted-foreground/40">Last searched {new Date(q.lastSearched).toLocaleDateString()}</p>
                </div>
                <span className="text-xs font-bold text-primary/80 bg-primary/10 px-2 py-0.5 rounded-full">{q.count}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Zero Result Searches */}
      {zeroResultSearches.length > 0 && (
        <div>
          <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Zero Result Searches</h3>
          <div className="rounded-2xl border border-red-500/15 bg-red-500/5 p-4">
            <p className="text-xs text-red-400 mb-3">These searches returned no results — consider adding content for these topics</p>
            <div className="flex flex-wrap gap-2">
              {[...new Set(zeroResultSearches.map((s) => s.query))].slice(0, 15).map((q) => (
                <span key={q} className="px-2.5 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-xs font-medium text-red-300">{q}</span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Recent Searches */}
      {searches.length > 0 && (
        <div>
          <h3 className="text-xs font-bold text-muted-foreground/50 uppercase tracking-[0.18em] mb-4">Recent Searches</h3>
          <div className="space-y-1 rounded-2xl border border-white/8 overflow-hidden" style={{ background: "rgba(255,255,255,0.02)" }}>
            {searches.slice(0, 15).map((s, i) => (
              <div key={`${s.query}-${s.ts}-${i}`} className="flex items-center gap-3 p-3 hover:bg-white/3 transition-colors border-b border-white/5 last:border-0">
                <Search className="w-3.5 h-3.5 text-muted-foreground/30 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-foreground truncate">{s.query}</p>
                </div>
                <span className="text-[10px] text-muted-foreground/30 font-mono">{new Date(s.ts).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}</span>
                {s.resultCount === 0 && <Badge variant="danger">0 results</Badge>}
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ─── Settings Tab ────────────────────────────────────────────────────────────
function SettingsTab() {
  const [appVersion] = useState("1.5.3");
  const [developerName] = useState("SIDHUxGOD");

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* App Info */}
      <div>
        <SectionHeader icon={Info} title="Application" subtitle="Vynyl version and build information" />
        <div className="rounded-2xl border border-white/8 p-5 space-y-3" style={{ background: "rgba(255,255,255,0.02)" }}>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: "linear-gradient(135deg, hsl(35 92% 52%) 0%, hsl(20 90% 45%) 100%)" }}>
              <svg className="w-7 h-7 text-white" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" opacity="0.3" /><circle cx="12" cy="12" r="4" /></svg>
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-foreground">Vynyl</h3>
              <p className="text-sm text-muted-foreground">Version {appVersion}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-white/5 p-3"><span className="text-muted-foreground">Developer</span><p className="font-semibold text-foreground mt-0.5">{developerName}</p></div>
            <div className="rounded-xl bg-white/5 p-3"><span className="text-muted-foreground">Build</span><p className="font-semibold text-foreground mt-0.5">Production</p></div>
            <div className="rounded-xl bg-white/5 p-3"><span className="text-muted-foreground">Framework</span><p className="font-semibold text-foreground mt-0.5">React + Vite</p></div>
            <div className="rounded-xl bg-white/5 p-3"><span className="text-muted-foreground">API</span><p className="font-semibold text-foreground mt-0.5">YT Music</p></div>
          </div>
        </div>
      </div>

      {/* Admin Panel Info */}
      <div>
        <SectionHeader icon={ShieldCheck} title="Admin Panel" subtitle="Security and access information" />
        <div className="rounded-2xl border border-white/8 p-5 space-y-3" style={{ background: "rgba(255,255,255,0.02)" }}>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-white/5 p-3"><span className="text-muted-foreground">Access Method</span><p className="font-semibold text-foreground mt-0.5">5-tap on version in About tab</p></div>
            <div className="rounded-xl bg-white/5 p-3"><span className="text-muted-foreground">Session Duration</span><p className="font-semibold text-foreground mt-0.5">7 days</p></div>
            <div className="rounded-xl bg-white/5 p-3"><span className="text-muted-foreground">Password</span><p className="font-semibold text-foreground mt-0.5">••••••••</p></div>
            <div className="rounded-xl bg-white/5 p-3"><span className="text-muted-foreground">Storage</span><p className="font-semibold text-foreground mt-0.5">localStorage</p></div>
          </div>
        </div>
      </div>

      {/* Data Management */}
      <div>
        <SectionHeader icon={Database} title="Data Management" subtitle="Control application data" />
        <div className="space-y-2">
          <button onClick={() => { const data = exportData(); const blob = new Blob([data], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `vynyl-export-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(url); }}
            className="flex items-center gap-3 p-4 rounded-2xl border border-white/8 bg-white/2 hover:bg-white/5 transition-colors w-full text-left">
            <div className="w-10 h-10 rounded-xl bg-blue-500/15 flex items-center justify-center"><Download className="w-5 h-5 text-blue-400" /></div>
            <div><p className="text-sm font-semibold text-foreground">Export All Data</p><p className="text-xs text-muted-foreground">Download complete JSON backup</p></div>
          </button>
          <button onClick={() => { clearAnalyticsData(); window.location.reload(); }}
            className="flex items-center gap-3 p-4 rounded-2xl border border-white/8 bg-white/2 hover:bg-white/5 transition-colors w-full text-left">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center"><AlertTriangle className="w-5 h-5 text-amber-400" /></div>
            <div><p className="text-sm font-semibold text-foreground">Reset Analytics</p><p className="text-xs text-muted-foreground">Clear all play and search data</p></div>
          </button>
          <button onClick={() => { if (!confirm("This will delete ALL data. Are you sure?")) return; localStorage.clear(); window.location.reload(); }}
            className="flex items-center gap-3 p-4 rounded-2xl border border-red-500/15 bg-red-500/5 hover:bg-red-500/10 transition-colors w-full text-left">
            <div className="w-10 h-10 rounded-xl bg-red-500/15 flex items-center justify-center"><Trash className="w-5 h-5 text-red-400" /></div>
            <div><p className="text-sm font-semibold text-red-400">Factory Reset</p><p className="text-xs text-red-400/60">Delete ALL localStorage data permanently</p></div>
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Error Log Tab ───────────────────────────────────────────────────────────
function ErrorLogTab() {
  const [errors, setErrorsState] = useState(() => getErrors());
  const [filter, setFilter] = useState<"all" | "error" | "warning" | "info" | "resolved">("all");

  const refresh = () => setErrorsState(getErrors());

  const filtered = errors.filter((e) => {
    if (filter === "all") return true;
    if (filter === "resolved") return e.resolved;
    return e.severity === filter && !e.resolved;
  });

  const handleResolve = (id: string) => { resolveError(id); refresh(); };
  const handleDelete = (id: string) => { deleteError(id); refresh(); };
  const handleClearAll = () => { if (!confirm("Clear all errors?")) return; clearErrors(); refresh(); };

  const unresolvedCount = errors.filter((e) => !e.resolved).length;
  const errorCount = errors.filter((e) => e.severity === "error" && !e.resolved).length;
  const warningCount = errors.filter((e) => e.severity === "warning" && !e.resolved).length;

  const severityColors = { error: "danger", warning: "warning", info: "info" } as const;
  const typeIcons: Record<string, React.ElementType> = { error: AlertCircle, warning: AlertTriangle, info: Info };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={Bug} label="Total Errors" value={errors.length} color="primary" />
        <StatCard icon={AlertCircle} label="Unresolved" value={unresolvedCount} color="red" />
        <StatCard icon={AlertCircle} label="Errors" value={errorCount} color="red" />
        <StatCard icon={AlertTriangle} label="Warnings" value={warningCount} color="amber" />
      </div>

      {/* Filter + Actions */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex gap-1 bg-secondary/40 rounded-xl p-1">
          {(["all", "error", "warning", "info", "resolved"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={cn("px-3 py-1.5 rounded-lg text-xs font-semibold transition-all capitalize",
                filter === f ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-white/5")}>
              {f}
            </button>
          ))}
        </div>
        <button onClick={handleClearAll}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/15 text-red-400 border border-red-500/25 hover:bg-red-500/25 text-xs font-semibold transition-all ml-auto">
          <Trash className="w-3.5 h-3.5" /> Clear All
        </button>
      </div>

      {/* Errors List */}
      <div className="space-y-2">
        {filtered.length === 0 && <EmptyState icon={Bug} title="No errors" description={filter === "all" ? "No errors logged yet" : `No ${filter} entries`} />}
        {filtered.map((err, i) => {
          const SeverityIcon = typeIcons[err.severity] || AlertCircle;
          return (
            <motion.div key={err.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.02 }}
              className={cn("rounded-2xl border border-white/8 p-4 hover:bg-white/3 transition-colors",
                err.resolved && "opacity-50")}>
              <div className="flex items-start gap-3">
                <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0",
                  err.severity === "error" && "bg-red-500/15",
                  err.severity === "warning" && "bg-amber-500/15",
                  err.severity === "info" && "bg-blue-500/15",
                )}>
                  <SeverityIcon className={cn("w-4 h-4",
                    err.severity === "error" && "text-red-400",
                    err.severity === "warning" && "text-amber-400",
                    err.severity === "info" && "text-blue-400",
                  )} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-foreground truncate">{err.message}</p>
                    <Badge variant={severityColors[err.severity]}>{err.severity}</Badge>
                    {err.resolved && <Badge variant="success">Resolved</Badge>}
                  </div>
                  {err.component && <p className="text-xs text-muted-foreground mt-0.5">Component: {err.component}</p>}
                  {err.stack && <p className="text-[10px] text-muted-foreground/40 mt-1 font-mono line-clamp-2">{err.stack}</p>}
                  <p className="text-[10px] text-muted-foreground/40 mt-1">{new Date(err.ts).toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {!err.resolved && (
                    <button onClick={() => handleResolve(err.id)}
                      className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/15 transition-all" title="Mark Resolved">
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                  <button onClick={() => handleDelete(err.id)}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/15 transition-all" title="Delete">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}

// ─── Activity Feed Tab ───────────────────────────────────────────────────────
function ActivityFeedTab() {
  const [events, setEventsState] = useState(() => getActivityFeed(100));
  const [filter, setFilter] = useState<string>("all");

  const refresh = () => setEventsState(getActivityFeed(100));

  useEffect(() => {
    const timer = setInterval(refresh, 3000);
    return () => clearInterval(timer);
  }, []);

  const filtered = filter === "all" ? events : events.filter((e) => e.type === filter);

  const typeColors: Record<string, string> = {
    play: "primary", search: "blue", session_start: "emerald", session_end: "amber",
    ban: "danger", unban: "success", report: "warning", feature_toggle: "info",
    announcement: "info", error: "danger",
  };

  const typeIcons: Record<string, React.ElementType> = {
    play: Play, search: Search, session_start: Zap, session_end: Clock,
    ban: Ban, unban: UserCheck, report: AlertTriangle, feature_toggle: Flag,
    announcement: Megaphone, error: Bug,
  };

  const typeLabels: Record<string, string> = {
    play: "Play", search: "Search", session_start: "Session Start", session_end: "Session End",
    ban: "Ban", unban: "Unban", report: "Report", feature_toggle: "Feature Toggle",
    announcement: "Announcement", error: "Error",
  };

  const uniqueTypes = [...new Set(events.map((e) => e.type))];

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={Activity} label="Total Events" value={events.length} color="primary" />
        <StatCard icon={Play} label="Plays" value={events.filter((e) => e.type === "play").length} color="blue" />
        <StatCard icon={Search} label="Searches" value={events.filter((e) => e.type === "search").length} color="emerald" />
        <StatCard icon={Bug} label="Errors" value={events.filter((e) => e.type === "error").length} color="red" />
      </div>

      {/* Filter */}
      <div className="flex gap-1 bg-secondary/40 rounded-xl p-1 flex-wrap">
        <button onClick={() => setFilter("all")}
          className={cn("px-3 py-1.5 rounded-lg text-xs font-semibold transition-all",
            filter === "all" ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-white/5")}>
          All
        </button>
        {uniqueTypes.map((type) => (
          <button key={type} onClick={() => setFilter(type)}
            className={cn("px-3 py-1.5 rounded-lg text-xs font-semibold transition-all capitalize",
              filter === type ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-white/5")}>
            {typeLabels[type] || type}
          </button>
        ))}
      </div>

      {/* Live indicator */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        Live — updates every 3 seconds
        <button onClick={refresh} className="ml-auto text-muted-foreground hover:text-foreground transition-colors">
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Activity Timeline */}
      <div className="space-y-1">
        {filtered.length === 0 && <EmptyState icon={Activity} title="No activity" description="Events will appear here in real-time" />}
        {filtered.map((event, i) => {
          const EventIcon = typeIcons[event.type] || Activity;
          const color = typeColors[event.type] || "primary";
          return (
            <motion.div key={event.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.01 }}
              className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/3 transition-colors">
              <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0",
                color === "primary" && "bg-primary/15",
                color === "blue" && "bg-blue-500/15",
                color === "emerald" && "bg-emerald-500/15",
                color === "amber" && "bg-amber-500/15",
                color === "red" && "bg-red-500/15",
                color === "success" && "bg-emerald-500/15",
                color === "warning" && "bg-amber-500/15",
                color === "info" && "bg-blue-500/15",
                color === "danger" && "bg-red-500/15",
              )}>
                <EventIcon className={cn("w-4 h-4",
                  color === "primary" && "text-primary",
                  (color === "blue" || color === "info") && "text-blue-400",
                  (color === "emerald" || color === "success") && "text-emerald-400",
                  (color === "amber" || color === "warning") && "text-amber-400",
                  (color === "red" || color === "danger") && "text-red-400",
                )} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-foreground truncate">{event.message}</p>
                {event.meta && <p className="text-[10px] text-muted-foreground/40 mt-0.5">{event.meta}</p>}
              </div>
              <span className="text-[10px] text-muted-foreground/30 font-mono flex-shrink-0">
                {new Date(event.ts).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
              </span>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}

// ─── Main Admin Component ────────────────────────────────────────────────────
export default function Admin() {
  const [authed, setAuthedState] = useState(() => isAuthed());
  const [tab, setTab] = useState<Tab>("dashboard");

  if (!authed) {
    return <PasswordGate onAuth={() => setAuthedState(true)} />;
  }

  const tabs: { id: Tab; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: "dashboard", label: "Dashboard", icon: BarChart3 },
    { id: "activity", label: "Activity", icon: Activity },
    { id: "users", label: "Users", icon: Users },
    { id: "reports", label: "Reports", icon: AlertTriangle, badge: getReports().filter((r) => r.status === "pending").length || undefined },
    { id: "errors", label: "Errors", icon: Bug, badge: getErrors().filter((e) => !e.resolved).length || undefined },
    { id: "searches", label: "Searches", icon: Search },
    { id: "features", label: "Features", icon: Flag },
    { id: "announcements", label: "Alerts", icon: Megaphone },
    { id: "system", label: "System", icon: Gauge },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="space-y-8 pb-4 max-w-5xl mx-auto">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Admin Panel</h1>
          <p className="text-sm text-muted-foreground mt-1">Monitor users, manage features, and track analytics</p>
        </div>
        <button onClick={() => { setAuthed(false); setAuthedState(false); }}
          className="flex items-center gap-2 px-3 py-2 rounded-xl border border-white/10 text-muted-foreground hover:text-foreground hover:bg-white/5 transition-all text-sm">
          <LogOut className="w-4 h-4" /> Lock
        </button>
      </motion.div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-1 bg-secondary/40 rounded-2xl p-1 border border-white/5 w-fit flex-wrap">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={cn("flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200",
              tab === t.id ? "bg-primary/15 text-primary shadow-sm" : "text-muted-foreground hover:text-foreground hover:bg-white/5")}>
            <t.icon className="w-4 h-4" />
            {t.label}
            {t.badge !== undefined && (
              <span className="px-1.5 py-0.5 rounded-md text-xs font-bold bg-red-500/20 text-red-400">{t.badge}</span>
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        {tab === "dashboard" && <motion.div key="dashboard" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}><DashboardTab /></motion.div>}
        {tab === "activity" && <motion.div key="activity" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}><ActivityFeedTab /></motion.div>}
        {tab === "users" && <motion.div key="users" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}><UsersTab /></motion.div>}
        {tab === "reports" && <motion.div key="reports" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}><ReportsTab /></motion.div>}
        {tab === "errors" && <motion.div key="errors" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}><ErrorLogTab /></motion.div>}
        {tab === "searches" && <motion.div key="searches" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}><SearchAnalyticsTab /></motion.div>}
        {tab === "features" && <motion.div key="features" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}><FeaturesTab /></motion.div>}
        {tab === "announcements" && <motion.div key="announcements" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}><AnnouncementsTab /></motion.div>}
        {tab === "system" && <motion.div key="system" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}><SystemTab /></motion.div>}
        {tab === "settings" && <motion.div key="settings" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}><SettingsTab /></motion.div>}
      </AnimatePresence>
    </div>
  );
}
