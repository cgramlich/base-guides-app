// Check of HOME AFFORDABILITY SCREEN in index.html: the app's copy of the website's home affordability math, the
// parity rule that guards it, the words the screen must carry, and the one request it may make.
//
// WHY it exists (Chief, decision card "App tool", 2026-12-12: "App screen, site data"): the app does the arithmetic
// on the phone with the website's figures, so the copy must never show a family a price the website would not, and
// the numbers a reader types must never leave the phone ("The numbers you type stay in your browser. We do not send
// or keep them.", approved word for word). This check runs the app's own code, cut from index.html:
//   1. the parity rule on a real kit (checks/home-afford-kit-fort-hood.json: the website's GET
//      /home-affordability/data/fort-hood answer, made on 2026-12-12 by a local server with no rates stored, so its
//      examples use the website's 6.5% stand-in rate): every example must pass, and an example altered by more
//      than a dollar, or a kit with no example, must fail;
//   2. the kit reader: a kit of another format, or missing a part, is refused whole;
//   3. the sentences the screen must carry (privacy, estimate, the four warnings, the website link);
//   4. the section's requests: one fetch, a GET of the kit by slug with no body and no cookie; no storage, no
//      analytics event, no log line naming a typed figure.
// With the website repository's folder as the last argument it also runs the website's own
// src/lib/home-afford-math.ts on many inputs beside the app's copy (needs Node 22.6 or later):
//   node --experimental-strip-types --disable-warning=ExperimentalWarning checks/home-afford.mjs <website>
// Without it:  node checks/home-afford.mjs      (exit code 0 = every case passed)
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const kitPath = new URL('./home-afford-kit-fort-hood.json', import.meta.url);
const KIT = JSON.parse(readFileSync(kitPath, 'utf8'));
const site = process.argv[2] || null;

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
const SECTION = cut('    /* ---------------- HOME AFFORDABILITY SCREEN', '    /* ---------------- YOUR SAVED PLANS');
const CODE = [
  config('WEBSITE_URL'), config('HOME_AFFORD_URL'), config('HOME_AFFORD_FORMAT'),
  cut('    const AFFORD_LOG = "[AFFORD]";', '    /** The screen\'s kit:'),
].join('\n');

let answerNext = { status: 200, body: KIT };
const asked = [];
const fakeFetch = async (url, options) => {
  asked.push({ url, options });
  const { status, body } = answerNext;
  return { status, ok: status >= 200 && status < 300, json: async () => JSON.parse(JSON.stringify(body)) };
};
const app = new Function('fetch', 'useState', 'useEffect', 'useCallback',
  `${CODE}\nreturn { affordPaymentFactor, affordFeeShareFor, affordMiPercentFor, affordMonthlyFor, affordMaxPriceFor, affordMortgageInsuranceMissing, homeAffordParity, readHomeAffordKit, fetchHomeAffordKit, HOME_AFFORD_PARITY_DOLLARS, HOME_AFFORD_FORMAT };`,
)(fakeFetch, null, null, null);

const failures = [];
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: ${detail}`}`);
  if (!ok) failures.push(name);
}
const clone = (v) => JSON.parse(JSON.stringify(v));

// ---------------------------------------------------------------------------------------------------------------
// 1. The parity rule on the real kit.
// ---------------------------------------------------------------------------------------------------------------
check('the kit holds examples to prove the copy with', Array.isArray(KIT.examples) && KIT.examples.length >= 3, String(KIT.examples && KIT.examples.length));
for (const example of KIT.examples) {
  const maxPrice = app.affordMaxPriceFor(example.inputs, example.maxDebtToIncome, example.maxHousingToIncome);
  const payment = app.affordMonthlyFor(maxPrice, example.inputs).housingPayment;
  check(`example "${example.name}": top price within $1 of the website's`, Math.abs(maxPrice - example.maxPrice) <= 1, `${maxPrice} vs ${example.maxPrice}`);
  check(`example "${example.name}": payment within $1 of the website's`, Math.abs(payment - example.payment) <= 1, `${payment} vs ${example.payment}`);
}
const parity = app.homeAffordParity(KIT.examples);
check('homeAffordParity holds on the real kit', parity.holds && parity.failed.length === 0, parity.failed.join('; '));
check('the parity margin is one dollar', app.HOME_AFFORD_PARITY_DOLLARS === 1, String(app.HOME_AFFORD_PARITY_DOLLARS));

