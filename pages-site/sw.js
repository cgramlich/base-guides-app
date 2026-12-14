/* The old address's service worker, retired (Chief, card "github.io", 2026-12-14; audit
   cgramlich/milspo-living-audit#142). The old address (https://cgramlich.github.io/base-guides-app/) now serves only
   the move page beside this file.

   WHY THIS FILE EXISTS: phones that used the old app have its worker installed at this same address
   (/base-guides-app/sw.js). The browser checks that address for a new worker when the reader opens the folder. A
   missing file (404) does NOT remove an installed worker, so the old worker would keep its caches and keep answering
   for the folder. This replacement installs at once, deletes the caches Base Guides made, removes itself and reloads
   any open window, which then shows the move page from the network. The move page does the same from the page side.

   RULE (sw.js CACHE OWNERSHIP in the app, audit #11): only Base Guides' own caches go. Every cgramlich.github.io
   project shares one CacheStorage; another project's caches are its offline data. The names are the app's
   isBaseGuidesCache: "bg-shell-<version>", "bg-assets-<version>", "bg-data-v1", "bg-tiles-v1".
   It has NO fetch handler, so it never answers a request; and it never touches localStorage, so the reader's saved
   data stays for the move page's Move button. */

function isBaseGuidesCache(name) {
  return name === "bg-data-v1" || name === "bg-tiles-v1" || /^bg-(shell|assets)-\d+\.\d+\.\d+$/.test(name);
}

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(isBaseGuidesCache).map((name) => caches.delete(name)));
    await self.registration.unregister();
    // An open window of the old app reloads once; with no worker left, it gets the move page from the network.
    const windows = await self.clients.matchAll({ type: "window" });
    // A window this worker may not reload shows the move page on its next open instead.
    await Promise.all(windows.map((client) => client.navigate(client.url).catch(() => null)));
  })());
});
