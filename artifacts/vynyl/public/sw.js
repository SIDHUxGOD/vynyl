const CACHE_NAME = "vynyl-v1";
const PRECACHE = ["/"];

// ── Install & Activate ──────────────────────────────────────────────────────
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// ── Fetch: network-first for API, cache-first for assets ────────────────────
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);

  // Don't cache API calls or stream URLs
  if (url.pathname.startsWith("/api/")) {
    e.respondWith(fetch(e.request));
    return;
  }

  e.respondWith(
    caches.match(e.request).then((cached) => {
      const fetched = fetch(e.request).then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
        }
        return response;
      }).catch(() => cached);
      return cached || fetched;
    })
  );
});

// ── Message handler: keepalive + background audio control ────────────────────
let _keepAliveInterval = null;
let _audioWakeInterval = null;

self.addEventListener("message", (e) => {
  const data = e.data;

  if (data === "keepalive" || data?.type === "keepalive") {
    // Acknowledge to keep service worker alive
    e.source?.postMessage({ type: "alive", ts: Date.now() });

    // Also keep the SW alive with a periodic fetch
    if (!_keepAliveInterval) {
      _keepAliveInterval = setInterval(() => {
        fetch("/api/healthz").catch(() => {});
      }, 25000);
    }
  }

  if (data?.type === "start-audio-keepalive") {
    // Periodically ping all clients to check audio state
    if (!_audioWakeInterval) {
      _audioWakeInterval = setInterval(() => {
        self.clients.matchAll().then((clients) => {
          clients.forEach((client) => {
            client.postMessage({ type: "audio-check", ts: Date.now() });
          });
        });
      }, 15000);
    }
  }

  if (data?.type === "stop-audio-keepalive") {
    if (_audioWakeInterval) {
      clearInterval(_audioWakeInterval);
      _audioWakeInterval = null;
    }
  }

  if (data === "stop-keepalive") {
    if (_keepAliveInterval) {
      clearInterval(_keepAliveInterval);
      _keepAliveInterval = null;
    }
  }
});

// ── Periodic sync: prevent browser from killing the service worker ──────────
self.addEventListener("periodicsync", (e) => {
  if (e.tag === "audio-keepalive") {
    e.waitUntil(
      self.clients.matchAll().then((clients) => {
        clients.forEach((client) => {
          client.postMessage({ type: "audio-check", ts: Date.now() });
        });
      })
    );
  }
});
