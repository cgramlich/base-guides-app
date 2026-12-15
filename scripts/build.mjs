// build.mjs: makes the precompiled app that app.milspoliving.com serves, in dist/.
//
// WHY (audit cgramlich/milspo-living-audit#142, owner approved a review PR on 2026-12-14): until this build,
// the phone downloaded Babel standalone (about 3 MB) and compiled the whole app script on every launch. The
// console warned "You are using the in-browser Babel transformer ... precompile your scripts for production"
// and the first screen waited for the compile. This build does that compile once, on Vercel, before the page
// is served.
//
// RULE: index.html stays the ONE source of the app. Every check in checks/ reads it, and every section name in
// CLAUDE.md points into it. Edit index.html as before; never edit dist/ (it is rebuilt on every deploy and is
// not in git).
//
// WHAT THE BUILD CHANGES, and nothing else:
// 1. the one <script type="text/babel"> block becomes a plain <script> holding the same code with JSX turned
//    into React.createElement calls (esbuild, pinned in package.json). Babel's preset "react" did exactly that
//    transform and no other; esbuild is told the same: no newer syntax is lowered, nothing is renamed, and only
//    whitespace and comments are dropped (so `APP_VERSION="x.y.z"` stays readable for the update check,
//    useUpdateCheck in index.html, which reads the served page);
// 2. the Babel standalone <script> tag in <head> is removed;
// 3. every other file of the folder is copied as it is (data, icons, sw.js, manifest.json, ...).
//
// WARNING: GitHub Pages (the old address, cgramlich.github.io/base-guides-app) runs no build. It still serves
// index.html as it is in git, with Babel, and that is what keeps its Move banner working until Chief decides
// what happens to that address. sw.js precaches Babel only there (CRITICAL_ASSETS).
//
// ROADS NOT TAKEN:
// - committing the compiled page beside the source: two 600 KB copies in every diff, and a check needed to catch
//   a stale one. Vercel builds every push (preview and production), so the compiled copy is never kept in git.
// - moving the app script into its own file (app.js): the service worker, the update check and every check in
//   checks/ read index.html; one inline script keeps all of them as they are.
// - a bundler setup (Vite and the like): the libraries stay pinned CDN files (CLAUDE.md, "Pinned CDN libraries");
//   only the JSX needs compiling.
//
// How to run: npm ci, then npm run build. Then serve dist/ (for example: python -m http.server 8000 -d dist).

import { transform } from "esbuild";
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "dist");

// Not served: build tooling, git, and the build's own output.
const NOT_COPIED = new Set(["node_modules", "dist", "scripts", "checks", "package.json", "package-lock.json", "vercel.json"]);

const BABEL_BLOCK = /<script type="text\/babel" data-presets="react">([\s\S]*?)<\/script>/g;
const BABEL_TAG = /[ \t]*<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/babel-standalone\/[^"]+"><\/script>\r?\n/g;

function fail(message) {
  console.error("[BUILD] FAIL " + message);
  process.exit(1);
}

export async function compileAppPage(source) {
  const blocks = [...source.matchAll(BABEL_BLOCK)];
  if (blocks.length !== 1) throw new Error(`index.html has ${blocks.length} text/babel blocks; the build expects exactly 1`);
  const tags = source.match(BABEL_TAG) || [];
  if (tags.length !== 1) throw new Error(`index.html has ${tags.length} Babel standalone script tags; the build expects exactly 1`);

  const { code } = await transform(blocks[0][1], {
    loader: "jsx",
    jsx: "transform",
    jsxFactory: "React.createElement",
    jsxFragment: "React.Fragment",
    target: "esnext",
    minifyWhitespace: true,
    legalComments: "none",
    charset: "utf8",
  });
  // A "</script" inside the code would end the inline script early. esbuild escapes it in strings; this
  // makes sure nothing slipped through.
  if (/<\/script/i.test(code)) throw new Error("the compiled app contains </script>; it cannot be inlined");

  const banner = "<!-- Built by scripts/build.mjs from index.html (audit #142): the app script is precompiled; no Babel in the browser. -->\n";
  // A function as the replacement, so a "$" in the code is never read as a replacement pattern.
  const page = source
    .replace(BABEL_TAG, "")
    .replace(BABEL_BLOCK, () => "<script>\n" + code + "</script>")
    .replace(/^<!DOCTYPE html>\r?\n/i, (doctype) => doctype + banner);
  return page;
}

async function main() {
  const source = readFileSync(join(ROOT, "index.html"), "utf8");
  let page;
  try {
    page = await compileAppPage(source);
  } catch (e) {
    fail(e.message);
  }

  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT);
  for (const name of readdirSync(ROOT)) {
    if (name.startsWith(".") || NOT_COPIED.has(name) || name === "index.html") continue;
    cpSync(join(ROOT, name), join(OUT, name), { recursive: true });
  }
  writeFileSync(join(OUT, "index.html"), page);

  const version = /const APP_VERSION = "([0-9.]+)"/.exec(source)?.[1];
  console.log(`[BUILD] dist/index.html: app ${version}, ${Math.round(source.length / 1024)} KB source, ${Math.round(page.length / 1024)} KB served, no Babel`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
