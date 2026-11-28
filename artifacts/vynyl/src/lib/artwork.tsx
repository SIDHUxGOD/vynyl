import type React from "react";

function hashHue(seed: string): [number, number] {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h1 = Math.abs(hash % 360);
  const h2 = (h1 + 40) % 360;
  return [h1, h2];
}

function artworkFallbackSrc(seed: string): string {
  const [h1, h2] = hashHue(seed || "Vynyl");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0%" stop-color="hsl(${h1},70%,26%)"/>` +
    `<stop offset="100%" stop-color="hsl(${h2},80%,12%)"/>` +
    `</linearGradient></defs>` +
    `<rect width="200" height="200" fill="url(#g)"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

// Attach to any <img> as onError={handleArtworkError} and set
// data-artwork-seed={title}. If the URL fails to load the image is swapped
// for a deterministic gradient cover so a tile is never blank/broken.
export function handleArtworkError(e: React.SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget;
  if (img.dataset.fallbackApplied) return;
  img.dataset.fallbackApplied = "1";
  img.onerror = null;
  const seed = img.getAttribute("data-artwork-seed") || "Vynyl";
  img.src = artworkFallbackSrc(seed);
}
