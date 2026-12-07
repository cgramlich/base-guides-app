// Check of SPOUSE WORK in index.html: the app's reader of the website's spouse work part, and where the part goes.
//
// WHY it exists (Chief, card "Next gaps", 2026-12-05, "Both next": Spouse work comes to the app; card "Spouse
// abroad", 2026-12-07, "Yes, website then app", audit cgramlich/milspo-living-audit#119: the part abroad too): the
// app draws only what the website's GET /data/spouse-work/<slug>?format=2 answers. Half a part must never show, no
// word may be the app's own, and the part must sit where the website puts it (after the schools). This check runs the
// app's own code, cut from index.html, on answers in the website's shapes (format 1: src/lib/spouse-work-for-app.ts;
// format 2: the contract of 2026-12-07, its items copied from the website's src/lib/abroad-parts.ts) and on broken
// copies of them. fetch and console are stand-ins, so it sees the address asked and the log. No network, no keys.
//
// Run from this repository's folder:  node checks/spouse-work.mjs     (exit code 0 = every case passed)
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function cut(from, to) {
  const start = html.indexOf(from);
  const end = html.indexOf(to, start);
  if (start === -1 || end === -1) throw new Error(`index.html: cannot find "${start === -1 ? from : to}"`);
  return html.slice(start, end);
}
const config = (name) => {
  const m = html.match(new RegExp(`const ${name} = ([^;]+);`));
  if (!m) throw new Error(`index.html: no ${name}`);
  return `const ${name} = ${m[1]};`;
};
const CODE = [
  config('WEBSITE_URL'), config('SPOUSE_WORK_URL'), config('SPOUSE_WORK_FORMAT'), config('SPOUSE_WORK_FORMAT_US_ONLY'),
  cut('    const SPOUSE_LOG = "[SPOUSE]";', '    function SpouseWorkBody('),
].join('\n');

// The stand-in fetch answers with whatever `answerNext` holds and keeps each address asked; the stand-in console keeps
// each warning, so a refusal can be seen to reach the log.
let answerNext = null;
const asked = [];
const warnings = [];
const fakeFetch = async (url, options) => {
  asked.push({ url, options });
  const { status = 200, body } = answerNext;
  return { status, ok: status >= 200 && status < 300, json: async () => JSON.parse(JSON.stringify(body)) };
};
const fakeConsole = { warn: (...args) => warnings.push(args.map(String).join(' ')) };
const app = new Function('fetch', 'console',
  `${CODE}\nreturn { readSpouseWork, withSpouseWorkSection, fetchSpouseWork, SPOUSE_WORK_FORMAT, SPOUSE_WORK_FORMAT_US_ONLY };`,
)(fakeFetch, fakeConsole);

const failures = [];
// The answers hold curly quotation marks; a failure's detail prints them as \u escapes, so the output stays ASCII.
const ascii = (text) => String(text).replace(/[^\x00-\x7e]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: ${ascii(detail)}`}`);
  if (!ok) failures.push(name);
}
const clone = (v) => JSON.parse(JSON.stringify(v));

// ---------------------------------------------------------------------------------------------------------------
// 0. The formats this app knows.
// ---------------------------------------------------------------------------------------------------------------
check('the app asks for format 2', app.SPOUSE_WORK_FORMAT === 2, String(app.SPOUSE_WORK_FORMAT));
check('the app still reads format 1 (a website from before the part abroad)', app.SPOUSE_WORK_FORMAT_US_ONLY === 1, String(app.SPOUSE_WORK_FORMAT_US_ONLY));