const alteredPrice = clone(KIT.examples);
alteredPrice[0].maxPrice += 5;
const p1 = app.homeAffordParity(alteredPrice);
check('a top price altered by $5 fails parity, and names its example', !p1.holds && p1.failed.length === 1 && p1.failed[0] === KIT.examples[0].name, JSON.stringify(p1));
const alteredPayment = clone(KIT.examples);
alteredPayment[2].payment -= 1.5;
check('a payment altered by $1.50 fails parity', !app.homeAffordParity(alteredPayment).holds);
const alteredInputs = clone(KIT.examples);
alteredInputs[1].inputs.ratePercent += 0.25; // the website answered for 6.5%; a copy that read another rate must fail
check('an example whose inputs no longer give its answer fails parity', !app.homeAffordParity(alteredInputs).holds);
const withinDollar = clone(KIT.examples);
withinDollar[0].maxPrice += 0.6;
check('a difference under $1 (rounding) still passes', app.homeAffordParity(withinDollar).holds);
check('a kit with no example fails parity (it proves nothing)', !app.homeAffordParity([]).holds && !app.homeAffordParity(undefined).holds);
const brokenExample = clone(KIT.examples);
delete brokenExample[0].inputs.fundingFeeTiers;
check('a broken example is a failure, not a crash', !app.homeAffordParity(brokenExample).holds);

// The FHA tier edge (the website's TIER EDGES block): with 10% down the 10% premium tier and the 5% tier have the same
// rate, but a VA fee edge must land on the edge price rather than $0. VA, 5% down exactly at the limit.
const edgeInputs = { ...clone(KIT.examples[0].inputs), downPayment: 15000 };
const edgeMax = app.affordMaxPriceFor(edgeInputs, 0.41, null);
check('VA with money down: a price is found (tier edges tried)', edgeMax > 15000, String(edgeMax));
check('mortgage insurance warning: under 20% of the top price, though 20% of the tried price',
  app.affordMortgageInsuranceMissing(50000, [300000, 240000], 0, 0.2) === true);
check('mortgage insurance warning: off when a rate is typed', app.affordMortgageInsuranceMissing(10000, [300000], 0.5, 0.2) === false);
check('mortgage insurance warning: off at 20% down of every price', app.affordMortgageInsuranceMissing(60000, [300000, 250000], 0, 0.2) === false);

// ---------------------------------------------------------------------------------------------------------------
// 2. The kit reader and the one request.
// ---------------------------------------------------------------------------------------------------------------
check('the app reads format 1', app.HOME_AFFORD_FORMAT === 1);
check('the real kit is read whole', app.readHomeAffordKit(clone(KIT)).kit !== null);
const format2 = clone(KIT); format2.format = 2;
check('a kit of format 2 is refused as a format problem', app.readHomeAffordKit(format2).problem === 'format');
const noRules = clone(KIT); delete noRules.rules.dti.fha;
check('a kit missing a rule is refused whole', app.readHomeAffordKit(noRules).problem === 'shape');
const offSite = clone(KIT); offSite.websiteUrl = 'https://example.com/x';
check('a kit whose website link is not a website path is refused', app.readHomeAffordKit(offSite).problem === 'shape');

asked.length = 0;
const got = await app.fetchHomeAffordKit('fort-hood');
check('the kit is asked for by slug at the website route', asked.length === 1 && asked[0].url === 'https://milspoliving.com/home-affordability/data/fort-hood', asked.map((a) => a.url).join(','));
const opts = asked[0] ? asked[0].options : {};
check('the request is a GET with no body and no cookie', !('method' in opts) && !('body' in opts) && opts.credentials === 'omit' && opts.cache === 'no-store', JSON.stringify(opts));
check('a good answer comes back as ok', got.status === 'ok' && got.answer.format === 1);
answerNext = { status: 404, body: {} };
check('a 404 means no figures for this base', (await app.fetchHomeAffordKit('ramstein-air-base')).status === 'none');
answerNext = { status: 500, body: {} };
check('another failure throws (the screen says the figures could not load)', await app.fetchHomeAffordKit('fort-hood').then(() => false, () => true));

// ---------------------------------------------------------------------------------------------------------------
// 3. The sentences the screen carries.
// ---------------------------------------------------------------------------------------------------------------
const has = (text) => SECTION.includes(text);
check('the privacy sentence, word for word', has('"The numbers you type stay in your browser. We do not send or keep them."'));
check('the estimate sentence', has('"An estimate from the numbers you typed, not a loan offer or approval."'));
check('the property tax warning', has('"Property tax is not included. Your top price and monthly payment are too high without it."'));
check('the insurance warning', has('"Home insurance is not included. Your top price and monthly payment are too high without it."'));
check('the mortgage insurance warning', has('"Mortgage insurance is not included. With less than " + Math.round(share * 100) + "% down a lender may require it, so your top price may be too high without it."'));
check('the base pay warning', has('"Base pay is not counted yet. Pick your years of service."'));
check('"Open the full tool on the website" is a link', has('fullTool: "Open the full tool on the website"') && /<a [^>]*data-afford-website-link>\{HOME_AFFORD_TEXT\.fullTool\}<\/a>/.test(SECTION));
check('the privacy and estimate sentences are drawn', has('data-afford-privacy>{HOME_AFFORD_TEXT.privacy}') && has('{HOME_AFFORD_TEXT.estimate}'));
check('the warnings are drawn beside the result', has('<AffordMissingCosts tax={taxMissing} insurance={insuranceMissing} mortgageInsurance={miMissing} basePay={basePayMissing}'));
// The comments state the rule itself ("never 'match' or 'refer'"), so they are left out of the wording test.
const SHOWN = SECTION.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
check('no wording the site forbids in what the screen shows', !/\bmatch(es|ed)?\b|\brefer(s|red)?\b|no account needed/i.test(SHOWN));
check('the guide opens the screen (no link out to the website tool)', html.includes('onClick={() => onOpenAfford(slug, baseName)} data-home-afford-link'));

