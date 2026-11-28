import { useEffect, useState } from "react";
import { useParams, Link } from "wouter";
import { motion } from "framer-motion";
import { Music, Play, ExternalLink } from "lucide-react";
import { generateGradient } from "@/lib/format";

function useMetaTags(data: PreviewData | null, url: string) {
  useEffect(() => {
    if (!data) return;

    const title = `${data.title} | Vynyl`;
    const description = data.subtitle 
      ? `${data.subtitle} on Vynyl`
      : `Listen to ${data.title} on Vynyl`;
    const imageUrl = data.artworkUrl || `${window.location.origin}/opengraph.jpg`;

    // Update document title
    document.title = title;

    // Update or create meta tags
    const updateMeta = (property: string, content: string) => {
      let element = document.querySelector(`meta[property="${property}"]`) as HTMLMetaElement;
      if (!element) {
        element = document.createElement("meta");
        element.setAttribute("property", property);
        document.head.appendChild(element);
      }
      element.setAttribute("content", content);
    };

    const updateNameMeta = (name: string, content: string) => {
      let element = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement;
      if (!element) {
        element = document.createElement("meta");
        element.setAttribute("name", name);
        document.head.appendChild(element);
      }
      element.setAttribute("content", content);
    };

    // Open Graph tags
    updateMeta("og:title", title);
    updateMeta("og:description", description);
    updateMeta("og:image", imageUrl);
    updateMeta("og:url", url);
    updateMeta("og:type", "website");
    updateMeta("og:site_name", "Vynyl");

    // Twitter Card tags
    updateNameMeta("twitter:card", "summary_large_image");
    updateNameMeta("twitter:title", title);
    updateNameMeta("twitter:description", description);
    updateNameMeta("twitter:image", imageUrl);

    // Cleanup function to restore defaults
    return () => {
      document.title = "Vynyl";
    };
  }, [data, url]);
}

interface PreviewData {
  type: "track" | "playlist" | "album" | "artist";
  title: string;
  subtitle?: string;
  artworkUrl?: string | null;
  description?: string;
  trackCount?: number;
  duration?: string;
}

export default function SharedPreview() {
  const params = useParams();
  const type = params.type as string;
  const id = params.id as string;
  const [data, setData] = useState<PreviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Apply meta tags for social sharing
  const currentUrl = window.location.href;
  useMetaTags(data, currentUrl);

  useEffect(() => {
    if (!type || !id) return;
    
    let cancelled = false;
    setLoading(true);
    setError(false);

    const fetchPreview = async () => {
      try {
        let endpoint = "";
        switch (type) {
          case "tracks":
            endpoint = `/api/tracks/${id}`;
            break;
          case "playlists":
            endpoint = `/api/playlists/${id}`;
            break;
          case "albums":
            // For albums, we need to check if it's a YT browse ID
            if (/^[a-zA-Z0-9_-]{10,30}$/.test(id)) {
              endpoint = `/api/ytmusic/album/${id}`;
            } else {
              endpoint = `/api/albums/${id}`;
            }
            break;
          case "artists":
            // For artists, we need to check if it's a YT browse ID
            if (/^[a-zA-Z0-9_-]{10,30}$/.test(id)) {
              endpoint = `/api/ytmusic/artist/${id}`;
            } else {
              endpoint = `/api/artists/${id}`;
            }
            break;
          default:
            throw new Error("Invalid type");
        }

        const response = await fetch(endpoint);
        if (!response.ok) throw new Error("Not found");
        
        const result = await response.json();
        
        if (cancelled) return;

        switch (type) {
          case "tracks":
            setData({
              type: "track",
              title: result.title,
              subtitle: result.artistName,
              artworkUrl: result.artworkUrl,
              description: result.albumTitle || "Single",
              duration: result.durationMs ? `${Math.floor(result.durationMs / 60000)} min` : undefined,
            });
            break;
          case "playlists":
            setData({
              type: "playlist",
              title: result.title,
              subtitle: result.description || undefined,
              artworkUrl: result.artworkUrl,
              trackCount: result.tracks?.length || result.trackCount || 0,
            });
            break;
          case "albums":
            // Handle both YT Music and local album formats
            if (result.tracks) {
              // YT Music album
              setData({
                type: "album",
                title: result.title,
                subtitle: result.artistName,
                artworkUrl: result.artworkUrl,
                trackCount: result.tracks.length,
                duration: result.duration || undefined,
              });
            } else {
              // Local album
              setData({
                type: "album",
                title: result.title,
                subtitle: result.artistName,
                artworkUrl: result.artworkUrl,
                trackCount: result.trackCount || 0,
              });
            }
            break;
          case "artists":
            // Handle both YT Music and local artist formats
            setData({
              type: "artist",
              title: result.name,
              subtitle: result.subscribers || result.description?.substring(0, 100),
              artworkUrl: result.artworkUrl || result.imageUrl,
              description: result.description,
            });
            break;
        }
      } catch (err) {
        if (!cancelled) {
          setError(true);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchPreview();
    return () => { cancelled = true; };
  }, [type, id]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center animate-pulse bg-primary/20">
            <Music className="w-6 h-6 text-primary" />
          </div>
          <p className="text-sm text-muted-foreground animate-pulse">Loading preview...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Content not found</h1>
          <p className="text-muted-foreground mb-6">This content may have been removed or is not available.</p>
          <Link href="/" className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors">
            Open Vynyl
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-lg mx-auto px-4 py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col items-center text-center"
        >
          {/* Artwork */}
          <div className="w-48 h-48 rounded-2xl overflow-hidden shadow-2xl mb-8">
            {data.artworkUrl ? (
              <img
                src={data.artworkUrl}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                alt={data.title}
              />
            ) : (
              <div
                className="w-full h-full flex items-center justify-center"
                style={{ background: generateGradient(data.title) }}
              >
                <Music className="w-16 h-16 text-white/30" />
              </div>
            )}
          </div>

          {/* Type badge */}
          <div className="inline-block px-3 py-1 bg-white/10 text-white/70 text-xs font-bold uppercase tracking-widest rounded-full mb-4">
            {data.type}
          </div>

          {/* Title */}
          <h1 className="text-3xl font-bold mb-2">{data.title}</h1>

          {/* Subtitle */}
          {data.subtitle && (
            <p className="text-lg text-muted-foreground mb-4">{data.subtitle}</p>
          )}

          {/* Meta info */}
          <div className="flex items-center gap-3 text-sm text-muted-foreground mb-8">
            {data.trackCount !== undefined && (
              <span>{data.trackCount} tracks</span>
            )}
            {data.duration && (
              <>
                <span>·</span>
                <span>{data.duration}</span>
              </>
            )}
          </div>

          {/* Description */}
          {data.description && (
            <p className="text-muted-foreground text-sm mb-8 max-w-md">{data.description}</p>
          )}

          {/* CTA */}
          <div className="flex flex-col sm:flex-row gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-full bg-primary text-primary-foreground font-bold text-lg hover:bg-primary/90 transition-colors shadow-lg shadow-primary/25"
            >
              <Play className="w-5 h-5 fill-current" />
              Open in Vynyl
            </Link>
            <a
              href={`https://music.youtube.com`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-4 rounded-full border border-white/20 text-white/70 font-semibold hover:bg-white/10 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              Learn more
            </a>
          </div>
        </motion.div>

        {/* Footer */}
        <div className="mt-16 text-center text-xs text-muted-foreground/50">
          <p>Listen on Vynyl</p>
        </div>
      </div>
    </div>
  );
}
