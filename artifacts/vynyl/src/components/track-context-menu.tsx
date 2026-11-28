import { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play, ListEnd, ListStart, Heart, Share2, Radio, X, Check, Loader2
} from "lucide-react";
import { usePlayer, YtTrackMeta } from "@/lib/player-context";

import { ShareSheet } from "@/components/share-sheet";

export interface ContextMenuTrack {
  kind: "yt";
  meta: YtTrackMeta;
  queue?: YtTrackMeta[];
}

interface ContextMenuState {
  x: number;
  y: number;
  track: ContextMenuTrack;
}

// Singleton state — one menu at a time across the whole app
let _setMenu: ((m: ContextMenuState | null) => void) | null = null;

export function openContextMenu(e: React.MouseEvent | React.TouchEvent | MouseEvent, track: ContextMenuTrack) {
  e.preventDefault();
  e.stopPropagation();
  if (!_setMenu) return;
  const x = "touches" in e ? (e as React.TouchEvent).touches[0].clientX : (e as React.MouseEvent).clientX;
  const y = "touches" in e ? (e as React.TouchEvent).touches[0].clientY : (e as React.MouseEvent).clientY;
  _setMenu({ x, y, track });
}

// Hook to attach long-press + right-click handlers
export function useContextMenuHandlers(track: ContextMenuTrack) {
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const movedRef = useRef(false);

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    movedRef.current = false;
    timerRef.current = setTimeout(() => {
      if (!movedRef.current) openContextMenu(e, track);
    }, 500);
  }, [track]);

  const onTouchMove = useCallback(() => {
    movedRef.current = true;
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const onTouchEnd = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const onContextMenu = useCallback((e: React.MouseEvent) => {
    openContextMenu(e, track);
  }, [track]);

  return { onTouchStart, onTouchMove, onTouchEnd, onContextMenu };
}

// The floating menu rendered at root level
export function ContextMenuPortal() {
  const [menu, setMenu] = useState<ContextMenuState | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const { playYtTrack, addToQueue, playNext, likedYtTracks, toggleLikeYt } = usePlayer();
  const [radioLoading, setRadioLoading] = useState(false);
  const [shareStatus, setShareStatus] = useState<"idle" | "copied">("idle");
  const [showShareSheet, setShowShareSheet] = useState(false);

  _setMenu = setMenu;

  // Reposition so menu doesn't go off screen
  const [adjusted, setAdjusted] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!menu) return;
    const el = menuRef.current;
    if (!el) {
      setAdjusted({ x: menu.x, y: menu.y });
      return;
    }
    const { offsetWidth: w, offsetHeight: h } = el;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const x = menu.x + w > vw - 8 ? menu.x - w : menu.x;
    const y = menu.y + h > vh - 8 ? menu.y - h : menu.y;
    setAdjusted({ x: Math.max(8, x), y: Math.max(8, y) });
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    setShareStatus("idle");
    setRadioLoading(false);
    const close = () => setMenu(null);
    const handleKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", close);
    document.addEventListener("scroll", close, true);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("scroll", close, true);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menu]);

  const t = menu?.track;

  // ── Go to Radio handler ─────────────────────────────────────────────
  const handleGoToRadio = async () => {
    if (!t || radioLoading) return;
    setRadioLoading(true);
    try {
      const params = new URLSearchParams({ videoId: t.meta.videoId, limit: "25" });
      const r = await fetch(`/api/ytmusic/radio?${params}`);
      if (r.ok) {
        const tracks: YtTrackMeta[] = await r.json();
        if (tracks.length > 0) {
          // Play the first radio track, queue the rest
          playYtTrack(tracks[0], tracks);
        }
      }
    } catch {}
    setRadioLoading(false);
    setMenu(null);
  };

  // ── Save to Library handler ─────────────────────────────────────────
  const handleSaveToLibrary = () => {
    if (!t) return;
    toggleLikeYt(t.meta.videoId, t.meta);
    setMenu(null);
  };

  // ── Share handler ───────────────────────────────────────────────────
  const handleShare = async () => {
    if (!t) return;
    setShowShareSheet(true);
  };

  const isLiked = t ? likedYtTracks.has(t.meta.videoId) : false;

  const actions = t ? [
    {
      icon: Play,
      label: "Play Now",
      action: () => {
        if (t.kind === "yt") playYtTrack(t.meta, t.queue);
        setMenu(null);
      },
    },
    {
      icon: ListStart,
      label: "Play Next",
      action: () => {
        if (t.kind === "yt") playNext(t.meta);
        setMenu(null);
      },
    },
    {
      icon: ListEnd,
      label: "Add to Queue",
      action: () => {
        if (t.kind === "yt") addToQueue(t.meta);
        setMenu(null);
      },
    },
    { divider: true },
    {
      icon: radioLoading ? Loader2 : Radio,
      label: "Go to Radio",
      action: handleGoToRadio,
      iconClass: radioLoading ? "animate-spin" : "",
    },
    {
      icon: Heart,
      label: isLiked ? "Remove from Library" : "Save to Library",
      action: handleSaveToLibrary,
      iconClass: isLiked ? "fill-primary text-primary" : "",
    },
    {
      icon: shareStatus === "copied" ? Check : Share2,
      label: shareStatus === "copied" ? "Link Copied!" : "Share",
      action: handleShare,
      iconClass: shareStatus === "copied" ? "text-green-400" : "",
    },
  ] : [];

  return createPortal(
    <AnimatePresence>
      {menu && t && (
        <>
          {/* Invisible scrim to detect outside tap */}
          <div className="fixed inset-0 z-[9998]" />

          <motion.div
            ref={menuRef}
            key="ctx-menu"
            initial={{ opacity: 0, scale: 0.92, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: -4 }}
            transition={{ duration: 0.15, ease: [0.2, 0, 0, 1] }}
            onMouseDown={e => e.stopPropagation()}
            className="fixed z-[9999] w-60 rounded-2xl overflow-hidden shadow-2xl border border-white/10"
            style={{
              left: adjusted.x,
              top: adjusted.y,
              background: "rgba(20,20,22,0.96)",
              backdropFilter: "blur(24px)",
            }}
          >
            {/* Track info header */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-white/8">
              {t.meta.artworkUrl && (
                <img src={t.meta.artworkUrl} referrerPolicy="no-referrer" className="w-9 h-9 rounded-lg object-cover flex-shrink-0" alt={t.meta.title} />
              )}
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold text-foreground truncate">{t.meta.title}</div>
                <div className="text-xs text-muted-foreground truncate">{t.meta.artistName}</div>
              </div>
              <button onClick={() => setMenu(null)} className="text-muted-foreground/40 hover:text-muted-foreground transition-colors flex-shrink-0">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Actions */}
            <div className="py-1.5">
              {actions.map((item, idx) => {
                if ('divider' in item && item.divider) {
                  return <div key={`div-${idx}`} className="h-px bg-white/[0.06] my-1 mx-3" />;
                }
                const { icon: Icon, label, action, iconClass } = item as any;
                return (
                  <button
                    key={label}
                    onClick={action}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors text-left hover:bg-white/8 active:bg-white/12"
                  >
                    <Icon className={`w-4 h-4 text-muted-foreground flex-shrink-0 ${iconClass || ""}`} />
                    <span className="text-foreground font-medium">{label}</span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </>
      )}

      {/* Share Sheet */}
      {showShareSheet && t && (
        <ShareSheet
          data={{
            type: "track",
            id: t.meta.videoId,
            title: t.meta.title,
            subtitle: t.meta.artistName,
            artworkUrl: t.meta.artworkUrl,
          }}
          onClose={() => {
            setShowShareSheet(false);
            setMenu(null);
          }}
        />
      )}
    </AnimatePresence>,
    document.body
  );
}

// Dots button that opens the context menu
export function ContextMenuButton({ track, className }: { track: ContextMenuTrack; className?: string }) {
  return (
    <button
      onClick={e => { e.stopPropagation(); openContextMenu(e, track); }}
      className={className ?? "p-1.5 rounded-full text-muted-foreground/40 hover:text-muted-foreground hover:bg-white/8 transition-all opacity-0 group-hover:opacity-100"}
      title="More options"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
        <circle cx="5" cy="12" r="2" />
        <circle cx="12" cy="12" r="2" />
        <circle cx="19" cy="12" r="2" />
      </svg>
    </button>
  );
}
