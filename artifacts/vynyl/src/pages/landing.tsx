import { useState, useEffect, useRef } from "react";
import { motion, useScroll, useTransform, AnimatePresence, useMotionValue, useSpring } from "framer-motion";
import {
  Disc3, Play, Music2, Zap, Heart, ListMusic, Globe, ChevronRight,
  Headphones, Radio, Sparkles, Star, ArrowRight, Check, ChevronDown,
  Mic2, Share2, BarChart3, Shield, Clock, Smartphone, Download,
  Volume2, SkipForward, Repeat, Shuffle, Search, Library, Plus,
  Wifi, WifiOff, Moon, Sun, Palette, Layers, Gauge, MessageCircle,
  Home, User, Pause,
} from "lucide-react";
import { useLocation } from "wouter";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

const GENRES = [
  "Punjabi", "Hip-Hop", "K-Pop", "Bollywood", "R&B", "Latin",
  "Afrobeats", "Indie", "Classical", "EDM", "Jazz", "Rock",
  "Tamil", "Telugu", "Arabic", "Japanese", "Spanish", "French",
];

const FEATURES = [
  {
    icon: Disc3,
    title: "Vinyl-Inspired Design",
    desc: "A warm, premium aesthetic that makes music feel tangible again. Every detail crafted for delight.",
    color: "#f59e0b",
  },
  {
    icon: Globe,
    title: "Personalized Feed",
    desc: "Music curated to your taste — artists, languages, and genres you actually love.",
    color: "#8b5cf6",
  },
  {
    icon: Zap,
    title: "Instant Streaming",
    desc: "Play any track instantly. Queue it, shuffle it, skip it. Full control at your fingertips.",
    color: "#0ea5e9",
  },
  {
    icon: Heart,
    title: "Your Library",
    desc: "Like tracks, build playlists, follow artists. Everything saved to your account.",
    color: "#f43f5e",
  },
  {
    icon: ListMusic,
    title: "Smart Queue",
    desc: "Fullscreen player with queue, similar tracks autoplay, and smooth visualizations.",
    color: "#10b981",
  },
  {
    icon: Music2,
    title: "All Genres",
    desc: "From Punjabi to K-Pop to hip-hop — unlimited music in every language.",
    color: "#f97316",
  },
];

const DETAILED_FEATURES = [
  {
    icon: Headphones,
    title: "Background Playback",
    desc: "Keep listening while you browse other apps. Lock your screen, switch tabs — music never stops.",
    color: "#f59e0b",
    tag: "Core",
  },
  {
    icon: Share2,
    title: "Share Anything",
    desc: "Share tracks, playlists, and artists to any app. WhatsApp, Instagram, Twitter — one tap away.",
    color: "#8b5cf6",
    tag: "Social",
  },
  {
    icon: Search,
    title: "Smart Search",
    desc: "Find any song, artist, or album. Search across YouTube Music's entire catalog instantly.",
    color: "#0ea5e9",
    tag: "Core",
  },
  {
    icon: Library,
    title: "Personal Library",
    desc: "Like tracks, save albums, follow artists. Your music collection, always synced.",
    color: "#f43f5e",
    tag: "Core",
  },
  {
    icon: Sparkles,
    title: "AI Discovery",
    desc: "Our algorithm learns your taste and suggests music you'll actually love. Not random — personal.",
    color: "#10b981",
    tag: "Smart",
  },
  {
    icon: Gauge,
    title: "Blazing Fast",
    desc: "No loading screens. No buffering. Tap a song and it plays in under a second.",
    color: "#f97316",
    tag: "Performance",
  },
  {
    icon: Smartphone,
    title: "PWA Install",
    desc: "Install Vynyl on your phone for a native app experience. Works offline for cached tracks.",
    color: "#06b6d4",
    tag: "Mobile",
  },
  {
    icon: Moon,
    title: "Sleep Timer",
    desc: "Fall asleep to music. Set a timer and Vynyl stops automatically — no battery drain.",
    color: "#8b5cf6",
    tag: "Quality of Life",
  },
];

const STEPS = [
  {
    num: "01",
    icon: Headphones,
    title: "Create your account",
    desc: "Sign in with Google, GitHub, or email. Takes seconds, no credit card needed.",
    color: "#f59e0b",
  },
  {
    num: "02",
    icon: Sparkles,
    title: "Tell us your taste",
    desc: "Pick your favorite artists and languages. We learn what you love instantly.",
    color: "#8b5cf6",
  },
  {
    num: "03",
    icon: Play,
    title: "Start listening",
    desc: "Your personalized feed is ready. Hit play and explore music made for you.",
    color: "#10b981",
  },
];

const TESTIMONIALS = [
  {
    name: "Priya S.",
    role: "Music Explorer",
    text: "Finally a music app that understands Punjabi AND English music. The queue feature is addictive — I've discovered so many new artists.",
    avatar: "#f59e0b",
    rating: 5,
  },
  {
    name: "Alex K.",
    role: "Playlist Curator",
    text: "The vinyl-inspired design is gorgeous. It makes browsing music feel like an experience, not just a utility. Absolutely beautiful.",
    avatar: "#8b5cf6",
    rating: 5,
  },
  {
    name: "Sam R.",
    role: "Daily Listener",
    text: "I've tried every music app out there. Vynyl's personalized feed actually gets my taste right from day one. Switched permanently.",
    avatar: "#10b981",
    rating: 5,
  },
  {
    name: "Maya T.",
    role: "Indie Fan",
    text: "The search is incredibly fast. I can find any song from any language in under a second. The background play works flawlessly too.",
    avatar: "#f43f5e",
    rating: 5,
  },
  {
    name: "Jordan L.",
    role: "Hip-Hop Head",
    text: "Love the smart queue — it autoplay similar tracks that actually match what I'm listening to. No more skipping every other song.",
    avatar: "#0ea5e9",
    rating: 5,
  },
  {
    name: "Nina P.",
    role: "Bollywood Lover",
    text: "Best music app I've used on mobile. The PWA installs like a native app and the sleep timer is a lifesaver at night.",
    avatar: "#f97316",
    rating: 5,
  },
];

