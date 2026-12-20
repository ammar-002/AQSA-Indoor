const assets = ["/aqsa-192.png", "/aqsa-512.png", "/offline.html"];
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open("aqsa-static-v1").then((c) => c.addAll(assets))),
);
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (assets.includes(url.pathname))
    e.respondWith(
      caches.match(url.pathname).then((r) => r || fetch(e.request)),
    );
  else if (e.request.mode === "navigate")
    e.respondWith(fetch(e.request).catch(() => caches.match("/offline.html")));
});
