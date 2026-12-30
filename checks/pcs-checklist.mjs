// Check of PCS CHECKLIST in index.html: the app's copy of milspoliving.com's checklist rules, its stores and Home's
// next step.
//
// WHY it exists (Chief, card "Checklist", 2026-12-06: "the app and website need to sync interchangeably"): the app
// shows the website's checklist and shares the reader's ticks and answers with it, so the rules that pick the steps,
// count them and merge two copies live twice, once per repository. This check runs the app's copy against the
// website's own TypeScript, on the website's own checklist, and drives the app's stores with a stand-in Supabase
// client (no network, no keys):
//   1. the route's answer: read, refused for an unknown format or a broken shape, the copy on the phone kept;
//   2. stepApplies and checklistCount: the website's answer for every step under every mix of yes, no and blank;
//   3. the merge and the stored shapes: the website's answer on a table of cases;
//   4. dates, group dates and the parts under a step: the website's;
//   5. Home's next step;
//   6. the stores: signed out, the merge at sign-in, coalesced writes, a failed write, a missing table or column,
//      the re-read on coming back into view, signing out; and no step id or user id in the log.
//
// Run from this repository's folder, naming the website repository's folder (read only, nothing is changed):
//   node --experimental-strip-types --disable-warning=ExperimentalWarning --import <website>/scripts/data/node/register.mjs checks/pcs-checklist.mjs <website>
// It needs Node 22.6 or later (the website's TypeScript is read with --experimental-strip-types). Exit code 0 =
// every case passed. Without the website folder it stops with exit code 1: the comparison is the point of it.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const site = process.argv[2];
if (!site) {
  console.log('FAIL give the website repository folder as the first argument (see the top of this file)');
  process.exit(1);
}
const fromSite = (file) => import(pathToFileURL(path.resolve(site, file)).href);
const answersTs = await fromSite('src/lib/pcs-checklist-answers.ts');
const mergeTs = await fromSite('src/lib/pcs-checklist-merge.ts');
const detailTs = await fromSite('src/lib/pcs-checklist-detail.ts');
const formatTs = await fromSite('src/lib/format.ts');
const countdownTs = await fromSite('src/lib/pcs-countdown.ts');
const forAppTs = await fromSite('src/lib/pcs-checklist-for-app.ts');
// The answer the route sends, made by the website's own function (src/app/pcs-checklist/data/route.ts sends it as is).
const ANSWER = JSON.parse(JSON.stringify(forAppTs.pcsChecklistForApp()));

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// The plain JavaScript cut from index.html at the marks around it (no JSX between them). A missing mark stops the
// check: the cut would no longer hold the code.
function cut(from, to) {
  const start = html.indexOf(from);
  const end = html.indexOf(to, start);
  if (start === -1 || end === -1) throw new Error(`index.html: cannot find "${start === -1 ? from : to}"`);
  return html.slice(start, end);
}
const CODE = [
  cut('    // ---- PCS CHECKLIST: the rules, as plain functions', '    // ---- end of the PCS CHECKLIST rules ----'),
  cut('    // ---- PCS CHECKLIST: store 1,', '    // ---- end of the PCS CHECKLIST stores ----'),
  cut('    const MOVE_STEPS_GRACE_DAYS = 30;', '    function NextStepBlock('),
].join('\n');
const EXPORTS = [
  'readPcsChecklist', 'pcsStepApplies', 'pcsChecklistCount', 'pcsAnswersThatPickSteps', 'pcsAnswersForQuestions',
  'pcsReadStoredTicks', 'pcsReadStoredAnswers', 'pcsMergeTicks', 'pcsMergeAnswers', 'pcsSameTicks', 'pcsSameAnswers',
  'pcsAddDays', 'pcsDaysBetween', 'pcsLongDate', 'pcsGroupDates', 'pcsAnswersLine', 'pcsDetailLine', 'pcsDetailSources',
  'pcsCatchUp', 'pcsShowsHawaii', 'pcsNextStep', 'loadPcsChecklist', 'pcsListSnapshotGet', 'pcsProgressSnapshotGet', 'subscribePcsProgress',
  'setPcsStepTicked', 'savePcsAnswers', 'PCS_LIST_KEY', 'PCS_PROGRESS_KEY', 'PCS_CHECKLIST_PAGE_FALLBACK',
];