const FAQ = [
  {
    q: "Is Vynyl free to use?",
    a: "Yes! Vynyl is completely free. Sign in with your preferred method and start listening immediately. No hidden fees, no premium tiers.",
  },
  {
    q: "What music sources does Vynyl use?",
    a: "Vynyl streams from YouTube Music's vast catalog, giving you access to virtually every song ever made — over 100 million tracks across 100+ languages.",
  },
  {
    q: "Can I use Vynyl on my phone?",
    a: "Absolutely. Vynyl is a Progressive Web App — install it on your phone for a native-like experience with background playback, offline caching, and more.",
  },
  {
    q: "How does the personalized feed work?",
    a: "We analyze your listening history, liked tracks, and followed artists to curate a feed that matches your unique taste. The more you use it, the better it gets.",
  },
  {
    q: "Can I create playlists?",
    a: "Yes! Create unlimited playlists, add tracks from any source, reorder them, and share them with friends.",
  },
  {
    q: "Does background playback work on mobile?",
    a: "Yes! On Android, background playback works in the browser and as a PWA. On iOS, it works as a PWA install. Lock your screen — music keeps playing.",
  },
  {
    q: "Can I share music with friends?",
    a: "Absolutely. Share tracks, playlists, and artists to any app — WhatsApp, Instagram, Twitter, or copy a direct link.",
  },
];

const COMPARISON = [
  { feature: "Free forever", vynyl: true, others: "Limited" },
  { feature: "Background playback", vynyl: true, others: "Premium only" },
  { feature: "Personalized feed", vynyl: true, others: "Limited" },
  { feature: "Smart queue", vynyl: true, others: false },
  { feature: "PWA install", vynyl: true, others: false },
  { feature: "Sleep timer", vynyl: true, others: "Premium only" },
  { feature: "100+ languages", vynyl: true, others: "Limited" },
  { feature: "Instant search", vynyl: true, others: "Slow" },
];

// ─── Marquee ────────────────────────────────────────────────────────────
function Marquee() {
  return (
    <div className="relative z-10 py-6 overflow-hidden border-y border-white/5"
      style={{ background: "rgba(255,255,255,0.01)" }}>
      <div className="flex whitespace-nowrap animate-marquee">
        {[...GENRES, ...GENRES].map((genre, i) => (
          <span key={i} className="mx-6 text-sm font-bold text-white/10 uppercase tracking-widest flex items-center gap-3">
            <span className="w-1.5 h-1.5 rounded-full bg-primary/30" />
            {genre}
          </span>
        ))}
      </div>
      <style>{`
        @keyframes marquee { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }
        .animate-marquee { animation: marquee 40s linear infinite; }
      `}</style>
    </div>
  );
}

// ─── Animated Counter ───────────────────────────────────────────────────
function AnimatedCounter({ target, suffix = "" }: { target: number; suffix?: string }) {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAnimated.current) {
          hasAnimated.current = true;
          const duration = 1500;
          const start = Date.now();
          const animate = () => {
            const elapsed = Date.now() - start;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            setCount(Math.floor(eased * target));
            if (progress < 1) requestAnimationFrame(animate);
          };
          animate();
        }
      },
      { threshold: 0.5 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [target]);

  return <span ref={ref}>{count}{suffix}</span>;
}

