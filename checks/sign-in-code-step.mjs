// Check of CODE STEP KEPT in index.html: the sign-in's code step survives a reload (Chris, decision card
// "Sign-in fixes", 2026-12-26). The rules are stated beside the code; the website keeps the same ones in
// src/lib/sign-in-code-step.ts.
// Run from the repository folder:  node checks/sign-in-code-step.mjs
// Exit code 0 = every case passed. It reads index.html and changes nothing. ASCII output.
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function cut(from, to) {
  const start = html.indexOf(from);
  const end = html.indexOf(to, start);
  if (start === -1 || end === -1) throw new Error(`index.html: cannot find "${start === -1 ? from : to}"`);
  return html.slice(start, end);
}
const block = cut('    /* ---------------- CODE STEP KEPT', '    /* ---------------- END OF CODE STEP KEPT');
const { parseCodeStep, resendWaitSeconds, CODE_LIFETIME_MS } = new Function(`${block}\nreturn { parseCodeStep, resendWaitSeconds, CODE_LIFETIME_MS };`)();
const screen = cut('    function SignInScreen({ opensOnNew }) {', '    // Delete my account, the confirm sheet');

const failures = [];
let checked = 0;
function expect(name, ok) {
  checked += 1;
  if (!ok) failures.push(name);
}
const NOW = 1_800_000_000_000;
const STEP = { email: 'reader@example.com', firstName: '', newsletter: false, sentAt: NOW - 1000, onScreen: true };
const kept = (changes = {}) => JSON.stringify({ ...STEP, ...changes });
expect('a reload finds the step as it was sent', JSON.stringify(parseCodeStep(kept(), NOW)) === kept());
expect('used to the last moment of the hour, not after', parseCodeStep(kept({ sentAt: NOW - CODE_LIFETIME_MS + 1 }), NOW) !== null && parseCodeStep(kept({ sentAt: NOW - CODE_LIFETIME_MS }), NOW) === null);
expect('the hour is the one the screen states', CODE_LIFETIME_MS === 3_600_000 && html.includes('The code works for one hour.'));
expect('a time in the future is refused', parseCodeStep(kept({ sentAt: NOW + 1 }), NOW) === null);
for (const broken of [null, '', 'x', 'null', '[]', '{}', kept({ email: '' }), kept({ newsletter: 'yes' }), kept({ sentAt: 'now' }), kept({ firstName: null })]) {
  expect(`${JSON.stringify(broken)} is not a step`, parseCodeStep(broken, NOW) === null);
}
expect('nothing beyond the known values is handed back', !('code' in parseCodeStep(kept({ code: '123456' }), NOW)));
expect('the wait is a minute, never more', resendWaitSeconds(NOW, NOW) === 60 && resendWaitSeconds(NOW - 59_001, NOW) === 1 && resendWaitSeconds(NOW - 60_000, NOW) === 0 && resendWaitSeconds(NOW + 999_999, NOW) === 60);
expect('the tab keeps it, not the browser', block.includes('sessionStorage.setItem(CODE_STEP_KEY') && !/localStorage\.(set|get)Item/.test(block));
expect('the code is not in what is kept', screen.includes('keepCodeStep({ email, firstName: "", newsletter, sentAt: now, onScreen: true });'));
expect('any sign-in forgets it', /function applySession\(session\) \{[^\n]*\n[^\n]*signed-out[^\n]*\n\s+forgetCodeStep\(\);/.test(html));
expect('"Use a different address" forgets it', screen.includes('onClick={() => { forgetCodeStep(); setStep("email");'));
expect('a paste is cleaned before it is counted', !/id="acct-code"[^>]*maxLength/.test(screen) && screen.includes('.replace(/\\D/g, "").slice(0, CODE_MAX_DIGITS)'));

if (failures.length > 0) {
  console.error(`[CODE STEP] ${failures.length} of ${checked} checks failed:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log(`[CODE STEP] ${checked} checks passed.`);
