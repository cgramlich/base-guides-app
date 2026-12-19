// move-page.mjs: the old address's move page stays small and keeps the app's own Move (Chief, card "github.io",
// 2026-12-14; audit cgramlich/milspo-living-audit#142). Reads pages-site/, index.html, .github/workflows/pages.yml
// and .vercelignore; runs the page's real link builder through the app's real receiving script. No browser, no network.
// How to run: node checks/move-page.mjs
//
// What it guards, and why:
// 1. no app on the old address: no script from anywhere, no React, no Babel, nothing loaded from a CDN or a font host;
// 2. the key lists are one list: the move page's MOVE_KEYS equal the app's sending and receiving lists;
// 3. the link really moves: a link built by the page, read by the app's first script, writes every key, never
//    overwrites a key already set, and strips the fragment;
// 4. the move happens on the tap only, and the old copy is retired only within its own folder and caches;
// 5. pages.yml uploads pages-site/ and nothing else, makes 404.html from the same page, and pins its actions;
// 6. Vercel (app.milspoliving.com) leaves pages-site/ out;
// 7. the visible words follow the wording rules: ASCII, no figures, never "match" or "place" ("refer" is allowed since
//    Chief's card "Referral", 2026-12-19).

import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const page = read("pages-site/index.html");
const worker = read("pages-site/sw.js");
const app = read("index.html");
const appWorker = read("sw.js");
const workflow = read(".github/workflows/pages.yml");
const vercelIgnore = read(".vercelignore");

let failures = 0;
let passes = 0;
function expect(name, ok) {
  if (ok) passes += 1;
  else {
    failures += 1;
    console.log(`[FAIL] ${name}`);
  }
}

