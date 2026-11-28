import { useListArtists } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Users, Music2 } from "lucide-react";
import { generateGradient } from "@/lib/format";
import { PageLoader } from "@/components/ui/page-loader";
import { useEffect, useState } from "react";

const artistImageCache = new Map<string, string>();

export default function Artists() {
  const { data: artists, isLoading } = useListArtists({ limit: 50 });

  useEffect(() => {
    if (!artists?.length) return;
    const missing = artists.filter(a => !a.imageUrl && !artistImageCache.has(a.name)).map(a => a.name);
    if (!missing.length) return;
    fetch("/api/ytmusic/artist-images", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ names: missing }),
    })
      .then(r => r.ok ? r.json() : {})
      .then((data: Record<string, string | null>) => {
        for (const [name, url] of Object.entries(data)) {
          if (url) artistImageCache.set(name, url);
        }
      })
      .catch(() => {});
  }, [artists]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-serif font-bold mb-2">Artists</h1>
        <p className="text-muted-foreground">Discover the creators behind the music.</p>
      </div>

      {isLoading ? (
        <PageLoader />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
          {artists?.map(artist => {
            const imageUrl = artist.imageUrl || artistImageCache.get(artist.name) || null;
            return (
              <Link key={artist.id} href={`/artists/${artist.id}`} className="group block">
                <div className="aspect-square rounded-full overflow-hidden mb-4 shadow-lg flex items-center justify-center"
                  style={imageUrl ? {} : { background: generateGradient(artist.name) }}>
                  {imageUrl ? (
                    <img src={imageUrl} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  ) : (
                    <Music2 className="w-8 h-8 text-white/25" />
                  )}
                </div>
                <h3 className="font-medium text-center truncate group-hover:text-primary transition-colors text-lg">{artist.name}</h3>
                <p className="text-sm text-center text-muted-foreground truncate flex items-center justify-center gap-1 mt-1">
                  <Users className="w-3 h-3" />
                  {artist.followers}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