// ---------------------------------------------------------------------------------------------------------------
// 1. A U.S. part, format 1 (the website before the part abroad) and format 2 kind "us".
// ---------------------------------------------------------------------------------------------------------------
// An answer in the website's format 1 shape (the fields of spouseWorkForApp, made up but shaped exactly).
const link = (lead, label, url, day) => ({ lead, label, url, checkedDay: day, checkedText: `Source checked ${day}` });
const US_FORMAT_1 = {
  format: 1,
  guide: 'fort-example',
  page: 'https://milspoliving.com/bases/fort-example',
  pagePart: 'https://milspoliving.com/bases/fort-example#spouse-work',
  part: {
    id: 'spouse-work', title: 'Work for military spouses', navTitle: 'Spouse work',
    intro: 'Federal jobs within 50 miles of Fort Example that are open to military spouses.',
    sampleNotice: null, checkedDay: '2026-12-01',
    jobs: [{ title: 'Clerk', url: 'https://www.usajobs.gov/job/1', agency: null, place: 'Example, 3 miles from the base', pay: 'Pay: see the announcement', closeDate: '2026-12-20', closesText: 'Closes December 20, 2026' }],
    checkedLine: 'Checked on December 1, 2026. Jobs close; check USAJOBS for the current list.',
    search: { text: 'Search USAJOBS for jobs open to military spouses within 50 miles of Example', url: 'https://www.usajobs.gov/search/results/?l=Example&r=50&hp=mspouse' },
    notEndorsed: 'Not connected with USAJOBS.',
    boxes: [
      { title: 'Career help for military spouses', sentences: ['One.', 'Two.'], links: [link(null, 'SpouseWorks', 'https://www.militaryonesource.mil/a/', '2026-12-05')] },
      { title: 'If your professional license has to move', sentences: ['Three.'], links: [link(null, 'License page', 'https://www.militaryonesource.mil/b/', '2026-11-22'), link('To find the board in Example:', 'Finder', 'https://www.careeronestop.org/x', '2026-11-22')] },
    ],
  },
};
// The same part in format 2: every field of format 1, plus kind "us" (the contract).
const US_FORMAT_2 = (() => { const a = clone(US_FORMAT_1); a.format = 2; a.part.kind = 'us'; return a; })();
const brokenUs = (change) => { const a = clone(US_FORMAT_1); change(a); return app.readSpouseWork(a); };

const read = app.readSpouseWork(clone(US_FORMAT_1));
check('format 1: a good answer is read whole, as a U.S. part', read.part && read.part.kind === 'us' && read.part.jobs.length === 1 && read.part.boxes.length === 2 && !read.problem, JSON.stringify(read).slice(0, 200));
check('format 1: a box link keeps its lead and checked words', read.part.boxes[1].links[1].lead === 'To find the board in Example:' && read.part.boxes[1].links[1].checkedText === 'Source checked 2026-11-22');
check('format 1: the part keeps every field it draws, as 0.39.0 read them',
  isDeepStrictEqual(Object.keys(read.part).sort(), ['boxes', 'checkedLine', 'intro', 'jobs', 'kind', 'notEndorsed', 'sampleNotice', 'search', 'title']),
  Object.keys(read.part).sort().join(','));
check('format 1: a part is a U.S. part whatever kind it carries', (() => { const r = brokenUs((a) => { a.part.kind = 'abroad'; }); return r.part && r.part.kind === 'us'; })());
const read2 = app.readSpouseWork(clone(US_FORMAT_2));
check('format 2 kind "us": read exactly as the same part in format 1', isDeepStrictEqual(read2, read), JSON.stringify(read2).slice(0, 200));
check('a page with no part is read as no part, not a problem (format 1)', (() => { const r = brokenUs((a) => { a.part = null; }); return r.part === null && !r.problem; })());
check('a page with no part is read as no part, not a problem (format 2)', (() => { const a = clone(US_FORMAT_2); a.part = null; const r = app.readSpouseWork(a); return r.part === null && !r.problem; })());
check('a format not known (3) is refused', brokenUs((a) => { a.format = 3; }).problem === 'format');
check('a format given as text ("2") is refused', brokenUs((a) => { a.format = '2'; }).problem === 'format');
check('a page link off the website is refused', brokenUs((a) => { a.page = 'https://example.com/x'; }).problem === 'shape');
check('a job link that is not https is refused', brokenUs((a) => { a.part.jobs[0].url = 'http://www.usajobs.gov/job/1'; }).problem === 'shape');
check('a job without its closing date is refused', brokenUs((a) => { delete a.part.jobs[0].closeDate; }).problem === 'shape');
check('a box link without its checked day is refused', brokenUs((a) => { delete a.part.boxes[0].links[0].checkedDay; }).problem === 'shape');
check('an answer with no boxes is refused', brokenUs((a) => { a.part.boxes = []; }).problem === 'shape');
check('a search link that is not https is refused', brokenUs((a) => { a.part.search.url = 'javascript:alert(1)'; }).problem === 'shape');
check('no jobs (checked, none open) is read', (() => { const r = brokenUs((a) => { a.part.jobs = []; }); return r.part && r.part.jobs.length === 0; })());
check('never checked (no check line) is read', (() => { const r = brokenUs((a) => { a.part.checkedLine = null; a.part.jobs = []; }); return r.part && r.part.checkedLine === null; })());