/** One copy of the app's code with its own phone storage, clock, account and network. */
function makeApp({ storage = new Map(), fetchImpl = async () => { throw new Error('no network in this case'); }, supabase = null, account = { status: 'signed-out' } } = {}) {
  const logs = [];
  let clock = Date.UTC(2026, 11, 6, 12);
  class FakeDate extends Date {
    constructor(...args) { super(...(args.length ? args : [clock])); }
    static now() { return clock; }
  }
  const accountListeners = new Set();
  let accountState = account;
  const doc = { visibilityState: 'visible', handlers: [], addEventListener(type, fn) { if (type === 'visibilitychange') this.handlers.push(fn); } };
  const env = {
    LS: {
      get(k, d) { return storage.has(k) ? JSON.parse(storage.get(k)) : d; },
      set(k, v) { storage.set(k, JSON.stringify(v)); },
    },
    console: { log: (m) => logs.push(String(m)), warn: (m) => logs.push(String(m)) },
    document: doc,
    fetch: fetchImpl,
    Date: FakeDate,
    WEBSITE_URL: 'https://milspoliving.com',
    PCS_CHECKLIST_URL: 'https://milspoliving.com/pcs-checklist/data',
    PCS_CHECKLIST_FORMAT: 1,
    supabaseClient: () => supabase,
    accountSnapshot: () => accountState,
    subscribeAccount: (fn) => { accountListeners.add(fn); return () => accountListeners.delete(fn); },
    useSyncExternalStore: () => { throw new Error('no React here'); },
    useEffect: () => { throw new Error('no React here'); },
  };
  const names = Object.keys(env);
  const app = new Function(...names, `${CODE}\nreturn { ${EXPORTS.join(', ')} };`)(...names.map((n) => env[n]));
  return {
    app, storage, logs, doc,
    setAccount(next) { accountState = next; accountListeners.forEach((fn) => fn()); },
    advance(ms) { clock += ms; },
  };
}
const flush = async (times = 8) => { for (let i = 0; i < times; i += 1) await new Promise((r) => setTimeout(r, 0)); };

const failures = [];
function check(name, got, want) {
  const same = JSON.stringify(got) === JSON.stringify(want);
  console.log(`${same ? 'ok  ' : 'FAIL'} ${name}${same ? '' : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`);
  if (!same) failures.push(name);
}

const base = makeApp().app;
const C = base.readPcsChecklist(ANSWER).checklist;
const ITEMS = ANSWER.items;
const QUESTION_IDS = ANSWER.questions.map((q) => q.id);

// ---------------------------------------------------------------------------------------------
// 1. THE ROUTE'S ANSWER
// ---------------------------------------------------------------------------------------------
check('the website answer is read whole (groups, questions, steps)', C && [C.groups.length, C.questions.length, C.items.length], [ANSWER.groups.length, ANSWER.questions.length, ANSWER.items.length]);
check('every field of every step is kept as the website sent it', C && C.items, ANSWER.items);
check('the questions, groups, marks, notice and words are kept', C && [C.questions, C.groups, C.marks, C.notice, C.leaving, C.suggestedTimingNote, C.page],
  [ANSWER.questions, ANSWER.groups, ANSWER.marks, ANSWER.notice, ANSWER.leaving, ANSWER.suggestedTimingNote, ANSWER.page]);
check('a format 2 answer is refused as "format"', base.readPcsChecklist({ ...ANSWER, format: 2 }), { checklist: null, problem: 'format', format: 2 });
check('an answer with no format is refused as "format"', base.readPcsChecklist({ ...ANSWER, format: undefined }).problem, 'format');
check('a step without its source link is refused as "shape"', base.readPcsChecklist({ ...ANSWER, items: [{ ...ITEMS[0], url: null }, ...ITEMS.slice(1)] }).problem, 'shape');
check('a step in a group the answer does not have is refused', base.readPcsChecklist({ ...ANSWER, items: [{ ...ITEMS[0], group: 'nowhere' }, ...ITEMS.slice(1)] }).problem, 'shape');
check('a step that needs an unknown question is refused', base.readPcsChecklist({ ...ANSWER, items: [{ ...ITEMS[0], when: { moon: true } }, ...ITEMS.slice(1)] }).problem, 'shape');
check('a page link that leaves the website is refused', base.readPcsChecklist({ ...ANSWER, page: 'https://example.com/pcs-checklist' }).problem, 'shape');
check('a list instead of an answer is refused', base.readPcsChecklist([ANSWER]).problem, 'shape');

