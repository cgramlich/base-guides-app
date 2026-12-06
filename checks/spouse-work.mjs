// Check of SPOUSE WORK in index.html: the app's reader of the website's spouse work part, and where the part goes.
//
// WHY it exists (Chief, card "Next gaps", 2026-12-05, "Both next": Spouse work comes to the app): the app draws only
// what the website's GET /data/spouse-work/<slug> answers. Half a part must never show, and the part must sit where
// the website puts it (after the schools). This check runs the app's own code, cut from index.html, on an answer in
// the website's shape (src/lib/spouse-work-for-app.ts) and on broken copies of it. No network, no keys.
//
// Run from this repository's folder:  node checks/spouse-work.mjs     (exit code 0 = every case passed)
import { readFileSync } from 'node:fs';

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
  config('WEBSITE_URL'), config('SPOUSE_WORK_URL'), config('SPOUSE_WORK_FORMAT'),
  cut('    const SPOUSE_LOG = "[SPOUSE]";', '    function SpouseWorkBody('),
].join('\n');
const app = new Function(`${CODE}\nreturn { readSpouseWork, withSpouseWorkSection, SPOUSE_WORK_FORMAT };`)();

const failures = [];
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: ${detail}`}`);
  if (!ok) failures.push(name);
}

// An answer in the website's shape (the fields of spouseWorkForApp, made up but shaped exactly).
const link = (lead, label, url, day) => ({ lead, label, url, checkedDay: day, checkedText: `Source checked ${day}` });
const GOOD = {
  format: app.SPOUSE_WORK_FORMAT,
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
const copy = () => JSON.parse(JSON.stringify(GOOD));
const broken = (change) => { const a = copy(); change(a); return app.readSpouseWork(a); };

// 1. Reading the answer.
const read = app.readSpouseWork(copy());
check('a good answer is read whole', read.part && read.part.jobs.length === 1 && read.part.boxes.length === 2 && !read.problem, JSON.stringify(read).slice(0, 200));
check('a box link keeps its lead and checked words', read.part.boxes[1].links[1].lead === 'To find the board in Example:' && read.part.boxes[1].links[1].checkedText === 'Source checked 2026-11-22');
check('a page with no part is read as no part, not a problem', (() => { const r = broken((a) => { a.part = null; }); return r.part === null && !r.problem; })());
check('another format is refused', broken((a) => { a.format = 2; }).problem === 'format');
check('a page link off the website is refused', broken((a) => { a.page = 'https://example.com/x'; }).problem === 'shape');
check('a job link that is not https is refused', broken((a) => { a.part.jobs[0].url = 'http://www.usajobs.gov/job/1'; }).problem === 'shape');
check('a job without its closing date is refused', broken((a) => { delete a.part.jobs[0].closeDate; }).problem === 'shape');
check('a box link without its checked day is refused', broken((a) => { delete a.part.boxes[0].links[0].checkedDay; }).problem === 'shape');
check('an answer with no boxes is refused', broken((a) => { a.part.boxes = []; }).problem === 'shape');
check('a search link that is not https is refused', broken((a) => { a.part.search.url = 'javascript:alert(1)'; }).problem === 'shape');
check('no jobs (checked, none open) is read', (() => { const r = broken((a) => { a.part.jobs = []; }); return r.part && r.part.jobs.length === 0; })());
check('never checked (no check line) is read', (() => { const r = broken((a) => { a.part.checkedLine = null; a.part.jobs = []; }); return r.part && r.part.checkedLine === null; })());

// 2. Where the part goes: after the schools text and the school list right after it, else at the end.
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

console.log(failures.length ? `\n${failures.length} FAILED` : '\nall passed');
process.exit(failures.length ? 1 : 0);