// ---------------------------------------------------------------------------------------------------------------
// 2. The part abroad, format 2 kind "abroad": Ramstein (Germany, 4 items) and Aviano (Italy, 2 items).
// ---------------------------------------------------------------------------------------------------------------
// The items as the website builds them (spouseWorkAbroadItems in its src/lib/abroad-parts.ts, read 2026-12-07), in
// the contract's shape: each line as the page shows it (overseasLineText: a quote is `lead: "text"` with curly
// quotation marks), the source line's lead word, and a source's url null when it is the item's first link.
const READ_DAY = '2026-12-06';
const READ_TEXT = 'read December 6, 2026';
const DIRECTORY = 'https://installations.militaryonesource.mil/military-installation';
const source = (label, url) => ({ label, url, readDay: READ_DAY, readText: READ_TEXT });
const employmentHelp = (key) => ({
  id: 'employment-help',
  heading: 'The base\u2019s employment help',
  lines: ['Start with the base\u2019s Military and Family Support Center.'],
  links: [{ label: 'Employment help for this base, on Military OneSource', url: `${DIRECTORY}/${key}/military-and-family-support-center/employment` }],
  sources: { lead: 'Source:', items: [source('Military OneSource, employment page for this base', null)] },
});
const SPOUSE_PREFERENCE = {
  id: 'spouse-preference',
  heading: 'Federal jobs and spouse preference',
  lines: [
    'Military OneSource: \u201cYou must be an accompanied spouse of an active-duty military member with PCS orders, have been married prior to their reporting date to a new duty station and provide a copy of your sponsor\u2019s orders that lists you as a family member.\u201d',
    'Military OneSource: \u201cMilitary spouse preference applies to appropriated fund vacancies in all positions designated for U.S. citizens.\u201d',
  ],
  links: [
    { label: 'Military spouse preference, on Military OneSource', url: 'https://www.militaryonesource.mil/education-employment/for-spouses/understanding-military-spouse-preference/' },
    { label: 'USAJOBS', url: 'https://www.usajobs.gov/' },
  ],
  sources: { lead: 'Source:', items: [source('Military OneSource, Understanding the Military Spouse Preference Program', null)] },
};
const JOBS_OFF_BASE = {
  id: 'jobs-off-base',
  heading: 'Jobs off base in Germany',
  lines: [
    'Kaiserslautern Legal Services Center: \u201cthe dependent spouse can look for a job right away as soon as he/she has obtained the SOFA certificate and keeps it near his/her passport.\u201d',
    'Kaiserslautern Legal Services Center: \u201cin any such jobs you will have no SOFA Status for that work.\u201d',
    'Ask your base legal office about taxes before you take a job off base.',
  ],
  links: [],
  sources: { lead: 'Source:', items: [source('Kaiserslautern Legal Services Center, USAG Rheinland-Pfalz, Spousal Employment in Germany (information paper)', 'https://home.army.mil/rheinland-pfalz/7917/5734/0999/Spousal_Employment_in_Germany.pdf')] },
};
const RECOGNITION = {
  id: 'recognition',
  heading: 'If your professional license has to move',
  lines: ['The Recognition Portal: \u201cYou will need formal recognition of your foreign professional qualification if you wish to work in a regulated profession in Germany.\u201d'],
  links: [{ label: 'Recognition Portal, in English', url: 'https://www.anerkennung-in-deutschland.de/html/en/index.php' }],
  sources: { lead: 'Source:', items: [source('Recognition in Germany (Federal Institute for Vocational Education and Training), What is professional recognition?', 'https://www.anerkennung-in-deutschland.de/html/en/what-is-recognition.php')] },
};
const abroadAnswer = (slug, items) => ({
  format: 2,
  guide: slug,
  page: `https://milspoliving.com/bases/${slug}`,
  pagePart: `https://milspoliving.com/bases/${slug}#spouse-work`,
  part: { kind: 'abroad', id: 'spouse-work', title: 'Work for military spouses', navTitle: 'Spouse work', items },
});
const RAMSTEIN = abroadAnswer('ramstein-air-base', [employmentHelp('ramstein-ab'), SPOUSE_PREFERENCE, JOBS_OFF_BASE, RECOGNITION]);
const AVIANO = abroadAnswer('aviano-air-base', [employmentHelp('aviano-air-base'), SPOUSE_PREFERENCE]);

