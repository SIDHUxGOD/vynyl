import { useState } from "react";
import { useListPlaylists, useCreatePlaylist, getListPlaylistsQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Disc3, Plus, X, ListMusic } from "lucide-react";
import { generateGradient } from "@/lib/format";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { PageLoader } from "@/components/ui/page-loader";

function CreatePlaylistModal({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const queryClient = useQueryClient();
  const createMutation = useCreatePlaylist();
  const { data: existingPlaylists } = useListPlaylists({ query: { queryKey: getListPlaylistsQueryKey() } });

  const duplicateName = title.trim() && existingPlaylists?.some(
    pl => pl.title.toLowerCase() === title.trim().toLowerCase()
  );

  const handleCreate = () => {
    if (!title.trim() || duplicateName) return;
    createMutation.mutate(
      { data: { title: title.trim(), description: description.trim() || undefined, isPublic: false } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListPlaylistsQueryKey() });
          onClose();
        },
      }
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)" }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, y: 20 }}
        transition={{ type: "spring", stiffness: 350, damping: 30 }}
        className="w-full max-w-md rounded-3xl border border-white/10 overflow-hidden shadow-2xl"
        style={{ background: "rgba(14,14,14,0.98)" }}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/8">
          <h2 className="text-lg font-bold text-foreground">New Playlist</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/6 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Playlist icon preview */}
          <div className="flex justify-center mb-2">
            <div className="w-24 h-24 rounded-2xl flex items-center justify-center shadow-xl"
              style={{ background: title ? generateGradient(title) : "rgba(255,255,255,0.06)" }}>
              {!title ? (
                <ListMusic className="w-10 h-10 text-white/20" />
              ) : (
                <span className="text-3xl font-extrabold text-white">{title.charAt(0).toUpperCase()}</span>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-2">Playlist name</label>
            <input
              autoFocus
              value={title}
              onChange={e => setTitle(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleCreate()}
              placeholder="My awesome playlist"
              maxLength={80}
              className={cn(
                "w-full bg-white/5 border rounded-xl px-4 py-3 text-foreground text-sm placeholder:text-muted-foreground/40 focus:outline-none focus:bg-white/8 transition-all",
                duplicateName ? "border-red-500/50 focus:border-red-500/70" : "border-white/10 focus:border-primary/50"
              )}
            />
            {duplicateName && (
              <p className="text-xs text-red-400 mt-1.5">A playlist with this name already exists</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-2">Description <span className="normal-case text-muted-foreground/40">(optional)</span></label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="What's this playlist about?"
              rows={3}
              maxLength={200}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-foreground text-sm placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/50 focus:bg-white/8 transition-all resize-none"
            />
          </div>
        </div>

        <div className="px-6 pb-6 flex gap-3">
          <button onClick={onClose}
            className="flex-1 py-3 rounded-xl border border-white/10 text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors">
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={!title.trim() || !!duplicateName || createMutation.isPending}
            className={cn(
              "flex-1 py-3 rounded-xl text-sm font-bold transition-all",
              title.trim() && !duplicateName
                ? "bg-primary text-primary-foreground hover:brightness-110 shadow-lg shadow-primary/20"
                : "bg-white/8 text-muted-foreground cursor-not-allowed"
            )}
          >
            {createMutation.isPending ? "Creating…" : "Create Playlist"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function Playlists() {
  const { data: playlists, isLoading } = useListPlaylists();
  const [showCreate, setShowCreate] = useState(false);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-serif font-bold mb-2">Playlists</h1>
          <p className="text-muted-foreground">Your custom collections.</p>
        </div>
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-foreground text-sm font-bold shadow-lg shadow-primary/20 hover:brightness-110 transition-all"
        >
          <Plus className="w-4 h-4" /> New Playlist
        </motion.button>
      </div>

      {isLoading ? (
        <PageLoader />
      ) : playlists && playlists.length > 0 ? (
        <motion.div
          initial="hidden"
          animate="show"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05 } } }}
          className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-5"
        >
          {playlists.map((playlist, i) => (
            <motion.div
              key={playlist.id}
              variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } }}
            >
              <Link href={`/playlists/${playlist.id}`} className="group block">
                <div className="aspect-square rounded-2xl overflow-hidden mb-3 bg-secondary shadow-lg relative">
                  {playlist.artworkUrl ? (
                    <img src={playlist.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  ) : (
                    <div className="w-full h-full group-hover:scale-105 transition-transform duration-500 flex items-center justify-center"
                      style={{ background: generateGradient(playlist.title) }}>
                      <ListMusic className="w-10 h-10 text-white/30" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-end p-3">
                    <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all shadow-xl ml-auto">
                      <svg className="w-4 h-4 fill-current text-primary-foreground ml-0.5" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                    </div>
                  </div>
                </div>
                <h3 className="font-semibold truncate group-hover:text-primary transition-colors text-sm">{playlist.title}</h3>
                <p className="text-xs text-muted-foreground truncate mt-0.5">{playlist.trackCount} tracks</p>
              </Link>
            </motion.div>
          ))}

          {/* Add new placeholder card */}
          <motion.div
            variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } }}
          >
            <button onClick={() => setShowCreate(true)} className="group w-full block text-left">
              <div className="aspect-square rounded-2xl border-2 border-dashed border-white/10 group-hover:border-primary/40 transition-colors mb-3 flex items-center justify-center">
                <Plus className="w-8 h-8 text-white/20 group-hover:text-primary/60 transition-colors" />
              </div>
              <p className="text-sm font-medium text-muted-foreground group-hover:text-foreground transition-colors">New playlist</p>
            </button>
          </motion.div>
        </motion.div>
      ) : (
        <div className="text-center py-20 space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mx-auto">
            <ListMusic className="w-8 h-8 text-muted-foreground" />
          </div>
          <div>
            <p className="text-foreground font-semibold">No playlists yet</p>
            <p className="text-sm text-muted-foreground mt-1">Create your first playlist to get started</p>
          </div>
          <button onClick={() => setShowCreate(true)}
            className="px-6 py-2.5 rounded-full bg-primary text-primary-foreground text-sm font-bold shadow-lg">
            <Plus className="w-4 h-4 inline mr-1.5" />Create playlist
          </button>
        </div>
      )}

      <AnimatePresence>
        {showCreate && <CreatePlaylistModal onClose={() => setShowCreate(false)} />}
      </AnimatePresence>
    </div>
  );
}
