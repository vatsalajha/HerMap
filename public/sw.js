/* Keeps pages you have opened, and the code they need, for when there is no signal. Answers from the API are never served from here. */
const NAME = "hermap-1", CORE = ["/", "/guide", "/calendar", "/icon.svg"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(NAME).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith("hermap-") && k !== NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/") || u.pathname.includes("/board") || r.headers.get("RSC")) return;
  if (u.pathname.startsWith("/_next/static/") || u.pathname.startsWith("/vendor/")) {
    e.respondWith(caches.match(r).then((hit) => hit ?? fetch(r).then((a) => { if (a.ok) { const c = a.clone(); caches.open(NAME).then((x) => x.put(r, c)); } return a; })));
    return;
  }
  if (r.mode !== "navigate") return;
  // The finder's address holds a position, so it is kept without it.
  const key = u.pathname === "/" ? "/" : r;
  e.respondWith(fetch(r).then((a) => { if (a.ok && !u.pathname.startsWith("/r/")) { const c = a.clone(); caches.open(NAME).then((x) => x.put(key, c)); } return a; })
    .catch(async () => (await caches.match(key)) ?? (await caches.match("/")) ?? Response.error()));
});
