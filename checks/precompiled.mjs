// precompiled.mjs: the page app.milspoliving.com serves is precompiled: no Babel in the browser
// (audit cgramlich/milspo-living-audit#142, 2026-12-14; scripts/build.mjs holds the rule and the reasons).
// Runs the real build function on index.html; no browser. Needs `npm ci` first (esbuild).
// How to run: node checks/precompiled.mjs
// After a deploy, add the address to check the page that is really served as well:
//   node checks/precompiled.mjs https://app.milspoliving.com/

import { readFileSync, existsSync } from "node:fs";
import { Script } from "node:vm";
import { compileAppPage } from "../scripts/build.mjs";

let failures = 0;
let passes = 0;
function expect(name, ok) {
  if (ok) passes += 1;
  else {
    failures += 1;
    console.log(`[FAIL] ${name}`);
  }
}

// The marks of in-browser compiling the auditor found in the served page (audit #142, "Actual").
function noBabel(label, html) {
  expect(`${label}: no babel-standalone`, !/babel-standalone/i.test(html));
  expect(`${label}: no babel.min.js`, !/babel\.min\.js/i.test(html));
  expect(`${label}: no text/babel script`, !/text\/babel/i.test(html));
}

const source = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const page = await compileAppPage(source);

// 1. The served page carries no Babel.
noBabel("1 built page", page);

// 2. The source is still the one the GitHub Pages copy serves: it compiles in the browser, so it keeps both.
expect("2 source keeps its text/babel block (GitHub Pages copy)", (source.match(/type="text\/babel"/g) || []).length === 1);
expect("2 source keeps the Babel tag (GitHub Pages copy)", (source.match(/babel-standalone\/[^"]+\/babel\.min\.js/g) || []).length === 1);

// 3. The compiled app script is valid JavaScript with no JSX left, and it is the last script of the page.
const scripts = [...page.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)];
const appScript = scripts[scripts.length - 1]?.[1] || "";
let parses = true;
try { new Script(appScript); } catch (e) { parses = false; console.log("[INFO] " + e.message); }
expect("3 app script parses as plain JavaScript", parses);
expect("3 app script mounts the app", appScript.includes('ReactDOM.createRoot(document.getElementById("root")).render(React.createElement(App'));

// 4. The update check (useUpdateCheck in index.html) still reads the version from the served page.
const sourceVersion = /const APP_VERSION = "([0-9.]+)"/.exec(source)?.[1];
const servedVersion = page.match(/APP_VERSION\s*=\s*"([0-9.]+)"/)?.[1];
expect("4 served page states APP_VERSION for the update check", !!sourceVersion && servedVersion === sourceVersion);

// 5. Nothing else in the page changed: the HTML around the scripts is the source's, less the Babel tag.
const outside = (html) => html.replace(/<script[\s\S]*?<\/script>/g, "<script/>").replace(/<!--[\s\S]*?-->/g, "").replace(/\s+/g, " ");
expect("5 HTML outside the scripts unchanged", outside(page) === outside(source).replace(/<script\/> (?=<link rel="stylesheet" href="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/leaflet)/, ""));
const plainScripts = (html) => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
expect("5 the small first scripts are copied as they are", JSON.stringify(plainScripts(source)) === JSON.stringify(plainScripts(page).slice(0, -1)));

// 6. Vercel builds the page: the project runs the build and serves dist/.
const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
expect("6 vercel.json runs npm run build", vercel.buildCommand === "npm run build");
expect("6 vercel.json serves dist", vercel.outputDirectory === "dist");

// 7. A local build, when there is one, is what was checked above.
const built = new URL("../dist/index.html", import.meta.url);
if (existsSync(built)) {
  const local = readFileSync(built, "utf8");
  noBabel("7 dist/index.html", local);
  expect("7 dist/index.html is the current build (run npm run build)", local === page);
}

// 8. The page really served at an address, when one is given (after a deploy).
const address = process.argv[2];
if (address) {
  const res = await fetch(address, { cache: "no-store" });
  const live = await res.text();
  expect(`8 ${address} answers 200`, res.status === 200);
  noBabel(`8 ${address}`, live);
  expect(`8 ${address} states APP_VERSION`, /APP_VERSION\s*=\s*"[0-9.]+"/.test(live));
}

console.log(`[PRECOMPILED] ${passes} passed, ${failures} failed.`);
if (failures > 0) process.exit(1);
