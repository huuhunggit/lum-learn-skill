/* LỤM LEARN SKILL PWA v4.0 — Service Worker */
const CACHE_NAME = "lum-learn-skill-pwa-v4.0";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./default-config.js",
  "./google-drive-direct.js",
  "./taxonomy.js",
  "./smart-classifier.js",
  "./app.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];
const DB_NAME = "lum-learn-skill-share-db";
const STORE_NAME = "shares";
function openShareDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE_NAME)) req.result.createObjectStore(STORE_NAME, { keyPath: "id" }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function saveSharedPayload(record) {
  const db = await openShareDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(APP_SHELL.map(path => new Request(path, {cache: "reload"})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("lum-learn-skill-pwa-") && k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === "POST" && url.pathname.endsWith("/share-target")) {
    event.respondWith((async () => {
      try {
        const fd = await event.request.formData();
        const files = fd.getAll("media").filter((f) => f && typeof f === "object" && f.size > 0);
        const media = files.length ? { name: files[0].name || "shared_media", type: files[0].type || "application/octet-stream", size: files[0].size, blob: files[0] } : null;
        await saveSharedPayload({ id: "latest", title: String(fd.get("title") || ""), text: String(fd.get("text") || ""), url: String(fd.get("url") || ""), media, receivedAt: Date.now() });
      } catch (_) {}
      return Response.redirect("./?shared=1", 303);
    })());
    return;
  }
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  // Only cache public shell assets, never API or shared query data.
  const asset = APP_SHELL.find(path => new URL(path, self.registration.scope).pathname === url.pathname);
  if (!asset || event.request.headers.has("range")) return;
  event.respondWith(networkFirst(event.request, asset));
});

async function networkFirst(request, asset) {
  let response;
  try {
    response = await fetch(request, {cache: "no-cache"});
  } catch (error) {
    const cached = await caches.match(asset, {cacheName: CACHE_NAME});
    if (cached) return cached;
    throw error;
  }
  if (response.status >= 500) {
    return (await caches.match(asset, {cacheName: CACHE_NAME}).catch(() => null)) || response;
  }
  if (response.status === 200 && !response.redirected && !/no-store|private/i.test(response.headers.get("Cache-Control") || "")) {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(asset, response.clone());
    } catch (_) { /* Quota failures must not prevent online use. */ }
  }
  return response;
}
