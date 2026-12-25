// Check of STATE SEARCH in index.html: the app's copy of the state part of milspoliving.com's base search
// (src/lib/base-search.ts, website PR #911, 2026-12-22).
//
// WHY it exists (Chris, 2026-12-22, passing on Ashley's request): a state's full name or two-letter code lists every
// base in that state first, main bases first, then smaller sites, then Guard units, each tier A to Z, with no cap; the
// other matches follow in their order of before, capped as before; a text that names no state gives exactly the list
// of before. The rule lives twice, once per repository. This check:
//   1. runs the app's search (searchBases: Home's question, "Moving to", the account's My base box) on inline fixtures
//      with the real slugs, names, branches and states of data/bases/index.json on 2026-12-22, so it does not change
//      when a guide is added: "Hawaii" and "HI", "Texas" and "TX", "Schofield", Washington and DC;
//   2. runs the filter form (baseFoundBySearch: Browse all bases, the Map and Guide tabs' picker);
//   3. compares the new search with a frozen copy of the search as it was, for every text that names no state, over
//      every base name and name start of the committed data/bases/index.json;
//   4. checks the scrolling panel (.base-matches) and that each list of matches carries it;
//   5. with the website's checkout as the last argument, runs the website's own stateOfQuery, statesOfPlace,
//      listStateFirst and rowHasQuery on the app's bases and compares them with the app's copy.
//
// Run from the repository folder:  node checks/search-states.mjs
// With the website (read only, nothing is changed; Node 22.6 or later for the .ts file):
//   node --experimental-strip-types --disable-warning=ExperimentalWarning checks/search-states.mjs <website>
// Exit code 0 = every case passed. It reads index.html and data/bases/index.json; it changes nothing. ASCII output.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// The plain JavaScript of TIERS, BASE NAMES, BASE SEARCH and STATE SEARCH, cut from index.html between these marks
// (no JSX in between). A missing mark stops the check: the cut would no longer hold the rule.
function cut(from, to) {
  const start = html.indexOf(from);
  const end = html.indexOf(to, start);
  if (start === -1 || end === -1) throw new Error(`index.html: cannot find "${start === -1 ? from : to}"`);
  return html.slice(start, end);
}
const code = cut('    const STATE_NAMES = {', '    // ADD TO HOME SCREEN');
const app = new Function(`${code}
return { STATE_NAMES, stateTokens, stateFull, guideTier, byTierThenName, otherSearchNames, baseMatchesSearch,
  searchBases, baseFoundBySearch, stateOfSearch, statesOfBase, POST_NAMES_BY_SLUG, SHORT_NAMES_BY_SLUG, FORMER_NAMES_BY_SLUG };`)();

