/*
 * Offline service worker for My Fitness Journey.
 *
 * All data lives in the browser (localStorage + IndexedDB), so the only thing
 * that needs the network is the app's own HTML/JS/CSS. This worker keeps a
 * copy of every page and its assets so the app opens with no signal (e.g. in
 * a gym basement).
 *
 *  - Page loads: network first with a short timeout, falling back to the
 *    cached copy. A fresh copy replaces the cached one whenever you're online.
 *  - /_next/static/*: content-hashed, so cache first.
 *  - Other same-origin GETs (icons, manifest): stale-while-revalidate.
 *  - Cross-origin requests (YouTube, thumbnails, Supabase) are never touched.
 *
 * Bump VERSION to force every client to rebuild its cache.
 */
const VERSION = "v2";
const PAGES = `mfj-pages-${VERSION}`;
const ASSETS = `mfj-assets-${VERSION}`;
const KEEP = [PAGES, ASSETS];
const NAV_TIMEOUT_MS = 3500;
const MAX_ASSETS = 400;

const ROUTES = [
  "/",
  "/workout",
  "/workout/calendar",
  "/workout/exercises",
  "/nutrition",
  "/nutrition/grocery",
  "/progress",
  "/progress/log",
  "/progress/inbody",
  "/progress/review",
  "/progress/timeline",
  "/profile",
  "/profile/safety",
  "/profile/plan",
  "/today/notes",
];
const STATIC_FILES = ["/manifest.webmanifest", "/icon.svg", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png"];

const ASSET_RE = /\/_next\/static\/[^"'\s)\\]+/g;
const EXERCISE_RE = /href="(\/workout\/exercises\/[a-z0-9-]+)"/g;

/** Fetch every page, then every JS/CSS file those pages reference, so any screen works offline after one visit. */
async function precache() {
  const pages = await caches.open(PAGES);
  const assets = await caches.open(ASSETS);
  const assetUrls = new Set();
  const extraPages = new Set();

  const cachePage = async (path) => {
    const res = await fetch(path, { cache: "no-cache", credentials: "same-origin" });
    if (!res.ok) return;
    const html = await res.clone().text();
    for (const m of html.matchAll(ASSET_RE)) assetUrls.add(m[0]);
    for (const m of html.matchAll(EXERCISE_RE)) extraPages.add(m[1]);
    await pages.put(path, res);
  };

  await Promise.allSettled(ROUTES.map(cachePage));
  await Promise.allSettled([...extraPages].filter((p) => !ROUTES.includes(p)).map(cachePage));
  await Promise.allSettled(
    [...assetUrls, ...STATIC_FILES].map(async (u) => {
      if (await assets.match(u)) return;
      const res = await fetch(u, { credentials: "same-origin" });
      if (res.ok) await assets.put(u, res);
    })
  );
}

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  // Don't block install on a slow network; finish in the background.
  event.waitUntil(precache().catch(() => {}));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      // Remove old versions, plus caches left by the app's earlier worker ("fitness-*").
      await Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "precache") event.waitUntil(precache().catch(() => {}));
});

/** Cache key for a page: path only, so "/progress/inbody?tab=add" uses the "/progress/inbody" copy. */
const pageKey = (url) => (url.pathname.length > 1 ? url.pathname.replace(/\/$/, "") : "/");

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms));
}

async function networkFirstPage(request, url) {
  const cache = await caches.open(PAGES);
  const key = pageKey(url);
  const network = fetch(request).then(async (res) => {
    if (res.ok && res.type === "basic") await cache.put(key, res.clone());
    return res;
  });
  try {
    return await Promise.race([network, timeout(NAV_TIMEOUT_MS)]);
  } catch {
    const cached = (await cache.match(key)) || (await cache.match("/"));
    if (cached) {
      network.catch(() => {}); // let a slow response still refresh the cache
      return cached;
    }
    try {
      return await network; // nothing cached: wait for the network after all
    } catch {
      return new Response(OFFLINE_HTML, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.type === "basic") {
    await cache.put(request, res.clone());
    trim(ASSETS, MAX_ASSETS);
  }
  return res;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(request);
  const network = fetch(request)
    .then((res) => {
      if (res.ok && res.type === "basic") cache.put(request, res.clone());
      return res;
    })
    .catch(() => hit || Response.error());
  return hit || network;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js") return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request, url));
    return;
  }
  // Client-side navigation data (React Server Component payloads). When it
  // fails offline, Next falls back to a full page load, which the
  // navigation handler above serves from the cache.
  if (request.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) return;

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (url.pathname.startsWith("/_next/")) return;
  event.respondWith(staleWhileRevalidate(request));
});

const OFFLINE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline</title>
<style>body{font:16px system-ui,sans-serif;margin:0;min-height:100vh;display:grid;place-items:center;background:#f6f7f9;color:#111}@media(prefers-color-scheme:dark){body{background:#0f1216;color:#eee}}main{max-width:22rem;padding:1.5rem;text-align:center}button{font:inherit;padding:.7rem 1.2rem;border-radius:.75rem;border:0;background:#2563eb;color:#fff}</style></head>
<body><main><h1>You're offline</h1><p>This page hasn't been saved on this device yet. Open the app once with a connection and every screen will work offline after that.</p><button onclick="location.reload()">Try again</button></main></body></html>`;
