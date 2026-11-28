import { useState, useMemo } from "react";
import { useGetPlaylist, getGetPlaylistQueryKey, useUpdatePlaylist, useDeletePlaylist, useRemoveTrackFromPlaylist, getListPlaylistsQueryKey } from "@workspace/api-client-react";
import { useParams, useLocation } from "wouter";
import { Disc3, Edit3, Play, X, Trash2, ListChecks, ListMusic } from "lucide-react";
import { generateGradient, formatDuration } from "@/lib/format";
import { TrackList } from "@/components/track-list";
import { Button } from "@/components/ui/button";
import { usePlayer } from "@/lib/player-context";
import { motion, AnimatePresence } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import { PageLoader } from "@/components/ui/page-loader";
import { cn } from "@/lib/utils";
import { ShareButton } from "@/components/share-sheet";

export default function PlaylistDetail() {
  const params = useParams();
  const id = parseInt(params.id || "0", 10);
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();

  const { data: playlist, isLoading } = useGetPlaylist(id, { query: { enabled: !!id, queryKey: getGetPlaylistQueryKey(id) } });
  const updateMutation = useUpdatePlaylist();
  const deleteMutation = useDeletePlaylist();
  const removeTrackMutation = useRemoveTrackFromPlaylist();

  const { playTrack, currentTrack, isPlaying } = usePlayer();
  const [showEdit, setShowEdit] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [manageMode, setManageMode] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [selectedCover, setSelectedCover] = useState<string | null>(null);

  const coverOptions = useMemo(() => {
    if (!playlist?.tracks) return [];
    const seen = new Set<string>();
    const options: { artworkUrl: string; title: string }[] = [];
    for (const track of playlist.tracks) {
      if (track.artworkUrl && !seen.has(track.artworkUrl)) {
        seen.add(track.artworkUrl);
        options.push({ artworkUrl: track.artworkUrl, title: track.title });
      }
    }
    return options;
  }, [playlist?.tracks]);

  const handleOpenEdit = () => {
    if (playlist) {
      setEditTitle(playlist.title);
      setEditDesc(playlist.description || "");
      setSelectedCover(playlist.artworkUrl ?? null);
      setShowEdit(true);
    }
  };

  const handleSaveEdit = () => {
    if (!editTitle.trim()) return;
    updateMutation.mutate(
      { id, data: { title: editTitle.trim(), description: editDesc.trim() || undefined, artworkUrl: selectedCover ?? undefined } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetPlaylistQueryKey(id) });
          queryClient.invalidateQueries({ queryKey: getListPlaylistsQueryKey() });
          setShowEdit(false);
        }
      }
    );
  };

  const handleDelete = () => {
    deleteMutation.mutate(
      { id },
      { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListPlaylistsQueryKey() }); navigate("/library"); } }
    );
  };

  const handleRemoveTrack = (trackId: number) => {
    removeTrackMutation.mutate(
      { id, trackId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetPlaylistQueryKey(id) });
          queryClient.invalidateQueries({ queryKey: getListPlaylistsQueryKey() });
        }
      }
    );
  };

  if (isLoading) return <PageLoader />;
  if (!playlist) return <div className="py-20 text-center text-muted-foreground">Playlist not found</div>;

  const tracks = playlist.tracks || [];
  const coverTracks = tracks.slice(0, 4).filter(t => t.artworkUrl);
  const hasCover = !!playlist.artworkUrl;
  const hasQuadCover = !hasCover && coverTracks.length >= 2;
  const bgGradient = generateGradient(playlist.title);

  return (
    <div className="relative min-h-[80vh]">
      {/* Background Glow */}
      <div
        className="absolute top-0 left-0 right-0 h-[500px] opacity-20 pointer-events-none -z-10 blur-3xl rounded-b-[100px]"
        style={{ background: bgGradient }}
      />

      <div className="space-y-10 pt-4">
        <div className="flex flex-col md:flex-row gap-6 md:gap-10 items-center md:items-end pb-8 border-b border-white/10 relative z-10">
          {/* Cover art */}
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-48 h-48 sm:w-56 sm:h-56 md:w-64 md:h-64 lg:w-72 lg:h-72 rounded-2xl overflow-hidden shadow-2xl flex-shrink-0"
          >
            {hasCover ? (
              <img src={playlist.artworkUrl!} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            ) : hasQuadCover ? (
              <div className="w-full h-full grid grid-cols-2 gap-0">
                {coverTracks.slice(0, 4).map((t, i) => (
                  <img key={i} src={t.artworkUrl!} className="w-full h-full object-cover" />
                ))}
              </div>
            ) : (
              <div className="w-full h-full flex items-center justify-center shadow-inner" style={{ background: bgGradient }}>
                <Disc3 className="w-20 h-20 text-white/30 drop-shadow-md" />
              </div>
            )}
          </motion.div>

          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="flex-1 text-center md:text-left w-full"
          >
            <div className="inline-block px-3 py-1 bg-white/5 border border-white/10 text-white/70 text-xs font-black uppercase tracking-[0.2em] rounded-full mb-4 shadow-sm">
              Playlist
            </div>

            <h1 className="text-5xl sm:text-6xl md:text-[80px] lg:text-[100px] font-black tracking-tighter leading-none mb-4 md:mb-6 text-transparent bg-clip-text bg-gradient-to-br from-white to-white/60 drop-shadow-lg" style={{ wordBreak: "break-word" }}>
              {playlist.title}
            </h1>

            {playlist.description && (
              <p className="text-base md:text-lg text-white/60 mb-5 max-w-2xl mx-auto md:mx-0 font-medium">{playlist.description}</p>
            )}

            <div className="flex items-center gap-2 mb-6 text-white/50 text-sm font-semibold justify-center md:justify-start">
              <span className="text-white/80">{playlist.isPublic ? "Public" : "Private"}</span>
              <span>·</span>
              <span>{tracks.length} track{tracks.length !== 1 ? "s" : ""}</span>
            </div>

            <div className="flex items-center gap-3 justify-center md:justify-start flex-wrap">
              <Button size="lg" className="rounded-full px-8 font-bold text-base h-12 md:h-14 md:px-10 shadow-[0_0_40px_hsl(35_92%_52%_/_0.4)] transition-all hover:scale-105" onClick={() => tracks?.[0] && playTrack(tracks[0], tracks)} disabled={tracks.length === 0}>
                <Play className="w-5 h-5 mr-2 fill-current" /> Play
              </Button>
              <Button size="lg" variant="outline" className="rounded-full px-8 font-bold text-base h-12 md:h-14 border-white/20 hover:bg-white/10 text-white transition-all" onClick={handleOpenEdit}>
                <Edit3 className="w-5 h-5 mr-2" /> Edit
              </Button>
              <Button size="lg" variant="outline"
                className={cn("rounded-full px-4 font-bold text-base h-12 md:h-14 border-white/20 hover:bg-white/10 text-white transition-all",
                  manageMode && "bg-primary/20 border-primary/40 text-primary")}
                onClick={() => setManageMode(m => !m)}>
                <ListChecks className="w-5 h-5" />
              </Button>
              <ShareButton
                data={{
                  type: "playlist",
                  id: playlist.id.toString(),
                  title: playlist.title,
                  subtitle: playlist.description || undefined,
                  artworkUrl: playlist.artworkUrl,
                }}
                size="lg"
                variant="outline"
                className="rounded-full border-white/20 hover:bg-white/10 text-white"
              />
            </div>
          </motion.div>
        </div>

        <section className="relative z-10 pb-20">
          {manageMode ? (
            <div className="space-y-1">
              {tracks.length === 0 ? (
                <p className="text-center text-muted-foreground/40 text-sm py-10">No tracks to manage</p>
              ) : tracks.map((track, i) => {
                const isActive = (currentTrack as any)?.id === track.id;
                return (
                  <motion.div key={track.id}
                    initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i * 0.02, 0.3) }}
                    className={cn("flex items-center gap-3 px-2 py-2 rounded-xl group transition-colors",
                      isActive ? "bg-primary/8 border border-primary/12" : "hover:bg-white/[0.045] border border-transparent")}>
                    <div className="w-6 text-center flex-shrink-0">
                      {isActive && isPlaying ? (
                        <div className="flex items-end gap-[2px] justify-center">
                          <div className="w-[2px] h-[8px] rounded-full bg-primary animate-bar-1" />
                          <div className="w-[2px] h-[11px] rounded-full bg-primary animate-bar-2" />
                          <div className="w-[2px] h-[6px] rounded-full bg-primary animate-bar-3" />
                        </div>
                      ) : (
                        <span className="text-xs font-bold text-muted-foreground/25 tabular-nums">{i + 1}</span>
                      )}
                    </div>
                    <div className="w-11 h-11 rounded-xl overflow-hidden flex-shrink-0 ring-1 ring-white/[0.06]">
                      {track.artworkUrl
                        ? <img src={track.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt={track.title} />
                        : <div className="w-full h-full" style={{ background: generateGradient(track.title) }} />
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className={cn("text-[13px] font-semibold truncate", isActive ? "text-primary" : "text-foreground")}>{track.title}</div>
                      <div className="text-[11px] text-muted-foreground/45 truncate mt-0.5">{track.artistName}</div>
                    </div>
                    {track.durationMs ? <span className="text-[10px] text-muted-foreground/30 font-mono flex-shrink-0 tabular-nums">{formatDuration(track.durationMs)}</span> : null}
                    <button onClick={() => handleRemoveTrack(track.id)} disabled={removeTrackMutation.isPending}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground/25 hover:text-red-400 hover:bg-red-400/10 transition-all opacity-0 group-hover:opacity-100 flex-shrink-0">
                      <X className="w-4 h-4" />
                    </button>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <TrackList tracks={tracks} onTrackLiked={(trackId: number, liked: boolean) => {
              queryClient.setQueryData(getGetTrackQueryKey(trackId), (old: any) => 
                old ? { ...old, liked: liked } : old
              );
              queryClient.invalidateQueries({ queryKey: getGetPlaylistQueryKey(id) });
            }} />
          )}
        </section>
      </div>

      <AnimatePresence>
        {showEdit && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(12px)" }}
            onClick={(e) => e.target === e.currentTarget && setShowEdit(false)}>
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="w-full max-w-sm rounded-3xl border border-white/10 overflow-hidden shadow-2xl"
              style={{ background: "rgba(18,18,18,0.95)" }}>
              <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
                <h2 className="text-base font-bold text-white tracking-tight">Edit details</h2>
                <button onClick={() => setShowEdit(false)} className="w-7 h-7 rounded-full bg-white/5 flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-colors">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="p-5 space-y-4">
                <div className="flex justify-center">
                  <div className="w-20 h-20 rounded-xl overflow-hidden shadow-xl relative group/cover"
                    style={{ background: !selectedCover && !editTitle ? "rgba(255,255,255,0.06)" : undefined }}>
                    {selectedCover
                      ? <img src={selectedCover} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      : editTitle
                        ? <div className="w-full h-full flex items-center justify-center" style={{ background: generateGradient(editTitle) }}>
                            <span className="text-2xl font-extrabold text-white">{editTitle.charAt(0).toUpperCase()}</span>
                          </div>
                        : <div className="w-full h-full flex items-center justify-center">
                            <ListMusic className="w-8 h-8 text-white/20" />
                          </div>
                    }
                    {selectedCover && (
                      <button onClick={() => setSelectedCover(null)}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center text-white/80 hover:text-white opacity-0 group-hover/cover:opacity-100 transition-opacity">
                        <X className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                </div>

                {coverOptions.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-white/50 uppercase tracking-wider ml-1">Cover art from songs</label>
                    <div className="grid grid-cols-5 gap-1.5 max-h-20 overflow-y-auto pr-1">
                      {coverOptions.map((opt, i) => (
                        <button key={`${opt.artworkUrl}-${i}`} onClick={() => setSelectedCover(opt.artworkUrl)}
                          className={cn(
                            "aspect-square rounded-lg overflow-hidden border-2 transition-all relative",
                            selectedCover === opt.artworkUrl ? "border-primary shadow-lg shadow-primary/30 scale-105" : "border-transparent hover:border-white/20"
                          )}>
                          <img src={opt.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt={opt.title} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-white/50 uppercase tracking-wider ml-1">Name</label>
                  <input autoFocus value={editTitle} onChange={e => setEditTitle(e.target.value)} placeholder="Add a name"
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all font-medium" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-white/50 uppercase tracking-wider ml-1">Description</label>
                  <textarea value={editDesc} onChange={e => setEditDesc(e.target.value)} placeholder="Add an optional description"
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all resize-none min-h-[80px]" />
                </div>
                <div className="flex gap-3 pt-1">
                  <button onClick={() => { setShowEdit(false); setShowDeleteConfirm(true); }}
                    className="px-3 py-2.5 rounded-xl border border-red-500/20 text-xs font-semibold text-red-400 hover:bg-red-500/10 transition-colors flex items-center gap-1.5">
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                  <div className="flex-1" />
                  <Button onClick={handleSaveEdit} disabled={!editTitle.trim() || updateMutation.isPending}
                    className="rounded-xl h-11 px-6 font-bold text-sm shadow-lg">
                    {updateMutation.isPending ? "Saving..." : "Save"}
                  </Button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}

        {showDeleteConfirm && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(12px)" }}
            onClick={(e) => e.target === e.currentTarget && setShowDeleteConfirm(false)}>
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="w-full max-w-sm rounded-3xl border border-white/10 overflow-hidden shadow-2xl p-6 space-y-4"
              style={{ background: "rgba(18,18,18,0.95)" }}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-red-500/15 flex items-center justify-center flex-shrink-0">
                  <Trash2 className="w-5 h-5 text-red-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-foreground">Delete playlist?</h3>
                  <p className="text-[12px] text-muted-foreground/50 mt-0.5">"{playlist.title}" will be permanently deleted.</p>
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 py-3 rounded-xl border border-white/10 text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-white/[0.05] transition-colors">
                  Cancel
                </button>
                <button onClick={handleDelete} disabled={deleteMutation.isPending}
                  className="flex-1 py-3 rounded-xl text-sm font-bold bg-red-500/90 text-white hover:bg-red-500 transition-all shadow-lg shadow-red-500/20">
                  {deleteMutation.isPending ? "Deleting…" : "Delete"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
