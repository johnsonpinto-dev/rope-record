// Offline: every app file is cached on install, and the app is served from the cache, so it opens
// and saves with no signal. A new version (SW_VERSION below) makes a new cache and drops the old one.
// SW_VERSION: the release version, kept equal to version.js (dev/sw.test.mjs fails if they differ). It is here so that the
// bytes of sw.js change with every release: iOS Safari updates a service worker only when sw.js itself changes, not when
// only an imported script (version.js) changes (found 27-Nov-2026). Every release changes the version in BOTH files.
const SW_VERSION = "1.11.0";
// SW_BUILD (owner 30-Nov-2026): a phone that kept the 1.9.0 TEST build (cache rope-record-1.9.0) must pick up the release,
// so the release's sw.js bytes and cache name differ from the TEST build's. "" when a release has no TEST build before it.
const SW_BUILD = "";
importScripts("./version.js");
// Cache name from SW_VERSION, not from version.js: the imported version.js can come from the browser's HTTP cache
// (GitHub Pages max-age=600) and name the new cache after the old version (seen 27-Nov-2026). Owner's "yes", 27-Nov-2026.
const CACHE = "rope-record-" + SW_VERSION + SW_BUILD;
const FILES = ["./", "./index.html", "./styles.css", "./version.js", "./calc.js", "./app.js", "./calculator.js", "./makers.json", "./manifest.webmanifest",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-512.png", "./icons/acumen-logo.png", "./icons/apple-touch-icon.png", "./vendor/qrcode.js", "./register.js"];
// 1.10.0: the encrypted equipment register (owner's ruling Q1) - cached when the site has it; a version without it still installs
const OPTIONAL = ["./register.enc.json"];
// 1.10.0 read from photo: the text reader (about 7 MB) in its OWN cache, named after the reader's version - downloaded once,
// kept across app updates, replaced only when OCR_CACHE changes. The app still installs if it cannot be downloaded.
const OCR_CACHE = "rr-ocr-7.0.0-core-6.1.2-eng-best-int";
const OCR_FILES = ["./vendor/ocr/tesseract.min.js", "./vendor/ocr/worker.min.js", "./vendor/ocr/tesseract-core-simd-lstm.wasm.js", "./vendor/ocr/eng.traineddata.gz", "./vendor/ocr/LICENSES.txt"];
// 1.11.0 the PDF reader (pdf.js, about 2 MB) for job order and certificate PDFs - its OWN cache, as the text reader's
const PDF_CACHE = "rr-pdf-6.5.438";
const PDF_FILES = ["./vendor/pdf/pdf.min.mjs", "./vendor/pdf/pdf.worker.min.mjs", "./vendor/pdf/wasm/jbig2.wasm", "./vendor/pdf/wasm/openjpeg.wasm", "./vendor/pdf/LICENSES.txt"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))
    .then(() => Promise.all(OPTIONAL.map((f) => c.add(new Request(f, { cache: "reload" })).catch(() => null)))))
    .then(() => caches.open(OCR_CACHE)).then((o) => Promise.all(OCR_FILES.map((f) => o.match(f).then((hit) => hit || o.add(new Request(f, { cache: "reload" })).catch(() => null)))))
    .then(() => caches.open(PDF_CACHE)).then((o) => Promise.all(PDF_FILES.map((f) => o.match(f).then((hit) => hit || o.add(new Request(f, { cache: "reload" })).catch(() => null)))))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => (k.startsWith("rope-record-") && k !== CACHE) || (k.startsWith("rr-ocr-") && k !== OCR_CACHE) || (k.startsWith("rr-pdf-") && k !== PDF_CACHE)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  // 1.10.0: the register file is kept for offline use the first time it is fetched, if the install could not take it
  if (/\/register\.enc\.json$/.test(new URL(req.url).pathname)) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const c2 = r.clone(); caches.open(CACHE).then((c) => c.put(req, c2)); } return r; })));
    return;
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit
      || (req.mode === "navigate" ? caches.match("./index.html") : null)
      || fetch(req))
  );
});