{
  const calls = [];
  const okFetch = async (url, options) => { calls.push([url, options.cache, options.credentials]); return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(ANSWER)) }; };
  const first = makeApp({ fetchImpl: okFetch });
  check('before any fetch, with no copy, nothing is shown and the page link is the fallback', [first.app.pcsListSnapshotGet().checklist, first.app.pcsListSnapshotGet().page], [null, 'https://milspoliving.com/pcs-checklist']);
  await first.app.loadPcsChecklist();
  check('the fetch goes to the route with cache "no-store" and no cookie', calls, [['https://milspoliving.com/pcs-checklist/data', 'no-store', 'omit']]);
  const shown = first.app.pcsListSnapshotGet();
  check('a good answer is shown and is not the copy', [shown.checklist.items.length, shown.fromCopy, shown.problem], [ITEMS.length, false, null]);
  const copy = JSON.parse(first.storage.get(first.app.PCS_LIST_KEY));
  check('a good answer is kept on the phone with the time it was fetched', [typeof copy.fetchedAt, copy.checklist.items.length], ['string', ITEMS.length]);
  check('the log counts what was loaded', first.logs.includes(`[PCS] checklist loaded: ${ANSWER.groups.length} groups, ${ANSWER.questions.length} questions, ${ITEMS.length} steps`), true);
  await first.app.loadPcsChecklist();
  check('a good answer is used again for a while (no second fetch)', calls.length, 1);

  const refused = makeApp({ storage: new Map(first.storage), fetchImpl: async () => ({ ok: true, json: async () => ({ ...ANSWER, format: 2, items: [] }) }) });
  check('with a copy on the phone, the first paint shows the copy', [refused.app.pcsListSnapshotGet().fromCopy, refused.app.pcsListSnapshotGet().checklist.items.length], [true, ITEMS.length]);
  await refused.app.loadPcsChecklist();
  check('a format 2 answer keeps the old copy', [refused.app.pcsListSnapshotGet().checklist.items.length, refused.app.pcsListSnapshotGet().problem], [ITEMS.length, 'format']);
  check('a format 2 answer is logged "[PCS] format 2 not known"', refused.logs.some((l) => l.startsWith('[PCS] format 2 not known')), true);
  check('a refused answer does not replace the copy on the phone', JSON.parse(refused.storage.get(refused.app.PCS_LIST_KEY)).checklist.items.length, ITEMS.length);

  const offline = makeApp({ storage: new Map(first.storage), fetchImpl: async () => { throw new TypeError('Failed to fetch'); } });
  await offline.app.loadPcsChecklist();
  check('a failed fetch shows the copy and says why', [offline.app.pcsListSnapshotGet().checklist.items.length, offline.app.pcsListSnapshotGet().problem], [ITEMS.length, 'failed']);

  const nothing = makeApp({ fetchImpl: async () => ({ ok: false, status: 404, json: async () => ({}) }) });
  await nothing.app.loadPcsChecklist();
  check('no copy and no answer: nothing to show, the website page to link', [nothing.app.pcsListSnapshotGet().checklist, nothing.app.pcsListSnapshotGet().problem, nothing.app.pcsListSnapshotGet().page], [null, 'failed', 'https://milspoliving.com/pcs-checklist']);
  const named = makeApp({ fetchImpl: async () => ({ ok: true, json: async () => ({ format: 2, page: 'https://milspoliving.com/pcs-checklist-new' }) }) });
  await named.app.loadPcsChecklist();
  check('no copy and a refused answer: the link is the page the answer names', named.app.pcsListSnapshotGet().page, 'https://milspoliving.com/pcs-checklist-new');
  await nothing.app.loadPcsChecklist();
  check('a failed fetch is tried again at the next open', nothing.app.pcsListSnapshotGet().problem, 'failed');
}

