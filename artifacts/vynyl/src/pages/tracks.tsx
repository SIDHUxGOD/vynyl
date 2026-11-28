import { useState } from "react";
import { useListTracks } from "@workspace/api-client-react";
import { TrackList } from "@/components/track-list";
import { Filter } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageLoader } from "@/components/ui/page-loader";

export default function Tracks() {
  const [genre, setGenre] = useState<string>("all");
  
  const { data: tracks, isLoading } = useListTracks({ 
    limit: 50,
    ...(genre !== "all" ? { genre } : {})
  });

  const genres = ["all", "jazz", "electronic", "soul", "ambient", "indie", "classical", "hip-hop"];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-serif font-bold mb-2">All Tracks</h1>
          <p className="text-muted-foreground">Browse the complete collection.</p>
        </div>
        
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <Select value={genre} onValueChange={setGenre}>
            <SelectTrigger className="w-[180px] bg-secondary border-none">
              <SelectValue placeholder="Genre" />
            </SelectTrigger>
            <SelectContent>
              {genres.map(g => (
                <SelectItem key={g} value={g} className="capitalize">
                  {g === "all" ? "All Genres" : g}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <PageLoader />
      ) : (
        <TrackList tracks={tracks || []} />
      )}
    </div>
  );
}
