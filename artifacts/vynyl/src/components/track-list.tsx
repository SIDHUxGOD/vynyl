import { Track } from "@workspace/api-client-react";
import { formatDuration, generateGradient } from "@/lib/format";
import { Play, Heart } from "lucide-react";
import { usePlayer } from "@/lib/player-context";
import { cn } from "@/lib/utils";
import { useLikeTrack, getGetTrackQueryKey, getGetLikedTracksQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

interface TrackListProps {
  tracks: Track[];
  showArtwork?: boolean;
  onTrackLiked?: (trackId: number, liked: boolean) => void;
}

export function TrackList({ tracks, showArtwork = true, onTrackLiked }: TrackListProps) {
  const { currentTrack, isPlaying, playTrack } = usePlayer();
  const queryClient = useQueryClient();
  const likeMutation = useLikeTrack();

  const handleLike = (e: React.MouseEvent, track: Track) => {
    e.stopPropagation();
    likeMutation.mutate({ id: track.id }, {
      onSuccess: (status) => {
        // Update queryClient cache
        queryClient.setQueryData(getGetTrackQueryKey(track.id), (old: any) => 
          old ? { ...old, liked: status.liked } : old
        );
        // Invalidate liked tracks query
        queryClient.invalidateQueries({ queryKey: getGetLikedTracksQueryKey() });
        // Notify parent about like status change
        onTrackLiked?.(track.id, status.liked);
      },
      onError: (error) => {
        if (import.meta.env.DEV) console.error('[Vynyl] Like error:', error);
      }
    });
  };

  if (!tracks?.length) {
    return <div className="py-12 text-center text-muted-foreground">No tracks found.</div>;
  }

  return (
    <div className="space-y-1">
      {tracks.map((track, index) => {
        const isCurrent = currentTrack?.id === track.id;
        return (
          <div 
            key={track.id}
            className={cn(
              "group flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-secondary/80 transition-colors cursor-pointer",
              isCurrent && "bg-secondary"
            )}
            onClick={() => playTrack(track, tracks)}
          >
            <div className="w-12 text-center">
              {showArtwork && (
                <div className="w-10 h-10 rounded overflow-hidden flex-shrink-0 bg-secondary">
                  {track.artworkUrl ? (
                    <img src={track.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full" style={{ background: generateGradient(track.title) }} />
                  )}
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold truncate">{track.title}</div>
              <div className="text-[11px] text-muted-foreground truncate">{track.artistName}</div>
            </div>
            <span className="text-xs text-muted-foreground font-mono">{formatDuration(track.durationMs)}</span>
            <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
              <button onClick={(e) => handleLike(e, track)} className="p-1 text-muted-foreground hover:text-foreground">
                <Heart className={cn("w-4 h-4", track.liked && "fill-primary text-primary")} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}