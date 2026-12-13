// Check of GUIDE PHOTOGRAPH in index.html: the app's reader of the website's guide photograph and its credit.
//
// WHY it exists (Chief, card "Next build", 2026-12-13, "App photos"): the app shows only the photograph the guide page
// shows, always with its whole credit, and a broken answer must never show half a photograph or break the guide. This
// check runs the app's own code, cut from index.html, on answers in the website's shape
// (src/lib/guide-photo-for-app.ts, format 1) and on broken copies of them. fetch and console are stand-ins, so it sees
// the address asked and the log. No network, no keys.
//
// Run from this repository's folder:  node checks/guide-photo.mjs     (exit code 0 = every case passed)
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
  config('WEBSITE_URL'), config('GUIDE_PHOTO_URL'), config('GUIDE_PHOTO_FORMAT'),
  cut('    const GUIDE_PHOTO_LOG = "[PHOTO]";', '    function GuidePhoto('),
].join('\n');

let answerNext = null;
const asked = [];
const warnings = [];
const fakeFetch = async (url, options) => {
  asked.push({ url, options });
  if (answerNext.throws) throw new TypeError('Failed to fetch');
  const { status = 200, body } = answerNext;
  return { status, ok: status >= 200 && status < 300, json: async () => JSON.parse(JSON.stringify(body)) };
};
const fakeConsole = { warn: (...args) => warnings.push(args.map(String).join(' ')) };
const app = new Function('fetch', 'console', `${CODE}\nreturn { readGuidePhoto, fetchGuidePhoto, guidePhotoCreditParts };`)(fakeFetch, fakeConsole);

let failures = 0;
let passes = 0;
function check(name, ok, detail = '') {
  if (ok) passes += 1;
  else { failures += 1; console.log(`[FAIL] ${name}${detail ? ': ' + detail : ''}`); }
}

// The website's answer for Fort Campbell, as its route answered on next dev, 2026-12-13 (image address shortened).
const GOOD = {
  format: 1,
  photo: {
    src: 'https://milspoliving.com/_next/image?url=%2F_next%2Fstatic%2Fimmutable%2Fmedia%2Ffort-campbell-gate-3-sign.webp&w=828&q=75',
    width: 1800,
    height: 1125,
    alt: 'A brick wall sign that reads Welcome to Fort Campbell, KY, with a row of unit insignia below the words.',
    title: 'Gate 3, Fort Campbell',
    credit: { author: 'Samuel Shore, Fort Campbell', source: 'DVIDS', year: 2015, license: 'Public domain', changes: 'Cropped and color adjusted', href: 'https://www.dvidshub.net/image/1982779' },
  },
};
const copy = () => JSON.parse(JSON.stringify(GOOD));

// RULE 1 and 2: a whole answer comes through with every credit field.
const good = app.readGuidePhoto(copy());
check('whole answer read', good.problem === null && good.photo && good.photo.src === GOOD.photo.src);
check('credit kept', JSON.stringify(good.photo.credit) === JSON.stringify(GOOD.photo.credit));
const parts = app.guidePhotoCreditParts(GOOD.photo.credit);
check(
  'credit line in the website order',
  parts.before + 'DVIDS' + parts.after === 'Samuel Shore, Fort Campbell · DVIDS · 2015 · Public domain · Cropped and color adjusted',
  parts.before + 'DVIDS' + parts.after,
);
const noYear = app.guidePhotoCreditParts({ ...GOOD.photo.credit, year: null, changes: null });
check('no year, no changes', noYear.before + 'DVIDS' + noYear.after === 'Samuel Shore, Fort Campbell · DVIDS · Public domain');

// RULE 1: no photograph is no photograph, not a problem.
const none = app.readGuidePhoto({ format: 1, photo: null });
check('null photo, no problem', none.photo === null && none.problem === null);

// RULE 2 and 4: a broken or partial answer shows nothing.
const broken = [
  ['unknown format', (a) => { a.format = 2; }, 'format'],
  ['http image', (a) => { a.photo.src = 'http://example.com/a.jpg'; }, 'shape'],
  ['no width', (a) => { delete a.photo.width; }, 'shape'],
  ['empty alt', (a) => { a.photo.alt = ' '; }, 'shape'],
  ['no author', (a) => { delete a.photo.credit.author; }, 'shape'],
  ['no license', (a) => { a.photo.credit.license = ''; }, 'shape'],
  ['http credit link', (a) => { a.photo.credit.href = 'http://www.dvidshub.net/image/1'; }, 'shape'],
  ['no credit', (a) => { delete a.photo.credit; }, 'shape'],
  ['year as text', (a) => { a.photo.credit.year = '2015'; }, 'shape'],
];
for (const [name, breakIt, problem] of broken) {
  const a = copy();
  breakIt(a);
  const read = app.readGuidePhoto(a);
  check(`refused: ${name}`, read.photo === null && read.problem === problem, JSON.stringify(read));
}
check('refused: not an object', app.readGuidePhoto('x').problem === 'answer');

// RULE 3: the fetch never throws and asks the right address without cookies.
answerNext = { body: copy() };
const fetched = await app.fetchGuidePhoto('fort-campbell');
check('fetch reads the photo', fetched && fetched.title === 'Gate 3, Fort Campbell');
check('address asked', asked.at(-1).url === 'https://milspoliving.com/data/guide-photo/fort-campbell', asked.at(-1).url);
check('no cookies sent', asked.at(-1).options && asked.at(-1).options.credentials === 'omit');

warnings.length = 0;
answerNext = { status: 404, body: { error: 'x' } };
check('404 gives null, no log', (await app.fetchGuidePhoto('nope')) === null && warnings.length === 0);
answerNext = { status: 503, body: { error: 'Try again later' } };
check('503 gives null with a log line', (await app.fetchGuidePhoto('fort-campbell')) === null && warnings.length === 1 && warnings[0].startsWith('[PHOTO]'));
answerNext = { throws: true };
check('network failure gives null', (await app.fetchGuidePhoto('fort-campbell')) === null && warnings.length === 2);
answerNext = { body: { format: 9, photo: null } };
check('unknown format gives null with a log line', (await app.fetchGuidePhoto('fort-campbell')) === null && /format/.test(warnings.at(-1)));

// The service worker leaves the route to the network (no stale copy kept by the app).
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
check('service worker passes the route through', /GUIDE_PHOTO_PATH_PREFIX = "\/data\/guide-photo\/"/.test(sw) && /indexOf\(GUIDE_PHOTO_PATH_PREFIX\) === 0\) return;/.test(sw));

console.log(`guide-photo: ${failures ? failures + ' failed, ' : 'all '}${passes} checks passed.`);
if (failures) process.exit(1);
