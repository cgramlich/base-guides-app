// Check of TERMS ON FIRST USE in index.html: the app's copy of milspoliving.com's src/lib/guide-terms.ts.
//
// WHY it exists (audit cgramlich/milspo-living-audit#110; Chief, card "Timing", 2026-12-05: the app and the website
// say the same words): the rule lives twice, once per repository. These are the website's own test cases
// (scripts/checks/guide-terms.test.mjs in the website repo) in the app's guide shape, with the website's expected
// words. A difference means the two copies drifted. The guide text below is invented.
//
// Run from the repository folder:  node checks/guide-terms.mjs   (exit code 0 = every case passed)
// It needs Node 18 or later and nothing else. It reads index.html; it changes nothing.
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

// The plain JavaScript the rule needs, cut from index.html at the function boundaries around it (the code between
// these marks has no JSX). A mark that is missing stops the check: the cut would no longer hold the rule.
function cut(from, to) {
  const start = html.indexOf(from);
  const end = html.indexOf(to, start);
  if (start === -1 || end === -1) throw new Error(`index.html: cannot find "${start === -1 ? from : to}"`);
  return html.slice(start, end);
}
const code = [
  cut('    const storyText = ', '    function StoryMath('),
  cut('    const EFMP_LINE = {', '    function EfmpLine('),
  cut('    const JOINT_TRAVEL_REGULATIONS = {', '    /* A guide part that opens and closes.'),
].join('\n');
const { guideTextSpelledOut, GUIDE_TERMS } = new Function(`${code}\nreturn { guideTextSpelledOut, GUIDE_TERMS };`)();

const failures = [];
function check(name, got, want) {
  const same = JSON.stringify(got) === JSON.stringify(want);
  console.log(`${same ? 'ok  ' : 'FAIL'} ${name}${same ? '' : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`);
  if (!same) failures.push(name);
}
const spell = (sections, tagline) => guideTextSpelledOut(tagline, sections).sections;
const prose = (id, ...paragraphs) => ({ type: 'prose', id, title: id, data: paragraphs });
const facts = (id, rows) => ({ type: 'facts', id, title: id, data: Object.fromEntries(rows) });
const texts = (sections) => sections.map((s) => s.data);

check('the first use is written out, a later use keeps the letters',
  texts(spell([prose('a', 'Bring your PCS orders.', 'Keep the PCS orders.')])),
  [['Bring your permanent change of station (PCS) orders.', 'Keep the PCS orders.']]);
check('the first use is in the first part on the screen',
  texts(spell([prose('b', 'Update DEERS.'), prose('a', 'DEERS is the record.')])),
  [['Update Defense Enrollment Eligibility Reporting System (DEERS).'], ['DEERS is the record.']]);
check('a guide that already wrote the name out is left alone',
  texts(spell([prose('a', 'The Exceptional Family Member Program (EFMP) helps.'), prose('b', 'Enroll in EFMP.')])),
  [['The Exceptional Family Member Program (EFMP) helps.'], ['Enroll in EFMP.']]);
check('the name without its letters does not count: the first bare letters are still written out',
  texts(spell([prose('a', 'The Department of Defense Education Activity runs the school.'), prose('b', 'Schools are run by DoDEA Americas.', 'Call DoDEA.')])),
  [['The Department of Defense Education Activity runs the school.'],
    ['Schools are run by Department of Defense Education Activity (DoDEA) Americas.', 'Call DoDEA.']]);
check('the name with its letters after a comma, or in the plural, counts as told',
  texts(spell([prose('a', 'Special Needs (Exceptional Family Member Program, EFMP). Military Housing Areas (MHAs), MHA NY217.', 'Enroll in EFMP.')])),
  [['Special Needs (Exceptional Family Member Program, EFMP). Military Housing Areas (MHAs), MHA NY217.', 'Enroll in EFMP.']]);
check('a use at the start of a sentence starts with a capital',
  texts(spell([prose('a', 'Moving abroad? PCS orders come first.')])),
  [['Moving abroad? Permanent change of station (PCS) orders come first.']]);
check('PCS used as a verb is skipped; the next noun use is written out',
  texts(spell([prose('a', 'Sell before you PCS out.', 'Most PCS moves cost money.')])),
  [['Sell before you PCS out.', 'Most permanent change of station (PCS) moves cost money.']]);
