import { useState, useEffect } from "react";
import { Disc3 } from "lucide-react";

const LOADING_MESSAGES = [
  "Tuning your vibe...",
  "Warming up the speakers...",
  "Finding the perfect beat...",
  "Crating the ultimate mix...",
  "Syncing the rhythm...",
  "Dusting off the vinyl...",
  "Dropping the needle...",
  "Loading up the charts...",
  "Searching the crates...",
  "Preparing the soundstage..."
];

export function PageLoader() {
  const [messageIndex, setMessageIndex] = useState(() =>
    Math.floor(Math.random() * LOADING_MESSAGES.length)
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] w-full gap-5">
      <div className="relative flex items-center justify-center">
        <div className="absolute inset-0 rounded-full animate-ping opacity-20 bg-primary/50" style={{ animationDuration: '3s' }} />
        <Disc3 className="w-12 h-12 animate-spin text-primary relative z-10" style={{ animationDuration: '2s' }} />
      </div>
      
      <div className="h-6 relative w-full overflow-hidden flex items-center justify-center">
        <p
          key={messageIndex}
          className="text-[11px] font-black text-muted-foreground uppercase tracking-widest text-center animate-fade-in-out"
        >
          {LOADING_MESSAGES[messageIndex]}
        </p>
      </div>
    </div>
  );
}
