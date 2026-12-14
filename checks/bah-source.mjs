// bah-source.mjs: the housing allowance card names the source of the rate table it draws, not the guide's
// stored label (BAH SOURCE OF THE TABLE DRAWN in index.html; audit cgramlich/milspo-living-audit#5, retest
// 2026-12-14). Runs the real bahTableSource from index.html against the backend's own answers for Abilene
// (TX270) on 2026-12-14 (the temporary increase, with its notice) and on 2027-01-01 (January 2027), and an
// ordinary area; then checks that the card draws it in both modes and that SrcLine leaves the stored label out.
// No browser, no network. How to run: node checks/bah-source.mjs

import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../index.html", import.meta.url), "utf8");
function cut(name) {
  const start = source.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(`index.html has no function ${name}`);
  // The body starts after the parameter list, which can hold braces of its own ({ table, storedSource }).
  let depth = 0;
  for (let i = source.indexOf(") {", start) + 2; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`could not cut ${name}`);
}

let failures = 0;
let passes = 0;
function expect(name, ok, detail = "") {
  if (ok) passes += 1;
  else {
    failures += 1;
    console.log(`[FAIL] ${name}${detail ? ": " + detail : ""}`);
  }
}

const CALC = "https://www.travel.dod.mil/Allowances/Basic-Allowance-for-Housing/BAH-Rate-Lookup/";
const NOTICE = "https://media.defense.gov/2026/May/13/2003930228/-1/-1/0/2026-ABILENE-TEMPORARY-INCREASE-BAH-RATES.PDF";
const bahTableSource = new Function(
  `const BAH_FALLBACK_URL = ${JSON.stringify(CALC)};\n${cut("bahTableSource")}\nreturn bahTableSource;`,
)();

// The backend's answers (/api/bah), as read on 2026-12-14; only the fields the source uses.
const DYESS_DEC_14 = {
  mha: "TX270", year: 2026, effective_start: "2026-05-16", effective_end: "2026-12-31", calc_url: CALC,
  sources: [`DoD BAH Rates, 2026 Abilene temporary increase, May 16 to December 31, 2026 (official): ${NOTICE}`],
};
const DYESS_JAN_1 = {
  mha: "TX270", year: 2027, effective_start: "2027-01-01", effective_end: "2027-12-31", calc_url: CALC,
  sources: ["DoD BAH Rates, All Locations and All Pay Grades (official)"],
};
const STORED = { url: CALC, label: "DoD 2027 BAH Rates, MHA TX270" };

const dec14 = bahTableSource(DYESS_DEC_14, STORED);
expect("1 Dyess, December 14: the temporary increase and its dates name the source", dec14 && dec14.label === "DoD BAH Rates, 2026 Abilene temporary increase, May 16 to December 31, 2026 (official)", JSON.stringify(dec14));
expect("1 Dyess, December 14: linked to the notice", dec14 && dec14.url === NOTICE);
expect("1 Dyess, December 14: never the stored 2027 label", dec14 && !dec14.label.includes("2027"));
const jan1 = bahTableSource(DYESS_JAN_1, STORED);
expect("2 Dyess, January 1, 2027: the January table's source, linked to the calculator", jan1 && jan1.label === "DoD BAH Rates, All Locations and All Pay Grades (official)" && jan1.url === CALC, JSON.stringify(jan1));
const sameAsStored = (got) => got && got.label === STORED.label && got.url === STORED.url;
expect("3 a table with no source falls back to the stored one", sameAsStored(bahTableSource({ mha: "TX270" }, STORED)));
expect("3 a table with an empty source list falls back to the stored one", sameAsStored(bahTableSource({ mha: "TX270", sources: [""] }, STORED)));
expect("3 no table source and no stored one: no line", bahTableSource({ mha: "TX270" }, undefined) === null);
expect("3 a stored source without a web address is not drawn", bahTableSource({ mha: "TX270" }, { label: "DoD", url: "" }) === null);
expect("3 a table with no calculator address links the fallback calculator", bahTableSource({ sources: ["DoD BAH Rates (official)"] }, null)?.url === CALC);

// Where it is drawn.
const card = cut("BAHCalc");
expect("4 the card draws the table's source in both modes (mine and browse)", (card.match(/<BahTableSource table=\{table\} storedSource=\{storedSource\} \/>/g) || []).length === 2);
expect("4 the guide passes the part's stored source to the card", source.includes('case "bah": return <BAHCalc data={s.data} storedSource={s.source} />;'));
const srcLine = cut("SrcLine");
expect("4 SrcLine leaves out the stored main source of a bah part, and only of a bah part", srcLine.includes('sectionSources(s.type === "bah" ? { ...s, source: null } : s)'));
const shown = cut("BahTableSource");
expect("4 the line says Source: and opens in a new tab", shown.includes("Source: <a href={source.url} target=\"_blank\" rel=\"noopener noreferrer\">{source.label}</a>"));

console.log(failures ? `[BAH-SOURCE] ${failures} failed, ${passes} passed` : `[BAH-SOURCE] all passed (${passes})`);
process.exit(failures ? 1 : 0);
