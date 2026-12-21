/* Base Guides service worker - offline shell + per-base data cache.
   ===========================================================================
   Mirrors the MenuCaptain pattern. The one rule that matters most: never trap a
   user on a stale build.
   - app document (index.html) -> NETWORK-FIRST (in-app version check keeps working;
     cached copy only served when the network truly fails).
   - per-base data (data/bases/* and /api/bases/*) -> network-first, fall back to
     last-good cache (a base you've opened reads offline). Only GETs are cached.
   - immutable assets (cdnjs libs, Google Fonts, our images) -> cache-first.
   - OSM map tiles -> cache-first, size-capped (passive offline maps).
   - live services (Cloudflare's bot check) -> never touched, never cached (LIVE SERVICES, below).
   - the website's PCS checklist and spouse work parts -> never touched, never cached (THE PCS CHECKLIST, below).
   - it deletes only caches Base Guides made (CACHE OWNERSHIP, below).
   VERSION is kept in lockstep with APP_VERSION in index.html.
*/
const VERSION = "0.50.5";                     // keep in lockstep with APP_VERSION
const SHELL_CACHE = "bg-shell-" + VERSION;
const ASSET_CACHE = "bg-assets-" + VERSION;
const DATA_CACHE  = "bg-data-v1";              // base guides; un-versioned so it
                                               // survives app updates
const TILE_CACHE  = "bg-tiles-v1";
const TILE_MAX    = 400;
const SHELL_URL   = "index.html";

/* ---------------- CACHE OWNERSHIP ----------------
   RULE (independent technical audit MSL-TECH-0002, cgramlich/milspo-living-audit#11, 2026-11-28):
   this worker deletes only caches Base Guides made, on update and on the manual clear alike.
   WHY: CacheStorage belongs to the whole origin, not to this app. GitHub Pages serves every
   cgramlich.github.io project from one origin, so a cache another app made there is visible here,
   and it is that app's offline data.
   ROAD NOT TAKEN: deleting every name except the current four (simpler; it wipes those caches).
   Base Guides' names, read from all 63 versions of this file in git (0.1.0 of 2026-06-23 to
   0.33.9): "bg-shell-<version>" and "bg-assets-<version>", one pair per release, and "bg-data-v1"
   and "bg-tiles-v1", never renamed. No other name was ever used.
   WARNING: a new cache name, a renamed DATA_CACHE or TILE_CACHE (keep the old name here too), or a
   VERSION that is not plain MAJOR.MINOR.PATCH must be recognised by isBaseGuidesCache in the same
   release, or that cache is never cleaned up on any phone. */
const KEPT_ON_UPDATE = [SHELL_CACHE, ASSET_CACHE, DATA_CACHE, TILE_CACHE];
const RELEASE_CACHE_NAME = /^bg-(shell|assets)-\d+\.\d+\.\d+$/;
function isBaseGuidesCache(name) {
  return name === DATA_CACHE || name === TILE_CACHE || RELEASE_CACHE_NAME.test(name);
}

/* ---------------- LIVE SERVICES ----------------
   RULE (the bot check of the sign-in screen, Chris's decision card "Bot guards", 2026-11-29; BOT
   CHECK in index.html): Cloudflare Turnstile's script comes from challenges.cloudflare.com and is
   answered by the network, every time. This worker does not answer it, does not cache it, and it is
   not in CRITICAL_ASSETS. (The challenge itself runs in Cloudflare's own frame, which this worker
   never sees.)
   WHY: api.js is a live service script, not a library: Cloudflare changes it under the same address.
   Its docs (Turnstile, "Client-side rendering", read 2026-11-29): "Proxying or caching this file will
   cause Turnstile to fail when future updates are released." A failed widget means, once Supabase asks
   for the check, that nobody can sign in in the app.
   WARNING: isImmutableAsset caches ALL of cdnjs.cloudflare.com. Never widen that to "cloudflare.com":
   this host would be caught by it. The check below runs first so a later rule cannot catch it. */
const LIVE_SERVICE_HOSTS = ["challenges.cloudflare.com"];

/* ---------------- THE PCS CHECKLIST ----------------
   RULE (index.html, section PCS CHECKLIST; Chief, card "Checklist", 2026-12-06): the app reads the website's
   checklist from milspoliving.com/pcs-checklist/data with cache "no-store" and keeps its own last good copy on the
   phone, with the day it was fetched. This worker leaves that request to the network, every time: it does not
   answer it and does not cache it.
   WHY: a copy here would be a second copy with an age nobody shows, and a stale answer would reach the app as if it
   were fresh. A fetch that fails must reach the app as a failure, so the app shows its own copy and says how old it
   is. The request is cross-origin: left alone, the browser makes it with its CORS check as usual.
   WARNING: no rule below catches this address today (another host, no "/data/bases/" in it), but a widened rule
   could. This check runs before them, as LIVE SERVICES does. */
