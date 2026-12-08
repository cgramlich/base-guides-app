// Check of JUNE 2026 LABELS in index.html: the app's copy of milspoliving.com's honest date labels.
//
// WHY it exists (Chris, decision card 2026-11-23, "Label them honestly"; Chief, card "Timing", 2026-12-05: the app and
// the website say the same words): the list of June 2026 sections no official page can confirm lives twice, once per
// repository, and so does the rule that turns it into a check line. This check:
//   1. compares the app's table with the website's data/guide-patches/recheck/unconfirmable.json, entry by entry;
//   2. runs the website's own checkNoteFor on every listed section, with its listed date and with a later date, and
//      checks that the app picks the same label (or none);
//   3. checks that the app's sentences are the website's: the advice sentence from the website's checkSentences, and
//      its NOT_RECHECKED_NOTE;
//   4. runs the app's check line on the cases the app adds: a section turned into advice, a section with no date.
//
// Run from this repository's folder, naming the website repository's folder (read only, nothing is changed):
//   node --experimental-strip-types --disable-warning=ExperimentalWarning --import <website>/scripts/data/node/register.mjs checks/june-labels.mjs <website>
// It needs Node 22.6 or later. Exit code 0 = every case passed. Without the website folder it stops with exit code 1:
// the comparison is the point of it.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const site = process.argv[2];
if (!site) {
  console.log('FAIL give the website repository folder as the first argument (see the top of this file)');
  process.exit(1);
}
const websiteList = JSON.parse(readFileSync(path.resolve(site, 'data/guide-patches/recheck/unconfirmable.json'), 'utf8'));
const websiteNotes = await import(pathToFileURL(path.resolve(site, 'src/lib/guide-check-notes.ts')).href);

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// The plain JavaScript of the rule, cut from index.html between these marks (no JSX in between). A missing mark stops
// the check: the cut would no longer hold the rule.
function cut(from, to) {
  const start = html.indexOf(from);
  const end = html.indexOf(to, start);
  if (start === -1 || end === -1) throw new Error(`index.html: cannot find "${start === -1 ? from : to}"`);
  return html.slice(start, end);
}
const code = cut('    /* JUNE 2026 LABELS', '    function SrcLine(');
const app = new Function(`${code}\nreturn { JUNE_CHECK_LABEL_BY_SECTION, juneCheckLabel, sectionCheckLine, NOT_RECHECKED_NOTE };`)();

const failures = [];
function check(name, got, want) {
  const same = JSON.stringify(got) === JSON.stringify(want);
  console.log(`${same ? 'ok  ' : 'FAIL'} ${name}${same ? '' : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`);
  if (!same) failures.push(name);
}

// 1. The two lists hold the same sections, each with the same date and label.
const fromWebsite = websiteList.sections.map((e) => `${e.slug}/${e.section_id} ${e.verified} ${e.label}`).sort();
const fromApp = [...app.JUNE_CHECK_LABEL_BY_SECTION].map(([key, e]) => `${key} ${e.verified} ${e.label}`).sort();
check(`the app's table has the website's ${fromWebsite.length} entries`, fromApp.length, fromWebsite.length);
check('every entry has the same section, date and label', fromApp.filter((x, i) => x !== fromWebsite[i]).slice(0, 5), []);

// 2. The same label as the website's own function, on every listed section and with a later date.
let sameLabel = 0;
const labelDiffers = [];
for (const e of websiteList.sections) {
  for (const verified of [e.verified, '2026-12-08']) {
    const want = websiteNotes.checkNoteFor(e.slug, e.section_id, verified) ?? null;
    const got = app.juneCheckLabel(e.slug, { id: e.section_id, verified });
    if (got === want) sameLabel += 1;
    else labelDiffers.push(`${e.slug}/${e.section_id} ${verified}: app ${got}, website ${want}`);
  }
}
check(`the website's label on all ${websiteList.sections.length * 2} cases (listed date and a later date)`, labelDiffers.slice(0, 5), []);
check('a section the list does not name has no label',
  [app.juneCheckLabel('fort-campbell', { id: 'no-such-part', verified: '2026-06-25' }), websiteNotes.checkNoteFor('fort-campbell', 'no-such-part', '2026-06-25') ?? null],
  [null, null]);

// 3. The website's sentences, on a listed section of each date.
function adviceCase(verified) {
  const e = websiteList.sections.find((x) => x.label === 'advice' && x.verified === verified);
  return [{ id: e.section_id, verified }, e.slug];
}
for (const verified of ['2026-06-24', '2026-06-25', '2026-06-26']) {
  const [websiteAdvice] = websiteNotes.checkSentences({ verified, checkNote: 'advice' });
  check(`the advice sentence for ${verified} is the website's`, app.sectionCheckLine(...adviceCase(verified)), `${websiteAdvice}.`);
}
check("the not-rechecked note is the website's", app.NOT_RECHECKED_NOTE, websiteNotes.NOT_RECHECKED_NOTE);
const notRechecked = websiteList.sections.find((x) => x.label === 'not-rechecked' && x.verified === '2026-06-25');

// 4. The app's check line, end to end.
check('a not-rechecked section keeps its date and adds the note',
  app.sectionCheckLine({ id: notRechecked.section_id, verified: '2026-06-25' }, notRechecked.slug),
  'Checked 2026-06-25. Not yet rechecked against an official page.');
check('a listed section with a later date is a plain check',
  app.sectionCheckLine({ id: notRechecked.section_id, verified: '2026-12-03' }, notRechecked.slug), 'Checked 2026-12-03');
const [adviceSection, adviceSlug] = adviceCase('2026-06-25');
check('a listed section turned into advice shows the advice line, never a date',
  app.sectionCheckLine({ id: adviceSection.id, advice: true, confirm_with: 'your command', verified: '2026-06-25' }, adviceSlug),
  'Our advice. Confirm with your command.');
check('a section with no date shows no line', app.sectionCheckLine({ id: adviceSection.id }, adviceSlug), '');
check('an unlisted section is a plain check', app.sectionCheckLine({ id: 'mission', verified: '2026-06-25' }, 'no-such-guide'),
  'Checked 2026-06-25');

console.log(failures.length ? `${failures.length} failed` : 'all passed');
process.exit(failures.length ? 1 : 0);