// ---------------------------------------------------------------------------------------------
// 2. WHICH STEPS ARE ON THE LIST, AND THE COUNT: the website's answer under every mix of yes, no and blank
// ---------------------------------------------------------------------------------------------
{
  let combos = 0;
  let stepDiffers = 0;
  let countDiffers = 0;
  const ticked = new Set(ITEMS.filter((_, i) => i % 3 === 0).map((item) => item.id));
  const total = 3 ** QUESTION_IDS.length;
  for (let n = 0; n < total; n += 1) {
    const answers = {};
    let rest = n;
    for (const id of QUESTION_IDS) {
      const pick = rest % 3;
      rest = Math.floor(rest / 3);
      if (pick === 1) answers[id] = true;
      if (pick === 2) answers[id] = false;
    }
    combos += 1;
    for (const item of ITEMS) if (base.pcsStepApplies(item, answers) !== answersTs.stepApplies(item, answers)) stepDiffers += 1;
    if (JSON.stringify(base.pcsChecklistCount(ITEMS, ticked, answers)) !== JSON.stringify(answersTs.checklistCount(ITEMS, ticked, answers))) countDiffers += 1;
  }
  check(`stepApplies agrees with the website for ${ITEMS.length} steps under all ${combos} answer mixes`, stepDiffers, 0);
  check(`checklistCount agrees with the website under all ${combos} answer mixes`, countDiffers, 0);
  for (const saved of [null, { mode: 'all', answers: {} }, { mode: 'answered', answers: { abroad: true, pet: false } }]) {
    check(`answersThatPickSteps agrees for ${JSON.stringify(saved)}`, base.pcsAnswersThatPickSteps(saved), answersTs.answersThatPickSteps(saved));
  }
  for (const stored of [null, 'x', { mode: 'all', answers: { abroad: true } }, { mode: 'answered', answers: { abroad: true, pet: 'yes', moon: false } }, { mode: 'answered' }, { mode: 'later' }]) {
    check(`the answers kept for this checklist agree with readSavedAnswers for ${JSON.stringify(stored)}`, base.pcsAnswersForQuestions(stored, QUESTION_IDS), answersTs.readSavedAnswers(stored, QUESTION_IDS));
  }
}

// ---------------------------------------------------------------------------------------------
// 3. THE STORED SHAPES AND THE MERGE (src/lib/pcs-checklist-merge.ts)
// ---------------------------------------------------------------------------------------------
{
  const tickLists = [[], ['a', 'b'], ['a', 'a', 'B', 'x y', 5, null, 'ok-1', 'b'], Array.from({ length: 250 }, (_, i) => `s${i}`), 'x', null, {}, ['a'.repeat(81), 'a'.repeat(80)]];
  for (const list of tickLists) check(`readStoredTicks agrees for ${JSON.stringify(list).slice(0, 40)}`, base.pcsReadStoredTicks(list), mergeTs.readStoredTicks(list));
  const answerValues = [null, undefined, 'x', [], { mode: 'all', answers: { a: true } }, { mode: 'answered', answers: { a: true, b: false, Bad: true, c: 'yes' } },
    { mode: 'answered' }, { mode: 'other' }, { mode: 'answered', answers: { a: false, d: true } }, { mode: 'answered', answers: {} }];
  for (const value of answerValues) check(`readStoredChecklistAnswers agrees for ${JSON.stringify(value)}`, base.pcsReadStoredAnswers(value), mergeTs.readStoredChecklistAnswers(value));
  const readAnswers = answerValues.map((v) => mergeTs.readStoredChecklistAnswers(v));
  let mergeDiffers = 0;
  let sameDiffers = 0;
  for (const account of readAnswers) {
    for (const device of readAnswers) {
      if (JSON.stringify(base.pcsMergeAnswers(account, device)) !== JSON.stringify(mergeTs.mergeChecklistAnswers(account, device))) mergeDiffers += 1;
      if (base.pcsSameAnswers(account, device) !== mergeTs.sameChecklistAnswers(account, device)) sameDiffers += 1;
    }
  }
  check(`mergeChecklistAnswers agrees on all ${readAnswers.length ** 2} pairs`, mergeDiffers, 0);
  check(`sameChecklistAnswers agrees on all ${readAnswers.length ** 2} pairs`, sameDiffers, 0);
  check('the account wins where both answered; a question only the phone answered keeps it',
    base.pcsMergeAnswers({ mode: 'answered', answers: { abroad: true } }, { mode: 'answered', answers: { abroad: false, pet: true } }), { mode: 'answered', answers: { abroad: true, pet: true } });
  const readTicks = [[], ['a'], ['b', 'a'], ['a', 'b'], ['a', 'c'], ['c', 'b', 'a']];
  let tickDiffers = 0;
  for (const one of readTicks) {
    for (const other of readTicks) {
      if (JSON.stringify(base.pcsMergeTicks(one, other)) !== JSON.stringify(mergeTs.mergeTicks(one, other))) tickDiffers += 1;
      if (base.pcsSameTicks(one, other) !== mergeTs.sameTicks(one, other)) tickDiffers += 1;
    }
  }
  check(`mergeTicks and sameTicks agree on all ${readTicks.length ** 2} pairs`, tickDiffers, 0);
}

