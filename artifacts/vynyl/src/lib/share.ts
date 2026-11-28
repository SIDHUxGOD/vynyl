export interface ShareData {
  type: "track" | "playlist" | "album" | "artist";
  id: string;
  title: string;
  subtitle?: string;
  artworkUrl?: string | null;
}

interface ShareOptions {
  /** Custom text to include in share */
  customText?: string;
  /** URL override (e.g., for YouTube links) */
  url?: string;
}

function getBaseUrl(): string {
  return window.location.origin;
}

function getShareUrl(data: ShareData): string {
  const base = getBaseUrl();
  switch (data.type) {
    case "track":
      return `${base}/shared/tracks/${data.id}`;
    case "playlist":
      return `${base}/shared/playlists/${data.id}`;
    case "album":
      return `${base}/shared/albums/${data.id}`;
    case "artist":
      return `${base}/shared/artists/${data.id}`;
    default:
      return base;
  }
}

function getShareText(data: ShareData): string {
  const parts: string[] = [];
  if (data.title) parts.push(data.title);
  if (data.subtitle) parts.push(`by ${data.subtitle}`);
  return parts.join(" ") || "Check this out on Vynyl";
}

/**
 * Generate a formatted text for clipboard sharing
 */
function generateShareText(data: ShareData, options?: ShareOptions): string {
  const url = options?.url || getShareUrl(data);
  const text = options?.customText || getShareText(data);
  return `${text}\n${url}`;
}

/**
 * Share using native Web Share API (mobile)
 */
async function shareNative(data: ShareData, options?: ShareOptions): Promise<boolean> {
  if (!navigator.share) return false;

  try {
    const url = options?.url || getShareUrl(data);
    const text = options?.customText || getShareText(data);
    
    await navigator.share({
      title: data.title,
      text: text,
      url: url,
    });
    return true;
  } catch (error) {
    // User cancelled or error occurred
    return false;
  }
}

/**
 * Copy share link to clipboard
 */
async function shareToClipboard(data: ShareData, options?: ShareOptions): Promise<boolean> {
  const text = generateShareText(data, options);
  
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (error) {
    // Fallback to prompt
    window.prompt("Copy this link:", text);
    return true;
  }
}

/**
 * Share to Twitter/X
 */
function shareToTwitter(data: ShareData, options?: ShareOptions): void {
  const url = options?.url || getShareUrl(data);
  const text = encodeURIComponent(options?.customText || getShareText(data));
  const shareUrl = `https://twitter.com/intent/tweet?text=${text}&url=${encodeURIComponent(url)}`;
  window.open(shareUrl, "_blank", "width=550,height=420");
}

/**
 * Share to Facebook
 */
function shareToFacebook(data: ShareData, options?: ShareOptions): void {
  const url = options?.url || getShareUrl(data);
  const shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
  window.open(shareUrl, "_blank", "width=550,height=420");
}

/**
 * Share to WhatsApp
 */
function shareToWhatsApp(data: ShareData, options?: ShareOptions): void {
  const url = options?.url || getShareUrl(data);
  const text = encodeURIComponent(`${getShareText(data)} ${url}`);
  const shareUrl = `https://wa.me/?text=${text}`;
  window.open(shareUrl, "_blank");
}

/**
 * Share to Telegram
 */
function shareToTelegram(data: ShareData, options?: ShareOptions): void {
  const url = options?.url || getShareUrl(data);
  const text = encodeURIComponent(getShareText(data));
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${text}`;
  window.open(shareUrl, "_blank");
}

/**
 * Main share function - tries native first, falls back to clipboard
 */
export async function share(data: ShareData, options?: ShareOptions): Promise<"native" | "clipboard"> {
  // Try native share first (mobile)
  const nativeSuccess = await shareNative(data, options);
  if (nativeSuccess) return "native";
  
  // Fallback to clipboard
  await shareToClipboard(data, options);
  return "clipboard";
}

/**
 * Share with specific platform
 */
export function shareToPlatform(
  platform: "twitter" | "facebook" | "whatsapp" | "telegram" | "clipboard",
  data: ShareData,
  options?: ShareOptions
): Promise<boolean> | void {
  switch (platform) {
    case "twitter":
      return shareToTwitter(data, options);
    case "facebook":
      return shareToFacebook(data, options);
    case "whatsapp":
      return shareToWhatsApp(data, options);
    case "telegram":
      return shareToTelegram(data, options);
    case "clipboard":
      return shareToClipboard(data, options);
    default:
      return share(data, options).then(() => true);
  }
}

/**
 * Get all available share platforms
 */
export function getAvailablePlatforms(): Array<{
  id: "native" | "clipboard" | "twitter" | "facebook" | "whatsapp" | "telegram";
  name: string;
  icon: string;
}> {
  const platforms: Array<{
    id: "native" | "clipboard" | "twitter" | "facebook" | "whatsapp" | "telegram";
    name: string;
    icon: string;
  }> = [];

  if (typeof navigator.share === 'function') {
    platforms.push({ id: "native", name: "Share", icon: "share" });
  }

  platforms.push(
    { id: "clipboard", name: "Copy Link", icon: "link" },
    { id: "twitter", name: "Twitter", icon: "twitter" },
    { id: "facebook", name: "Facebook", icon: "facebook" },
    { id: "whatsapp", name: "WhatsApp", icon: "whatsapp" },
    { id: "telegram", name: "Telegram", icon: "telegram" }
  );

  return platforms;
}
