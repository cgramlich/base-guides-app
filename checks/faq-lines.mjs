// Check of FAQ ITEM LINES in index.html: the app's copy of milspoliving.com's src/lib/faq-items.ts.
//
// WHY it exists (Chief, card "FAQ format", 2026-12-20; copied to the app under card "App merges"): the rule lives
// twice, once per repository, and the website once lost these lines to its terms pass (website fix #856). These
// are the website's cases (scripts/checks/faq-format.test.mjs there) in the app's guide shape. The guide text below
// is invented.
//
// Run from the repository folder:  node checks/faq-lines.mjs   (exit code 0 = every case passed)
// It needs Node 18 or later and nothing else. It reads index.html; it changes nothing.
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function cut(from, to) {
  const start = html.indexOf(from);
  const end = html.indexOf(to, start);
  if (start === -1 || end === -1) throw new Error(`index.html: cannot find "${start === -1 ? from : to}"`);
  return html.slice(start, end);
}
const code = [
  cut('    function sectionSources(s) {', '    function SrcLine('),
  cut('    /* FAQ ITEM LINES', '    // Per-base FAQ (question'),
].join('\n');
const { faqItemSource, faqAdvice, everyFaqItemSourced } = new Function(
  `${code}\nreturn { faqItemSource, faqAdvice, everyFaqItemSourced };`,
)();

const failures = [];
function check(name, got, want) {
  const same = JSON.stringify(got) === JSON.stringify(want);
  console.log(`${same ? 'ok  ' : 'FAIL'} ${name}${same ? '' : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`);
  if (!same) failures.push(name);
}

const section = {
  type: 'faq',
  verified: '2026-12-12',
  source: { url: 'https://example.mil/a', label: 'Base page A (read 2026-12-12)' },
  more_sources: [{ url: 'https://example.mil/b', label: 'Directory B (read 2026-12-13)' }],
  data: [
    { q: 'One?', a: 'Fact one.', source_url: 'https://example.mil/a', advice: 'Call ahead.' },
    { q: 'Two?', a: 'Fact two.', source_url: 'https://example.mil/b' },
  ],
};

check('an item names the part source it cites, without "(read ...)"',
  faqItemSource(section, section.data[0]), { url: 'https://example.mil/a', label: 'Base page A' });
check('a source from more_sources counts', faqItemSource(section, section.data[1])?.label, 'Directory B');
check('an old item {q, a} has no line of its own', faqItemSource(section, { q: 'x', a: 'y' }), null);
check('an address the part does not cite shows no line',
  faqItemSource(section, { q: 'x', a: 'y', source_url: 'https://elsewhere.example/c' }), null);
check('advice is shown', faqAdvice(section.data[0]), 'Call ahead.');
check('advice with a digit is not shown', faqAdvice({ advice: 'Call 555-0100 first.' }), null);
check('no advice, no line', faqAdvice(section.data[1]), null);
check('every item sourced: the part line under the list is left out', everyFaqItemSourced(section), true);
check('one old item: the part line stays',
  everyFaqItemSourced({ ...section, data: [...section.data, { q: 'Old?', a: 'Old.' }] }), false);
check('an empty list keeps the part line', everyFaqItemSourced({ ...section, data: [] }), false);

// The terms pass keeps the item's own fields (the website lost them once: fix #856).
const terms = cut('      case "faq": return Array.isArray(d)', '\n');
check('the terms pass keeps source_url and spells advice', terms.includes('...it,') && terms.includes('advice: visit(it.advice)'), true);

if (failures.length) {
  console.log(`\n${failures.length} case(s) failed.`);
  process.exit(1);
}
console.log('\nAll FAQ line cases passed.');