const lineText = (pieces) => pieces.map((piece) => piece.text).join('');
const linkedPieces = (pieces) => pieces.filter((piece) => piece.url !== null).map((piece) => ({ text: piece.text, url: piece.url }));
// The source line as the contract writes it: `<lead> ` + each source as `label, readText`, joined by "; ", then ".".
const contractSourceLine = (sources) => `${sources.lead} ${sources.items.map((s) => `${s.label}, ${s.readText}`).join('; ')}.`;

/** Every item of `answer` drawn from the reader's part: heading, lines, links and source line, all as the contract says. */
function drawnAsAnswered(name, answer) {
  const r = app.readSpouseWork(clone(answer));
  check(`${name}: read whole, as a part abroad, no problem`, r.part && r.part.kind === 'abroad' && !r.problem, JSON.stringify(r).slice(0, 200));
  if (!r.part) return;
  check(`${name}: the title is the answer's`, r.part.title === answer.part.title, r.part.title);
  check(`${name}: ${answer.part.items.length} items, in order`, r.part.items.length === answer.part.items.length && r.part.items.every((it, i) => it.heading === answer.part.items[i].heading), r.part.items.map((it) => it.heading).join(' | '));
  answer.part.items.forEach((item, i) => {
    const drawn = r.part.items[i];
    check(`${name} item ${i + 1} (${item.id}): every line, word for word`, isDeepStrictEqual(drawn.lines, item.lines), JSON.stringify(drawn.lines));
    check(`${name} item ${i + 1} (${item.id}): every link, label and address`, isDeepStrictEqual(drawn.links, item.links), JSON.stringify(drawn.links));
    check(`${name} item ${i + 1} (${item.id}): the source line, as the contract writes it`, lineText(drawn.sourceLine) === contractSourceLine(item.sources), lineText(drawn.sourceLine));
    const expectLinked = item.sources.items.filter((s) => s.url !== null).map((s) => ({ text: s.label, url: s.url }));
    check(`${name} item ${i + 1} (${item.id}): a source is a link only when its url is given`, isDeepStrictEqual(linkedPieces(drawn.sourceLine), expectLinked), JSON.stringify(linkedPieces(drawn.sourceLine)));
  });
}
drawnAsAnswered('Ramstein', RAMSTEIN);
drawnAsAnswered('Aviano', AVIANO);

// The same lines written out, so a reader of this check sees the exact words the app draws.
const ramstein = app.readSpouseWork(clone(RAMSTEIN)).part;
check('Ramstein: the Germany items are there (jobs off base, license)', ramstein.items[2].heading === 'Jobs off base in Germany' && ramstein.items[3].heading === 'If your professional license has to move');
check('Ramstein item 1: "Source: Military OneSource, employment page for this base, read December 6, 2026." with no second link',
  lineText(ramstein.items[0].sourceLine) === 'Source: Military OneSource, employment page for this base, read December 6, 2026.' && linkedPieces(ramstein.items[0].sourceLine).length === 0);
