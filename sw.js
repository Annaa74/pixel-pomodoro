const CACHE = "pixel-pomo-v3";
const SHELL = [
  "./", "./index.html", "./style.css", "./script.js", "./manifest.json", "./favicon.svg", "./favicon.ico",
  "./favicon-32x32.png", "./apple-icon.png", "./android-icon-192x192.png", "./og-cover.png",
  "./assets/scenes/desk.webp", "./assets/scenes/desk-poster.webp", "./animated.gif", "./animated1.gif", "./animated20.gif"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("pixel-pomo-") && key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then((response) => {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put("./index.html", copy));
      return response;
    }).catch(() => caches.match("./index.html")));
    return;
  }
  event.respondWith(caches.match(request).then((cached) => {
    if (cached) return cached;
    return fetch(request).then((response) => {
      if (response.ok && request.url.includes("/assets/scenes/")) caches.open(CACHE).then((cache) => cache.put(request, response.clone()));
      return response;
    });
  }));
});
