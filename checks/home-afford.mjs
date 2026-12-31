// Check of HOME AFFORDABILITY SCREEN in index.html: the app's copy of the website's home affordability math, the
// parity rule that guards it, the words the screen must carry, and the one request it may make.
//
// WHY it exists (Chief, decision card "App tool", 2026-12-12: "App screen, site data"): the app does the arithmetic
// on the phone with the website's figures, so the copy must never show a family a price the website would not, and
// the numbers a reader types must never leave the phone. The screen says so only through the privacy line and its
// link (Chris, card "Privacy", 2026-12-22: "Minimum rule (Recommended)"; until then Chief's sentence of 2026-12-12,
// "The numbers you type stay in your browser. We do not send or keep them."). This check runs the app's own code,
// cut from index.html:
//   1. the parity rule on a real kit (checks/home-afford-kit-fort-hood.json: the website's GET
//      /home-affordability/data/fort-hood answer, made on 2026-12-12 by a local server with no rates stored, so its
//      examples use the website's 6.5% stand-in rate): every example must pass, and an example altered by more
//      than a dollar, or a kit with no example, must fail;
//   2. the kit reader: a kit of another format, or missing a part, is refused whole;
//   3. the sentences the screen must carry (privacy, estimate, the four warnings, the website link);
//   4. the section's requests: one fetch, a GET of the kit by slug with no body and no cookie; no storage, no
//      analytics event, no log line naming a typed figure;
//   5. the audit #134 copies (cgramlich/milspo-living-audit#134, released on the website 2026-12-12): a typed
//      conventional PMI rate as two tiers (none from 20% down), the fee shown with two decimals, the input checks
//      and their sanity limits, and FHA at $0 down;
//   6. the folds (Chief, card "Design", 2026-12-12: "Fold calculator text"): no warning, field message, result,
//      estimate line or privacy line inside a <details> or an AffordMoreInfo.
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
  cut('    // ---- HOME AFFORDABILITY: reading a typed figure', '    /** A share as a percent with one decimal'),
].join('\n');

