import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Link, Check, Loader2, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  share,
  shareToPlatform,
  getAvailablePlatforms,
  ShareData,
} from "@/lib/share";
import { useToast } from "@/hooks/use-toast";

interface ShareSheetProps {
  data: ShareData;
  onClose: () => void;
}

export function ShareSheet({ data, onClose }: ShareSheetProps) {
  const [isSharing, setIsSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  const platforms = getAvailablePlatforms();

  const handleShare = async (platformId: string) => {
    setIsSharing(true);
    try {
      if (platformId === "native") {
        await share(data);
        onClose();
      } else if (platformId === "clipboard") {
        await shareToPlatform("clipboard", data);
        setCopied(true);
        setTimeout(() => onClose(), 1000);
      } else {
        shareToPlatform(platformId as any, data);
        onClose();
      }
    } catch (error) {
      toast({
        title: "Share failed",
        description: "Could not share content. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <motion.div
      className="fixed inset-0 z-[200] flex items-center justify-center p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      {/* Backdrop - fully opaque to hide all background content */}
      <div
        className="absolute inset-0"
        style={{ background: "rgba(0,0,0,0.92)", backdropFilter: "blur(20px) saturate(180%)" }}
        onClick={onClose}
      />

      {/* Modal */}
      <motion.div
        className="relative w-full max-w-sm rounded-3xl overflow-hidden shadow-2xl border border-white/10"
        style={{ background: "rgba(18,18,18,1)" }}
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        transition={{ type: "spring", stiffness: 400, damping: 30 }}
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary/15 flex items-center justify-center">
              <Share2 className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Share {data.type}</h3>
              <p className="text-sm text-white/50 truncate max-w-[200px]">
                {data.title}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/8 flex items-center justify-center text-white/50 hover:text-white hover:bg-white/12 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Preview card */}
        <div className="px-6 mb-4">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/5 border border-white/8">
            {data.artworkUrl ? (
              <img
                src={data.artworkUrl}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-xl object-cover flex-shrink-0"
                alt={data.title}
              />
            ) : (
              <div
                className="w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "linear-gradient(135deg, #ca8a04, #ea580c)" }}
              >
                <span className="text-xl font-bold text-white">
                  {data.title.charAt(0).toUpperCase()}
                </span>
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white truncate">
                {data.title}
              </p>
              {data.subtitle && (
                <p className="text-xs text-white/50 truncate mt-0.5">{data.subtitle}</p>
              )}
            </div>
          </div>
        </div>

        {/* Share buttons grid */}
        <div className="px-6 pb-6">
          <div className="grid grid-cols-3 gap-3">
            {platforms.map((platform) => (
              <motion.button
                key={platform.id}
                whileTap={{ scale: 0.95 }}
                onClick={() => handleShare(platform.id)}
                disabled={isSharing}
                className={cn(
                  "flex flex-col items-center gap-2.5 p-4 rounded-2xl transition-colors",
                  "bg-white/5 hover:bg-white/10 border border-white/8",
                  isSharing && "opacity-50"
                )}
              >
                {isSharing ? (
                  <Loader2 className="w-6 h-6 text-white/60 animate-spin" />
                ) : platform.id === "clipboard" && copied ? (
                  <Check className="w-6 h-6 text-green-400" />
                ) : platform.id === "native" ? (
                  <Share2 className="w-6 h-6 text-white/60" />
                ) : platform.id === "clipboard" ? (
                  <Link className="w-6 h-6 text-white/60" />
                ) : (
                  <PlatformIcon platform={platform.id} />
                )}
                <span className="text-xs font-medium text-white/70">
                  {platform.id === "clipboard" && copied ? "Copied!" : platform.name}
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function PlatformIcon({ platform }: { platform: string }) {
  const iconClass = "w-6 h-6";
  
  switch (platform) {
    case "twitter":
      return (
        <svg className={iconClass} viewBox="0 0 24 24" fill="currentColor">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case "facebook":
      return (
        <svg className={iconClass} viewBox="0 0 24 24" fill="currentColor">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      );
    case "whatsapp":
      return (
        <svg className={iconClass} viewBox="0 0 24 24" fill="currentColor">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
        </svg>
      );
    case "telegram":
      return (
        <svg className={iconClass} viewBox="0 0 24 24" fill="currentColor">
          <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
        </svg>
      );
    default:
      return <Share2 className={iconClass} />;
  }
}

/**
 * Simple share button component
 */
export function ShareButton({
  data,
  className,
  variant = "ghost",
  size = "sm",
  label,
}: {
  data: ShareData;
  className?: string;
  variant?: "ghost" | "outline" | "default";
  size?: "sm" | "md" | "lg";
  label?: string;
}) {
  const [showSheet, setShowSheet] = useState(false);

  const sizeClasses = {
    sm: "w-8 h-8",
    md: "w-10 h-10",
    lg: "w-12 h-12",
  };

  const iconSizes = {
    sm: "w-4 h-4",
    md: "w-5 h-5",
    lg: "w-6 h-6",
  };

  return (
    <>
      <motion.button
        whileTap={{ scale: 0.9 }}
        onClick={() => setShowSheet(true)}
        className={cn(
          label ? "flex items-center gap-1.5" : "rounded-full flex items-center justify-center",
          !label && sizeClasses[size],
          variant === "ghost" && "bg-white/10 hover:bg-white/15 text-white/70 hover:text-white",
          variant === "outline" && "border border-white/20 hover:bg-white/10 text-white/70 hover:text-white",
          variant === "default" && "bg-primary text-primary-foreground hover:bg-primary/90",
          className
        )}
      >
        <Share2 className={iconSizes[size]} />
        {label && <span>{label}</span>}
      </motion.button>

      <AnimatePresence>
        {showSheet && (
          <ShareSheet data={data} onClose={() => setShowSheet(false)} />
        )}
      </AnimatePresence>
    </>
  );
}