// ---------------------------------------------------------------------------------------------
// 4. DATES, GROUP DATES, THE PARTS UNDER A STEP, THE ANSWERS LINE
// ---------------------------------------------------------------------------------------------
{
  let differs = 0;
  for (const day of ['2000-01-01', '2024-02-28', '2024-03-10', '2026-11-01', '2027-03-14', '2027-12-31', '2100-12-31']) {
    for (const shift of [-120, -90, -60, -30, -14, -1, 0, 1, 30, 365]) {
      if (base.pcsAddDays(day, shift) !== countdownTs.addDays(day, shift)) differs += 1;
      if (base.pcsDaysBetween(day, countdownTs.addDays(day, shift)) !== countdownTs.daysBetween(day, countdownTs.addDays(day, shift))) differs += 1;
    }
    if (base.pcsLongDate(day) !== formatTs.longDate(day)) differs += 1;
    const app = base.pcsGroupDates(C.marks, day);
    for (const stage of countdownTs.countdownFor(day)) {
      for (const part of stage.parts) {
        const mine = app.get(part.groupId);
        if (!mine || mine.date !== part.date || mine.reads !== part.dateReads) differs += 1;
      }
    }
  }
  check('addDays, daysBetween, longDate and every group date agree with the website countdown', differs, 0);
  let detailDiffers = 0;
  for (const item of ITEMS) {
    if (JSON.stringify(item.detail.map(base.pcsDetailLine)) !== JSON.stringify(item.detail.map(detailTs.detailLine))) detailDiffers += 1;
    if (JSON.stringify(base.pcsDetailSources(item.detail)) !== JSON.stringify(detailTs.detailSources(item.detail))) detailDiffers += 1;
  }
  check('every step\'s quoted rule, example and extra sources read as on the website', detailDiffers, 0);
  const all = ITEMS.length;
  const keptAbroad = ITEMS.filter((i) => base.pcsStepApplies(i, { abroad: false })).length;
  check('the answers line: no answers', base.pcsAnswersLine(C.questions, {}, false, false, all, all), `Showing all ${all} steps.`);
  check('the answers line: a "no" with words ends with one full stop', base.pcsAnswersLine(C.questions, { abroad: false }, false, false, keptAbroad, all), `Showing ${keptAbroad} of ${all} steps for: moving within the U.S.`);
  check('the answers line: while answering', base.pcsAnswersLine(C.questions, { abroad: false }, true, false, keptAbroad, all), `Showing ${keptAbroad} of ${all} steps for your answers so far.`);
  check('the answers line: "show every step"', base.pcsAnswersLine(C.questions, {}, false, true, all, all), `Showing all ${all} steps.`);
}

// ---------------------------------------------------------------------------------------------
// 5. HOME'S NEXT STEP
// ---------------------------------------------------------------------------------------------
{
  const today = '2026-12-06';
  const report = base.pcsAddDays(today, 120);
  const none = new Set();
  const order = C.groups.flatMap((g) => C.items.filter((i) => i.group === g.id));
  const next = (ticked, answers, reportDate, day = today, checklist = C) => base.pcsNextStep(checklist, ticked, answers, reportDate, day);
  const first = next(none, null, report);
  check('no report date: no step', next(none, null, null), null);
  check('nothing ticked: the first step of the first group, dated as the website dates its group',
    [first.step.id, first.groupTitle, first.date], [order[0].id, C.groups[0].title, { date: base.pcsAddDays(report, -90), reads: 'by' }]);
  check('a ticked step is passed over', next(new Set([order[0].id]), null, report).step.id, order[1].id);
  const abroadOnly = order.find((i) => i.when.abroad === true);
  const beforeIt = new Set(order.slice(0, order.indexOf(abroadOnly)).map((i) => i.id));
  check('a step the answers hide is not offered', next(beforeIt, { mode: 'answered', answers: { abroad: false } }, report).step.id !== abroadOnly.id, true);
  check('the same step is offered with no answers', next(beforeIt, null, report).step.id, abroadOnly.id);
  check('"show every step" offers it too', next(beforeIt, { mode: 'all', answers: {} }, report).step.id, abroadOnly.id);
  const firstAfterMove = order.find((i) => i.group === 'arrival-week');
  check('on the report day: the first arrival step, though earlier steps are open', next(none, null, today).step.id, firstAfterMove.id);
  check('30 days after: still the after-move steps', next(none, null, base.pcsAddDays(today, -30)).step.id, firstAfterMove.id);
  check('31 days after: the date has passed', next(none, null, base.pcsAddDays(today, -31)), { passed: true });
  check('every step on the list ticked: all done', next(new Set(order.map((i) => i.id)), null, report), { allDone: true });
  const afterMoveIds = new Set(order.filter((i) => i.group === 'arrival-week' || i.group === 'first-30-days').map((i) => i.id));
  check('after the move, the after-move steps ticked but an earlier one open: no step, no "all done"', next(afterMoveIds, null, today), { noStep: true });
  check('no checklist yet: no step to offer', next(none, null, report, today, null), { noList: true });
  check('no checklist and the date long gone: the date has passed', next(none, null, base.pcsAddDays(today, -40), today, null), { passed: true });
}