export default function Landing() {
  const [, setLocation] = useLocation();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const heroY = useTransform(scrollYProgress, [0, 1], [0, 150]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const heroScale = useTransform(scrollYProgress, [0, 0.5], [1, 0.95]);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      setSubscribed(true);
      setEmail("");
    }
  };

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">

      {/* Ambient glows */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-25%] left-[50%] -translate-x-1/2 w-[900px] h-[900px] rounded-full"
          style={{ background: "radial-gradient(circle, hsl(35 92% 52% / 0.08) 0%, transparent 65%)" }} />
        <div className="absolute bottom-[-10%] left-[-10%] w-[600px] h-[600px] rounded-full"
          style={{ background: "radial-gradient(circle, hsl(260 70% 50% / 0.05) 0%, transparent 65%)" }} />
        <div className="absolute top-[30%] right-[-5%] w-[500px] h-[500px] rounded-full"
          style={{ background: "radial-gradient(circle, hsl(200 90% 50% / 0.04) 0%, transparent 65%)" }} />
        <div className="absolute top-[60%] left-[20%] w-[400px] h-[400px] rounded-full"
          style={{ background: "radial-gradient(circle, hsl(150 80% 50% / 0.03) 0%, transparent 65%)" }} />
      </div>

      {/* Grid texture overlay */}
      <div className="fixed inset-0 pointer-events-none opacity-[0.015]"
        style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)", backgroundSize: "60px 60px" }} />

      {/* Nav */}
      <nav className="relative z-20 flex items-center justify-between px-6 sm:px-10 pt-6 sm:pt-8 max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center gap-2.5"
        >
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shadow-lg"
            style={{ background: "linear-gradient(135deg, hsl(35 92% 52%) 0%, hsl(20 90% 45%) 100%)" }}>
            <Disc3 className="w-5 h-5 text-white" />
          </div>
          <span className="font-black text-xl tracking-tighter"
            style={{ background: "linear-gradient(90deg, hsl(35 92% 65%) 0%, hsl(20 85% 72%) 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
            vynyl
          </span>
        </motion.div>
        <motion.button
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => setLocation("/login")}
          className="px-5 py-2.5 rounded-full text-sm font-bold border border-white/15 hover:border-white/30 hover:bg-white/5 transition-all backdrop-blur-sm"
        >
          Sign in
        </motion.button>
      </nav>

      {/* ══════════ HERO ══════════ */}
      <motion.section ref={heroRef}
        style={{ y: heroY, opacity: heroOpacity, scale: heroScale }}
        className="relative z-10 flex flex-col items-center text-center px-6 sm:px-10 pt-14 sm:pt-20 pb-16 max-w-5xl mx-auto">

        {/* Animated vinyl record */}
        <motion.div
          initial={{ opacity: 0, scale: 0.7, rotate: -30 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ duration: 0.9, ease: [0.23, 1, 0.32, 1] }}
          className="relative mb-10 sm:mb-14"
        >
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            className="w-40 h-40 sm:w-52 sm:h-52 rounded-full relative"
            style={{
              background: "conic-gradient(from 0deg, #111 0%, #1e1e1e 10%, #111 20%, #1a1a1a 30%, #111 40%, #1c1c1c 50%, #111 60%, #1e1e1e 70%, #111 80%, #1a1a1a 90%, #111 100%)",
              boxShadow: "0 0 80px hsl(35 92% 52% / 0.3), 0 40px 80px rgba(0,0,0,0.8), inset 0 0 40px rgba(0,0,0,0.5)",
            }}
          >
            {[22, 30, 38, 46, 54, 62, 70].map(r => (
              <div key={r} className="absolute inset-0 rounded-full"
                style={{ margin: `${r / 2}%`, border: "1px solid rgba(255,255,255,0.04)" }} />
            ))}
            <div className="absolute inset-0 rounded-full"
              style={{ background: "linear-gradient(135deg, rgba(255,255,255,0.06) 0%, transparent 40%, rgba(255,255,255,0.02) 60%, transparent 100%)" }} />
            <div className="absolute inset-[30%] rounded-full flex items-center justify-center"
              style={{ background: "linear-gradient(135deg, hsl(35 92% 52%) 0%, hsl(20 90% 45%) 100%)", boxShadow: "inset 0 2px 8px rgba(0,0,0,0.3)" }}>
              <Disc3 className="w-6 h-6 text-white sm:w-8 sm:h-8" />
            </div>
          </motion.div>

          <motion.button
            onClick={() => setLocation("/login")}
            whileHover={{ scale: 1.15, boxShadow: "0 0 40px hsl(35 92% 52% / 0.6)" }}
            whileTap={{ scale: 0.92 }}
            className="absolute -bottom-3 -right-3 w-14 h-14 rounded-full flex items-center justify-center shadow-2xl border-2 border-black/50"
            style={{ background: "linear-gradient(135deg, hsl(35 92% 55%) 0%, hsl(20 90% 48%) 100%)" }}
          >
            <Play className="w-6 h-6 text-white fill-white ml-0.5" />
          </motion.button>

          {["🎵", "🎶", "♪"].map((note, i) => (
            <motion.span
              key={i}
              className="absolute text-lg pointer-events-none select-none"
              style={{ top: `${10 + i * 25}%`, left: i % 2 === 0 ? "-20%" : "105%" }}
              animate={{ y: [0, -30, 0], opacity: [0.3, 0.7, 0.3], rotate: [0, 15, -15, 0] }}
              transition={{ duration: 3 + i, repeat: Infinity, delay: i * 0.8, ease: "easeInOut" }}
            >
              {note}
            </motion.span>
          ))}
        </motion.div>

        {/* Headline */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}
        >
          <div className="relative">
            <h1 className="text-5xl sm:text-7xl md:text-8xl font-black tracking-tighter" style={{ lineHeight: "1.2", background: "linear-gradient(90deg, hsl(35 92% 70%) 0%, hsl(20 85% 75%) 50%, hsl(35 92% 70%) 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              vynyl
            </h1>
          </div>
          <p className="text-xl sm:text-2xl md:text-3xl text-white/50 font-medium max-w-lg mx-auto leading-snug mb-2">
            Your personal music universe,{" "}
            <span className="text-white/90 font-bold">beautifully crafted</span>.
          </p>
          <p className="text-sm sm:text-base text-white/30 max-w-md mx-auto leading-relaxed">
            Stream anything. Build playlists. Discover music that actually fits your taste.
          </p>
        </motion.div>

        {/* CTA buttons */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="flex flex-col sm:flex-row items-center gap-3 mt-10"
        >
          <motion.button
            whileHover={{ scale: 1.04, boxShadow: "0 0 50px hsl(35 92% 52% / 0.35)" }}
            whileTap={{ scale: 0.97 }}
            onClick={() => setLocation("/login")}
            className="flex items-center gap-2.5 px-9 py-4 rounded-2xl text-base font-bold shadow-2xl shadow-primary/30 transition-all"
            style={{ background: "linear-gradient(135deg, hsl(35 92% 52%) 0%, hsl(20 90% 45%) 100%)", color: "white" }}
          >
            Get Started — it's free <ArrowRight className="w-4 h-4" />
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => setLocation("/login")}
            className="flex items-center gap-2 px-8 py-4 rounded-2xl text-base font-bold border border-white/10 hover:border-white/25 hover:bg-white/5 transition-all backdrop-blur-sm"
          >
            Sign in
          </motion.button>
        </motion.div>

        {/* Social proof pill */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
          className="mt-10 flex items-center gap-3 px-5 py-2.5 rounded-full border border-white/6"
          style={{ background: "rgba(255,255,255,0.02)" }}
        >
          <div className="flex -space-x-2">
            {["#f59e0b", "#8b5cf6", "#0ea5e9", "#f43f5e", "#10b981"].map((c, i) => (
              <div key={c} className="w-6 h-6 rounded-full border-2 border-black/40 flex-shrink-0"
                style={{ background: c, zIndex: 5 - i }} />
            ))}
          </div>
          <p className="text-xs text-white/35 font-medium">Loved by music lovers worldwide</p>
        </motion.div>
      </motion.section>

      {/* ══════════ GENRE MARQUEE ══════════ */}
      <Marquee />

      {/* ══════════ STATS ══════════ */}
      <section className="relative z-10 px-6 sm:px-10 pt-20 pb-20 max-w-5xl mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { value: 30, suffix: "M+", label: "Songs Available", icon: Music2 },
            { value: 100, suffix: "+", label: "Languages", icon: Globe },
            { value: 0, suffix: "$", label: "Forever Free", icon: Heart },
            { value: 1, suffix: "s", label: "Instant Play", icon: Zap },
          ].map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: i * 0.08 }}
              className="rounded-2xl p-5 text-center border border-white/5 backdrop-blur-sm"
              style={{ background: "rgba(255,255,255,0.02)" }}
            >
              <s.icon className="w-5 h-5 mx-auto mb-2 text-white/25" />
              <p className="text-2xl sm:text-3xl font-black tracking-tight"
                style={{ background: "linear-gradient(135deg, hsl(35 92% 65%) 0%, hsl(20 85% 72%) 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                <AnimatedCounter target={s.value} suffix={s.suffix} />
              </p>
              <p className="text-xs text-white/30 mt-1 font-medium">{s.label}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ══════════ HOW IT WORKS ══════════ */}
      <section id="how-it-works" className="relative z-10 px-6 sm:px-10 pb-24 max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-14"
        >
          <p className="text-xs font-bold text-primary/60 uppercase tracking-[0.2em] mb-3">Simple Setup</p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white/90">
            Start listening in 3 steps
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
          <div className="hidden md:block absolute top-[52px] left-[20%] right-[20%] h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
          {STEPS.map((step, i) => (
            <motion.div
              key={step.num}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.12 }}
              className="relative text-center"
            >
              <div className="relative inline-flex mb-6">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center border border-white/8 relative z-10"
                  style={{ background: `${step.color}12` }}>
                  <step.icon className="w-7 h-7" style={{ color: step.color }} />
                </div>
                <span className="absolute -top-2 -right-2 text-[10px] font-black text-white/15 tracking-wider">{step.num}</span>
              </div>
              <h3 className="text-lg font-bold text-white mb-2">{step.title}</h3>
              <p className="text-sm text-white/35 leading-relaxed max-w-xs mx-auto">{step.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ══════════ FEATURES GRID ══════════ */}
      <section id="features" className="relative z-10 px-6 sm:px-10 pb-24 max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-14"
        >
          <p className="text-xs font-bold text-primary/60 uppercase tracking-[0.2em] mb-3">Features</p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white/90">
            Everything you need, nothing you don't
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.45, delay: i * 0.07 }}
              whileHover={{ y: -4, borderColor: "rgba(255,255,255,0.12)" }}
              className="rounded-2xl p-6 border border-white/5 transition-all group backdrop-blur-sm"
              style={{ background: "rgba(255,255,255,0.02)" }}
            >
              <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-5 transition-all group-hover:scale-110 duration-300"
                style={{ background: `${f.color}15` }}>
                <f.icon className="w-5 h-5" style={{ color: f.color }} />
              </div>
              <h3 className="text-base font-bold text-white mb-2">{f.title}</h3>
              <p className="text-sm text-white/35 leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ══════════ DETAILED FEATURE SHOWCASE ══════════ */}
      <section className="relative z-10 px-6 sm:px-10 pb-24 max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-14"
        >
          <p className="text-xs font-bold text-primary/60 uppercase tracking-[0.2em] mb-3">Deep Dive</p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white/90">
            Built for music lovers
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {DETAILED_FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: i * 0.06 }}
              whileHover={{ borderColor: "rgba(255,255,255,0.1)" }}
              className="flex items-start gap-4 rounded-2xl p-5 border border-white/5 transition-all backdrop-blur-sm"
              style={{ background: "rgba(255,255,255,0.02)" }}
            >
              <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: `${f.color}12` }}>
                <f.icon className="w-5 h-5" style={{ color: f.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-sm font-bold text-white">{f.title}</h3>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border border-white/8 text-white/25">{f.tag}</span>
                </div>
                <p className="text-xs text-white/35 leading-relaxed">{f.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ══════════ APP PREVIEW ══════════ */}
      <section className="relative z-10 px-6 sm:px-10 pb-24 max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-14"
        >
          <p className="text-xs font-bold text-primary/60 uppercase tracking-[0.2em] mb-3">Experience</p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white/90">
            Music, beautifully presented
          </h2>
        </motion.div>

        {/* Phone mockup */}
        <div className="flex justify-center">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, ease: [0.23, 1, 0.32, 1] }}
            className="relative w-[280px] sm:w-[320px]"
          >
            {/* Phone frame */}
            <div className="relative rounded-[3rem] border-2 border-white/10 overflow-hidden shadow-2xl shadow-black/50"
              style={{ background: "linear-gradient(180deg, hsl(0 0% 8%) 0%, hsl(0 0% 5%) 100%)", paddingBottom: "210%" }}>
              {/* Notch */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-7 rounded-b-2xl bg-black z-20" />

              {/* Screen content */}
              <div className="absolute inset-0 overflow-hidden">
                {/* Status bar */}
                <div className="flex items-center justify-between px-6 pt-10 pb-2 text-[10px] text-white/40 font-medium">
                  <span>9:41</span>
                  <div className="flex items-center gap-1">
                    <Wifi className="w-3 h-3" />
                    <span>64%</span>
                  </div>
                </div>

                {/* Tune Your Vibe */}
                <div className="px-4 mb-3">
                  <div className="flex items-center gap-1.5 mb-2.5">
                    <Sparkles className="w-3 h-3 text-primary" />
                    <p className="text-[10px] font-bold text-white/50 uppercase tracking-wider">Tune Your Vibe</p>
                  </div>
                  <div className="flex gap-2 overflow-hidden">
                    <span className="px-3 py-1.5 rounded-full text-[10px] font-semibold text-black shrink-0"
                      style={{ background: "linear-gradient(135deg, hsl(35 92% 52%), hsl(20 90% 45%))" }}>For You</span>
                    <span className="px-3 py-1.5 rounded-full text-[10px] font-medium text-white/50 border border-white/8 bg-white/[0.03]">Dhol Beat</span>
                    <span className="px-3 py-1.5 rounded-full text-[10px] font-medium text-white/50 border border-white/8 bg-white/[0.03]">Sad Vibes</span>
                  </div>
                </div>

                {/* Greeting card */}
                <div className="mx-3 rounded-2xl p-3.5 mb-3 border border-white/[0.06]"
                  style={{ background: "linear-gradient(135deg, rgba(249,115,22,0.06) 0%, rgba(239,68,68,0.03) 100%)" }}>
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="text-[8px] font-bold text-white/30 uppercase tracking-wider mb-0.5">Thursday, Aug 6</p>
                      <p className="text-sm font-serif font-bold text-white">Hey SIDHUxGOD <span className="inline-block">🎵</span></p>
                    </div>
                    <div className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                      style={{ background: "linear-gradient(135deg, hsl(35 92% 52%), hsl(20 90% 45%))" }}>S</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "hsl(35 92% 52%)" }}>Clocking Out</span>
                    <span className="w-1 h-1 rounded-full bg-primary/40" />
                    <span className="text-[9px] text-white/35">Time for your personal soundtrack</span>
                  </div>
                  <span className="inline-block mt-2 px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider border"
                    style={{ color: "hsl(35 92% 52%)", borderColor: "hsl(35 92% 52% / 0.3)" }}>Punjabi</span>
                </div>

                {/* Trending card */}
                <div className="mx-3 rounded-2xl mb-3 border border-white/[0.06] overflow-hidden"
                  style={{ background: "linear-gradient(135deg, rgba(249,115,22,0.08) 0%, rgba(15,15,15,0.95) 60%)" }}>
                  <div className="flex items-stretch">
                    {/* Text content */}
                    <div className="flex-1 p-3.5 min-w-0">
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <span className="text-[9px]">🔥</span>
                        <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "hsl(35 92% 52%)" }}>Trending #1</p>
                      </div>
                      <p className="text-[12px] font-serif font-bold text-white leading-tight mb-0.5 truncate">Power Of Bhangra 31 No...</p>
                      <p className="text-[9px] text-white/35 mb-2.5">Romey Gill</p>
                      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full w-fit text-[10px] font-semibold text-black"
                        style={{ background: "linear-gradient(135deg, hsl(35 92% 52%), hsl(20 90% 45%))" }}>
                        <Play className="w-3 h-3" fill="currentColor" />
                        Play Now
                      </div>
                    </div>
                    {/* Album art */}
                    <div className="w-20 h-20 m-3 rounded-xl overflow-hidden shrink-0"
                      style={{ background: "linear-gradient(135deg, hsl(200 60% 30%), hsl(280 50% 25%))" }} />
                  </div>
                </div>

                {/* Daily Mixes */}
                <div className="px-4 mb-3">
                  <div className="flex items-center gap-1.5 mb-2">
                    <Music2 className="w-3 h-3 text-primary" />
                    <div>
                      <p className="text-[11px] font-bold text-white">Daily Mixes</p>
                      <p className="text-[8px] text-white/30">Curated for this moment</p>
                    </div>
                  </div>
                  <div className="flex gap-2 overflow-hidden">
                    <div className="flex-1 min-w-0 rounded-xl border border-white/[0.06] overflow-hidden"
                      style={{ background: "linear-gradient(135deg, hsl(150 40% 15%), hsl(180 30% 10%))" }}>
                      <div className="w-full aspect-square" style={{ background: "linear-gradient(135deg, hsl(150 40% 20% / 0.5), hsl(180 30% 15% / 0.5))" }} />
                      <div className="p-2">
                        <p className="text-[9px] font-semibold text-white/70 truncate">Daily Mix 1</p>
                      </div>
                    </div>
                    <div className="flex-1 min-w-0 rounded-xl border border-white/[0.06] overflow-hidden"
                      style={{ background: "linear-gradient(135deg, hsl(35 50% 15%), hsl(20 40% 10%))" }}>
                      <div className="w-full aspect-square" style={{ background: "linear-gradient(135deg, hsl(35 50% 20% / 0.5), hsl(20 40% 15% / 0.5))" }} />
                      <div className="p-2">
                        <p className="text-[9px] font-semibold text-white/70 truncate">Daily Mix 2</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom nav */}
                <div className="absolute bottom-0 left-0 right-0 flex items-center justify-around py-3 px-4 border-t border-white/5"
                  style={{ background: "hsl(0 0% 5% / 0.95)" }}>
                  {/* Discover - active pill */}
                  <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full"
                    style={{ background: "linear-gradient(135deg, hsl(35 92% 52%), hsl(20 90% 45%))" }}>
                    <Home className="w-3.5 h-3.5 text-black" />
                    <span className="text-[10px] font-bold text-black">Discover</span>
                  </div>
                  {/* Search */}
                  <Search className="w-5 h-5 text-white/30" />
                  {/* Library - 3 bars icon */}
                  <div className="flex items-end gap-[2px]">
                    <div className="w-[3px] h-3.5 rounded-sm bg-white/30" />
                    <div className="w-[3px] h-5 rounded-sm bg-white/30" />
                    <div className="w-[3px] h-2.5 rounded-sm bg-white/30" />
                  </div>
                  {/* Profile */}
                  <User className="w-5 h-5 text-white/30" />
                </div>
              </div>
            </div>

            {/* Glow behind phone */}
            <div className="absolute inset-0 -z-10 rounded-[3rem] blur-3xl opacity-20"
              style={{ background: "linear-gradient(135deg, hsl(35 92% 52% / 0.4), hsl(260 70% 50% / 0.3))" }} />
          </motion.div>
        </div>

        {/* Feature pills under phone */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="flex flex-wrap justify-center gap-2 mt-10"
        >
          {[
            { icon: Play, text: "Instant play" },
            { icon: Heart, text: "Like & save" },
            { icon: Share2, text: "Share" },
            { icon: Moon, text: "Sleep timer" },
            { icon: Download, text: "PWA install" },
            { icon: Wifi, text: "Background play" },
          ].map((pill, i) => (
            <span key={i} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/6 text-[11px] font-medium text-white/30"
              style={{ background: "rgba(255,255,255,0.02)" }}>
              <pill.icon className="w-3 h-3" />
              {pill.text}
            </span>
          ))}
        </motion.div>
      </section>

      {/* ══════════ WHY VYNYL COMPARISON ══════════ */}
      <section className="relative z-10 px-6 sm:px-10 pb-24 max-w-3xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-14"
        >
          <p className="text-xs font-bold text-primary/60 uppercase tracking-[0.2em] mb-3">Why Vynyl</p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white/90">
            The difference is clear
          </h2>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="rounded-2xl border border-white/5 overflow-hidden backdrop-blur-sm"
          style={{ background: "rgba(255,255,255,0.02)" }}
        >
          {/* Header */}
          <div className="grid grid-cols-3 px-5 py-3 border-b border-white/5">
            <span className="text-xs font-bold text-white/25">Feature</span>
            <span className="text-xs font-bold text-center" style={{ color: "hsl(35 92% 52%)" }}>Vynyl</span>
            <span className="text-xs font-bold text-center text-white/25">Others</span>
          </div>
          {/* Rows */}
          {COMPARISON.map((row, i) => (
            <div key={i} className="grid grid-cols-3 px-5 py-3 border-b border-white/3 last:border-0">
              <span className="text-xs text-white/50">{row.feature}</span>
              <div className="flex justify-center">
                {typeof row.vynyl === "boolean" ? (
                  <div className="w-5 h-5 rounded-full flex items-center justify-center"
                    style={{ background: "hsl(35 92% 52% / 0.15)" }}>
                    <Check className="w-3 h-3" style={{ color: "hsl(35 92% 52%)" }} />
                  </div>
                ) : (
                  <span className="text-xs font-bold" style={{ color: "hsl(35 92% 52%)" }}>{row.vynyl}</span>
                )}
              </div>
              <div className="flex justify-center">
                {typeof row.others === "boolean" ? (
                  row.others ? (
                    <div className="w-5 h-5 rounded-full flex items-center justify-center bg-white/5">
                      <Check className="w-3 h-3 text-white/20" />
                    </div>
                  ) : (
                    <span className="text-xs text-white/15">—</span>
                  )
                ) : (
                  <span className="text-xs text-white/20">{row.others}</span>
                )}
              </div>
            </div>
          ))}
        </motion.div>
      </section>

      {/* ══════════ ABOUT THE DEVELOPER ══════════ */}
      <section className="relative z-10 px-6 sm:px-10 pb-16 max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-10"
        >
          <p className="text-xs font-bold text-primary/60 uppercase tracking-[0.2em] mb-3">The Creator</p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white/90">
            Meet the developer
          </h2>
          <p className="text-sm text-white/40 mt-3 max-w-md mx-auto">
            The person behind Vynyl — building it solo for the love of music
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="rounded-3xl border border-white/[0.06] overflow-hidden"
          style={{ background: "linear-gradient(135deg, rgba(249,115,22,0.06) 0%, rgba(239,68,68,0.04) 50%, rgba(245,158,11,0.06) 100%)" }}
        >
          {/* Header */}
          <div className="p-6 sm:p-10 text-center relative">
            <div className="absolute top-0 right-0 w-32 h-32 rounded-full opacity-10 blur-3xl pointer-events-none"
              style={{ background: "var(--primary)" }} />
            <div className="relative z-10">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border border-white/10 mx-auto mb-4 shadow-lg">
                <img src="/developer-avatar.jpg" alt="SIDHUxGOD" className="w-full h-full object-cover" />
              </div>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-white mb-2">SIDHUxGOD</h2>
              <p className="text-xs sm:text-sm text-white/50 mt-1">Solo developer, building Vynyl for the love of music</p>
              <p className="text-xs sm:text-sm text-white/40 mt-4 max-w-lg mx-auto leading-relaxed">
                Hey! I'm <span className="text-white font-semibold">SIDHUxGOD</span> — the person behind Vynyl.
                I built this app because I wanted a cleaner, more personal way to enjoy music.
                Every feature is shaped by real listening habits, not algorithms.
              </p>
            </div>
          </div>

          {/* Social Links */}
          <div className="border-t border-white/[0.06] px-4 sm:px-10 py-5">
            <p className="text-[10px] sm:text-xs font-bold text-white/40 uppercase tracking-wider mb-3 text-center">Connect</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
              {[
                { label: "GitHub", href: "https://github.com/SIDHUxGOD", icon: <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg> },
                { label: "X / Twitter", href: "https://x.com/SIDHUxGOD", icon: <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg> },
                { label: "Instagram", href: "https://instagram.com/realsidhuxgod", icon: <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg> },
                { label: "Telegram", href: "https://t.me/SIDHUxGOD", icon: <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg> },
                { label: "Discord", href: "https://discord.gg/4fbeHtvcw", icon: <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189z"/></svg> },
                { label: "Email", href: "mailto:sidhuxgodofficial@gmail.com", icon: <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg> },
              ].map(s => (
                <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 p-2.5 sm:p-3 rounded-xl border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/10 transition-all group min-w-0">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white/[0.06] flex items-center justify-center flex-shrink-0 text-white/50 group-hover:text-white/80 transition-colors">
                    {s.icon}
                  </div>
                  <span className="text-[11px] sm:text-sm font-medium text-white/80 truncate">{s.label}</span>
                </a>
              ))}
            </div>
          </div>

          {/* Support */}
          <div className="border-t border-white/[0.06] px-6 sm:px-10 py-5 text-center">
            <a href="https://buymeachai.in/sidhuxgod" target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.08] hover:bg-white/[0.08] hover:border-white/15 transition-all text-xs sm:text-sm font-medium text-white/70 hover:text-white/90">
              <span>Support the project</span>
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </a>
          </div>
        </motion.div>
      </section>

      {/* ══════════ TESTIMONIALS ══════════ */}
      <section className="relative z-10 px-6 sm:px-10 pb-24 max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-14"
        >
          <p className="text-xs font-bold text-primary/60 uppercase tracking-[0.2em] mb-3">Testimonials</p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white/90">
            Loved by music lovers
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {TESTIMONIALS.map((t, i) => (
            <motion.div
              key={t.name}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.45, delay: i * 0.07 }}
              className="rounded-2xl p-5 border border-white/5 backdrop-blur-sm"
              style={{ background: "rgba(255,255,255,0.02)" }}
            >
              <div className="flex items-center gap-0.5 mb-3">
                {Array.from({ length: t.rating }).map((_, s) => (
                  <Star key={s} className="w-3 h-3 fill-primary/70 text-primary/70" />
                ))}
              </div>
              <p className="text-sm text-white/45 leading-relaxed mb-4">"{t.text}"</p>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold"
                  style={{ background: `${t.avatar}25` }}>
                  {t.name[0]}
                </div>
                <div>
                  <p className="text-xs font-semibold text-white/70">{t.name}</p>
                  <p className="text-[10px] text-white/25">{t.role}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ══════════ FAQ ══════════ */}
      <section id="faq" className="relative z-10 px-6 sm:px-10 pb-24 max-w-3xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-14"
        >
          <p className="text-xs font-bold text-primary/60 uppercase tracking-[0.2em] mb-3">FAQ</p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white/90">
            Got questions?
          </h2>
        </motion.div>

        <div className="space-y-3">
          {FAQ.map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: i * 0.05 }}
              className="rounded-2xl border border-white/5 overflow-hidden backdrop-blur-sm"
              style={{ background: "rgba(255,255,255,0.02)" }}
            >
              <button
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                className="w-full flex items-center justify-between px-6 py-5 text-left"
              >
                <span className="text-sm font-semibold text-white/80 pr-4">{item.q}</span>
                <motion.div animate={{ rotate: openFaq === i ? 180 : 0 }} transition={{ duration: 0.2 }} className="flex-shrink-0">
                  <ChevronDown className="w-4 h-4 text-white/30" />
                </motion.div>
              </button>
              <AnimatePresence>
                {openFaq === i && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25, ease: "easeInOut" }}
                    className="overflow-hidden"
                  >
                    <p className="px-6 pb-5 text-sm text-white/35 leading-relaxed">{item.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ══════════ NEWSLETTER ══════════ */}
      <section className="relative z-10 px-6 sm:px-10 pb-24 max-w-2xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="rounded-3xl p-8 sm:p-12 text-center border border-white/5 backdrop-blur-sm"
          style={{ background: "rgba(255,255,255,0.02)" }}
        >
          <MessageCircle className="w-8 h-8 text-primary/50 mx-auto mb-4" />
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white/90 mb-2">
            Stay in the loop
          </h2>
          <p className="text-sm text-white/35 mb-6 max-w-sm mx-auto">
            Get notified about new features, updates, and music recommendations.
          </p>
          {subscribed ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center justify-center gap-2 text-sm font-semibold"
              style={{ color: "hsl(150 80% 50%)" }}
            >
              <Check className="w-4 h-4" /> You're on the list!
            </motion.div>
          ) : (
            <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-2 max-w-sm mx-auto">
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="your@email.com"
                required
                className="flex-1 px-4 py-3 rounded-xl bg-white/5 border border-white/8 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-primary/40 transition-colors"
              />
              <motion.button
                type="submit"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="px-6 py-3 rounded-xl text-sm font-bold transition-all"
                style={{ background: "linear-gradient(135deg, hsl(35 92% 52%) 0%, hsl(20 90% 45%) 100%)", color: "white" }}
              >
                Subscribe
              </motion.button>
            </form>
          )}
        </motion.div>
      </section>

      {/* ══════════ CTA BANNER ══════════ */}
      <section className="relative z-10 px-6 sm:px-10 pb-24 max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="rounded-3xl p-10 sm:p-16 text-center border border-white/6 overflow-hidden relative"
          style={{ background: "linear-gradient(135deg, rgba(245,158,11,0.06) 0%, rgba(139,92,246,0.04) 50%, rgba(16,185,129,0.03) 100%)" }}
        >
          <div className="absolute inset-0 pointer-events-none"
            style={{ background: "radial-gradient(ellipse at 50% 0%, hsl(35 92% 52% / 0.08) 0%, transparent 50%)" }} />
          <Disc3 className="w-12 h-12 text-primary mx-auto mb-5 opacity-70" />
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mb-3">
            Ready to start listening?
          </h2>
          <p className="text-white/40 mb-10 text-sm sm:text-base max-w-sm mx-auto">
            Create your account in seconds. No credit card required. Free forever.
          </p>
          <motion.button
            whileHover={{ scale: 1.04, boxShadow: "0 0 50px hsl(35 92% 52% / 0.3)" }}
            whileTap={{ scale: 0.97 }}
            onClick={() => setLocation("/login")}
            className="inline-flex items-center gap-2.5 px-9 py-4 rounded-2xl text-base font-bold shadow-2xl shadow-primary/25 transition-all"
            style={{ background: "linear-gradient(135deg, hsl(35 92% 52%) 0%, hsl(20 90% 45%) 100%)", color: "white" }}
          >
            <Play className="w-4 h-4 fill-white" /> Start Listening
          </motion.button>
        </motion.div>
      </section>

      {/* ══════════ FOOTER ══════════ */}
      <footer className="relative z-10 border-t border-white/5 px-6 sm:px-10 py-12 max-w-6xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 mb-8">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center"
                style={{ background: "linear-gradient(135deg, hsl(35 92% 52%) 0%, hsl(20 90% 45%) 100%)" }}>
                <Disc3 className="w-4 h-4 text-white" />
              </div>
              <span className="text-sm font-black text-white/50 tracking-tighter">vynyl</span>
            </div>
            <p className="text-xs text-white/40 leading-relaxed max-w-xs mb-4">
              Your personal music universe. Stream anything, build playlists, discover music that fits your taste.
            </p>
            {/* Social links */}
            <div className="flex items-center gap-2 flex-wrap">
              {[
                { label: "GitHub", href: "https://github.com/sidhuxgod", icon: "GH" },
                { label: "X", href: "https://x.com/sidhuxgod", icon: "X" },
                { label: "Discord", href: "https://discord.gg/4fbeHtvcw", icon: "DC" },
                { label: "Instagram", href: "https://instagram.com/realsidhuxgod", icon: "IG" },
                { label: "Telegram", href: "https://t.me/sidhuxgod", icon: "TG" },
              ].map(s => (
                <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer"
                  title={s.label}
                  className="w-8 h-8 rounded-lg border border-white/10 flex items-center justify-center text-[10px] font-bold text-white/40 hover:text-white/70 hover:border-white/20 hover:bg-white/5 transition-all">
                  {s.icon}
                </a>
              ))}
            </div>
          </div>

          {/* Product */}
          <div>
            <p className="text-xs font-bold text-white/50 uppercase tracking-wider mb-3">Product</p>
            <div className="space-y-2">
              {[
                { label: "Features", onClick: () => document.getElementById("features")?.scrollIntoView({ behavior: "smooth" }) },
                { label: "How it Works", onClick: () => document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" }) },
                { label: "FAQ", onClick: () => document.getElementById("faq")?.scrollIntoView({ behavior: "smooth" }) },
              ].map(link => (
                <button key={link.label} onClick={link.onClick}
                  className="block text-xs text-white/40 hover:text-white/70 transition-colors text-left">
                  {link.label}
                </button>
              ))}
            </div>
          </div>

          {/* Legal */}
          <div>
            <p className="text-xs font-bold text-white/50 uppercase tracking-wider mb-3">Legal</p>
            <div className="space-y-2">
              {[
                { label: "Privacy Policy", href: "/privacy" },
                { label: "Terms of Service", href: "/terms" },
                { label: "Contact", href: "mailto:sidhuxgofficial@gmail.com" },
              ].map(link => (
                link.href.startsWith("/") ? (
                  <button key={link.label} onClick={() => setLocation(link.href)}
                    className="block text-xs text-white/40 hover:text-white/70 transition-colors text-left">
                    {link.label}
                  </button>
                ) : (
                  <a key={link.label} href={link.href}
                    className="block text-xs text-white/40 hover:text-white/70 transition-colors">
                    {link.label}
                  </a>
                )
              ))}
            </div>
          </div>
        </div>

        <div className="border-t border-white/5 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-[11px] text-white/30">&copy; {new Date().getFullYear()} Vynyl. All rights reserved.</p>
          <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="text-[11px] text-white/30 hover:text-white/50 transition-colors">
            Back to top ↑
          </button>
        </div>
      </footer>
    </div>
  );
}
