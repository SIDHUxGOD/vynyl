import { useGetTrack, getGetTrackQueryKey } from "@workspace/api-client-react";
import { useParams } from "wouter";
import { generateGradient, formatDuration } from "@/lib/format";
import { usePlayer } from "@/lib/player-context";
import { Button } from "@/components/ui/button";
import { PageLoader } from "@/components/ui/page-loader";
import { ShareButton } from "@/components/share-sheet";

export default function TrackDetail() {
  const params = useParams();
  const id = parseInt(params.id || "0", 10);
  
  const { data: track, isLoading } = useGetTrack(id, { query: { enabled: !!id, queryKey: getGetTrackQueryKey(id) } });
  const { playTrack } = usePlayer();

  if (isLoading) return <PageLoader />;
  if (!track) return <div className="py-20 text-center">Track not found</div>;

  return (
    <div className="max-w-4xl mx-auto mt-12 flex flex-col md:flex-row gap-12 items-center md:items-start">
      <div className="w-64 h-64 md:w-96 md:h-96 rounded-xl overflow-hidden shadow-2xl flex-shrink-0">
        {track.artworkUrl ? (
          <img src={track.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full" style={{ background: generateGradient(track.title) }} />
        )}
      </div>
      
      <div className="flex-1 flex flex-col justify-center py-4 text-center md:text-left">
        <div className="inline-block px-3 py-1 bg-secondary text-muted-foreground text-xs font-bold uppercase tracking-widest rounded-full mb-4 self-center md:self-start">
          Track
        </div>
        <h1 className="text-4xl md:text-5xl font-serif font-bold mb-4">{track.title}</h1>
        <p className="text-xl text-primary mb-2">{track.artistName}</p>
        <p className="text-lg text-muted-foreground mb-8">{track.albumTitle || "Single"}</p>
        
        <div className="flex items-center gap-6 justify-center md:justify-start mb-8 text-sm text-muted-foreground">
          <span>{formatDuration(track.durationMs)}</span>
          {track.genre && <span>•</span>}
          {track.genre && <span className="capitalize">{track.genre}</span>}
          {track.year && <span>•</span>}
          {track.year && <span>{track.year}</span>}
          <span>•</span>
          <span>{track.playCount} plays</span>
        </div>
        
        <div className="flex items-center gap-4 justify-center md:justify-start">
          <Button size="lg" className="rounded-full px-8 font-bold" onClick={() => playTrack(track)}>
            Play
          </Button>
          <ShareButton
            data={{
              type: "track",
              id: track.id.toString(),
              title: track.title,
              subtitle: track.artistName,
              artworkUrl: track.artworkUrl,
            }}
            size="lg"
            variant="outline"
            className="border-white/20 hover:bg-white/10 text-white"
          />
        </div>
      </div>
    </div>
  );
}