// ---------------------------------------------------------------------------------------------
// 6. THE STORES (a stand-in Supabase client)
// ---------------------------------------------------------------------------------------------
const UID = '7f0c1d2e-0000-4000-8000-00000000abcd';
const SIGNED_IN = { status: 'signed-in', user: { id: UID, email: 'reader@example.com' } };
function fakeSupabase({ row = null, readError = null, writeError = null, writeDelayMs = 0 } = {}) {
  const state = { row, readError, writeError, writeDelayMs, calls: [] };
  state.client = {
    from(table) {
      return {
        select(columns) {
          return {
            eq(column, value) {
              return {
                async maybeSingle() {
                  state.calls.push(['read', table, columns, column, value]);
                  return state.readError ? { data: null, error: state.readError } : { data: state.row ? JSON.parse(JSON.stringify(state.row)) : null, error: null };
                },
              };
            },
          };
        },
        async upsert(values, options) {
          state.calls.push(['write', table, JSON.parse(JSON.stringify(values)), options]);
          if (state.writeDelayMs) await new Promise((r) => setTimeout(r, state.writeDelayMs));
          if (state.writeError) return { error: state.writeError };
          state.row = { ticked_step_ids: values.ticked_step_ids, answers: values.answers, updated_at: 'now' };
          return { error: null };
        },
      };
    },
  };
  return state;
}
const writes = (db) => db.calls.filter((c) => c[0] === 'write');
const deviceOf = (t) => JSON.parse(t.storage.get(t.app.PCS_PROGRESS_KEY) || 'null');
const progress = (t) => { const p = t.app.pcsProgressSnapshotGet(); return { ticked: p.ticked, answers: p.answers, kept: p.kept, saveFailed: p.saveFailed }; };
const [S1, S2, S3, S4] = order4();
function order4() { return C.groups.flatMap((g) => C.items.filter((i) => i.group === g.id)).slice(0, 4).map((i) => i.id); }

