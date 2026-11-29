import type React from "react";
import { Sparkles, Flame, Radio, Headphones, Music2, Compass } from "lucide-react";

export interface Mood {
  label: string;
  sublabel: string;
  emoji: string;
  gradient: string;
  query: string;
}

export interface Genre {
  label: string;
  emoji: string;
  query: string;
}

export interface DailyMix {
  title: string;
  subtitle: string;
  icon: React.ElementType;
  gradient: string;
  query: string;
  color: string;
}

const BASE_MOODS: Mood[] = [
  {
    label: "Chill",
    sublabel: "Lo-fi & mellow",
    emoji: "🌙",
    gradient: "linear-gradient(135deg, #1e293b 0%, #312e81 100%)",
    query: "chill lofi beats relaxing music",
  },
  {
    label: "Energy",
    sublabel: "Workout & hype",
    emoji: "⚡",
    gradient: "linear-gradient(135deg, #7c2d12 0%, #dc2626 100%)",
    query: "high energy workout pump up hits",
  },
  {
    label: "Focus",
    sublabel: "Deep work",
    emoji: "🎧",
    gradient: "linear-gradient(135deg, #064e3b 0%, #0d9488 100%)",
    query: "ambient instrumental focus study music",
  },
  {
    label: "Party",
    sublabel: "Dance & club",
    emoji: "🪩",
    gradient: "linear-gradient(135deg, #701a75 0%, #db2777 100%)",
    query: "party dance club hits",
  },
  {
    label: "Feels",
    sublabel: "Late night acoustic",
    emoji: "💜",
    gradient: "linear-gradient(135deg, #3b0764 0%, #6d28d9 100%)",
    query: "emotional acoustic indie sad songs",
  },
  {
    label: "Drive",
    sublabel: "Night cruise",
    emoji: "🚗",
    gradient: "linear-gradient(135deg, #0f172a 0%, #0369a1 100%)",
    query: "night drive synthwave pop hits",
  },
];

export function getMoodsForLanguages(languages: string[]): Mood[] {
  const primary = languages[0]?.trim();
  if (!primary || primary.toLowerCase() === "english") {
    return BASE_MOODS;
  }
  return BASE_MOODS.map((mood) => ({
    ...mood,
    query: `${primary} ${mood.query}`,
  }));
}

export function getDailyMixes(
  languages: string[],
  likedArtists: string[],
  searchHistory: string[],
): DailyMix[] {
  const lang = languages[0]?.trim() || "English";
  const topArtist = likedArtists[0]?.trim();
  const recentQuery = searchHistory[0]?.trim();

  return [
    {
      title: "Daily Mix 1",
      subtitle: topArtist ? `Inspired by ${topArtist}` : `${lang} favorites & picks`,
      icon: Sparkles,
      gradient: "linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)",
      query: topArtist ? `${topArtist} top songs mix` : `${lang} top hits mix`,
      color: "#818cf8",
    },
    {
      title: "Daily Mix 2",
      subtitle: recentQuery ? `Based on "${recentQuery}"` : "Fresh discoveries",
      icon: Compass,
      gradient: "linear-gradient(135deg, #059669 0%, #0d9488 100%)",
      query: recentQuery ? `${recentQuery} radio` : `${lang} indie new music`,
      color: "#34d399",
    },
    {
      title: "Hot Right Now",
      subtitle: "Trending & viral tracks",
      icon: Flame,
      gradient: "linear-gradient(135deg, #ea580c 0%, #e11d48 100%)",
      query: `${lang} viral trending songs`,
      color: "#fb923c",
    },
    {
      title: "Late Night Radio",
      subtitle: "Smooth after-hours",
      icon: Radio,
      gradient: "linear-gradient(135deg, #1d4ed8 0%, #4338ca 100%)",
      query: `${lang} chill r&b late night`,
      color: "#60a5fa",
    },
    {
      title: "Deep Cuts",
      subtitle: "Hidden gems for you",
      icon: Headphones,
      gradient: "linear-gradient(135deg, #7e22ce 0%, #be185d 100%)",
      query: `${lang} underrated acoustic gems`,
      color: "#c084fc",
    },
    {
      title: "All-Time Classics",
      subtitle: "Timeless replays",
      icon: Music2,
      gradient: "linear-gradient(135deg, #b45309 0%, #dc2626 100%)",
      query: `${lang} greatest hits classics`,
      color: "#fbbf24",
    },
  ];
}
