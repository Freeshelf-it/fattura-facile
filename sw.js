// Fattura Facile: funziona anche senza internet dopo la prima visita
const CACHE = "fattura-facile-v1";
const FILE = ["./", "index.html", "fattura.js", "schema-fatturapa.xsd", "icona.svg", "manifest.webmanifest", "vendor/xmllint/index-browser.mjs", "vendor/xmllint/xmllint-browser.mjs", "vendor/xmllint/xmllint.wasm", "vendor/font/instrument-sans-latin-400-normal.woff2", "vendor/font/instrument-sans-latin-600-normal.woff2", "vendor/font/instrument-sans-latin-700-normal.woff2"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