{
  const db = fakeSupabase();
  const t = makeApp({ supabase: db.client });
  t.app.subscribePcsProgress(() => {});
  t.app.setPcsStepTicked(S1, true);
  t.app.savePcsAnswers({ mode: 'answered', answers: { abroad: false, moon: true } }, QUESTION_IDS);
  check('signed out: a tick and the answers stay on the phone, in the website shapes', deviceOf(t), { ticked: [S1], answers: { mode: 'answered', answers: { abroad: false } } });
  check('signed out: nothing is sent', db.calls.length, 0);
  check('signed out: kept on the device', progress(t).kept, 'device');
  t.app.setPcsStepTicked(S1, false);
  check('signed out: a tick taken back', deviceOf(t).ticked, []);
}
{
  const db = fakeSupabase({ row: { ticked_step_ids: [S2, 'old-step'], answers: { mode: 'answered', answers: { abroad: true } }, updated_at: 'x' } });
  const t = makeApp({ supabase: db.client });
  t.app.subscribePcsProgress(() => {});
  t.app.setPcsStepTicked(S1, true);
  t.app.savePcsAnswers({ mode: 'answered', answers: { abroad: false, pet: true } }, QUESTION_IDS);
  t.setAccount(SIGNED_IN);
  check('while the row is read, the phone\'s ticks show', progress(t).ticked, [S1]);
  await flush();
  check('the read is the website\'s call', db.calls[0], ['read', 'pcs_checklist_state', 'ticked_step_ids, answers, updated_at', 'user_id', UID]);
  check('at sign-in: ticks of both, the account\'s answer wins, the phone\'s other answer kept', progress(t),
    { ticked: [S2, 'old-step', S1], answers: { mode: 'answered', answers: { abroad: true, pet: true } }, kept: 'account', saveFailed: false });
  check('the merged checklist is written once, with the website\'s upsert', writes(db),
    [['write', 'pcs_checklist_state', { user_id: UID, ticked_step_ids: [S2, 'old-step', S1], answers: { mode: 'answered', answers: { abroad: true, pet: true } } }, { onConflict: 'user_id' }]]);
  check('after the write, the phone\'s copy is cleared', deviceOf(t), { ticked: [], answers: null });
  check('the merge is logged with counts only', t.logs.includes('[PCS] merged: account=2 device=1 together=3 ticks'), true);

  t.app.setPcsStepTicked(S3, true);
  await flush();
  check('signed in: a tick is written, and a tick the copy of the checklist lacks is kept', writes(db).at(-1)[2].ticked_step_ids, [S2, 'old-step', S1, S3]);
  t.app.savePcsAnswers({ mode: 'answered', answers: { abroad: true, moon: false } }, QUESTION_IDS);
  await flush();
  check('signed in: answers are written cut to this checklist\'s questions', writes(db).at(-1)[2].answers, { mode: 'answered', answers: { abroad: true } });
  t.app.savePcsAnswers({ mode: 'all', answers: { abroad: true } }, QUESTION_IDS);
  await flush();
  check('signed in: "Skip, show every step" is written as the website writes it', writes(db).at(-1)[2].answers, { mode: 'all', answers: {} });
  const before = writes(db).length;
  t.app.setPcsStepTicked(S3, true);
  await flush();
  check('a change that changes nothing sends nothing', writes(db).length, before);

  // Another device ticks; coming back into view re-reads the row (not sooner than 15 seconds after the last read).
  db.row = { ticked_step_ids: [S4], answers: {}, updated_at: 'y' };
  t.doc.handlers.forEach((fn) => fn());
  await flush();
  check('coming back into view within 15 seconds reads nothing', progress(t).ticked, [S2, 'old-step', S1, S3]);
  t.advance(16000);
  t.doc.handlers.forEach((fn) => fn());
  await flush();
  check('coming back into view later: the other device\'s ticks show', [progress(t).ticked, progress(t).answers], [[S4], null]);
  t.setAccount({ status: 'signed-out' });
  check('signing out: the phone shows its own (cleared) copy', [progress(t).kept, progress(t).ticked], ['device', []]);
  const ids = new Set(ITEMS.map((i) => i.id).concat(['old-step']));
  check('no log line holds a step id or the user id', t.logs.filter((l) => l.includes(UID) || [...ids].some((id) => l.includes(id))), []);
}
{
  const db = fakeSupabase({ row: { ticked_step_ids: [S1], answers: { mode: 'answered', answers: { abroad: true } }, updated_at: 'x' } });
  const t = makeApp({ supabase: db.client });
  t.app.subscribePcsProgress(() => {});
  t.app.setPcsStepTicked(S1, true);
  t.setAccount(SIGNED_IN);
  await flush();
  check('a merge that adds nothing writes nothing and clears the phone', [writes(db).length, deviceOf(t), progress(t).kept], [0, { ticked: [], answers: null }, 'account']);
}
{
  const db = fakeSupabase({ row: null, writeDelayMs: 20 });
  const t = makeApp({ supabase: db.client, account: SIGNED_IN });
  t.app.subscribePcsProgress(() => {});
  await flush();
  check('an account with no row yet: the checklist is the account\'s, empty', [progress(t).kept, progress(t).ticked, writes(db).length], ['account', [], 0]);
  t.app.setPcsStepTicked(S1, true);
  t.app.setPcsStepTicked(S2, true);
  t.app.setPcsStepTicked(S3, true);
  await new Promise((r) => setTimeout(r, 80));
  await flush();
  check('three quick ticks: one write, then one write of the latest list', writes(db).map((w) => w[2].ticked_step_ids), [[S1], [S1, S2, S3]]);
  check('no answers yet are written as {} ("not answered yet")', writes(db)[0][2].answers, {});
}
{
  const db = fakeSupabase({ row: null, writeError: { code: '57014', message: 'canceling statement due to timeout' } });
  const t = makeApp({ supabase: db.client, account: SIGNED_IN });
  t.app.subscribePcsProgress(() => {});
  await flush();
  t.app.setPcsStepTicked(S1, true);
  await flush();
  check('a failed write: the tick stays on screen and the screen is told once', [progress(t).ticked, progress(t).saveFailed], [[S1], true]);
  check('a failed write: the whole checklist is put back on the phone', deviceOf(t), { ticked: [S1], answers: null });
  check('a failed write is not tried again by itself', writes(db).length, 1);
  db.writeError = null;
  t.app.setPcsStepTicked(S2, true);
  await flush();
  check('the next change tries again; on success the notice goes and the phone copy is cleared', [writes(db).length, progress(t).saveFailed, deviceOf(t)], [2, false, { ticked: [], answers: null }]);
  check('a failed write is logged by its code only', t.logs.includes('[PCS] account checklist not saved (code 57014)'), true);
}
for (const [label, error] of [['a missing table (PGRST205)', { code: 'PGRST205', message: 'Could not find the table public.pcs_checklist_state in the schema cache' }],
  ['a missing table (42P01)', { code: '42P01', message: 'relation "public.pcs_checklist_state" does not exist' }],
  ['a missing column (42703)', { code: '42703', message: 'column pcs_checklist_state.answers does not exist' }],
  ['a missing column (PGRST204)', { code: 'PGRST204', message: 'Could not find the answers column' }]]) {
  const db = fakeSupabase({ readError: error });
  const t = makeApp({ supabase: db.client, account: SIGNED_IN });
  t.app.subscribePcsProgress(() => {});
  await flush();
  t.app.setPcsStepTicked(S1, true);
  check(`${label}: "Not available yet", and the phone keeps the ticks`, [progress(t).kept, deviceOf(t).ticked, writes(db).length], ['unavailable', [S1], 0]);
}
{
  const db = fakeSupabase({ readError: { code: '08006', message: 'connection failure' } });
  const t = makeApp({ supabase: db.client, account: SIGNED_IN });
  t.app.subscribePcsProgress(() => {});
  await flush();
  check('a read that fails for another reason: the phone\'s store, said as the device', progress(t).kept, 'device');
}
{
  const t = makeApp({ supabase: null, account: { status: 'off' } });
  t.app.subscribePcsProgress(() => {});
  t.app.setPcsStepTicked(S1, true);
  check('accounts off: the phone, as signed out', [progress(t).kept, deviceOf(t).ticked], ['device', [S1]]);
}


