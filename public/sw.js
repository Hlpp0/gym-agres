const V = "getuma-v30";
const FONTS = ["/fonts/inter-tight-latin-wght-normal.woff2", "/fonts/instrument-sans-latin-wght-normal.woff2", "/fonts/jetbrains-mono-latin-wght-normal.woff2"];
const SHELL = ["/", "/index.html", "/coach.html", "/data/catalogue.json", "/data/fiches.json", "/manifest.json", "/icon.svg", "/favicon.svg", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png", ...FONTS];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
const put = (req, r) => { if (r && r.ok) { const c = r.clone(); caches.open(V).then((ca) => ca.put(req, c)); } return r; };
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || u.pathname.startsWith("/api/") || e.request.method !== "GET") return;
  // Données, polices et icônes : réponse immédiate depuis le cache, mise à jour en arrière-plan.
  if (/^\/(data|fonts)\//.test(u.pathname) || /\.(png|svg|woff2)$/.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => { const net = fetch(e.request).then((r) => put(e.request, r)).catch(() => hit); return hit || net; }));
    return;
  }
  // Pages : réseau d'abord, cache si hors ligne.
  const shell = u.pathname.startsWith("/coach") ? "/coach.html" : "/index.html";
  e.respondWith(fetch(e.request).then((r) => put(e.request, r)).catch(() => caches.match(e.request).then((r) => r || caches.match(shell))));
});