// ---------------------------------------------------------------- 1. NO APP, NO CDN
// The comments name Babel and React on purpose (to say they are gone), so these tests read the code only.
const stripComments = (source) => source.replace(/<!--[\s\S]*?-->/g, " ").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/^\s*\/\/.*$/gm, " ");
const pageCode = stripComments(page);
const workerCode = stripComments(worker);
const pageStyle = /<style>([\s\S]*?)<\/style>/.exec(page)?.[1] ?? "";
const files = readdirSync(new URL("../pages-site/", import.meta.url)).sort();
expect("1 pages-site holds only index.html and sw.js (404.html is made by pages.yml)", files.join(",") === "index.html,sw.js");
expect("1 no script loaded from anywhere", !/<script[^>]*\ssrc=/i.test(page));
expect("1 no stylesheet, font or picture loaded", !/<link[^>]*rel="(stylesheet|preload|icon|manifest)"/i.test(page) && !/<img/i.test(page) && !/@import|url\(/i.test(pageStyle));
expect("1 no Babel", !/babel/i.test(pageCode) && !/babel/i.test(workerCode));
expect("1 no React", !/react/i.test(pageCode) && !/react/i.test(workerCode));
const addresses = [...page.matchAll(/https?:\/\/[^\s"'<>)]+/g)].map((m) => m[0]);
expect(
  "1 the only addresses are app.milspoliving.com and the old address (in comments)",
  addresses.every((a) => a.startsWith("https://app.milspoliving.com/") || a.startsWith("https://cgramlich.github.io/base-guides-app/")),
);
expect("1 no relative address (404.html is served from any folder)", !/\s(src|href)="(?!https:\/\/|#)/i.test(page));
expect("1 the worker answers no request", !/addEventListener\(\s*["']fetch["']/.test(worker));

// ---------------------------------------------------------------- 2. ONE KEY LIST
function keyLists(source) {
  return [...source.matchAll(/MOVE_KEYS = (\[[^\]]*\])/g)].map((m) => JSON.parse(m[1]));
}
const pageLists = keyLists(page);
const appLists = keyLists(app);
expect("2 the move page has one key list", pageLists.length === 1);
expect("2 the app has its sending and receiving lists", appLists.length === 2);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
expect("2 the app's two lists are equal", appLists.length === 2 && same(appLists[0], appLists[1]));
expect("2 the move page carries the app's keys, in the same order", pageLists.length === 1 && appLists.length > 0 && same(pageLists[0], appLists[0]));
expect("2 the same new address as the app", page.includes('var NEW_APP_URL = "https://app.milspoliving.com/"') && app.includes('const NEW_APP_URL = "https://app.milspoliving.com/"'));

// ---------------------------------------------------------------- 3. THE LINK REALLY MOVES
function fakeStorage(entries = {}) {
  const map = new Map(Object.entries(entries));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    dump: () => Object.fromEntries(map),
  };
}
const pageScript = /<script>([\s\S]*?)<\/script>/.exec(page)?.[1] ?? "";
function cut(source, name) {
  const start = source.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(`no function ${name}`);
  let depth = 0;
  for (let i = source.indexOf("{", start); i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`could not cut ${name}`);
}
const senderContext = vm.createContext({ btoa, unescape, encodeURIComponent, JSON, Object });
vm.runInContext(
  `var NEW_APP_URL = "https://app.milspoliving.com/"; var MOVE_KEYS = ${JSON.stringify(pageLists[0] ?? [])};\n` +
    cut(pageScript, "readSavedData") + "\n" + cut(pageScript, "buildMoveLink"),
  senderContext,
);
const sender = { read: senderContext.readSavedData, build: senderContext.buildMoveLink };

// The receiving end is the app's first script (section MOVING TO app.milspoliving.com: THE RECEIVING END), run as is.
const receiving = /<script>\s*\/\* -+ MOVING TO app\.milspoliving\.com: THE RECEIVING END[\s\S]*?<\/script>/.exec(app)?.[0];
expect("3 found the app's receiving script", Boolean(receiving));
function receive(link, existing = {}) {
  const storage = fakeStorage(existing);
  const url = new URL(link);
  const state = { hash: url.hash, replaced: null, logs: [] };
  const context = vm.createContext({
    window: {
      location: { hash: url.hash, pathname: url.pathname, search: url.search },
      history: { replaceState: (_s, _t, address) => { state.replaced = address; } },
      atob,
    },
    localStorage: storage,
    escape,
    decodeURIComponent,
    JSON,
    console: { log: (m) => state.logs.push(m), warn: (m) => state.logs.push(m) },
  });
  vm.runInContext(receiving.replace(/^<script>|<\/script>$/g, ""), context);
  return { stored: storage.dump(), ...state };
}

const SAMPLE = {
  bg_my_base: JSON.stringify({ slug: "fort-campbell", name: "Fort Campbell" }),
  bg_saved: JSON.stringify(["fort-campbell", "joint-base-lewis-mcchord"]),
  bg_pay_grade: "E-5",
  bg_pcs: JSON.stringify({ base: "ramstein-ab", moveDate: "2027-06-01", note: "Kaiserslautern ü – é" }),
  bg_pcs_list: JSON.stringify(["housing", "schools"]),
  bg_pcs_progress: JSON.stringify({ "step-1": true }),
  bg_look_mode: "dark",
  unrelated_key: "never carried",
};
const data = sender.read(fakeStorage(SAMPLE));
expect("3 reads only the move keys", Object.keys(data).length === 7 && !("unrelated_key" in data));
const link = sender.build(data);
expect("3 the link is the new address with a #move= fragment", link.startsWith("https://app.milspoliving.com/#move=") && !/[+/=]/.test(link.split("#move=")[1]));
const fresh = receive(link);
expect("3 every key arrives, word for word (also non-ASCII)", Object.keys(data).every((k) => fresh.stored[k] === SAMPLE[k]));
expect("3 nothing else arrives", Object.keys(fresh.stored).length === 7);
expect("3 the fragment is stripped", fresh.replaced === "/");
const kept = receive(link, { bg_pay_grade: "O-3" });
expect("3 a key already set at the new address is never overwritten", kept.stored.bg_pay_grade === "O-3" && kept.stored.bg_my_base === SAMPLE.bg_my_base);
expect("3 the receiving log gives counts, never values", kept.logs.some((l) => /6 kept here, 1 already set/.test(l)) && !kept.logs.join(" ").includes("fort-campbell"));
expect("3 no saved data: the plain address, no fragment", sender.build(sender.read(fakeStorage({ unrelated_key: "x" }))) === "https://app.milspoliving.com/");

// ---------------------------------------------------------------- 4. ON THE TAP ONLY; RETIRE ONLY OUR OWN
const assignments = [...pageScript.matchAll(/location\.href\s*=/g)].length;
const clickHandler = /addEventListener\("click", function \(\) \{([\s\S]*?)\n {8}\}\);/.exec(pageScript)?.[1] ?? "";
expect("4 the page goes to the new address in one place only", assignments === 1);
expect("4 that one place is the button's click", /location\.href\s*=\s*buildMoveLink/.test(clickHandler));
expect("4 no redirect on open", !/http-equiv="refresh"|location\.(replace|assign)\(/i.test(page));
expect("4 the page never writes or removes saved data", !/\.(setItem|removeItem|clear)\(/.test(pageScript));
// Base Guides' cache names, as the app's sw.js decides them (CACHE OWNERSHIP, audit #11).
const appCacheRule = /const RELEASE_CACHE_NAME = (\/[^\n]+\/);/.exec(appWorker)?.[1];
const dataCache = /const DATA_CACHE\s*=\s*"([^"]+)"/.exec(appWorker)?.[1];
const tileCache = /const TILE_CACHE\s*=\s*"([^"]+)"/.exec(appWorker)?.[1];
for (const [where, source] of [["page", pageScript], ["worker", worker]]) {
  const rule = cut(source, "isBaseGuidesCache");
  expect(`4 ${where}: the app's release cache rule`, appCacheRule && rule.includes(appCacheRule));
  expect(`4 ${where}: the app's data and tile caches`, rule.includes(`"${dataCache}"`) && rule.includes(`"${tileCache}"`));
  const test = new Function(`${rule}; return isBaseGuidesCache;`)();
  expect(`4 ${where}: another project's cache is kept`, !test("other-app-v1") && !test("bg-shell-latest") && test("bg-shell-0.50.1") && test("bg-data-v1"));
}
expect("4 the page removes only the worker of the app's folder", /var APP_FOLDER = "\/base-guides-app\/"/.test(pageScript) && /pathname\.indexOf\(APP_FOLDER\) !== 0\) return;/.test(pageScript));
expect("4 the worker removes itself", /self\.registration\.unregister\(\)/.test(worker) && /skipWaiting\(\)/.test(worker));
expect("4 the worker never touches saved data", !/localStorage|indexedDB/.test(workerCode));

// ---------------------------------------------------------------- 5. PAGES.YML
const uploads = [...workflow.matchAll(/uses: actions\/upload-pages-artifact@[^\n]*\n\s+with:\n\s+path: (\S+)/g)].map((m) => m[1]);
expect("5 pages.yml uploads exactly one folder, pages-site", uploads.length === 1 && uploads[0] === "pages-site");
expect("5 pages.yml makes 404.html from the move page", /cp pages-site\/index\.html pages-site\/404\.html/.test(workflow));
expect("5 runs on push to main", /on:\s*\n\s+push:\s*\n\s+branches: \[main\]/.test(workflow));
const uses = [...workflow.matchAll(/uses: (\S+)/g)].map((m) => m[1]);
expect("5 every action is pinned to a full commit", uses.length >= 3 && uses.every((u) => /@[0-9a-f]{40}$/.test(u)));
expect("5 the check runs before the upload", workflow.indexOf("node checks/move-page.mjs") > 0 && workflow.indexOf("node checks/move-page.mjs") < workflow.indexOf("upload-pages-artifact"));
expect("5 deploys only when the Pages source is GitHub Actions", /if: needs\.prepare\.outputs\.source == 'workflow'/.test(workflow));

// ---------------------------------------------------------------- 6. VERCEL LEAVES IT OUT
expect("6 .vercelignore lists pages-site", vercelIgnore.split("\n").map((l) => l.trim()).includes("pages-site"));

// ---------------------------------------------------------------- 7. THE WORDS
const visible = page
  .replace(/<!--[\s\S]*?-->/g, " ")
  .replace(/<(script|style)[\s\S]*?<\/\1>/g, " ")
  .replace(/<[^>]+>/g, " ")
  .replace(/\s+/g, " ")
  .trim();
const metaWords = [...page.matchAll(/<(?:title)>([^<]*)<|content="([^"]*)"/g)].map((m) => m[1] ?? m[2]).filter((w) => !/^#|width=/.test(w)).join(" ");
const words = `${visible} ${metaWords}`;
expect("7 ASCII only", /^[\x20-\x7e\n]*$/.test(page));
expect("7 no figures", !/\d/.test(words));
expect("7 never match or place", !/\b(match|place)/i.test(words));
expect("7 no founders, ownership, sponsor or partner", !/founder|owner|LLC|sponsor|partner|milhousing/i.test(words));
expect("7 never promises no account", !/no account/i.test(words));
expect("7 the button and the link are named as agreed", /Move my saved bases<\/button>/.test(page) && /Open app\.milspoliving\.com<\/a>/.test(page));

console.log(`[MOVE-PAGE] ${passes} passed, ${failures} failed.`);
if (failures > 0) process.exit(1);
