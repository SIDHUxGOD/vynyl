import { useListAlbums } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Disc3 } from "lucide-react";
import { generateGradient } from "@/lib/format";
import { PageLoader } from "@/components/ui/page-loader";

export default function Albums() {
  const { data: albums, isLoading } = useListAlbums({ limit: 50 });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-serif font-bold mb-2">Albums</h1>
        <p className="text-muted-foreground">Explore complete bodies of work.</p>
      </div>

      {isLoading ? (
        <PageLoader />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
          {albums?.map(album => (
            <Link key={album.id} href={`/albums/${album.id}`} className="group block">
              <div className="aspect-square rounded-xl overflow-hidden mb-3 bg-secondary shadow-lg">
                {album.artworkUrl ? (
                  <img src={album.artworkUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                ) : (
                  <div className="w-full h-full group-hover:scale-105 transition-transform duration-500" style={{ background: generateGradient(album.title) }} />
                )}
              </div>
              <h3 className="font-medium truncate group-hover:text-primary transition-colors">{album.title}</h3>
              <p className="text-sm text-muted-foreground truncate hover:underline hover:text-foreground">
                <Link href={`/artists/${album.artistId}`}>{album.artistName}</Link>
              </p>
              {album.releaseYear && (
                <p className="text-xs text-muted-foreground/60 mt-1">{album.releaseYear}</p>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
