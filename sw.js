/* Rende l'app installabile e la fa aprire anche senza rete.
   Pagine, stili e codice: prima la rete (così gli aggiornamenti arrivano subito).
   Immagini e caratteri: dalla memoria del telefono. I dati arrivano sempre dal database. */
const CACHE = "leve-2027-6";
const FILE = ["./", "privacy.html", "config.js", "base.css", "app.css", "comune.js", "demo.js", "app.js", "supabase.js",
  "anybody.woff2", "schibsted.woff2", "logo-sm.png", "icon-192.png", "manifest.json"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(x => x.startsWith("leve-") && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if(e.request.method !== "GET" || u.origin !== location.origin || u.pathname.endsWith(".mp4")) return;   // il video non si tiene in memoria
  const salva = r => { if(r.ok){ const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; };
  if(/\.(png|webp|woff2)$/.test(u.pathname) || /\/(supabase|exceljs\.min)\.js$/.test(u.pathname))
    e.respondWith(caches.match(e.request).then(h => h || fetch(e.request).then(salva)));
  else
    e.respondWith(fetch(e.request.url, {cache:"no-cache", credentials:"same-origin"}).then(salva)
      .catch(() => caches.match(e.request, {ignoreSearch:true}).then(h => h || (e.request.mode === "navigate" ? caches.match("./") : Response.error()))));
});