check('VA as the state of Virginia is never changed',
  texts(spell([prose('a', 'Housing in Norfolk, VA is near.', 'Use your VA loan.')])),
  [['Housing in Norfolk, VA is near.', 'Use your U.S. Department of Veterans Affairs (VA) loan.']]);
check('text inside a quote is never changed; the next use outside it is',
  texts(spell([prose('a', 'The page says "update DEERS now".', 'Then update DEERS.')])),
  [['The page says "update DEERS now".', 'Then update Defense Enrollment Eligibility Reporting System (DEERS).']]);
check('letters inside a web address are never changed',
  texts(spell([prose('a', 'See https://www.tricare.mil/DEERS for more.')])),
  [['See https://www.tricare.mil/DEERS for more.']]);
check('letters inside a longer word are not the term',
  texts(spell([prose('a', 'The EPCS desk, then PCS orders.')])),
  [['The EPCS desk, then permanent change of station (PCS) orders.']]);

const contacts = { ...facts('first_week_contacts', [['EFMP enrollment', 'Room 3']]), title: 'Special Needs (EFMP)',
  source: { label: 'Directory: EFMP - Family Support', url: 'https://example.test/efmp' } };
const [contactsOut] = spell([contacts]);
check('a fact label is running text and is written out', Object.keys(contactsOut.data), ['Exceptional Family Member Program (EFMP) enrollment']);
check('the part title stays as stored', contactsOut.title, 'Special Needs (EFMP)');
check('the source label stays as stored', contactsOut.source.label, 'Directory: EFMP - Family Support');
check('the guide as fetched is not changed', Object.keys(contacts.data), ['EFMP enrollment']);
check('a term not in the guide changes nothing', texts(spell([prose('a', 'Rent near the gate.')])), [['Rent near the gate.']]);

// THE STORY: the app draws it as its own part right after the decision (withStorySection), so it is read there.
const killer = { type: 'killer', id: 'd', title: 'The decision', data: { intro: ['Two states, one choice.'],
  table: { cols: ['Side'], rows: [['PCS move']] }, recommendations: [{ who: 'Buyers', advice: 'Ask about DoDEA.' }] } };
const storyPart = (...blocks) => ({ type: 'story', id: 'where_to_live', title: 'Where to live', data: { blocks, sources: [] } });
const withStory = spell([killer, storyPart({ t: 'head', text: 'PCS season' }, { t: 'p', text: 'The DoDEA schools are on post.' }), prose('schools', 'DoDEA runs the schools.')]);
check('the story after the decision is read after the decision',
  [withStory[0].data.table.rows[0][0], withStory[0].data.recommendations[0].advice, withStory[1].data.blocks[1].text, withStory[2].data[0]],
  ['Permanent change of station (PCS) move', 'Ask about Department of Defense Education Activity (DoDEA).', 'The DoDEA schools are on post.', 'DoDEA runs the schools.']);
check('a story heading stays as stored', withStory[1].data.blocks[0].text, 'PCS season');
const math = { t: 'math', label: 'By the numbers', sides: ['Rent', 'Buy'], years: 5, rows: [{ label: 'Rent or loan', a: 1, b: 2, how: 'A VA loan payment.' }], assumptions: ['Your VA loan has no down payment.'] };
const [mathOut] = spell([storyPart(math)]);
check("a worked example's rows are read before what it assumes",
  [mathOut.data.blocks[0].rows[0].how, mathOut.data.blocks[0].assumptions[0]],
  ['A U.S. Department of Veterans Affairs (VA) loan payment.', 'Your VA loan has no down payment.']);

// The EFMP line opens the Special Needs part and spells EFMP out: the part's own words keep the letters.
const withLine = spell([facts('special_needs', [['EFMP enrollment', 'EFMP office, Bldg 1']]), prose('faq', 'Enroll in EFMP early.')]);
check('the Special Needs part keeps the letters under the EFMP line',
  [Object.keys(withLine[0].data)[0], Object.values(withLine[0].data)[0], withLine[1].data[0]],
  ['EFMP enrollment', 'EFMP office, Bldg 1', 'Enroll in EFMP early.']);