let answerNext = { status: 200, body: KIT };
const asked = [];
const fakeFetch = async (url, options) => {
  asked.push({ url, options });
  const { status, body } = answerNext;
  return { status, ok: status >= 200 && status < 300, json: async () => JSON.parse(JSON.stringify(body)) };
};
const app = new Function('fetch', 'useState', 'useEffect', 'useCallback',
  `${CODE}\nreturn { affordPaymentFactor, affordFeeShareFor, affordMiPercentFor, affordMonthlyFor, affordMaxPriceFor, affordMortgageInsuranceMissing, affordConventionalMiTiers, homeAffordParity, readHomeAffordKit, fetchHomeAffordKit, HOME_AFFORD_PARITY_DOLLARS, HOME_AFFORD_FORMAT, AFFORD_FIELD_LIMITS, affordReadField, affordFieldMessage, affordNum, affordFeePercentOf };`,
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
// The privacy line is the website's (PRIVACY_LINE in its src/lib/site.ts), drawn by the app's one PrivacyLine (PRIVACY
// LINE in index.html) with its link to the privacy policy, a 44 px target; the old sentence is in no word the screen shows.
check('the privacy line, word for word, with its link', html.includes('line: "We never sell your information.",') && html.includes('link: "Privacy policy",')
  && /function PrivacyLine\(\{ line = PRIVACY_LINE\.line \}\) \{[\s\S]*?<a href=\{PRIVACY_URL\} target="_blank" rel="noopener noreferrer">\{PRIVACY_LINE\.link\}<\/a>/.test(html)
  && html.includes('const PRIVACY_URL = "https://milspoliving.com/privacy";') && /\.privacy-line a\{[^}]*min-height:44px/.test(html));
check('the old privacy sentence is gone from what the screen shows', !/stay in your browser|We do not send or keep them/.test(SECTION.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')));
check('the estimate sentence', has('"An estimate from the numbers you typed, not a loan offer or approval."'));
check('the property tax warning', has('"Property tax is not included. Your top price and monthly payment are too high without it."'));
check('the insurance warning', has('"Home insurance is not included. Your top price and monthly payment are too high without it."'));
check('the mortgage insurance warning', has('"Mortgage insurance is not included. With less than " + Math.round(share * 100) + "% down a lender may require it, so your top price may be too high without it."'));
check('the base pay warning', has('"Base pay is not counted yet. Pick your years of service."'));
check('"Open the full tool on the website" is a link', has('fullTool: "Open the full tool on the website"') && /<a [^>]*data-afford-website-link>\{HOME_AFFORD_TEXT\.fullTool\}<\/a>/.test(SECTION));
check('the privacy line and the estimate sentence are drawn', has('<div data-afford-privacy><PrivacyLine /></div>') && has('{HOME_AFFORD_TEXT.estimate}'));
check('the warnings are drawn beside the result', has('<AffordMissingCosts tax={taxMissing} insurance={insuranceMissing} mortgageInsurance={miMissing} basePay={basePayMissing}'));
// The comments state the rule itself ("never 'match'"), so they are left out of the wording test. "Refer" is allowed
// since Chief's card "Referral" (2026-12-19), as on the website.
const SHOWN = SECTION.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
check('no wording the site forbids in what the screen shows', !/\bmatch(es|ed)?\b|no account needed/i.test(SHOWN));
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
// 5. The audit #134 copies.
// ---------------------------------------------------------------------------------------------------------------
// 5a. A typed conventional PMI rate is two tiers: none from 20% down, the typed rate below.
const tiers = app.affordConventionalMiTiers(0.5, 0.2);
check('PMI tiers: none from 20% down, the typed rate below', tiers.length === 2 && tiers[0].minDownShare === 0.2 && tiers[0].annualPercent === 0 && tiers[1].minDownShare === 0 && tiers[1].annualPercent === 0.5, JSON.stringify(tiers));
check('PMI tiers: no quote, no tiers', app.affordConventionalMiTiers(0, 0.2).length === 0 && app.affordConventionalMiTiers(NaN, 0.2).length === 0);
const conv = clone(KIT.examples.find((e) => e.inputs.loanType === 'conventional').inputs);
const convTiered = (down) => ({ ...conv, downPayment: down, mortgageInsurancePercent: 0, miTiers: app.affordConventionalMiTiers(0.5, 0.2) });
const bigDown = convTiered(150000);
const bigMax = app.affordMaxPriceFor(bigDown, 0.45, null);
const bigMonth = app.affordMonthlyFor(bigMax, bigDown);
check('PMI with 20% or more down: none charged at the top price', bigMax > 0 && 150000 / bigMax >= 0.2 && bigMonth.mortgageInsurance === 0, `${bigMax} ${bigMonth.mortgageInsurance}`);
const bigFlat = app.affordMaxPriceFor({ ...bigDown, mortgageInsurancePercent: 0.5, miTiers: [] }, 0.45, null);
check('PMI with 20% or more down: the top price is higher than when a flat rate was charged', bigMax > bigFlat + 1, `${bigMax} vs ${bigFlat}`);
const smallDown = convTiered(30000);
const smallMax = app.affordMaxPriceFor(smallDown, 0.45, null);
check('PMI under 20% down: the typed rate is charged as before (the kit example\'s answer)', Math.abs(smallMax - app.affordMaxPriceFor(conv, 0.45, null)) < 1e-6 && app.affordMonthlyFor(smallMax, smallDown).mortgageInsurance > 0, String(smallMax));
// A down payment whose limit falls in the jump at 20%: the answer is the edge price (TIER EDGES), never $0.
let edgeFound = true;
for (const down of [60000, 70000, 75000, 80000, 90000]) {
  const inputs = convTiered(down);
  const max = app.affordMaxPriceFor(inputs, 0.45, null);
  if (!(max > down)) edgeFound = false;
}
check('PMI tiers: every down payment near the 20% edge gives a price (tier edges tried)', edgeFound);

// 5b. The fee as the VA's table prints it.
check('fee shown with two decimals: 2.15%, 3.3%, 1.25%, 1.75%',
  app.affordFeePercentOf(0.0215) === '2.15%' && app.affordFeePercentOf(0.033) === '3.3%' && app.affordFeePercentOf(0.0125) === '1.25%' && app.affordFeePercentOf(0.0175) === '1.75%',
  [0.0215, 0.033, 0.0125, 0.0175].map(app.affordFeePercentOf).join(' '));

// 5c. The input checks: typing is never blocked; a bad figure gets a message and counts as 0.
const L = app.AFFORD_FIELD_LIMITS;
check('"25,00" is asked about, never read as 2,500 (audit #161)', app.affordReadField('25,00', L.monthly).problem === 'not-a-number' && app.affordReadField('6,25', L.rate).problem === 'not-a-number' && app.affordReadField('1,250.50', L.monthly).value === 1250.5);
check('a typed "abc" is not a number, counts as 0, with its message', app.affordReadField('abc', L.monthly).problem === 'not-a-number' && app.affordNum('abc') === 0 && app.affordFieldMessage('abc', L.monthly) === 'Type a number, digits only. This figure is not counted.');
check('a typed -5000 is below 0, counts as 0, with its message', app.affordReadField('-5000', L.downPayment).problem === 'negative' && app.affordNum('-5000', L.downPayment) === 0 && app.affordFieldMessage('-5000', L.downPayment) === 'Type 0 or more. This figure is not counted.');
check('a $10M down payment is over the limit, with its message', app.affordReadField('10000000', L.downPayment).problem === 'too-high' && app.affordFieldMessage('10,000,000', L.downPayment) === 'Check this figure: the tool takes up to $5,000,000 here. This figure is not counted.');
check('a 55% rate and a 150% tax are over their limits', app.affordReadField('55', L.rate).problem === 'too-high' && app.affordFieldMessage('150', L.pricePercent) === 'Check this figure: the tool takes up to 10% here. This figure is not counted.');
check('"$1,500" reads as 1500; empty is 0 with no message', app.affordNum('$1,500') === 1500 && app.affordReadField('', L.monthly).problem === null && app.affordFieldMessage('', L.monthly) === null);
check('every field that takes a typed figure names its limit', ['L.downPayment', 'L.pricePercent', 'L.homeMonthly', 'L.mortgageInsurance', 'L.rate'].every((name) => SECTION.includes('limit={AFFORD_FIELD_LIMITS.' + name.slice(2) + '}')));
check('a typed rate with a problem falls back to the day\'s average', SECTION.includes('const typedRate = ownRate.trim() && typedRateReading.problem === null ? typedRateReading.value : null;'));
check('a field\'s message is drawn under it and named by the input (aria-describedby)', SECTION.includes('<AffordFieldProblem id={id} text={value} limit={fieldLimit} />') && SECTION.includes('aria-describedby={problem ? id + "-problem" : undefined}'));
check('the left-out warning counts only fields the reader can see (Vercel review on #92)', SECTION.includes('coKind === "military" ? [coBah.text, coPay.text, coBas.text, coDebts] : [coGross, coDebts]') && SECTION.includes('...(quoteMonthly > 0 ? [] : [[insurancePct.text') && SECTION.includes('...(loanType === "conventional" ? [[pmiPercent'));
check('the CFPB and HUD sentences print from the kit when it carries them (website #547)', SECTION.includes('words={kit.words.conventionalMiNotRequired}') && SECTION.includes('words={kit.words.fhaMinDown}'));
check('"A figure you typed is not counted" beside the result', SECTION.includes('"A figure you typed is not counted. The message under it says why."') && SECTION.includes('leftOut={figureLeftOut}'));
check('no input blocks typing (no maxLength or pattern)', !/maxLength=|pattern=/.test(SECTION));

// 5d. FHA at $0 down and the result lines.
check('FHA at $0 down: the website\'s line, and the 3.5% from the kit\'s rule with its source', SECTION.includes('fhaNoDown: "Type your down payment in step 4 to see an FHA top price."') && SECTION.includes('<AffordSourceLink source={rules.fhaMinDown.source} />'));
check('the cap line is not said at $0 down', SECTION.includes('{cappedByDown && downAmount > 0 ?'));
check('the PMI $0 lines (step 3 and result)', SECTION.includes('"Mortgage insurance: $0 at " + affordDollars(price) + ". Your down payment is "') && SECTION.includes('"No mortgage insurance at " + affordDollars(price) + ": "'));
check('the VA fee and FHA upfront premium lines with their dollars', SECTION.includes('VA funding fee ({affordFeePercentOf(month.fundingFeeShare)})') && SECTION.includes('FHA upfront premium ({affordFeePercentOf(rules.fhaMortgageInsurance.value.upfrontShare)})') && SECTION.includes('{affordDollars(month.fundingFee)}'));
// 5e. Abroad: no top price (the kit has no examples there, and the screen draws only the notes).
const overseasBranch = SECTION.slice(SECTION.indexOf('} else if (kit.base.overseas) {'), SECTION.indexOf('body = <HomeAffordTool'));
check('a base abroad draws the notes and no top price', overseasBranch.includes('overseasOha') && !overseasBranch.includes('HomeAffordTool') && !overseasBranch.includes('data-afford-max'));

// ---------------------------------------------------------------------------------------------------------------
// 6. The folds: what may never be folded.
// ---------------------------------------------------------------------------------------------------------------
const NEVER_FOLDED = ['AffordMissingCosts', 'data-afford-missing', 'data-afford-mi-missing', 'miMissingShort', 'data-afford-pay-missing', 'AffordFieldProblem',
  'data-afford-field-problem', '<PrivacyLine', 'data-afford-privacy', 'HOME_AFFORD_TEXT.estimate', 'data-afford-estimate-line', 'data-afford-max',
  'data-afford-over', 'data-afford-fha-no-down', 'data-afford-mi-dropped', 'overseasOha', 'overseasHome', 'data-afford-website-link', 'AffordWebsiteLink', 'role="alert"'];
/** Every folded stretch of JSX: each <details>...</details> and <AffordMoreInfo ...>...</AffordMoreInfo>, nested ones included. */
function folds(source) {
  const found = [];
  for (const [open, close] of [['<details', '</details>'], ['<AffordMoreInfo', '</AffordMoreInfo>']]) {
    let at = source.indexOf(open);
    while (at !== -1) {
      const end = source.indexOf(close, at);
      if (end === -1) break;
      found.push(source.slice(at, end + close.length));
      at = source.indexOf(open, at + open.length);
    }
  }
  return found;
}
const foldedMarkers = (source) => folds(source).flatMap((fold) => NEVER_FOLDED.filter((marker) => fold.includes(marker)));
const screenJsx = SECTION.slice(SECTION.indexOf('function AffordMoreInfo'));
const caught = foldedMarkers(screenJsx.replace(/function AffordMoreInfo[\s\S]*?\n    }\n/, ''));
check('no warning, field message, result, estimate line, privacy line or website link inside a fold', caught.length === 0, caught.join(', '));
const plantedFold = screenJsx.replace('<AffordMoreInfo about="BAH">', '<AffordMoreInfo about="BAH"><div data-afford-privacy><PrivacyLine /></div>');
check('the fold test catches a privacy line folded on purpose', foldedMarkers(plantedFold).includes('<PrivacyLine'));
const moreInfoUses = (SECTION.match(/<AffordMoreInfo about=/g) || []).length;
check('the fine print folds in "How this is figured" (at least 8 places in the source)', moreInfoUses >= 8, String(moreInfoUses));
check('the fold is the browser\'s <details>, labelled "How this is figured", naming its input for a screen reader',
  /<details className="afford-more" data-afford-more-info>/.test(SECTION) && SECTION.includes('more: "How this is figured"') && SECTION.includes('<span className="afford-sr">: {about}</span>'));
check('the fold\'s summary is 44 px tall and shows a focus ring', /\.afford-more summary\{[^}]*min-height:44px/.test(html) && /\.afford-more summary:focus-visible\{[^}]*outline:2px solid/.test(html));

// ---------------------------------------------------------------------------------------------------------------
// 7. With the website's folder: its own math beside the copy, on many inputs.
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
    // Audit #134, item 5: a conventional case half the time carries a typed PMI rate as the website's tiers.
    if (inputs.loanType === 'conventional' && random() < 0.5 && typeof math.conventionalMiTiers === 'function') {
      const typed = pick([0.3, 0.5, 0.85, 1.2]);
      inputs.mortgageInsurancePercent = 0;
      inputs.miTiers = math.conventionalMiTiers(typed, 0.2);
      const mine = app.affordConventionalMiTiers(typed, 0.2);
      if (JSON.stringify(mine) !== JSON.stringify(inputs.miTiers)) differ.push(`${i}: tiers differ`);
    }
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
  // The audit #134 copies beside the website's own.
  check("the website's conventionalMiTiers beside the copy", typeof math.conventionalMiTiers === 'function'
    && [0, 0.5, 1.25, -1].every((typed) => JSON.stringify(math.conventionalMiTiers(typed, 0.2)) === JSON.stringify(app.affordConventionalMiTiers(typed, 0.2))));
  check("the website's feePercentOf beside the copy", typeof math.feePercentOf === 'function'
    && [0.0215, 0.033, 0.0125, 0.0175, 0.05, 0, 0.036].every((share) => math.feePercentOf(share) === app.affordFeePercentOf(share)));
  const inputsLib = await import(pathToFileURL(path.resolve(site, 'src/lib/home-afford-inputs.ts')).href);
  const limitNames = Object.keys(app.AFFORD_FIELD_LIMITS);
  check(`the field limits are the website's (${limitNames.join(', ')})`, limitNames.every((name) => JSON.stringify(inputsLib.FIELD_LIMITS[name]) === JSON.stringify(app.AFFORD_FIELD_LIMITS[name])),
    limitNames.filter((name) => JSON.stringify(inputsLib.FIELD_LIMITS[name]) !== JSON.stringify(app.AFFORD_FIELD_LIMITS[name])).join(', '));
  const typedTexts = ['', ' ', 'abc', '-5000', '-0', '0', '12', '1,500', '$1,500.25', '50000', '50001', '5000001', '10', '10.01', '25', '25.5', '5', '5.1', '1e3', '0x10', '12abc', '%7', 'Infinity', '25,00', '450,50', '6,25', '1,,500', '1 500', '1.500', '6.125%', '$ 1,500', '.55', '0,0', '$', '.', ','];
  let inputsDiffer = [];
  for (const name of limitNames) {
    for (const text of typedTexts) {
      const theirs = [JSON.stringify(inputsLib.readField(text, inputsLib.FIELD_LIMITS[name])), inputsLib.fieldMessage(text, inputsLib.FIELD_LIMITS[name])];
      const mine = [JSON.stringify(app.affordReadField(text, app.AFFORD_FIELD_LIMITS[name])), app.affordFieldMessage(text, app.AFFORD_FIELD_LIMITS[name])];
      if (theirs[0] !== mine[0] || theirs[1] !== mine[1]) inputsDiffer.push(`${name} "${text}"`);
    }
  }
  check(`the website's readField and fieldMessage beside the copy, ${limitNames.length * typedTexts.length} cases`, inputsDiffer.length === 0, inputsDiffer.slice(0, 5).join('; '));
} else {
  console.log('note no website folder given: the website comparisons (section 7) are skipped');
}

console.log(failures.length ? `\n${failures.length} FAILED` : '\nall passed');
process.exit(failures.length ? 1 : 0);