const PCS_CHECKLIST_HOST = "milspoliving.com";
const PCS_CHECKLIST_PATH = "/pcs-checklist/data";
/* The same for a guide's spouse work part (index.html, section SPOUSE WORK; Chief, card "Next gaps", 2026-12-05):
   the browser keeps the answer up to the hour the website allows, and the app keeps no copy, because jobs close.
   A copy here would show closed jobs offline as if they were open. */
const SPOUSE_WORK_PATH_PREFIX = "/data/spouse-work/";
/* HOME AFFORDABILITY: the same for the home affordability kit (index.html, section HOME AFFORDABILITY SCREEN; Chief, card
   "App tool", 2026-12-12). The app keeps no copy, on purpose: the kit holds the day's mortgage rates and the BAH table,
   and a copy here would show yesterday's price as today's. With no connection the screen says it needs one. */
const HOME_AFFORD_PATH_PREFIX = "/home-affordability/data/";
/* GUIDE PHOTOGRAPH: the same for the guide's lead photograph and its credit (index.html, section GUIDE PHOTOGRAPH; Chief,
   card "Next build", 2026-12-13, "App photos"). The app keeps no copy of the answer: the browser keeps it for the hour
   the website allows, and with no connection the guide simply shows no photograph. */
const GUIDE_PHOTO_PATH_PREFIX = "/data/guide-photo/";

/* RULE (audit cgramlich/milspo-living-audit#142, 2026-12-14): app.milspoliving.com serves the app precompiled
   (scripts/build.mjs), so its page never loads Babel and this worker does not download it there. The GitHub
   Pages copy still serves index.html as it is in git, which compiles in the browser: there Babel is precached
   as before, or that copy would not open without a connection.
   WARNING: keep the Babel address here equal to the tag in index.html's <head>. */
const PAGE_COMPILES_IN_BROWSER = self.location.hostname === "cgramlich.github.io";
const BABEL_STANDALONE = "https://cdnjs.cloudflare.com/ajax/libs/babel-standalone/7.23.6/babel.min.js";
const CRITICAL_ASSETS = [
  "https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.2.0/umd/react-dom.production.min.js",
  ...(PAGE_COMPILES_IN_BROWSER ? [BABEL_STANDALONE] : []),
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.min.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const assets = await caches.open(ASSET_CACHE);
    await Promise.allSettled(CRITICAL_ASSETS.map((u) => assets.add(u)));
    try {
      const shell = await caches.open(SHELL_CACHE);
      const r = await fetch(SHELL_URL, { cache: "no-store" });
      if (r && r.ok) await shell.put(SHELL_URL, r.clone());
    } catch (e) { /* offline at install - fill on first online load */ }
    await self.skipWaiting();
  })());
});

// On update, earlier releases' shell and asset caches go; the offline guides and map tiles stay.
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const outdated = keys.filter((k) => isBaseGuidesCache(k) && KEPT_ON_UPDATE.indexOf(k) === -1);
    await Promise.all(outdated.map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

// The manual clear, sent by the update banner's Refresh: every Base Guides cache goes.
// WARNING: that includes DATA_CACHE, so after Refresh a guide reads offline again only once it has
// been opened online. The update path above keeps it; this one does not.
self.addEventListener("message", (event) => {
  const data = event.data;
  if (data === "clearCache" || (data && data.type === "clearCache")) {
    event.waitUntil((async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter(isBaseGuidesCache).map((k) => caches.delete(k)));
    })());
  }
});

function isImmutableAsset(url) {
  if (url.hostname === "cdnjs.cloudflare.com") return true;
  // supabase-js (ACCOUNT section of index.html): one exact, pinned version, so cache-first is safe.
  if (url.hostname === "cdn.jsdelivr.net" && url.pathname.indexOf("/npm/@supabase/supabase-js@") === 0) return true;
  if (url.hostname === "fonts.googleapis.com") return true;
  if (url.hostname === "fonts.gstatic.com") return true;
  if (url.origin === self.location.origin &&
      /\.(png|jpe?g|webp|gif|svg|ico|woff2?)$/i.test(url.pathname)) return true;
  return false;
}

async function shellNetworkFirst(req) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const fresh = await fetch(req);
    if (fresh && fresh.ok) cache.put(SHELL_URL, fresh.clone());
    return fresh;
  } catch (e) {
    const cached = await cache.match(SHELL_URL);
    return cached || Response.error();
  }
}

/* ---------------- OFFLINE GUIDES ----------------
   RULE (Chief, decision card "Offline note", 2026-12-09: "Note with saved date"): a guide read from the phone
   with no signal says so, with the day it was saved, so an old copy never looks current.
   HOW: the copy kept in DATA_CACHE carries the moment it was saved (SAVED_AT_HEADER). When the network fails
   and that copy answers, it also carries FROM_PHONE_HEADER; the page shows its note only then
   (fetchGuide and OfflineGuideNote in index.html). A copy saved before this release has no saved date; the
   page then says "saved on your phone" without a day. */
const SAVED_AT_HEADER = "X-BG-Saved-At";
const FROM_PHONE_HEADER = "X-BG-From-Phone";

