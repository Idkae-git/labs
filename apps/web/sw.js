const cache = "labs-static-v1.2";
const files = [
  "/",
  "/index.html",
  "/main.js",
  "/social.js",
  "/mission-editor.js",
  "/guides.js",
  "/packages/logic-engine/diagram.js",
  "/style.css",
  "/icon.svg",
  "/icon192.png",
  "/icon512.png",
  "/manifest.webmanifest",
  "/packages/shared/dom.js",
  "/packages/learning-engine/index.js",
  ...["logic", "crypto", "radio", "network", "morse"].flatMap((x) =>
    ["index.js", "engine.js"].map((f) => "/packages/" + x + "-engine/" + f),
  ),
  ...["sound.js", "station.js", "station.css"].map(
    (f) => "/packages/morse-engine/" + f,
  ),
];
self.addEventListener("install", (event) =>
  event.waitUntil(caches.open(cache).then((c) => c.addAll(files))),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("labs-static-") && k !== cache)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method === "GET" &&
    url.origin === self.location.origin &&
    files.includes(url.pathname) &&
    !url.search
  )
    event.respondWith(
      caches
        .open(cache)
        .then(
          async (c) => (await c.match(url.pathname)) || fetch(event.request),
        ),
    );
});