// ---- 7. steps whose suggested date has passed (audit cgramlich/milspo-living-audit#108) ----
{
  const { groups, items, marks } = base.readPcsChecklist(ANSWER).checklist;
  const late = (reportDate, today, tickedIds = []) => {
    const found = base.pcsCatchUp(groups, items, new Set(tickedIds), base.pcsGroupDates(marks, reportDate), reportDate, today);
    return [[...found.groupIds], found.items.length];
  };
  const inGroup = (...ids) => items.filter((item) => ids.includes(item.group));
  check('19 days out: the three groups whose date has passed', late('2027-01-18', '2026-12-30'), [['orders', 'weeks-8-12', 'weeks-4-6'], inGroup('orders', 'weeks-8-12', 'weeks-4-6').length]);
  check('120 days out: nothing is late', late('2027-04-29', '2026-12-30'), [[], 0]);
  check('on the suggested day itself nothing is late yet', late('2027-03-30', '2026-12-30'), [[], 0]);
  check('the day after, the first group is', late('2027-03-29', '2026-12-30'), [['orders'], inGroup('orders').length]);
  check('a group with every step ticked is not late', late('2027-03-29', '2026-12-30', inGroup('orders').map((item) => item.id)), [[], 0]);
  check('on the report day it still helps', late('2026-12-30', '2026-12-30')[0], ['orders', 'weeks-8-12', 'weeks-4-6']);
  check('after the report day it is silent', late('2026-12-29', '2026-12-30'), [[], 0]);
  check('no report date, nothing', late(null, '2026-12-30'), [[], 0]);
}


// ---- 8. the way to PCS to Hawaii (audit cgramlich/milspo-living-audit#84) ----
{
  const { ABROAD_QUESTION_ID } = await fromSite('src/lib/pcs-checklist.ts');
  check('the website\'s question is the one the rule reads', ABROAD_QUESTION_ID, 'abroad');
  const cases = [['HI', {}], ['HI', { abroad: false }], ['HI', { abroad: true }], ['TX', { abroad: false }], ['', { abroad: false }], ['', {}], ['', { abroad: true }]];
  check('Hawaii base, or no base after "No"; never abroad, never another state', cases.map(([state, answers]) => base.pcsShowsHawaii(state, answers)), [true, true, false, false, true, false, false]);
  const page = readFileSync(path.resolve(site, 'src/components/pcs-checklist.tsx'), 'utf8').replace(/\s+/g, ' ');
  const words = 'Moving to Hawaii? See the steps for pets, your car and lodging in';
  check('the website\'s words', [page.includes(words), html.includes(words)], [true, true]);
}

console.log(failures.length ? `\n${failures.length} FAILED` : '\nall passed');
process.exit(failures.length ? 1 : 0);