async function withHeaders(response, extra) {
  const headers = new Headers(response.headers);
  for (const name of Object.keys(extra)) headers.set(name, extra[name]);
  const body = await response.blob();
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
}

/* RULE (2026-12-13): a data answer is kept on the phone only when it is whole: a body that is not empty
   and parses as JSON. WHY: GitHub Pages answered some data/bases/*.json files with "200 OK" and an empty
   body after the deploy of app PR #105 (ETag ending "-0", content-length 0; 31 of 553 files at 21:30 UTC,
   found by the content session). Kept as before, that empty copy replaced the reader's good offline copy,
   and the guide would not open offline until the next good answer.
   When the answer is not whole and a good copy is on the phone, the page gets that copy (marked as from
   the phone) instead of the broken answer. With no copy on the phone, the answer goes to the page as it
   came, which shows its own error. ROAD NOT TAKEN: retrying the network here (a second wait for the
   reader, and Pages gave a different broken set on each read). */
async function isWholeJson(response) {
  try {
    const text = await response.clone().text();
    if (!text.trim()) return false;
    JSON.parse(text);
    return true;
  } catch (e) {
    return false;
  }
}

async function dataNetworkFirst(req) {
  const cache = await caches.open(DATA_CACHE);
  try {
    const fresh = await Promise.race([
      fetch(req),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 5000)),
    ]);
    if (fresh && fresh.ok) {
      if (await isWholeJson(fresh)) {
        cache.put(req, await withHeaders(fresh.clone(), { [SAVED_AT_HEADER]: new Date().toISOString() }));
        return fresh;
      }
      const kept = await cache.match(req);
      if (kept) return withHeaders(kept, { [FROM_PHONE_HEADER]: "1" });
    }
    return fresh;
  } catch (e) {
    const cached = await cache.match(req);
    if (cached) return withHeaders(cached, { [FROM_PHONE_HEADER]: "1" });
    throw e;
  }
}

async function trimCache(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  const over = keys.length - max;
  for (let i = 0; i < over; i++) await cache.delete(keys[i]);
}

async function cacheTile(req) {
  const cache = await caches.open(TILE_CACHE);
  const cached = await cache.match(req);
  if (cached) return cached;
  try {
    const fresh = await fetch(req);
    if (fresh && (fresh.ok || fresh.type === "opaque")) {
      await cache.put(req, fresh.clone());
      trimCache(TILE_CACHE, TILE_MAX);
    }
    return fresh;
  } catch (e) {
    return cached || Response.error();
  }
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(req);
  if (cached) return cached;
  try {
    const fresh = await fetch(req);
    if (fresh && (fresh.ok || fresh.type === "opaque")) cache.put(req, fresh.clone());
    return fresh;
  } catch (e) {
    return cached || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }

  // LIVE SERVICES (above): left to the network, before any rule that caches.
  if (LIVE_SERVICE_HOSTS.indexOf(url.hostname) !== -1) return;
  // THE PCS CHECKLIST (above): left to the network, before any rule that caches.
  if (url.hostname === PCS_CHECKLIST_HOST && url.pathname === PCS_CHECKLIST_PATH) return;
  if (url.hostname === PCS_CHECKLIST_HOST && url.pathname.indexOf(SPOUSE_WORK_PATH_PREFIX) === 0) return;
  if (url.hostname === PCS_CHECKLIST_HOST && url.pathname.indexOf(HOME_AFFORD_PATH_PREFIX) === 0) return;
  if (url.hostname === PCS_CHECKLIST_HOST && url.pathname.indexOf(GUIDE_PHOTO_PATH_PREFIX) === 0) return;

  // The app document is the folder the app is served from, or its index.html.
  // WARNING: that folder is "/base-guides-app/" on GitHub Pages, not "/". Through 0.27 this line
  // compared with "/" only, so the address the installed app opens (manifest start_url ".") was
  // never answered from the cache and the app did not open without a connection (found by the
  // 0.28 offline check, 2026-11-25). The scope is where this worker was registered from.
  const appRootPath = new URL(self.registration.scope).pathname;
  const isAppDoc = url.origin === self.location.origin &&
                   (url.pathname === appRootPath || /\/index\.html$/.test(url.pathname));
  if (isAppDoc && (req.mode === "navigate" || !url.search)) {
    event.respondWith(shellNetworkFirst(req));
    return;
  }

  // Per-base guide data + BAH rate tables -> keep last-good for offline.
  if (url.pathname.indexOf("/data/bases/") !== -1 ||
      url.pathname.indexOf("/api/bases") !== -1 ||
      url.pathname.indexOf("/api/bah") !== -1) {
    event.respondWith(dataNetworkFirst(req));
    return;
  }

  if (url.hostname === "tile.openstreetmap.org") {
    event.respondWith(cacheTile(req));
    return;
  }
  if (isImmutableAsset(url)) {
    event.respondWith(cacheFirst(req, ASSET_CACHE));
    return;
  }
  // everything else -> default network
});