const before = spell([prose('first_week', 'Call EFMP.'), facts('special_needs', [['EFMP enrollment', 'EFMP office']])]);
check('a part before Special Needs still spells EFMP out at its first use',
  [before[0].data[0], Object.keys(before[1].data)[0]], ['Call Exceptional Family Member Program (EFMP).', 'EFMP enrollment']);

check('MHA is written out at its first use',
  spell([prose('faq', 'Eglin AFB is MHA FL069. Use the calculator above.', 'MHA FL069 covers the county.')])[0].data,
  ['Eglin AFB is Military Housing Area (MHA) FL069. Use the calculator above.', 'MHA FL069 covers the county.']);
const [wingOut, mission] = spell([facts('quick_facts', [['Main wing', '37th Training Wing (AETC)']]), prose('mission', 'The headquarters of AETC is here.')]);
check('letters alone in brackets get the name before them, with a comma',
  [wingOut.data['Main wing'], mission.data[0]], ['37th Training Wing (Air Education and Training Command, AETC)', 'The headquarters of AETC is here.']);
check('letters inside brackets with other words also get the comma form',
  spell([prose('first_week', 'Go to the ID card office (DEERS / RAPIDS) first.')])[0].data[0],
  'Go to the ID card office (Defense Enrollment Eligibility Reporting System, DEERS / RAPIDS) first.');
check('a description-style term keeps its usual words in brackets of its own',
  spell([prose('healthcare', 'Your health plan (TRICARE) covers it.')])[0].data[0],
  'Your health plan (TRICARE (the uniformed services health care program)) covers it.');

// The summary line under the guide's name is read before every part.
const led = guideTextSpelledOut('Flying training, AETC headquarters and a DoDEA school.', [prose('mission', 'The AETC staff and DoDEA schools are here.')]);
check('the summary line is read first',
  [led.tagline, led.sections[0].data[0]],
  ['Flying training, Air Education and Training Command (AETC) headquarters and a Department of Defense Education Activity (DoDEA) school.',
    'The AETC staff and DoDEA schools are here.']);
check('a guide without a summary line gives none back', guideTextSpelledOut(undefined, [prose('a', 'Ask DoDEA.')]).tagline, undefined);

// The other part types the app draws, in their drawing order.
const [rentbuy, steps, faq, places] = spell([
  { type: 'rentbuy', id: 'rent_buy', title: 'r', data: { intro: ['Rent first.'], rent: ['Short PCS cycle.'], buy: ['A PCS later.'], bottom_line: 'Ask about a VA loan.' } },
  { type: 'pcs_first30', id: 'p', title: 'p', data: { intro: ['Week one.'], steps: [{ title: 'DEERS', text: 'Update DEERS.' }] } },
  { type: 'faq', id: 'faq', title: 'f', data: [{ q: 'What is DoDEA?', a: 'DoDEA runs schools.' }] },
  { type: 'places_live', id: 'nearby', title: 'n', picks: [{ name: 'EFMP Cafe', blurb: 'Near the EFMP office.' }] },
]);
check('rent or buy, first 30 days, questions and picks are read in order',
  [rentbuy.data.rent[0], rentbuy.data.buy[0], rentbuy.data.bottom_line, steps.data.steps[0].title, steps.data.steps[0].text, faq.data[0].q, faq.data[0].a, places.picks[0].name, places.picks[0].blurb],
  ['Short permanent change of station (PCS) cycle.', 'A PCS later.', 'Ask about a U.S. Department of Veterans Affairs (VA) loan.',
    'Defense Enrollment Eligibility Reporting System (DEERS)', 'Update DEERS.', 'What is Department of Defense Education Activity (DoDEA)?', 'DoDEA runs schools.',
    'EFMP Cafe', 'Near the Exceptional Family Member Program (EFMP) office.']);

for (const term of GUIDE_TERMS) {
  check(`${term.letters}: the written-out words contain the letters once`, term.firstUse.split(term.letters).length - 1, 1);
  check(`${term.letters}: has a source and a check date`, Boolean(term.source.url && /^\d{4}-\d{2}-\d{2}$/.test(term.checked)), true);
}

console.log(failures.length ? `\n${failures.length} FAILED` : '\nALL CASES PASSED');
process.exit(failures.length ? 1 : 0);