check('Ramstein item 3: the legal paper is linked in its source line',
  lineText(ramstein.items[2].sourceLine) === 'Source: Kaiserslautern Legal Services Center, USAG Rheinland-Pfalz, Spousal Employment in Germany (information paper), read December 6, 2026.'
  && linkedPieces(ramstein.items[2].sourceLine)[0].url === 'https://home.army.mil/rheinland-pfalz/7917/5734/0999/Spousal_Employment_in_Germany.pdf');
check('Ramstein item 3: no links is drawn as no links', ramstein.items[2].links.length === 0);
const aviano = app.readSpouseWork(clone(AVIANO)).part;
check('Aviano: its own base page in item 1', aviano.items[0].links[0].url === `${DIRECTORY}/aviano-air-base/military-and-family-support-center/employment`);

// Two sources: "Sources:", joined by "; ", each linked, each with its own read words.
const twoSources = clone(AVIANO);
twoSources.part.items[1].sources = {
  lead: 'Sources:',
  items: [source('Military OneSource, Understanding the Military Spouse Preference Program', null), { label: 'Second page', url: 'https://example.gov/second', readDay: '2026-11-30', readText: 'read November 30, 2026' }],
};
const twoRead = app.readSpouseWork(twoSources).part;
check('two sources: "Sources: A, read ...; B, read ...." with only B linked',
  twoRead && lineText(twoRead.items[1].sourceLine) === 'Sources: Military OneSource, Understanding the Military Spouse Preference Program, read December 6, 2026; Second page, read November 30, 2026.'
  && isDeepStrictEqual(linkedPieces(twoRead.items[1].sourceLine), [{ text: 'Second page', url: 'https://example.gov/second' }]),
  twoRead ? lineText(twoRead.items[1].sourceLine) : 'refused');
// No word of the app's own: the lead and the read words are whatever the answer says.
const ownWords = clone(AVIANO);
ownWords.part.items[0].sources.lead = 'Lead-from-the-answer';
ownWords.part.items[0].sources.items[0].readText = 'words-from-the-answer';
const ownRead = app.readSpouseWork(ownWords).part;
check('no word of the app\'s own: the lead and the read words come from the answer',
  ownRead && lineText(ownRead.items[0].sourceLine) === 'Lead-from-the-answer Military OneSource, employment page for this base, words-from-the-answer.',
  ownRead ? lineText(ownRead.items[0].sourceLine) : 'refused');

// ---------------------------------------------------------------------------------------------------------------
// 3. The address asked, and what reaches the log. Every refusal refuses the whole part and logs "[SPOUSE]".
// ---------------------------------------------------------------------------------------------------------------
async function fetchWith(answer, status = 200, slug = 'ramstein-air-base') {
  answerNext = { status, body: answer };
  asked.length = 0;
  warnings.length = 0;
  const part = await app.fetchSpouseWork(slug);
  return { part, url: asked[0] && asked[0].url, options: asked[0] && asked[0].options, log: warnings.slice() };
}