// ---------------------------------------------------------------------------------------------------------------
// 4. What leaves the phone: only the GET of the kit.
// ---------------------------------------------------------------------------------------------------------------
const fetches = SECTION.match(/\bfetch\s*\(/g) || [];
check('the section makes exactly one fetch', fetches.length === 1, String(fetches.length));
check('that fetch is the kit by slug', /\bfetch\(HOME_AFFORD_URL \+ encodeURIComponent\(slug\), \{ cache: "no-store", credentials: "omit", signal: [^}]*\}\)/.test(SECTION));
for (const forbidden of ['XMLHttpRequest', 'sendBeacon', 'trackEvent(', 'LS.set(', 'localStorage', 'sessionStorage', 'indexedDB', 'supabase', 'WebSocket']) {
  check(`no ${forbidden} in the section`, !SECTION.includes(forbidden));
}
const logLines = SECTION.split('\n').filter((line) => /console\.(log|warn|error|info)\(/.test(line));
const typedNames = /\b(income|borrowerIncome|coIncome|debtTotal|debts|downPayment|ownRate|coGross|coDebts|otherIncome|insuranceQuote|hoa|pmiPercent|maxPrice|price|month|bah|pay|bas|tax|insurancePct|gradeIndex|dependents|payGrade)\b/;
check('the section logs something (the [AFFORD] tag)', logLines.length >= 3 && logLines.every((line) => line.includes('AFFORD_LOG')), String(logLines.length));
check('no log line names a typed figure or the grade', logLines.every((line) => !typedNames.test(line.replace(/"[^"]*"/g, ''))), logLines.filter((line) => typedNames.test(line.replace(/"[^"]*"/g, ''))).join('\n'));

// ---------------------------------------------------------------------------------------------------------------
// 5. With the website's folder: its own math beside the copy, on many inputs.
// ---------------------------------------------------------------------------------------------------------------
if (site) {
  const math = await import(pathToFileURL(path.resolve(site, 'src/lib/home-afford-math.ts')).href);
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const pick = (list) => list[Math.floor(random() * list.length)];
  const base = KIT.examples;
  let compared = 0;
  let differ = [];
  for (let i = 0; i < 3000; i += 1) {
    const example = pick(base);
    const inputs = {
      ...clone(example.inputs),
      monthlyIncome: Math.round(random() * 20000),
      monthlyDebts: Math.round(random() * 3000),
      downPayment: pick([0, 5000, 15000, 30000, Math.round(random() * 150000)]),
      ratePercent: pick([0, 5.5, 6.5, 7.25, Math.round(random() * 900) / 100]),
      propertyTaxPercent: pick([0, 0.5, 1.491, 2.2]),
      insurancePercent: pick([0, 0.945, 1.3]),
      insuranceMonthly: pick([0, 0, 150]),
      hoaMonthly: pick([0, 25, 300]),
      financeFundingFee: random() < 0.7,
      termYears: pick([30, 15]),
    };
    const dti = pick([0.36, 0.41, 0.43, 0.45, 0.5]);
    const housing = example.inputs.loanType === 'fha' ? pick([0.31, 0.37, 0.4]) : null;
    const theirs = math.maxPriceFor(inputs, dti, housing);
    const mine = app.affordMaxPriceFor(inputs, dti, housing);
    const theirMonth = math.monthlyFor(theirs, inputs);
    const myMonth = app.affordMonthlyFor(theirs, inputs);
    compared += 1;
    if (Math.abs(theirs - mine) > 1e-6 || Math.abs(theirMonth.housingPayment - myMonth.housingPayment) > 1e-6) differ.push(`${i}: ${theirs} vs ${mine}`);
  }
  check(`the website's maxPriceFor and monthlyFor beside the copy, ${compared} inputs: the same answers`, differ.length === 0, differ.slice(0, 3).join('; '));
  if (typeof math.mortgageInsuranceMissing === 'function') {
    const cases = [[50000, [300000, 240000], 0, 0.2], [10000, [300000], 0.5, 0.2], [60000, [300000, 250000], 0, 0.2], [0, [0], 0, 0.2]];
    check("the website's mortgageInsuranceMissing beside the copy", cases.every((c) => math.mortgageInsuranceMissing(...c) === app.affordMortgageInsuranceMissing(...c)));
  } else {
    console.log('note the website checkout has no mortgageInsuranceMissing (a branch before its PR #534); that comparison is skipped');
  }
} else {
  console.log('note no website folder given: the website math comparison (section 5) is skipped');
}

console.log(failures.length ? `\n${failures.length} FAILED` : '\nall passed');
process.exit(failures.length ? 1 : 0);
