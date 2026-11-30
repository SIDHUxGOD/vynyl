import { Link, useLocation } from "wouter";
import { Disc3, Heart, Home, Library, Search, Music2, Mic2, ListMusic, ChevronLeft, User, Settings2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { lazy, Suspense, useEffect, useRef } from "react";
import { usePlayer } from "@/lib/player-context";

import { generateGradient } from "@/lib/format";
import { motion, AnimatePresence } from "framer-motion";

const MiniPlayer = lazy(() => import("./mini-player").then(m => ({ default: m.MiniPlayer })));
const FullscreenPlayer = lazy(() => import("./fullscreen-player").then(m => ({ default: m.FullscreenPlayer })));
const QueuePanel = lazy(() => import("./queue-panel").then(m => ({ default: m.QueuePanel })));

function pageTitleFromPath(path: string): string {
  if (path === "/") return "Discover";
  if (path === "/search") return "Search";
  if (path === "/library") return "Library";
  if (path.startsWith("/tracks/")) return "";
  if (path === "/tracks") return "Tracks";
  if (path.startsWith("/artists/")) return "";
  if (path === "/artists") return "Artists";
  if (path.startsWith("/albums/")) return "";
  if (path === "/albums") return "Albums";
  if (path.startsWith("/playlists/")) return "";
  if (path === "/playlists") return "Playlists";
  if (path === "/profile") return "Profile";
  if (path === "/admin") return "Admin";
  return "vynyl";
}

function EqualizerBars({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-end gap-[2px]", className)}>
      <div className="w-[3px] rounded-full bg-primary animate-bar-1" style={{ height: 10 }} />
      <div className="w-[3px] rounded-full bg-primary animate-bar-2" style={{ height: 14 }} />
      <div className="w-[3px] rounded-full bg-primary animate-bar-3" style={{ height: 8 }} />
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { currentTrack, isPlaying } = usePlayer();
  const isRoot = location === "/";

  const [, navigate] = useLocation();
  // Double-tap Discover to refresh: first tap within 700ms of last tap = refresh
  const discoverTapCount = useRef(0);
  const discoverTapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleDiscoverTap = () => {
    if (location !== "/") return;
    discoverTapCount.current += 1;
    if (discoverTapTimer.current) clearTimeout(discoverTapTimer.current);
    discoverTapTimer.current = setTimeout(() => { discoverTapCount.current = 0; }, 700);
    if (discoverTapCount.current >= 2) {
      discoverTapCount.current = 0;
      window.dispatchEvent(new CustomEvent("vynyl:refresh-discover"));
    }
  };

  // Reset scroll position on every route change
  useEffect(() => {
    const el = document.getElementById("main-scroll-container");
    if (el) el.scrollTop = 0;
  }, [location]);

  const navItems = [
    { href: "/", label: "Discover", icon: Home },
    { href: "/search", label: "Search", icon: Search },
    { href: "/library", label: "Library", icon: Library },
    { href: "/profile", label: "Profile", icon: User },
  ];

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-background text-foreground selection:bg-primary selection:text-primary-foreground">

      {/* ── SIDEBAR (desktop) ─────────────────────────────────── */}
      <aside className="w-60 border-r border-border/40 flex-shrink-0 flex-col hidden md:flex relative overflow-hidden bg-sidebar">
        {/* Subtle amber glow at top */}
        <div className="absolute top-0 left-0 right-0 h-40 opacity-[0.04] pointer-events-none"
          style={{ background: "radial-gradient(ellipse at 50% 0%, hsl(35 92% 52%) 0%, transparent 70%)" }} />

        {/* Logo */}
        <div className="h-16 flex items-center px-5 relative z-10">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-2xl flex items-center justify-center shadow-lg transition-all duration-300 group-hover:scale-110 group-hover:shadow-primary/40"
              style={{ background: "linear-gradient(135deg, hsl(35 92% 52%) 0%, hsl(20 90% 45%) 100%)" }}>
              <Disc3 className="w-4.5 h-4.5 text-white group-hover:animate-spin-slow" />
            </div>
            <div>
              <span className="font-black text-xl tracking-tighter leading-none"
                style={{ background: "linear-gradient(90deg, hsl(35 92% 62%) 0%, hsl(20 85% 70%) 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                vynyl
              </span>
              <div className="text-[9px] text-muted-foreground/40 tracking-[0.2em] uppercase leading-none mt-0.5">music</div>
            </div>
          </Link>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-5 relative z-10">
          <div>
            <div className="px-2 mb-2 text-[10px] font-semibold text-muted-foreground/40 uppercase tracking-[0.15em]">Menu</div>
            <div className="space-y-0.5">
              {navItems.map(item => {
                const active = location === item.href || (item.href !== "/" && location.startsWith(item.href));
                return (
                  <Link key={item.href} href={item.href}
                    onClick={() => {
                      if (item.href === "/") handleDiscoverTap();
                    }}
                    className={cn(
                      "relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors duration-150",
                      active
                        ? "text-white"
                        : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                    )}>
                    {active && (
                      <motion.div
                        layoutId="desktopNavActivePill"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl liquid-glass-pill"
                      />
                    )}
                    <item.icon className={cn("relative z-10 w-4 h-4 flex-shrink-0", active && "text-primary")} />
                    <span className="relative z-10">{item.label}</span>
                    {active && <div className="relative z-10 ml-auto w-1.5 h-1.5 rounded-full bg-primary" />}
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Keyboard shortcut hints */}
          <div className="px-2 pt-3 border-t border-border/20">
            <div className="text-[10px] text-muted-foreground/30 uppercase tracking-[0.15em] mb-2">Shortcuts</div>
            <div className="space-y-1.5">
              {[
                ["Play / Pause", "Space"],
                ["Next track", "Alt →"],
                ["Prev track", "Alt ←"],
                ["Queue", "Q"],
                ["Fullscreen", "F"],
              ].map(([label, key]) => (
                <div key={label} className="flex justify-between items-center text-xs text-muted-foreground/40">
                  <span>{label}</span>
                  <kbd className="px-1.5 py-0.5 rounded-md bg-white/4 text-muted-foreground/50 font-mono text-[10px] border border-border/30">{key}</kbd>
                </div>
              ))}
            </div>
          </div>
        </nav>

        {/* Now Playing strip */}
        <AnimatePresence>
          {currentTrack && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.3 }}
              className="border-t border-border/30 p-3 relative z-10"
            >
              <div className="flex items-center gap-3 px-2 py-2 rounded-xl bg-white/4 hover:bg-white/6 transition-colors cursor-default group">
                <div className={cn(
                  "w-8 h-8 rounded-full overflow-hidden flex-shrink-0 ring-1 ring-primary/30",
                  isPlaying && "animate-spin-slow"
                )}>
                  {currentTrack.artworkUrl ? (
                    <img src={currentTrack.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt={currentTrack.title} />
                  ) : (
                    <div className="w-full h-full" style={{ background: generateGradient(currentTrack.title) }} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-foreground truncate leading-tight">{currentTrack.title}</div>
                  <div className="text-[10px] text-muted-foreground truncate mt-0.5">{currentTrack.artistName}</div>
                </div>
                {isPlaying && <EqualizerBars />}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </aside>

      {/* ── MAIN CONTENT ──────────────────────────────────────── */}
      <main className="flex-1 flex flex-col min-w-0 relative overflow-hidden">
        {/* Top bar — back button on non-home pages */}
        <AnimatePresence>
          {!isRoot && (
            <motion.header
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              className="flex-shrink-0 h-12 flex items-center gap-3 px-4 md:px-6 border-b border-border/20 bg-background/60 backdrop-blur-xl sticky top-0 z-30"
            >
              <button
                onClick={() => window.history.back()}
                className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors group"
                aria-label="Go back"
              >
                <div className="w-7 h-7 rounded-full bg-white/6 flex items-center justify-center group-hover:bg-white/10 transition-colors border border-border/30">
                  <ChevronLeft className="w-4 h-4" />
                </div>
                <span>{pageTitleFromPath(location)}</span>
              </button>
            </motion.header>
          )}
        </AnimatePresence>

        {/* Page content with transitions */}
        <div id="main-scroll-container" className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-hide pb-32 md:pb-24">
          <motion.div
            key={location}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            style={{ willChange: "transform, opacity" }}
            className="max-w-7xl mx-auto p-4 md:p-8"
          >
            {children}
          </motion.div>
        </div>

        {/* Desktop mini-player (absolute at bottom) */}
        <Suspense fallback={null}>
          <MiniPlayer />
        </Suspense>
      </main>

      {/* ─── MOBILE BOTTOM NAV ─────────────────────────────────────────────────── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 pb-safe pointer-events-none">
        <div className="mx-4 mb-4 pointer-events-auto">
          <div className="rounded-[28px] px-2 py-2 liquid-glass">
            <div className="flex items-center justify-between gap-1 relative">
              {navItems.map(item => {
                const active = location === item.href || (item.href !== "/" && location.startsWith(item.href));
                const inner = (
                  <motion.div
                    whileTap={{ scale: 0.92 }}
                    className={cn(
                      "relative flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-full transition-colors duration-200 w-full",
                      active ? "text-white" : "text-white/55 hover:text-white"
                    )}
                  >
                    {active && (
                      <motion.div
                        layoutId="mobileNavActivePill"
                        transition={{ type: "spring", stiffness: 420, damping: 32, mass: 0.8 }}
                        className="absolute inset-0 rounded-full liquid-glass-pill"
                        style={{ willChange: "transform" }}
                      />
                    )}
                    <motion.div
                      animate={{ scale: active ? 1.08 : 1 }}
                      transition={{ type: "spring", stiffness: 450, damping: 28 }}
                      className="relative z-10 flex items-center justify-center"
                    >
                      <item.icon className={cn("w-5 h-5", active && "text-primary drop-shadow-[0_0_8px_rgba(245,158,11,0.5)]")} strokeWidth={active ? 2.4 : 2} />
                    </motion.div>
                    {active && (
                      <motion.span
                        initial={{ opacity: 0, width: 0 }}
                        animate={{ opacity: 1, width: "auto" }}
                        transition={{ duration: 0.16, ease: "easeOut" }}
                        className="relative z-10 text-[13px] font-bold tracking-wide overflow-hidden whitespace-nowrap"
                      >
                        {item.label}
                      </motion.span>
                    )}
                  </motion.div>
                );

                if (item.href === "/") {
                  return (
                    <button
                      key={item.href}
                      onClick={() => {
                        if (location === "/") handleDiscoverTap();
                        else navigate("/");
                      }}
                      className={cn("flex items-center justify-center transition-[flex] duration-200", active ? "flex-[1.35]" : "flex-1")}
                    >
                      {inner}
                    </button>
                  );
                }
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn("flex items-center justify-center transition-[flex] duration-200", active ? "flex-[1.35]" : "flex-1")}
                  >
                    {inner}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </nav>

      <Suspense fallback={null}>
        <QueuePanel />
        <FullscreenPlayer />
      </Suspense>
    </div>
  );
}