const got = await fetchWith(RAMSTEIN);
check('the request asks for format 2: /data/spouse-work/<slug>?format=2', got.url === 'https://milspoliving.com/data/spouse-work/ramstein-air-base?format=2', got.url);
check('the request sends no cookies', got.options && got.options.credentials === 'omit', JSON.stringify(got.options));
check('the slug is written safely into the address', (await fetchWith(RAMSTEIN, 200, 'a b/c')).url === 'https://milspoliving.com/data/spouse-work/a%20b%2Fc?format=2');
check('a good part abroad comes back whole, with nothing in the log', got.part && got.part.kind === 'abroad' && got.part.items.length === 4 && got.log.length === 0, JSON.stringify(got.log));
const gotUs1 = await fetchWith(US_FORMAT_1);
check('a format 1 answer (website before the part abroad) still gives the U.S. part, with nothing in the log', gotUs1.part && gotUs1.part.kind === 'us' && gotUs1.log.length === 0, JSON.stringify(gotUs1.log));
const gotUs2 = await fetchWith(US_FORMAT_2);
check('a format 2 U.S. part comes back as format 1 gave it', isDeepStrictEqual(gotUs2.part, gotUs1.part) && gotUs2.log.length === 0);
const gotNone = await fetchWith((() => { const a = clone(RAMSTEIN); a.part = null; return a; })());
check('part null: no part, nothing in the log', gotNone.part === null && gotNone.log.length === 0, JSON.stringify(gotNone.log));
const got404 = await fetchWith(null, 404);
check('404 (no guide page): no part, nothing in the log', got404.part === null && got404.log.length === 0, JSON.stringify(got404.log));
const got500 = await fetchWith(null, 500);
check('a failed fetch: no part, "[SPOUSE]" in the log', got500.part === null && got500.log.length === 1 && got500.log[0].startsWith('[SPOUSE] '), JSON.stringify(got500.log));

const REFUSALS = [
  ['a link that is not https', (a) => { a.part.items[1].links[1].url = 'http://www.usajobs.gov/'; }],
  ['a link that is not a web address', (a) => { a.part.items[0].links[0].url = 'javascript:alert(1)'; }],
  ['a link with no label', (a) => { a.part.items[1].links[0].label = ''; }],
  ['a source link that is not https', (a) => { a.part.items[2].sources.items[0].url = 'http://home.army.mil/x.pdf'; }],
  ['an item with no heading', (a) => { delete a.part.items[3].heading; }],
  ['an item with a blank heading', (a) => { a.part.items[0].heading = '  '; }],
  ['an item with no lines', (a) => { a.part.items[2].lines = []; }],
  ['an item whose lines are missing', (a) => { delete a.part.items[1].lines; }],
  ['an empty line', (a) => { a.part.items[1].lines[1] = ''; }],
  ['a line that is not text', (a) => { a.part.items[1].lines[0] = { kind: 'quote', lead: 'Military OneSource', text: 'x' }; }],
  ['a source without readText', (a) => { delete a.part.items[0].sources.items[0].readText; }],
  ['a source without readDay', (a) => { delete a.part.items[3].sources.items[0].readDay; }],
  ['a source with a readDay that is not a day', (a) => { a.part.items[3].sources.items[0].readDay = 'December 6'; }],
  ['a source without a label', (a) => { a.part.items[2].sources.items[0].label = ''; }],
  ['a source line without its lead word', (a) => { delete a.part.items[1].sources.lead; }],
  ['a source line with no sources', (a) => { a.part.items[1].sources.items = []; }],
  ['an item without sources', (a) => { delete a.part.items[0].sources; }],
  ['a source with no address in an item with no link', (a) => { a.part.items[2].sources.items[0].url = null; }],
  ['an empty items list', (a) => { a.part.items = []; }],
  ['no items list', (a) => { delete a.part.items; }],
  ['a part abroad with no title', (a) => { delete a.part.title; }],
  ['a page link off the website', (a) => { a.page = 'https://example.com/bases/ramstein-air-base'; }],
];
for (const [what, change] of REFUSALS) {
  const answer = clone(RAMSTEIN);
  change(answer);
  const r = await fetchWith(answer);
  check(`refused whole and logged: ${what}`, r.part === null && r.log.length === 1 && r.log[0].startsWith('[SPOUSE] '), JSON.stringify({ part: !!r.part, log: r.log }));
}
const KIND_REFUSALS = [
  ['a kind not known', (a) => { a.part.kind = 'overseas'; }],
  ['a format 2 part with no kind', (a) => { delete a.part.kind; }],
];
for (const [what, change] of KIND_REFUSALS) {
  const answer = clone(RAMSTEIN);
  change(answer);
  const r = await fetchWith(answer);
  check(`refused whole and logged: ${what}`, r.part === null && app.readSpouseWork(answer).problem === 'kind' && r.log.length === 1 && r.log[0].startsWith('[SPOUSE] part kind '), JSON.stringify(r.log));
}
const formatRefused = await fetchWith((() => { const a = clone(RAMSTEIN); a.format = 3; return a; })());
check('refused whole and logged: a format not known', formatRefused.part === null && formatRefused.log.length === 1 && formatRefused.log[0] === '[SPOUSE] format 3 not known; the part is left out', JSON.stringify(formatRefused.log));
const odd = await fetchWith((() => { const a = clone(RAMSTEIN); a.part.kind = 'abroad\u2019s \u2603 kind'; return a; })());
check('the log stays ASCII when the answer is not', odd.log.length === 1 && /^[\x20-\x7e]*$/.test(odd.log[0]), JSON.stringify(odd.log));
check('a part abroad in a format 1 answer is refused (format 1 holds U.S. parts only)', (() => { const a = clone(RAMSTEIN); a.format = 1; const r = app.readSpouseWork(a); return r.part === null && r.problem === 'shape'; })());

