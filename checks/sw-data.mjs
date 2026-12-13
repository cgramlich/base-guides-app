// sw-data.mjs: the service worker keeps a guide's data on the phone only when the answer is whole
// (rule beside isWholeJson in sw.js, 2026-12-13). Runs the real functions from sw.js against stand-in
// caches and fetch; no browser, no network.
// How to run: node checks/sw-data.mjs

import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
function cut(name) {
  const start = source.indexOf(`async function ${name}(`);
  if (start < 0) throw new Error(`sw.js has no function ${name}`);
  let depth = 0;
  for (let i = source.indexOf("{", start); i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`could not cut ${name}`);
}

let failures = 0;
let passes = 0;
function expect(name, ok) {
  if (ok) passes += 1;
  else {
    failures += 1;
    console.log(`[FAIL] ${name}`);
  }
}

function makeWorld(answer) {
  const store = new Map();
  // Like the real Cache API: each match gives a new Response, so reading one never empties the store.
  const cache = {
    put: async (req, res) => store.set(req, { body: await res.text(), headers: [...res.headers] }),
    match: async (req) => {
      const kept = store.get(req);
      return kept ? new Response(kept.body, { status: 200, headers: kept.headers }) : undefined;
    },
  };
  const caches = { open: async () => cache };
  const fetch = async () => {
    if (answer instanceof Error) throw answer;
    return answer();
  };
  const code = [
    'const SAVED_AT_HEADER = "X-BG-Saved-At";',
    'const FROM_PHONE_HEADER = "X-BG-From-Phone";',
    'const DATA_CACHE = "bg-data";',
    cut("withHeaders"),
    cut("isWholeJson"),
    cut("dataNetworkFirst"),
    "return dataNetworkFirst;",
  ].join("\n");
  const dataNetworkFirst = new Function("caches", "fetch", "setTimeout", code)(caches, fetch, setTimeout);
  return { store, dataNetworkFirst };
}

const REQ = "/data/bases/fort-hood.json";
const good = () => new Response('{"slug":"fort-hood"}', { status: 200 });
const empty = () => new Response("", { status: 200 });
const broken = () => new Response('{"slug":', { status: 200 });

// 1. A whole answer is kept and returned.
{
  const world = makeWorld(good);
  const res = await world.dataNetworkFirst(REQ);
  expect("1 whole answer returned", (await res.text()) === '{"slug":"fort-hood"}');
  await new Promise((r) => setTimeout(r, 0));
  expect("1 whole answer kept on the phone", world.store.get(REQ)?.body === '{"slug":"fort-hood"}');
}

// 2. An empty or broken answer never replaces the good copy; the page gets the good copy.
for (const [label, bad] of [["empty", empty], ["broken", broken]]) {
  const world = makeWorld(good);
  await world.dataNetworkFirst(REQ);
  await new Promise((r) => setTimeout(r, 0));
  const second = makeWorld(bad);
  for (const [k, v] of world.store) second.store.set(k, v);
  const res = await second.dataNetworkFirst(REQ);
  expect(`2 ${label}: page gets the phone copy`, (await res.text()) === '{"slug":"fort-hood"}');
  expect(`2 ${label}: marked as from the phone`, res.headers.get("X-BG-From-Phone") === "1");
  expect(`2 ${label}: phone copy unchanged`, second.store.get(REQ)?.body === '{"slug":"fort-hood"}');
}

// 3. An empty answer with nothing on the phone: passed through, nothing stored.
{
  const world = makeWorld(empty);
  const res = await world.dataNetworkFirst(REQ);
  expect("3 empty, no copy: answer passed through", res.status === 200);
  expect("3 empty, no copy: nothing stored", !world.store.has(REQ));
}

// 4. Offline still serves the phone copy.
{
  const world = makeWorld(good);
  await world.dataNetworkFirst(REQ);
  await new Promise((r) => setTimeout(r, 0));
  const offline = makeWorld(new Error("offline"));
  for (const [k, v] of world.store) offline.store.set(k, v);
  const res = await offline.dataNetworkFirst(REQ);
  expect("4 offline: phone copy served", (await res.text()) === '{"slug":"fort-hood"}');
}

// 5. Versions in lockstep.
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const swVersion = /const VERSION = "([^"]+)"/.exec(source)?.[1];
const appVersion = /const APP_VERSION = "([^"]+)"/.exec(html)?.[1];
expect("5 sw.js VERSION equals APP_VERSION", swVersion && swVersion === appVersion);

console.log(`[SW-DATA] ${passes} passed, ${failures} failed.`);
if (failures > 0) process.exit(1);
