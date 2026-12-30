// Every dropdown of the app has a name of its own (audit cgramlich/milspo-living-audit#159: "Selected values alone can leave a user
// guessing what the dropdown controls"). A <select> passes with an aria-label, or with an id that a <label htmlFor> names.
// Run from this repository's folder: node checks/dropdown-names.mjs (no network). Exit code 0 = every dropdown has a name.
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const dropdowns = [...html.matchAll(/<select\b[^\n]*/g)].map((match) => ({ tag: match[0], before: html.slice(Math.max(0, match.index - 900), match.index) }));
let failures = 0;
for (const { tag, before } of dropdowns) {
  const named = /aria-label="[^"]+"/.test(tag) || (/\bid=\{id\}/.test(tag) && /<label[^>]*htmlFor=\{id\}/.test(before));
  console.log((named ? "ok   " : "FAIL ") + tag.slice(0, 110));
  if (!named) failures++;
}
if (dropdowns.length < 6) { console.log("FAIL expected at least 6 dropdowns, found " + dropdowns.length); failures++; }
console.log(failures ? "[DROPDOWNS] " + failures + " failed" : "[DROPDOWNS] all passed (" + dropdowns.length + ")");
process.exit(failures ? 1 : 0);