// ---------------------------------------------------------------------------------------------------------------
// 4. Where the part goes: after the schools text and the school list right after it, else at the end. Both kinds.
// ---------------------------------------------------------------------------------------------------------------
const stored = [{ id: 'decision', title: 'The decision' }, { id: 'schools_live', title: 'Schools Near Base' }, { id: 'healthcare', title: 'Healthcare' }];
const drawn = [stored[0], { id: 'where_to_live', type: 'story' }, stored[1], stored[2]];
const placed = app.withSpouseWorkSection(drawn, stored, read.part).map((s) => s.id);
check('the part follows the schools', placed.join(',') === 'decision,where_to_live,schools_live,spouse_work,healthcare', placed.join(','));
const schoolsText = { id: 'schools', title: 'Schools' };
const schoolList = { id: 'schools_live', type: 'schools_live', title: 'Schools near the base' };
const healthcare = { id: 'healthcare', title: 'Healthcare' };
const listAfter = [stored[0], schoolsText, schoolList, healthcare];
const listAfterOrder = app.withSpouseWorkSection(listAfter, listAfter, read.part).map((s) => s.id).join(',');
check('the part follows the school list when it comes right after the schools text (the website order)',
  listAfterOrder === 'decision,schools,schools_live,spouse_work,healthcare', listAfterOrder);
const listBefore = [stored[0], schoolList, schoolsText, healthcare];
const listBeforeOrder = app.withSpouseWorkSection(listBefore, listBefore, read.part).map((s) => s.id).join(',');
check('the school list is never the anchor itself', listBeforeOrder === 'decision,schools_live,schools,spouse_work,healthcare', listBeforeOrder);
const titled = [{ id: 'k12', title: 'Local Schools' }, { id: 'pets', title: 'Pets' }];
check('a title naming schools counts too', app.withSpouseWorkSection(titled, titled, read.part).map((s) => s.id).join(',') === 'k12,spouse_work,pets');
const none = [{ id: 'decision', title: 'The decision' }, { id: 'pets', title: 'Pets' }];
check('without a schools part it goes at the end', app.withSpouseWorkSection(none, none, read.part).map((s) => s.id).join(',') === 'decision,pets,spouse_work');
check('no part leaves the parts as they were', app.withSpouseWorkSection(drawn, stored, null) === drawn);
const abroadPlaced = app.withSpouseWorkSection(listAfter, listAfter, ramstein);
const abroadSection = abroadPlaced.find((s) => s.id === 'spouse_work');
check('the part abroad goes in the same place, named by its own title',
  abroadPlaced.map((s) => s.id).join(',') === 'decision,schools,schools_live,spouse_work,healthcare'
  && abroadSection.type === 'spouse_work' && abroadSection.title === 'Work for military spouses' && abroadSection.data.kind === 'abroad');

console.log(failures.length ? `\n${failures.length} FAILED` : '\nall passed');
process.exit(failures.length ? 1 : 0);