const failures = [];
let checked = 0;
function expect(name, ok) {
  checked += 1;
  if (!ok) failures.push(name);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const slugs = (list) => list.map((b) => b.slug);

// ============================================================================================
// THE SEARCH AS IT WAS BEFORE 2026-12-22 (a frozen copy; never change it)
// ============================================================================================
// Every box: the bases BASE SEARCH matched, by tier then name, the first `cap` of them; "Showing the first ..." when
// more matched. The grouped lists: the same match, as a filter.
function baseMatchesSearchBefore(b, typed) {
  const hubName = (b.name || '').replace(/\s*\(.*$/, '').toLowerCase();
  if (b.hub) return !!typed && (hubName.indexOf(typed) !== -1 || typed === 'jbsa' || typed.indexOf('jbsa ') === 0);
  if (!typed) return true;
  const text = (b.name + ' ' + (b.state || '') + ' ' + app.stateTokens(b.state).map(app.stateFull).join(' ')).toLowerCase();
  return text.indexOf(typed) !== -1 || app.otherSearchNames(b.slug).some((other) => other.indexOf(typed) !== -1);
}
function searchBasesBefore(candidates, typed, cap) {
  const typedLower = typed.trim().toLowerCase();
  const all = typedLower ? candidates.filter((b) => baseMatchesSearchBefore(b, typedLower)).sort(app.byTierThenName) : [];
  return { shown: all.slice(0, cap), more: all.length > cap };
}
const CAP = 8; // PLAN_BASE_MATCHES_SHOWN
const box = (candidates, text) => slugs(app.searchBases(candidates, text, CAP).shown);
const boxBefore = (candidates, text) => slugs(searchBasesBefore(candidates, text, CAP).shown);

// ============================================================================================
// FIXTURES: rows of data/bases/index.json as they were on 2026-12-22
// ============================================================================================
const HAWAII = [
  { slug: '154-wg', name: '154 WG', branch: 'National Guard', state: 'HI', ready: true },
  { slug: 'coast-guard-air-station-barbers-point', name: 'Coast Guard Air Station Barbers Point', branch: 'U.S. Coast Guard', state: 'HI', ready: true },
  { slug: 'coast-guard-base-honolulu', name: 'Coast Guard Base Honolulu', branch: 'U.S. Coast Guard', state: 'HI', ready: true },
  { slug: 'coast-guard-station-maui', name: 'Coast Guard Station Maui', branch: 'U.S. Coast Guard', state: 'HI', ready: true },
  { slug: 'joint-base-pearl-harbor-hickam', name: 'Joint Base Pearl Harbor-Hickam', branch: 'Navy / Air Force', state: 'HI', ready: true },
  { slug: 'marine-corps-base-hawaii', name: 'Marine Corps Base Hawaii', branch: 'U.S. Marine Corps', state: 'HI', ready: true },
  { slug: 'pmrf-barking-sands', name: 'Pacific Missile Range Facility Barking Sands', branch: 'U.S. Navy', state: 'HI', ready: true },
  { slug: 'pohakuloa-training-area', name: 'Pohakuloa Training Area', branch: 'U.S. Army', state: 'HI', ready: true },
  { slug: 'schofield-barracks', name: 'Schofield Barracks', branch: 'U.S. Army', state: 'HI', ready: true },
];
const TEXAS = [
  { slug: '136-aw', name: '136 AW', branch: 'National Guard', state: 'TX', ready: true },
  { slug: '147-atkw', name: '147 ATKW', branch: 'National Guard', state: 'TX', ready: true },
  { slug: '149-fw', name: '149 FW', branch: 'National Guard', state: 'TX', ready: true },
  { slug: 'camp-bowie', name: 'Camp Bowie Training Center (Texas Army National Guard)', branch: 'National Guard', state: 'TX', ready: true },
  { slug: 'camp-mabry', name: 'Camp Mabry (Texas Military Department)', branch: 'National Guard', state: 'TX', ready: true },
  { slug: 'camp-stanley-storage-activity', name: 'Camp Stanley Storage Activity', branch: 'U.S. Army', state: 'TX', ready: true },
  { slug: 'camp-swift', name: 'Camp Swift (Texas Army National Guard)', branch: 'National Guard', state: 'TX', ready: true },
  { slug: 'coast-guard-air-station-corpus-christi', name: 'Coast Guard Air Station Corpus Christi', branch: 'U.S. Coast Guard', state: 'TX', ready: true },
  { slug: 'coast-guard-sector-houston-galveston', name: 'Coast Guard Sector Houston-Galveston', branch: 'U.S. Coast Guard', state: 'TX', ready: true },
  { slug: 'dyess-afb', name: 'Dyess AFB', branch: 'U.S. Air Force', state: 'TX', ready: true },
  { slug: 'fort-bliss', name: 'Fort Bliss', branch: 'U.S. Army', state: 'TX', ready: true },
  { slug: 'fort-hood', name: 'Fort Hood', branch: 'U.S. Army', state: 'TX', ready: true },
  { slug: 'goodfellow-afb', name: 'Goodfellow AFB', branch: 'U.S. Air Force', state: 'TX', ready: true },
  { slug: 'jbsa-fort-sam-houston', name: 'JBSA Fort Sam Houston', branch: 'U.S. Army', state: 'TX', ready: true },
  { slug: 'jbsa-lackland', name: 'JBSA Lackland', branch: 'U.S. Air Force', state: 'TX', ready: true },
  { slug: 'jbsa-randolph', name: 'JBSA Randolph', branch: 'U.S. Air Force', state: 'TX', ready: true },
  {
    slug: 'joint-base-san-antonio-lackland-randolph-sam-houston', name: 'Joint Base San Antonio (Lackland, Randolph, Sam Houston)',
    branch: 'U.S. Air Force', state: 'TX', ready: true, hub: true, parts: ['jbsa-lackland', 'jbsa-randolph', 'jbsa-fort-sam-houston'],
  },
  { slug: 'laughlin-afb', name: 'Laughlin AFB', branch: 'U.S. Air Force', state: 'TX', ready: true },
  { slug: 'martindale-army-airfield', name: 'Martindale Army Airfield (Martindale Army Heliport, Texas Army National Guard)', branch: 'National Guard', state: 'TX', ready: true },
  { slug: 'nas-kingsville', name: 'NAS Kingsville', branch: 'U.S. Navy', state: 'TX', ready: true },
  { slug: 'naval-air-station-corpus-christi', name: 'Naval Air Station Corpus Christi', branch: 'U.S. Navy', state: 'TX', ready: true },
  { slug: 'naval-air-station-joint-reserve-base-fort-worth', name: 'Naval Air Station Joint Reserve Base Fort Worth', branch: 'U.S. Navy', state: 'TX', ready: true },
  { slug: 'red-river-army-depot', name: 'Red River Army Depot', branch: 'U.S. Army', state: 'TX', ready: true },
  { slug: 'sheppard-afb', name: 'Sheppard AFB', branch: 'U.S. Air Force', state: 'TX', ready: true },
  { slug: 'us-army-cadet-command-5th-brigade', name: 'US Army Cadet Command 5th Brigade', branch: 'U.S. Army', state: 'TX', ready: true },
  { slug: 'usard-5th-medical-recruiting-battalion', name: 'USARD, 5th Medical Recruiting Battalion', branch: 'U.S. Army', state: 'TX', ready: true },
  { slug: 'usard-dallas-battalion', name: 'USARD, Dallas Battalion', branch: 'U.S. Army', state: 'TX', ready: true },
  { slug: 'usard-houston-battalion', name: 'USARD, Houston Battalion', branch: 'U.S. Army', state: 'TX', ready: true },
  { slug: 'ucsg-galveston', name: 'USCG Base Galveston', branch: 'U.S. Coast Guard', state: 'TX', ready: true },
];
// Bases elsewhere that "hi" found before: "hi" inside a name (Hill, Whiteman, Chinhae, Chicago) or inside a state's full
// name (Washington, Michigan, Ohio). Then DC, the two places in two states, and the one entry without a guide yet.
const ELSEWHERE = [
  { slug: 'hill-afb', name: 'Hill AFB', branch: 'U.S. Air Force', state: 'UT', ready: true },
  { slug: 'whiteman-afb', name: 'Whiteman AFB', branch: 'U.S. Air Force', state: 'MO', ready: true },
  { slug: 'cfa-chinhae', name: 'Commander Fleet Activities Chinhae', branch: 'U.S. Navy', state: 'South Korea', ready: true },
  { slug: 'coast-guard-station-chicago', name: 'Coast Guard Station Chicago', branch: 'U.S. Coast Guard', state: 'IL', ready: true },
  { slug: 'fairchild-afb', name: 'Fairchild AFB', branch: 'U.S. Air Force', state: 'WA', ready: true },
  { slug: 'joint-base-lewis-mcchord', name: 'Joint Base Lewis-McChord', branch: 'Army / Air Force', state: 'WA', ready: true },
  { slug: 'coast-guard-base-seattle', name: 'Coast Guard Base Seattle', branch: 'U.S. Coast Guard', state: 'WA', ready: true },
  { slug: 'nas-whidbey-island', name: 'NAS Whidbey Island', branch: 'U.S. Navy', state: 'WA', ready: true },
  { slug: '141-arw', name: '141 ARW', branch: 'National Guard', state: 'WA', ready: true },
  { slug: 'u-s-army-garrison-detroit-arsenal', name: 'Detroit Arsenal', branch: 'U.S. Army', state: 'MI', ready: true },
  { slug: 'wright-patterson-afb', name: 'Wright-Patterson AFB', branch: 'U.S. Air Force', state: 'OH', ready: true },
  { slug: 'joint-base-anacostia-bolling', name: 'Joint Base Anacostia-Bolling', branch: 'U.S. Air Force', state: 'DC', ready: true },
  { slug: 'naval-support-activity-washington', name: 'Naval Support Activity Washington', branch: 'U.S. Navy', state: 'DC', ready: true },
  { slug: 'fort-campbell', name: 'Fort Campbell', branch: 'U.S. Army', state: 'KY / TN', ready: true },
  { slug: 'rock-island-arsenal', name: 'Rock Island Arsenal', branch: 'U.S. Army', state: 'IL / IA', ready: true },
  { slug: 'raf-menwith-hill', name: 'RAF Menwith Hill', branch: 'U.S. Air Force', state: 'England', ready: true },
  { slug: 'fort-george-g-meade-navy', name: 'Fort George G. Meade - Navy', branch: 'U.S. Navy', state: 'MD', ready: false },
];
const FIXTURE = [...HAWAII, ...TEXAS, ...ELSEWHERE];
// The candidates of each box: Home's question and "Moving to" take every entry (a base without a guide is listed but
// cannot be picked); the account's My base box only guides, no hub.
const MY_BASE_BOX = (list) => list.filter((b) => b.ready && !b.hub);

// ============================================================================================
// 1. THE BOXES (searchBases)
// ============================================================================================
// The order the request asks for: main bases, then smaller sites, then Guard units, each A to Z (the app's names).
const HAWAII_IN_ORDER = [
  'coast-guard-base-honolulu', 'joint-base-pearl-harbor-hickam', 'marine-corps-base-hawaii', 'schofield-barracks', // tier 1
  'coast-guard-air-station-barbers-point', 'coast-guard-station-maui', 'pmrf-barking-sands', 'pohakuloa-training-area', // tier 2
  '154-wg', // tier 3, an Air National Guard wing
];
const TEXAS_IN_ORDER = [
  'dyess-afb', 'fort-bliss', 'fort-hood', 'goodfellow-afb', 'jbsa-fort-sam-houston', 'jbsa-lackland', 'jbsa-randolph', 'laughlin-afb',
  'nas-kingsville', 'naval-air-station-corpus-christi', 'naval-air-station-joint-reserve-base-fort-worth', 'sheppard-afb', 'ucsg-galveston',
  'camp-stanley-storage-activity', 'coast-guard-air-station-corpus-christi', 'coast-guard-sector-houston-galveston', 'red-river-army-depot',
  '136-aw', '147-atkw', '149-fw', 'camp-bowie', 'camp-mabry', 'camp-swift', 'martindale-army-airfield', 'us-army-cadet-command-5th-brigade',
  'usard-5th-medical-recruiting-battalion', 'usard-dallas-battalion', 'usard-houston-battalion',
];
const report = {};
for (const text of ['Hawaii', 'HI', 'Texas', 'TX', 'Schofield']) report[`box "${text}"`] = box(FIXTURE, text);

expect('"Hawaii" lists the 9 Hawaii bases, Pohakuloa included, main bases first, and nothing else', same(box(FIXTURE, 'Hawaii'), HAWAII_IN_ORDER));
expect('"HI" lists the same 9 first, in the same order', same(box(FIXTURE, 'HI').slice(0, 9), HAWAII_IN_ORDER));
expect('"hi", "Hi", " HI " and "Hawai\'i" are the same search as "HI" and "Hawaii"',
  same(box(FIXTURE, 'hi'), box(FIXTURE, 'HI')) && same(box(FIXTURE, 'Hi'), box(FIXTURE, 'HI')) && same(box(FIXTURE, ' HI '), box(FIXTURE, 'HI'))
  && same(box(FIXTURE, "Hawai'i"), box(FIXTURE, 'Hawaii')));
{
  const tail = box(FIXTURE, 'HI').slice(9);
  const elsewhere = FIXTURE.filter((b) => !HAWAII_IN_ORDER.includes(b.slug));
  expect('after Hawaii, "HI" lists the other matches in the order of before, at most 8', tail.length === CAP && same(tail, boxBefore(elsewhere, 'HI')));
  expect('"HI" says "Showing the first ..." only for the other matches it left out', app.searchBases(FIXTURE, 'HI', CAP).more === searchBasesBefore(elsewhere, 'HI', CAP).more);
  expect('Hill AFB, Whiteman AFB and Chinhae never rank above a Hawaii base', ['hill-afb', 'whiteman-afb', 'cfa-chinhae'].every((slug) => !box(FIXTURE, 'HI').slice(0, 9).includes(slug)));
  const before = boxBefore(FIXTURE, 'HI');
  expect('before the rule: "HI" put Chinhae and Seattle among its 8 and left out Maui, Barking Sands and 154 WG',
    before.includes('cfa-chinhae') && before.includes('coast-guard-base-seattle') && !['coast-guard-station-maui', 'pmrf-barking-sands', '154-wg'].some((slug) => before.includes(slug)));
}
expect('"Texas" lists every Texas base, main bases first, and nothing else', same(box(FIXTURE, 'Texas'), TEXAS_IN_ORDER));
expect('"TX" and "tx" list every Texas base first, in the same order', same(box(FIXTURE, 'TX').slice(0, TEXAS_IN_ORDER.length), TEXAS_IN_ORDER) && same(box(FIXTURE, 'tx'), box(FIXTURE, 'TX')));
expect('a state list has no cap (28 Texas bases, cap 8), and says nothing is left out', box(FIXTURE, 'Texas').length === 28 && app.searchBases(FIXTURE, 'Texas', CAP).more === false);
expect('Fort Hood, Fort Bliss and the three Joint Base San Antonio posts are in the Texas list',
  ['fort-hood', 'fort-bliss', 'jbsa-fort-sam-houston', 'jbsa-lackland', 'jbsa-randolph'].every((slug) => box(FIXTURE, 'Texas').includes(slug)));
expect('the Joint Base San Antonio hub stays out of a state list (only its own name finds it)',
  !box(FIXTURE, 'Texas').includes('joint-base-san-antonio-lackland-randolph-sam-houston') && box(FIXTURE, 'San Antonio')[0] === 'joint-base-san-antonio-lackland-randolph-sam-houston');
expect('"Schofield" still finds Schofield Barracks (the app\'s USAG Hawaii guide), as before',
  same(box(FIXTURE, 'Schofield'), ['schofield-barracks']) && same(box(FIXTURE, 'Schofield'), boxBefore(FIXTURE, 'Schofield')));
expect('the My base box: guides only, a state still listed whole', same(box(MY_BASE_BOX(FIXTURE), 'HI').slice(0, 9), HAWAII_IN_ORDER) && !box(MY_BASE_BOX(FIXTURE), 'MD').includes('fort-george-g-meade-navy'));
expect('Home and "Moving to" list a base without a guide in its state too', box(FIXTURE, 'Maryland').includes('fort-george-g-meade-navy'));
expect('"Washington" lists the Washington State bases first, then Naval Support Activity Washington (DC) as before',
  same(box(FIXTURE, 'Washington').slice(0, 5), ['coast-guard-base-seattle', 'fairchild-afb', 'joint-base-lewis-mcchord', 'nas-whidbey-island', '141-arw'])
  && box(FIXTURE, 'Washington').includes('naval-support-activity-washington'));
for (const text of ['DC', 'D.C.', 'District of Columbia', 'Washington DC', 'washington, d.c.']) {
  expect(`"${text}" lists the DC bases first`, same(box(FIXTURE, text).slice(0, 2), ['joint-base-anacostia-bolling', 'naval-support-activity-washington']));
}
expect('a place in two states is in both ("KY" and "TN" find Fort Campbell; "Iowa" finds Rock Island Arsenal)',
  box(FIXTURE, 'KY')[0] === 'fort-campbell' && box(FIXTURE, 'Tennessee')[0] === 'fort-campbell' && box(FIXTURE, 'Iowa')[0] === 'rock-island-arsenal');
expect('a place abroad is in no state', app.statesOfBase({ state: 'England' }).length === 0 && app.statesOfBase({ state: 'South Korea' }).length === 0 && app.statesOfBase({ state: 'Puerto Rico' }).length === 0);
expect('an empty box shows nothing, as before', box(FIXTURE, '').length === 0 && box(FIXTURE, '   ').length === 0);

// The state rule's reading of the text.
{
  const codes = Object.keys(app.STATE_NAMES);
  expect('all 50 states and DC, by code', codes.length === 51 && codes.every((code) => app.stateOfSearch(code) === code && app.stateOfSearch(code.toLowerCase()) === code));
  expect('all 50 states and DC, by full name, in any case and with marks', codes.every((code) => {
    const name = app.STATE_NAMES[code];
    return app.stateOfSearch(name) === code && app.stateOfSearch(name.toUpperCase()) === code && app.stateOfSearch(name.replace(/ /g, '-')) === code && app.stateOfSearch(name.replace(/ /g, '')) === code;
  }));
  expect('"Washington" alone is the state; "Washington DC" and "D.C." are DC', app.stateOfSearch('Washington') === 'WA' && app.stateOfSearch('Washington DC') === 'DC' && app.stateOfSearch('D.C.') === 'DC');
  expect('no state for a part of a name or a word that is not a state ("fo", "ft", "camp", "Hawa", "Carolina", "PR", "Guam")',
    ['fo', 'ft', 'camp', 'Hawa', 'Carolina', 'PR', 'Guam', 'Texa', 'h', ''].every((text) => app.stateOfSearch(text) === null));
}

// ============================================================================================
// 2. THE GROUPED LISTS (baseFoundBySearch: Browse all bases, the Map and Guide tabs' picker)
// ============================================================================================
const grouped = (text) => FIXTURE.filter((b) => app.baseFoundBySearch(b, text)).map((b) => b.slug).sort();
const groupedBefore = (text) => FIXTURE.filter((b) => baseMatchesSearchBefore(b, text.trim().toLowerCase())).map((b) => b.slug).sort();
expect('grouped list: "HI" keeps exactly the Hawaii bases (not Hill, Whiteman or Washington)', same(grouped('HI'), [...HAWAII_IN_ORDER].sort()));
expect('grouped list: "Texas" keeps the Texas bases, without the hub', same(grouped('Texas'), [...TEXAS_IN_ORDER].sort()));
expect('grouped list: "Washington" keeps the Washington State bases and what the text found before',
  same(grouped('Washington'), groupedBefore('Washington')) && grouped('Washington').includes('naval-support-activity-washington'));
expect('grouped list: an empty search keeps every base but the hub, as before', same(grouped(''), groupedBefore('')));

// ============================================================================================
// 3. A TEXT THAT NAMES NO STATE IS SEARCHED EXACTLY AS BEFORE (every name and name start of the committed index)
// ============================================================================================
{
  const real = JSON.parse(readFileSync(new URL('../data/bases/index.json', import.meta.url), 'utf8')).bases;
  const names = real.flatMap((b) => [b.name, ...app.otherSearchNames(b.slug)]);
  const texts = [...new Set(names.flatMap((name) => [name, name.slice(0, 1), name.slice(0, 2), name.slice(0, 3), name.slice(0, 5)]).map((t) => t.trim()))]
    .filter((text) => text !== '' && app.stateOfSearch(text) === null);
  const changedBox = texts.filter((text) => !same(app.searchBases(real, text, CAP), searchBasesBefore(real, text, CAP))
    || !same(app.searchBases(MY_BASE_BOX(real), text, CAP), searchBasesBefore(MY_BASE_BOX(real), text, CAP)));
  expect(`boxes: ${texts.length} names and name starts that name no state give the list of before (${changedBox.slice(0, 5).join(', ')})`, texts.length > 1000 && changedBox.length === 0);
  const changedGroup = texts.filter((text) => !same(real.filter((b) => app.baseFoundBySearch(b, text)), real.filter((b) => baseMatchesSearchBefore(b, text.trim().toLowerCase()))));
  expect(`grouped lists: the same ${texts.length} texts keep the rows of before (${changedGroup.slice(0, 5).join(', ')})`, changedGroup.length === 0);
  // The two-letter name starts that are also state codes ("Ca" for Camp, "Co" for Coast Guard) do change, as the request
  // asks (KNOWN SIDE EFFECT in STATE SEARCH); --show lists them.
  const stateStarts = [...new Set(names.map((name) => name.slice(0, 2)))].filter((text) => app.stateOfSearch(text) !== null);
  report['two-letter name starts that are state codes'] = stateStarts.sort();
  // Every state of the real index: its bases first, then other matches capped at 8.
  const everyState = Object.keys(app.STATE_NAMES).every((code) => {
    const inState = real.filter((b) => !b.hub && app.statesOfBase(b).includes(code));
    const got = app.searchBases(real, code, CAP).shown;
    return same(slugs(got.slice(0, inState.length)).sort(), slugs(inState).sort()) && got.length - inState.length <= CAP;
  });
  expect('real index: every state lists all its bases first, then at most 8 other matches', everyState);
  const missingState = real.filter((b) => app.statesOfBase(b).length === 0 && /^[A-Z]{2}( \/ [A-Z]{2})*$/.test(b.state || ''));
  expect(`real index: every two-letter state field is a known state (${slugs(missingState).join(', ')})`, missingState.length === 0);
  report['real index: entries in no state (abroad and territories)'] = [real.filter((b) => app.statesOfBase(b).length === 0).length];
  report['real index: "Hawaii"'] = box(real, 'Hawaii');
}

// ============================================================================================
// 4. THE LISTS SCROLL (request item 3) AND EACH OPTION IS A 44 PX BUTTON (TAP TARGETS)
// ============================================================================================
expect('style: .base-matches scrolls inside a panel at most min(28rem, 55svh) tall',
  html.includes('.base-matches{ max-height:min(28rem, 55svh); overflow-y:auto; overscroll-behavior:contain; }'));
expect('style: every button is 44px tall at least (TAP TARGETS)', html.includes('button, select, textarea, input:not([type="checkbox"]):not([type="radio"]){ min-height:44px; }'));
for (const list of ['fs-rows fs-matches base-matches', 'lst plan-base-matches base-matches', 'lst acct-list mybase-matches base-matches']) {
  expect(`the list "${list}" carries the scrolling panel`, html.includes(`<ul className="${list}">`));
}
// Each count is the definition plus its calls: searchBases in the three boxes, baseFoundBySearch in the two grouped
// lists, baseMatchesSearch only inside STATE SEARCH (no screen calls it on its own any more).
expect('the three boxes use searchBases, the grouped lists baseFoundBySearch, and nothing else calls baseMatchesSearch',
  (html.match(/searchBases\(/g) || []).length === 1 + 3 && (html.match(/baseFoundBySearch\(/g) || []).length === 1 + 2
  && (html.match(/baseMatchesSearch\(/g) || []).length === 1 + 3);

// POSTS, CAMPS AND TOWNS (2026-12-25): names that found nothing, and the guide each must find.
{
  const real = JSON.parse(readFileSync(new URL('../data/bases/index.json', import.meta.url), 'utf8')).bases;
  for (const [text, slug] of [['Schofield', 'schofield-barracks'], ['Fort Shafter', 'schofield-barracks'], ['Fort Dix', 'joint-base-mcguire-dix-lakehurst'], ['Fort Lewis', 'joint-base-lewis-mcchord'],
    ['Grafenwoehr', 'usag-bavaria'], ['Camp Hansen', 'camp-foster'], ['Pax River', 'nas-patuxent-river'], ['Fort Walker', 'fort-a-p-hill'], ['Peterson Air Force Base', 'peterson-sfb']]) {
    expect(`"${text}" finds ${slug}`, box(real, text).includes(slug));
  }
  const inIndex = new Set(real.map((b) => b.slug));
  const lost = [app.POST_NAMES_BY_SLUG, app.SHORT_NAMES_BY_SLUG, app.FORMER_NAMES_BY_SLUG].flatMap((table) => Object.keys(table)).filter((slug) => !inIndex.has(slug));
  expect(`every BASE NAMES key is a guide of the index (${lost.join(', ')})`, lost.length === 0);
}

// ============================================================================================
// 5. THE WEBSITE'S OWN CODE ON THE APP'S BASES (with the website's checkout as the last argument)
// ============================================================================================
const site = process.argv.slice(2).filter((arg) => !arg.startsWith('--')).at(-1);
if (site) {
  const web = await import(pathToFileURL(path.resolve(site, 'src/lib/base-search.ts')).href);
  const real = JSON.parse(readFileSync(new URL('../data/bases/index.json', import.meta.url), 'utf8')).bases;
  const webState = (text) => {
    const query = web.readQuery(text);
    return query === null ? null : web.stateOfQuery(query);
  };
  const texts = [
    ...Object.keys(app.STATE_NAMES).flatMap((code) => [code, code.toLowerCase(), app.STATE_NAMES[code], app.STATE_NAMES[code].toLowerCase(), app.STATE_NAMES[code].replace(/ /g, '-')]),
    'Washington DC', 'Washington, D.C.', 'D.C.', "Hawai'i", 'fo', 'ft', 'camp', 'Hawa', 'Carolina', 'PR', 'Guam', ' HI ',
    ...real.flatMap((b) => [b.name, b.name.slice(0, 2), b.name.slice(0, 3)]),
  ];
  const readDiffers = [...new Set(texts)].filter((text) => webState(text) !== app.stateOfSearch(text));
  expect(`website: stateOfQuery reads the same state as the app for ${new Set(texts).size} texts (${readDiffers.slice(0, 5).join(', ')})`, readDiffers.length === 0);
  const placeDiffers = real.filter((b) => !same(web.statesOfPlace(b.state || ''), app.statesOfBase(b)));
  expect(`website: statesOfPlace gives the app's states for all ${real.length} bases (${slugs(placeDiffers).slice(0, 5).join(', ')})`, placeDiffers.length === 0);
  // The same inputs: the app's bases without the hub (the app's own rule), the app's tiers, the app's matches of before.
  const placeOf = (b) => ({ states: web.statesOfPlace(b.state || ''), tier: app.guideTier(b), name: b.name });
  const orderDiffers = [];
  for (const candidates of [real, MY_BASE_BOX(real)]) {
    for (const code of Object.keys(app.STATE_NAMES)) {
      for (const text of [code, app.STATE_NAMES[code]]) {
        const otherMatches = candidates.filter((b) => baseMatchesSearchBefore(b, text.trim().toLowerCase())).sort(app.byTierThenName);
        const want = slugs(web.listStateFirst(code, candidates.filter((b) => !b.hub), placeOf, otherMatches, CAP));
        if (!same(box(candidates, text), want)) orderDiffers.push(text);
      }
    }
  }
  expect(`website: listStateFirst gives the app's order for every state's code and name (${orderDiffers.slice(0, 5).join(', ')})`, orderDiffers.length === 0);
  // The filter form for a code: the website's rowHasQuery keeps exactly the rows in the state, as the app does.
  const filterDiffers = Object.keys(app.STATE_NAMES).filter((code) => {
    const query = web.readQuery(code);
    const webRows = real.filter((b) => !b.hub && web.rowHasQuery({ search: '', states: web.statesOfPlace(b.state || '') }, query));
    return !same(slugs(webRows), slugs(real.filter((b) => !b.hub && app.baseFoundBySearch(b, code))));
  });
  expect(`website: rowHasQuery keeps the same rows as the app for every state code (${filterDiffers.slice(0, 5).join(', ')})`, filterDiffers.length === 0);
  // BASE NAMES: every other name the website's search matches for a guide is matched here too, and no more.
  const names = await import(pathToFileURL(path.resolve(site, 'src/lib/base-aliases.ts')).href);
  const { installationSlugForGuide } = await import(pathToFileURL(path.resolve(site, 'src/lib/guide-match.ts')).href);
  const nameDiffers = real.filter((b) => {
    const page = installationSlugForGuide(b.slug) ?? b.slug;
    return !same(names.aliasNames(page).map((name) => name.toLowerCase()).sort(), app.otherSearchNames(b.slug).sort());
  });
  expect(`website: the other names of all ${real.length} bases are the same (${slugs(nameDiffers).slice(0, 5).join(', ')})`, nameDiffers.length === 0);
} else {
  console.log('[SEARCH-STATES] no website folder given: the comparison with the website\'s own code (section 5) was not run');
}

if (failures.length > 0) {
  console.log(`[SEARCH-STATES] ${failures.length} of ${checked} checks failed:`);
  for (const failure of failures) console.log(`  - ${failure}`);
  process.exit(1);
}
if (process.argv.includes('--show')) for (const [what, list] of Object.entries(report)) console.log(`${what}: ${list.join(', ')}`);
console.log(`[SEARCH-STATES] ${checked} checks passed.`);
