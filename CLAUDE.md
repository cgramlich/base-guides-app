# CLAUDE.md - Base Guides Frontend

Auto-read by Claude Code at session start. Keep it current.

**Doc currency (see starter spec §5):** keep this file + the architecture doc in step
with the code in the SAME session you change code. Don't hardcode the version here
(point to `APP_VERSION` + `/health`); update the doc body when the architecture changes;
write a DATED entry in the app's Log folder for EVERY work session:
`C:\Users\cjgra\Dropbox\My AI\CG Apps\Base Guides\Base Guides Log\`.
Rule: `CG Apps\Forever Apps\forever-apps-starter-spec.md` section 5.

## Audit queue (at session start)
Chris's independent auditors file findings in `cgramlich/milspo-living-audit` (audit issue #4, 2026-11-29):

> At session start, check open issues in cgramlich/milspo-living-audit relevant to this product. Follow the [developer handoff](https://github.com/cgramlich/milspo-living-audit/blob/main/CLAUDE.md). Acknowledge pickup on the issue, link implementation and actual deployment evidence, and leave closure to the independent auditors.

Working agreement with the auditor (Chief, 2026-11-29: "using github repos to communicate audit findings,
remediations and other changes and leaving major decisions and impasses to me"; posted on
[audit issue #4](https://github.com/cgramlich/milspo-living-audit/issues/4#issuecomment-7264549831)):
- Routine work stays in GitHub. A finding or a failed retest is an audit issue, signalled by a comment on
  the inbox PR https://github.com/cgramlich/milspoliving/pull/248 or a line starting with `/dev-session` on
  the issue. Acknowledge it on that issue, post the PR link and the deployment evidence there, then hand it
  back for retest. Only the auditor closes.
- A change that touches an open finding gets a note on that finding's issue.
- Chief gets one decision card (options, a recommendation, the cost of waiting), and only for:
  - a major decision: going live, new access, spending, privacy or public wording, deleting data, a change
    to what families are told or what is collected, or a judgment the standing rules do not settle;
  - an impasse: still disagreeing after one reply each, a retest failing twice on the same issue, or a
    block only Chief can lift.
- Record the card's outcome on the issue, so the trail stays in GitHub.

## Code readability (Chris's directive 2026-08-10) - part of "done"
This code has to be readable by three people who were not in the room when it was
written: a human AUDITOR reconstructing what the system does, a REGULATOR asking
"show me where that rule is implemented", and a DEVELOPER JOINING COLD. If any of
them has to ask "why is this here?", the code has failed - whether or not it works.
Treat this as part of the definition of done, alongside "it compiles" and "it is
deployed". It is not polish to add later.

- **Comment the WHY and the RULE, never the WHAT.** The test: a good comment is still
  true after someone rewrites the implementation. If it only narrates the current
  lines, delete it.
- **Every business rule is stated in plain English beside the code enforcing it**, so a
  reviewer reads the rule and sees the code without inferring it from the logic. Say
  where the rule comes from (policy, a decision Chris made) and date it. The accuracy
  rules matter most here: unverified content is labelled, `pending` sections never
  render as fact, and provenance travels with the section.
- **Non-obvious decisions record the road not taken** - what was rejected and why - so a
  later session doesn't "fix" a deliberate choice. On-demand per-base fetch instead of
  bundling content is the standing example (it is the fix for the Touch Stay crash, not
  an oversight).
- **Anything surprising gets a WARNING comment** where someone would trip over it:
  load-bearing quirks, footguns, things that fail silently.
- **Files open with an orientation block** (what this file is, what it owns, what it
  deliberately does not do), and long files are split into labelled banner sections
  (`CONFIG`, `DATA FETCH`, `SECTION RENDERERS`, `AI Q&A`). Matters most in `index.html`,
  which is the entire app.
- **Names are the documentation**; explicit over clever, always. Don't golf.
- **Dead code is deleted, not commented out.** Git remembers.

Guard the opposite failure just as hard: NOT a comment per line, NOT the code restated
in English, NOT ceremonial docblocks, NOT commit-message content in comments (who
changed what and when is git's job). Noise buries signal and teaches the reader to skip
comments, including the one that mattered. Restructure unclear code rather than
apologizing for it in a comment.

Full standard (the authority, read it):
`C:\Users\cjgra\Dropbox\My AI\CG Apps\Forever Apps\CODE-READABILITY-STANDARD.md`

## Pre-push audit gate (never bypass)
`git push` runs the shared checker `C:\Users\cjgra\portfolio-audit\portfolio_audit.py`
through `.git\hooks\pre-push`. Backend checks BLOCK the push; the frontend checks are
advisory (print-only) for now. Run it ad hoc any time with `--all`.

It exists because these specific failures actually happened:
- a model that was routed but had no price entry took PriorityCaptain's AI relay fully
  offline;
- a duplicate dict key made FitnessCaptain meter Sonnet 5 at Haiku's rate, so the budget
  breaker sailed past roughly 3x the real spend;
- a typo in a Railway numeric variable crash-loops a backend at import.

`--no-verify` is NOT an acceptable workaround - it is already against Chris's standing
rule. If the gate is wrong, fix the checker; don't push around it.

## What this is
Base Guides frontend: a SINGLE-FILE HTML PWA (React via CDN), whose one source file is `index.html`
with a JSX app script, precompiled for app.milspoliving.com by a small build (next section). Part of the **MilSpo Living** brand (rebrand of MilHousing Network),
published under MilSpo Life LLC. One of the **Forever Apps**, built on the proven
MenuCaptain stack. Backend is a SEPARATE repo (`base-guides-backend`, FastAPI on
Railway - not yet created).

## The build (audit #142; reverses "no build step", 2026-12-14)
Until 0.50.2 this app had NO build step by design: phones downloaded Babel standalone (about 3 MB) and compiled
the app script on every launch. The independent audit (cgramlich/milspo-living-audit#142) found the console
warnings ("You are using the in-browser Babel transformer ... precompile your scripts for production") and the
slow first load; the owner approved a review PR on 2026-12-14. Measured on 2026-12-14 (Playwright, first visit,
median of 5): the app drew its tab bar after about 1.5 to 1.9 s with Babel and about 0.25 s precompiled; with the
CPU slowed 4x like a mid-range phone, about 4.7 s against 0.5 s.
- `index.html` stays the ONE source. Edit it exactly as before; every check in `checks/` reads it.
- `npm run build` (`scripts/build.mjs`, esbuild pinned in `package.json`) writes `dist/`: the same page with the
  JSX turned into `React.createElement` calls, the Babel tag removed, whitespace and comments dropped, and every
  other file copied. Nothing is renamed, so `APP_VERSION="x.y.z"` stays readable for the update check.
- Vercel (project base-guides-app, app.milspoliving.com) runs the build on every push (`vercel.json`: `npm ci`,
  `npm run build`, serves `dist/`). `dist/` is never in git; never edit it.
- GitHub Pages (the old address) runs no build: it serves `index.html` as it is, with Babel, so the source keeps
  its `<script type="text/babel">` block and the Babel tag. `sw.js` precaches Babel only there.
- RULE, before every push: run `npm ci` once, then `npm run build` and `node checks/precompiled.mjs` (it must end
  "0 failed"). The GitHub workflow `Build` runs the same on every pull request, with the app's other checks.
- After a deploy: `node checks/precompiled.mjs https://app.milspoliving.com/` checks the page really served.
- ROADS NOT TAKEN (details in `scripts/build.mjs`): committing the compiled page; moving the app script into its
  own app.js (the service worker, the update check and every check read index.html); a bundler.

## The core architecture rule (why this app stays light)
The app ships with **NO base content**. Each base's guide is fetched **ON DEMAND**
(`data/bases/<slug>.json` now; backend API later) and cached by the service worker.
ONE app holds ALL bases; never load all bases into memory. This is the deliberate
fix for the Touch Stay crash (it loaded content client-side and choked) and the core
justification for the Pro subscription (a living, cloud-served service).
A guide that cannot be fetched and is not on the phone yet says so in plain words, offers Try again for
the same guide and tries again by itself on the window's `online` event; a guide opened before opens
offline from the service worker's cache (audit #87, Chief's card "Next work", 2026-12-05;
`GuideNotLoaded` in index.html).

**Offline guides (app 0.41.0; Chief's cards "Which guides", "Offline note" and "Offline maps", 2026-12-09):**
the guides of My base, the PCS checklist's "Moving to" and every saved base are downloaded ahead of time while
there is a connection (`useKeepGuidesOnPhone`, at most every 12 hours a guide, one at a time; times in `bg_kept_at`).
A guide read from the phone with no signal shows "No signal. This is the copy saved on your phone on <day>."
(`OfflineGuideNote`); the service worker marks the copy's saved moment (`X-BG-Saved-At`) and an answer from the
phone (`X-BG-From-Phone`), OFFLINE GUIDES in sw.js. Map tiles are NOT downloaded ahead: OpenStreetMap's tile policy
forbids offline use and prefetch on tile.openstreetmap.org (operations.osmfoundation.org/policies/tiles, read
2026-12-09). Chief: maps offline only with a map source that is also much better than OpenStreetMap.

**Your saved plans (app 0.42.0; Chief's card "Saved plans", 2026-12-09: "List them, open on website"):** the Plan
tab lists a signed-in reader's `public.saved_plans` rows (id, answers, created_at; never the calendar token) by place
and report date, and each opens on milspoliving.com at `/pcs-plan-builder?my=<id>`. The name is a COPY of the
website's `savedPlanNameParts` and the place labels in its QUESTIONS.where (YOUR SAVED PLANS in index.html); change
both together. Signed out, the section is not drawn. The app never draws a plan (website first).

**Website first (Chris, 2026-11-24):** a tool is built on milspoliving.com first and comes to the app
only when a family needs it in their pocket (saved bases, checklist, offline guides, alerts). Rank,
Compare and Plan stay on the website; the app links to them (`WEBSITE_TOOLS` in index.html).

**Housing help link (Chris, decision card "App links", 2026-11-28; app 0.32.0):** the app has no housing
request. A guide in the 50 states or DC (`inFiftyStates`, the mirror of the website's rule; change both)
shows "Get housing help near <base>" right after its housing allowance part (type `bah`; else after the
decision part; else at the end), with "Free. A member of the MilSpo Living support team contacts you
within 24 hours." under it. It opens `https://milspoliving.com/go/housing-help/<guide slug>` in a new tab;
the website sends it to that base's request form, or to /housing-help when its page has no form. Hidden
abroad and in the territories. Section HOUSING HELP in index.html. NOT built (same card): a link abroad.
(App analytics was built later: see "Visit counting and thumbs" below.) Since 0.33.0 (card "Home button", 2026-11-28) the first screen has the same link as a fourth
button under "This base" for a U.S. My base; My base is stored without its state, so the state is read from the
bases index (no button until the index has loaded).
Since 0.33.6 (card "Partner pack", 2026-11-28) the PCS checklist shows the same link, 90 days to 1 day before the
move, for a U.S. "Moving to" base; it replaced the old "Talk to a vetted realtor" box, which emailed our inbox.

**Names and small rules from auditor round 3 (Chris's cards 2026-11-24; app 0.27.0):**
- One name per thing, the website's (`NAMES` in index.html): "MilSpo Minute", "Find a base" (the list of bases
  and the way back from a guide), "PCS checklist" (the Plan tab's screen), "Compare bases". The five tab labels
  are unchanged; the tab redesign is a separate, unapproved proposal.
- A guide part is named by its TYPE where the website has a name for it (`SECTION_NAMES_BY_TYPE`): "Housing
  allowance (BAH)", "Schools near the base", "Questions families ask"; other types keep the stored title.
- Every tappable thing is at least 44 x 44 px, 8px from a small neighbour (`TAP TARGETS` in the style block).
- The HTML holds a launch mark inside `#root` (wordmark and Home hero) so the first paint is not blank while the
  script compiles. Its words are a COPY of `APP_NAME`, `BRAND`, `HOME_TAGLINE`, `ASSETS.logoMark`;
  `checkLaunchMark` logs `[LAUNCH] ... differ` when a rename changed one side only.
- One search rule for Home and the PCS checklist's "Moving to" (`BASE SEARCH`, `PlanBaseField`). Since 0.34.4 (audit #21) it
  also matches former and short names (`BASE NAMES`, a copy of the website's `src/lib/base-aliases.ts`; change both together). Since 0.50.8 (2026-12-25, website PR #985) also
  posts, camps and towns a guide covers (`POST_NAMES_BY_SLUG`: "Fort Dix", "Schofield Barracks"); `checks/search-states.mjs` compares the names.
- State search (0.50.7; Chris, 2026-12-22, passing on Ashley's request; section STATE SEARCH): a full state name (50 states
  and DC, also "Washington DC" and "D.C."; "Washington" alone is WA) or a two-letter code lists every base in that state
  first, with no cap: tier 1, then 2, then 3, each A to Z. A base is in a state only by the code(s) of its `state` in the
  bases index. The other matches follow in their order of before, with the cap of before; a text naming no state gives
  exactly the list of before. Home's question, "Moving to" and the account's My base box use `searchBases`, and their
  lists scroll in a panel (`.base-matches`); Browse all bases and the Map and Guide tabs' picker read it as a filter
  (`baseFoundBySearch`). The Joint Base San Antonio hub stays out of a state list (its posts are in). It is a COPY of the
  state part of the website's `src/lib/base-search.ts` (website PR #911); change both together, then run
  `node --experimental-strip-types checks/search-states.mjs <website>` (without the website folder it runs the app's cases only).
- "Moving to" with no base chosen shows My base, marked "My base" (`planMovingToSlug`; audit #97, Chief's
  card "Next work", 2026-12-05). Shown, never stored: `bg_pcs.base` stays empty until the reader picks a
  base, and a picked base is never replaced. Home's next step names the same base.
- My base and Saved stay two things; each screen says so in one sentence (`MY_BASE_EXPLAINED`, `savedExplained`).
  Home's saved list is the account screen's list: every saved base, the one that is also My base marked
  "My base" (`SavedBasesShort`; audit #98, Chief's card "Next work", 2026-12-05).
- Saved shows "Compare bases on the website" once two saved bases have a guide (`CompareSavedLink`); the app
  still builds no Compare of its own.

**Keyboard (independent design audit, cgramlich/milspo-living-audit #1 and #2; app 0.33.7):** a guide part's name is a
heading holding a native button with `aria-expanded` (`Accordion`); a closed part renders no body. A base card opens through
a native button named by the base (`CardOpenButton`), whose `::after` covers the card so a tap anywhere still opens it; Save
and Remove are sibling buttons named with the base ("Save <base>", "Remove <base> from saved"). Never put an `onClick` on a
card div again: a keyboard cannot reach it.

**Ask field and cache ownership (independent audits #3 and #11; app 0.33.10):** the guide's question field is named by
its visible title through a native `<label>` (id `ask-question-<slug>`, `AskBox`); the example stays the placeholder,
never the name (WCAG 2.2 SC 2.5.3). `sw.js` deletes only Base Guides' own caches, on update and on the update banner's
clear (`isBaseGuidesCache`: `bg-shell-<version>`, `bg-assets-<version>`, `bg-data-v1`, `bg-tiles-v1`, the only names
any version has used): every app on cgramlich.github.io shares one CacheStorage. A new cache name goes into
`isBaseGuidesCache` in the same release.

**Lists and empty tabs (Chris, 2026-11-24):** every list of bases is ordered by tier then name
(`guideTier`, a mirror of the website's `src/lib/guide-tiers.ts`; change both together). The Map
and Guide tabs with no base open show the saved bases or the tier 1 bases (`PickABase`), never a
chip grid or a stub. Details: `docs/app-look.md`.

## Coordinates
- Repo: `C:\Users\cjgra\base-guides-app` (outside Dropbox, like dining-log-app).
- The ENTIRE app is one file: `index.html`. Deliverable file name is exactly `index.html`.
- Config block at the top of the `<script type="text/babel">`: `APP_NAME`,
  `BRAND`, `APP_VERSION`, `API_BASE_DEFAULT`. **Renaming the app = one-line change**
  to `APP_NAME` (display name is independent of the permanent bundle ID).
- appId (permanent, when published): `com.baseguides.app`.
- Data source: `API_BASE_DEFAULT` empty => reads `data/bases/*.json`. Set it to the
  backend URL to switch to the API (same JSON shape).
- Accounts (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` in the config block): the SAME
  Supabase project as milspoliving.com, so the app and the website are one account and
  saved bases (`public.saved_bases`) show in both. **The key is the switch:** empty key =
  accounts OFF (no "Sign in" anywhere; saved bases on the device exactly as before). It is
  Supabase's PUBLISHABLE key, made for browsers; every table it can see is closed by row
  level security to the signed-in user's own rows. Secret keys still never reach the
  client. Full notes, the Supabase dashboard step and the test procedure:
  `docs/app-accounts.md`.

## Account (sign in by emailed code, or an optional password) - the rules in one place
Chris's cards 2026-11-24: "Yes, account then look" (account only, no restyle), "6-digit
code", "Yes, both now" (Delete my account, Apple rule 5.1.1(v)), "No social logins"; 2026-11-26
"Sign-in" ("Code now, password next") and 2026-11-27 "Do next" (the password), "Pay grade" ("One
pay grade that can be edited with changes like a promotion"), "Match" (app and website keep the one
grade). The contract with the website for both: `docs/app-accounts.md`.
- Sign-in is a code emailed by Supabase Auth (length is a Supabase setting, 8 on 2026-11-24; the app accepts 6 to 10 digits) (`signInWithOtp` with no
  `emailRedirectTo`, then `verifyOtp` type `email`). NOT a link: a store app cannot rely on
  a link opening the app, and a link completes only on the device that asked. No Apple/Google
  (deliberate: it also avoids the Sign in with Apple rule).
  WARNING: the Supabase "Magic Link" email template must print `{{ .Token }}` or readers
  get a link and no code (`docs/app-accounts.md`).
- PASSWORD (optional, from 0.30.0): the code stays the main way in; nobody is asked for a password.
  Set or changed only while signed in (account screen, Password row: "Set a password" / "Change",
  `updateUser`); signed in with "Use a password instead" (`signInWithPassword`), landing where the
  code lands. No reset flow: "Forgot it? Sign in with a code, then set a new one." At least 12
  characters (`PASSWORD_MIN_CHARS`, said beside every box and enforced by the form; Supabase's own
  minimum 12 and leaked-password protection were set by Chris 2026-11-27), Show/Hide,
  autocomplete current-password / new-password. "Change" offers an OPTIONAL current-password box
  ("Forgot it? Leave this empty: you signed in with a code."), sent as `current_password` only when
  filled (Chris's card "Forgot flow", 2026-11-27: Supabase's "require current password" is off); if
  Supabase still asks for it, the box comes back as required; a refusal for an old session reads "Sign in
  again with a code, then change it.", a leaked one "That password has appeared in a data leak.
  Choose another." A wrong password never says which part was wrong. Supabase does not tell a
  client whether an account has a password, so the website and the app keep the SAME flag: every
  successful set or change sends `data: { password_set: true }`, and the row reads
  `user.user_metadata.password_set` ("Set" + Change, else "Not set" + Set a password). Only when
  the key is absent does a session opened with a password count (`sessionUsedPassword`, the
  token's amr). NEVER logged, never in an address.
- The words on the sign-in screen are the website's (`SIGN_IN_TEXT`, version
  `SIGN_IN_SCREEN_VERSION`, `2026-12-22-a` = the website's version of the same name: `2026-11-27-d` without
  "No calls, no texts." after the publisher line and "By continuing you accept our privacy policy." under the
  buttons, with the privacy line in their place (Chris's card "Privacy", 2026-12-22; "Privacy line" below);
  `2026-11-27-d` = `2026-11-27-b` with the
  weekly-email sentence replaced by the "Send me MilSpo Minute" box and its line, "MilSpo Minute comes out
  once or twice a month: tips, recipes, giveaways and helpful information for military families. See past issues."
  (link: milspo-minute.beehiiv.com); `2026-11-27-b` = `-d` plus "Use a password instead" and "We email you a code.
  A password is optional." (Chris's card "Sign-in line", 2026-11-27; was "No password: we email you a code.";
  `-a` was the same with a semicolon, never released); `-d` = `-c` with "then MilSpo Minute"
  (no "the"); `-c` = the website's `-b` plus the optional First name box), with "link" changed to "code".
  The publisher line is the website's word for word: "MilSpo Living is published by MilSpo Life LLC."
  (`PUBLISHER_LINE`, `SIGN_IN_TEXT.publisherLine`; Chief's card "App line", 2026-12-04, audit #95). Nothing
  about ownership or company structure (Chris 2026-11-23). The password form shows the privacy line too (the
  website's shows none).
- PRIVACY LINE (card "Privacy", 2026-12-22: "Minimum rule (Recommended)"; section PRIVACY LINE in index.html):
  the website's privacy policy (milspoliving.com/privacy) is the ONE place that says what is collected, where it
  goes and how long it is kept. Where a reader types, saves or sends something, the app shows one line, "We never
  sell your information.", and a "Privacy policy" link to that page (new tab, 44 px tall): the sign-in screen
  (both forms), the guide's feedback block, the PCS checklist and the home affordability screen. "Ask about this
  base" keeps its own line ("Answers come only from this guide's verified content. Leave out personal details.",
  the second sentence the website's Ask line word for word) with the same link, as the website's Ask box keeps its own. Where something is kept the status says "Saved on this device." or "Saved to
  your account." and no more (pay grade, report date, checklist, saved bases). Consent boxes, warnings about losing
  data and how to stop an email stay word for word. `PRIVACY_LINE` and `PrivacyLine` are a COPY of the website's
  `PRIVACY_LINE` (src/lib/site.ts) and src/components/privacy-line.tsx: change both together.
  `checks/home-afford.mjs` holds the line's words and link.
- THE NEWSLETTER BOX (Chris, decision card "Sign-in", 2026-11-27: "Box, ticked outside Europe
  (Recommended)"; in chat the same day: our code sends a subscriber NOTHING but beehiiv's welcome email,
  the newsletter goes out from beehiiv (once or twice a month since Chief's card "Pace", 2026-12-14; the
  line said "twice a month" until app 0.50.4), and the weekly "changes at your bases" email is
  DROPPED). Section SIGN-IN NEWSLETTER BOX in index.html: the box starts unticked and is ticked only when
  the website's `GET /consent-region` answers `boxMayStartTicked: true` (never in Europe, the UK,
  Switzerland, Canada (Chris's card "Canada", 2026-11-27) or an unknown country; the list is the website's); the reader's touch wins. The tick as it was when the code was SENT
  is acted on ONCE, only after `verifyOtp` answers ok: one `POST https://milspoliving.com/newsletter/signup`
  with `from=app-sign-in`, `newsletter=yes`. Unticked = no call. The website allows exactly the origin
  `https://cgramlich.github.io` for these two routes (its `APP_ORIGIN`), and only this box from it.
  WARNING: until that website change is live, the box stays unticked and a post fails (logged; the
  sign-in is never held up). The password form has no box.
  Since 0.34.0 (Chris's card "Bot guards", 2026-11-29) the post sends the SESSION's address and its access
  token in the field `session_token` (`NEWSLETTER_SESSION_FIELD`, the website's `SIGNUP_SESSION_FIELD`, word
  for word), always: the website refuses the box without it once its `TURNSTILE_SECRET_KEY` is set.
- THE BOT CHECK (Chris, 2026-11-29, decision cards "Bot guards": "All three layers" and "App": "Update the
  app first"; section BOT CHECK in index.html): Cloudflare Turnstile above the button of the three sign-in
  forms; its token goes with "Send me a code", "Send a new code" and the password's "Sign in"
  (`options.captchaToken`, sent by supabase-js as `gotrue_meta_security.captcha_token`), never with the code
  check. The switch is `TURNSTILE_SITE_KEY` in CONFIG: `""` = 0.33.10 exactly (no widget, nothing from
  Cloudflare, no token). ON since 0.34.2 (Chief's card "Next", 2026-11-30: "Finish sign-in spam check"),
  with the website's public site key read off milspoliving.com. It must be the WEBSITE's public site key
  (Supabase holds one secret for both), and that widget must list `cgramlich.github.io` (it does: the
  widget drew on that origin in the 0.34.2 test, with no domain error). The widget starts on the first touch of a form, keeps 65px
  (140px compact under 340px wide), and `captcha_failed` reads the website's sentence (`BOT_GUARD_TEXT`, a
  copy of its `bot-guard-rules.ts`). ORDER: app with the key released and in readers' hands, THEN Supabase's
  captcha switch; the other way round, nobody can sign in in the app. Details: `docs/app-accounts.md`.
- THE HEADER RULE (Chris, 2026-11-24, after testing): the top bar must make the state obvious.
  Signed out: person icon + "Sign in". Signed in: person icon + "Hi <first name>", or "Hi there"
  when no name is stored. The address is never in the top bar (it is on the account screen).
  While the session loads the entry keeps the signed-out look.
- The first name is OPTIONAL, asked on the sign-in screen above the address (decision card "On
  the sign-in screen"). Contract with the website: `profiles.first_name` (text, null, 40 max),
  `rpc('set_first_name', { name })` (answers the stored name, null when blank), and the name as
  `signInWithOtp` metadata `data.first_name` (a trigger copies it at account creation). After a
  code is accepted the typed name is sent once through `set_first_name` when the profile has
  none. The account screen's Name row ("What should we call you?" + Save, or the name + Change)
  writes only through the function; missing function = "Not available yet". Never logged.
- Saved bases: one facade (`useSavedBases`, `toggleSavedBase`) over two stores - the device
  list (`bg_saved`, as before) or the account's rows. Merge rule on first sign-in: account
  rows stay, device bases are added while there is room (up to 3), nothing is deleted from
  the account, the device list is then cleared. Cap of 3 in the account (the database
  trigger is the guarantee); the device list is not capped.
- My base (Chris 2026-11-24): one current base per account in `profiles.current_base_slug`,
  written only through `set_current_base`; one facade (`useMyBase`, `setMyBase`) over the device
  value (`bg_my_base`) or the account's; copied up once at sign-in, then the account wins. Shown
  on Home, the guide screen and the account screen; first in the website Compare link. Nothing
  else uses it. Details in `docs/app-accounts.md`.
- Delete my account calls the website's database functions `request_account_deletion` /
  `cancel_account_deletion` (30 days, nothing sent while it waits); until that migration
  is applied the button answers "Not available yet".
- PAY GRADE (Chris 2026-11-27; section PAY GRADE in index.html): ONE grade per reader, in
  `profiles.pay_grade`, written only through `rpc('set_pay_grade', { g })`; one facade (`usePayGrade`,
  `setPayGrade`) over the device value (`bg_pay_grade`) or the account's. At sign-in the account's
  grade wins, a grade only the phone has is copied up once, then the device copy is cleared (as My
  base). A missing column or function = "Not available yet. Saved on this device." (card "Privacy", 2026-12-22).
  The list is a COPY of the website's `PAY_GRADES` (src/lib/pay-grade-rules.ts; change both).
  Shown and changed on the account screen (Pay grade row) and the guide's housing allowance card:
  with a grade, "Your rate, E-5" with dependents and without, and "Change grade"; without one, the
  calculator as before and "Set your pay grade to see your rate". Only figures from the backend's
  `/api/bah` table are shown; a grade the table lacks (O-8 to O-10) says so and links the DoD calculator.
  Since 0.33.8 (audit MSL-FACT-0006; backend 0.5.0, all 24 grades) the card shows the rates in force today (no
  `&date=`: it would break the offline copy) and, for a rate that covers less than the year, shows "Rate from <start> to <end>" with
  a link to the official notice (`BahPeriodLine`) instead of "CY<year>".
  Since 0.43.0 (Chief's card "BAH 2027", option "App update", 2026-12-10; section BAH CHANGE FROM LAST JANUARY,
  `BahJanuaryChange`) the card under the reader's own rate shows the newest January rate for that grade, with and
  without dependents, and the change from the January before ("Down $72 (4.0%) from January 2026"). January against
  January only, both from `/api/bah?date=<year>-01-01` (the backend ignores `year=`); the years come from the data
  (next January or this January, whichever the table answers, against the one before), so a new year's rows need no
  code change. Nothing is drawn with no grade, a grade either January lacks, or only one January on file.
  AREA BY DATE (0.43.1, list removed 0.43.2; build lane 2026-12-10; section BAH AREA BY DATE): DTMO's 2027 ZIP file moves 25 guides to
  another MHA. Their BAH part carries `data.mha` (the area from the change date) and `data.previous_mha` (the area
  before it); the change date is `data.mha_from`, else `BAH_AREA_CHANGE_DATE` (2027-01-01). Every rate is read for the
  area on its day: today's card uses previous_mha until then; the change line compares old area January 2026 with
  new area January 2027 and says the base moved area. The temporary list of
  the 25 slugs that hid the line until previous_mha was loaded was deleted in 0.43.2 (the data now rules).
  STALE GUIDE COPY (0.43.3; audit cgramlich/milspo-living-audit#128, criterion 2): a guide saved before the
  2027 load (bah data.year 2026, one mha) draws no January line for a January after its year, and no card rate
  once today's year is past its year (one line asks the reader to reconnect). Section STALE GUIDE COPY.
  SOURCE OF THE TABLE DRAWN (0.50.2; audit cgramlich/milspo-living-audit#5, retest 2026-12-14): the card ends with
  the source the backend sends for the table it draws (`bahTableSource`, linked to the notice inside it, else the
  official calculator); the part's stored label, which names the newest January from the December load ("DoD 2027
  BAH Rates"), is left out of its source line. Check: `node checks/bah-source.mjs`.
  ROAD NOT TAKEN (pay grade): the rule until 2026-11-27, "pay grade stays on the phone, never in the account".
- REPORT DATE (audit #94, Chief's card "Next work" 2026-12-05; section REPORT DATE in index.html; app 0.36.0):
  the PCS checklist's date is the website's ONE report date (its card "Report date", 2026-11-27), so My move
  and the PCS countdown on milspoliving.com show the date set in the app. It is the day the website's checklist
  counts from (its mark "Arrival", offset 0); each group of steps is dated from it. In `profiles.report_date`, written only through
  `rpc('set_report_date', { d })`; one facade (`useReportDate`, `setReportDate`) over the device value
  (`bg_pcs.moveDate`, the old key, so a date typed before is kept) or the account's. At sign-in the account's
  date wins, a date only the phone has is copied up once, then the device copy is cleared (as the website, My
  base and the pay grade). A missing column or function = "Not available yet. Saved on this device."; signed in,
  "Saved to your account." (card "Privacy", 2026-12-22). The field's label is "Report date", and since 0.36.1 every word the reader sees says "report date"
  (Chief's card "App words", 2026-12-05: "Say report date everywhere").
  `bg_pcs.base` ("Moving to") stays on the phone; the ticks and answers are the PCS CHECKLIST's (section "The PCS
  checklist" below). WARNING: the PR waits for
  Chief's approval of the privacy wording; it is not merged before that wording is live.
- Logs: `[ACCOUNT]`, `[SAVED]`, `[PAYGRADE]`, `[REPORT-DATE]`, `[PCS]`, masked address, never a code, a password,
  a grade, a date, a step id or an answer (`[PCS]` logs counts only).
- Store builds (Capacitor, appId `com.baseguides.app`, same pattern as
  `menucaptain-native-build`): nothing here depends on a URL callback, so the code flow
  works unchanged inside the wrapper; supabase-js must be vendored with React when the
  wrapper precompiles the app (it is a CDN script tag today).

## A move date that has passed (app 0.33.2, Chris's card "Past date" 2026-11-28)
Home's next step (pcsNextStep, NextStepBlock; the date is the REPORT DATE store's since 0.36.0, the steps the website's
checklist since 0.38.0): before the move, the first unticked step on the reader's list; from the report day to 30 days
after (MOVE_STEPS_GRACE_DAYS), only the groups the website dates on or after the report day (an offset of 0 or more
in its marks: "Arrival week", "Within 30 days of arrival"); later, no step but
"Your report date, <date>, has passed." with "Set a new report date" (opens the Plan tab; "report date" since 0.36.1). The date is never cleared
by itself.

## The PCS checklist: where it comes from and the sync rule (app 0.38.0)
Chief's cards "Next gaps" (2026-12-05: the app reads the website's sourced checklist) and "Checklist" (2026-12-06:
"the app and website need to sync interchangeably"). Section PCS CHECKLIST in index.html; the account contract is in
`docs/app-accounts.md` ("The PCS checklist").
- The app has NO checklist of its own (`PCS_BUCKETS` is deleted). The Plan tab and Home's next step show the steps,
  questions, groups and words of milspoliving.com's checklist, fetched from `PCS_CHECKLIST_URL` (CONFIG:
  `WEBSITE_URL + "/pcs-checklist/data"`, format `PCS_CHECKLIST_FORMAT` = 1; the website's
  `src/lib/pcs-checklist-for-app.ts`). Every step shows its own source and the day the website checked it.
- The last good answer is kept on the phone (`bg_pcs_list`) and shown offline or when the route fails. An answer of
  another format is refused and the copy kept. No copy and no answer: "could not load" and a link to the website's page.
  `sw.js` never caches the route.
- Ticks and answers, in the website's shapes: signed out on the phone (`bg_pcs_progress`); signed in in the account's
  row of `public.pcs_checklist_state`, the website's table. First read of the row on a phone with its own: ticks of
  both; answers, the account's where both exist; the merged list is written, and only then is the phone's copy
  cleared. From then on the account wins. Missing table or column: kept on the phone, "Not available yet".
- The rules are a COPY of the website's (`pcs-checklist-merge.ts`, `-answers.ts`, `pcs-countdown.ts`); change both,
  then run `checks/pcs-checklist.mjs` (below), which runs the copy against the website's own code.
- LATE STEPS (audit #108, app 0.50.15; `pcsLateGroupIds`): until the report day, a group whose "by" date has passed and that has open steps says
  "This date has passed. Do these first." No date, step or stored value changes. (The "Catch up" box that linked the first three went in 0.51.0:
  the late group itself opens first.)
- THE LAYOUT (Chief, design review 2027-01-01, "Build checklist only", 2027-01-02; app 0.51.0; rules in THE LAYOUT, section PCS CHECKLIST
  SCREEN): the website's look; report date and "Moving to" as one line each with "Change"; the count and a bar; then the groups. One group is
  open at the start, the one of Home's next step; a closed step shows two lines, its publisher and checked date, and "More" shows the rest.
  No step is printed twice: "Before you leave" is a mark on the step. The answers, the calendar, housing help, saved plans, the notice and the
  privacy line are under the groups. The questions stay open on top until they are answered once. Home was NOT changed (same card).
- HAWAII (audit #84, app 0.50.15; `pcsShowsHawaii`): with "Moving to" a base in Hawaii (or no base and "No" to a move abroad) one line links the
  website's `/pcs-to-hawaii`, in the website's words. Never after "Yes, abroad" or for another state.
- STILL UNSOURCED: the calendar file ("Add to calendar") is the app's own `PCS_MILESTONES` (PCS TIMELINE), kept as it
  was by the brief of 2026-12-06; the website's checklist does not feed it.
- WARNING, GOING LIVE: this release must not reach readers before the website's `/pcs-checklist/data` route and its
  new privacy words are live on milspoliving.com (the route answers only the origin `https://cgramlich.github.io`).
- `bg_pcs_done` (the old list's ticks) is no longer read; its ids name steps that no longer exist.

## Spouse work: the website's part, drawn as it is (app 0.39.0; abroad and the Germany part since 0.40.0)
Chief's card "Next gaps" (2026-12-05, "Both next": the checklist first, then Spouse work); card "Spouse abroad"
(2026-12-07, "Yes, website then app"; audit #119); card "Germany part" (2026-12-07, "Yes, same way"). Section SPOUSE
WORK in index.html.
- The app has NO spouse work words or jobs of its own. Each guide fetches `SPOUSE_WORK_URL` + its slug + `?format=2`
  (CONFIG: `WEBSITE_URL + "/data/spouse-work/"`, `SPOUSE_WORK_FORMAT` = 2; the website's `src/lib/spouse-work-for-app.ts`)
  and draws the answer's part by its kind:
  - `"us"`: intro, the stored USAJOBS jobs still open, the check line, the USAJOBS search link, then the career help and
    license boxes, each link with the day the website checked it;
  - `"abroad"`: the website's numbered list (its AbroadPart): each item's heading, lines, links (44px targets) and source
    line, `<lead> ` + `label, read <date>` joined by `; ` + `.`; only that punctuation is the app's.
  `part: null` (a short guide) or a 404 = no part.
- The Germany part: a format 2 answer also carries `germanyPart`, the website's country part of the guide: "Living in
  Germany: first steps" on a guide in Germany, and since 2026-12-14 the same part for Japan, Italy and South Korea
  ("Living in Japan: first steps" and so on; the website's card "PCS tools", item 7; `null` on every other guide). The
  key kept its name so phones draw the new parts with no release: the reader draws the title it is sent. `checks/spouse-work.mjs` section 6 holds Yokota's part. Its items have the shape of the part abroad and are drawn by the same
  component (`AbroadPartBody`). Placed right after the guide's First-Week Numbers (id `first_week_contacts`), else last;
  when both parts go last, the spouse work part comes first (the website's rule and part order). Read only from format 2;
  a format 2 answer without the key has none. The two parts are read apart: a refused Germany part leaves the spouse
  work part and the guide as they are, and the other way round.
- Format 1 is still read (`SPOUSE_WORK_FORMAT_US_ONLY`): a website from before the part abroad ignores `?format=2`, and its
  part is a U.S. part. Without the query the website answers format 1 as before, for 0.39.0 on phones. So this release may
  go out before or after the website's.
- Placed after the guide's schools text (the first part whose stored id or title names schools) and after "Schools near
  the base" (type `schools_live`) when that list follows it, else at the end: the website's order, schools text, school
  list, spouse work (checked against the preview's Fort Campbell and Camp Atterbury pages, 2026-12-06). Placed after
  TERMS ON FIRST USE: the website draws the part as written, so does the app.
- An answer of another format, a part of a kind not known, or any piece the part cannot show right, is refused whole
  (`[SPOUSE]` in the log). A source with no address (`url: null`) is drawn as its label without a link, never refused.
  A failed fetch never holds up the guide.
- No copy on the phone, on purpose: jobs close, and a copy would show closed jobs offline. The browser keeps the answer up
  to the hour the website allows. `sw.js` never answers or caches the route.
- Check: `node checks/spouse-work.mjs` (both formats; Ramstein and Aviano stand-ins in the contract's shape, Ramstein's
  Germany part built by the website's own code; every refusal and its log line; the address asked; the placement of
  both parts).
- WARNING, GOING LIVE: this release must not reach readers before the website's `/data/spouse-work/<slug>` route is live
  on milspoliving.com. Until then the fetch fails and guides show without the part.
- WARNING, GOING LIVE: the part abroad and the Germany part show only once the website answers `?format=2`. Before that,
  guides abroad show no part (as in 0.39.0) and U.S. guides keep theirs.

## Side safe areas (app 0.33.1, Chris 2026-11-28)
The body is padded by env(safe-area-inset-left/right) and the tab bar's edges follow them (style block, "the
phone's side safe areas"). The iPhone Duo's outer screen puts the clock in a column down the right edge and
reports it as a right inset; without this, "Sign in" ran under it. An upright ordinary iPhone reports 0, so
nothing moves there. Same fix as MenuCaptain 1.596.3. Anything new pinned to the screen must follow the sides too.

## Pinned CDN libraries
React, ReactDOM, Babel standalone (GitHub Pages copy only, see "The build") and Leaflet from cdnjs; `@supabase/supabase-js` from
jsdelivr at an exact version (the `<script>` tag in `<head>`). `sw.js` caches each as an
immutable asset, so bump the version in BOTH the tag and `sw.js` `CRITICAL_ASSETS`.
The one exception: Cloudflare Turnstile's `api.js` (BOT CHECK) is a live service, loaded by the script only
when a sign-in form is touched, NEVER pinned and NEVER cached (`sw.js` LIVE SERVICES answers nothing from
challenges.cloudflare.com; Cloudflare: "Proxying or caching this file will cause Turnstile to fail").

## PWA self-update mechanism (why version bumps matter)
On load, the app refetches `index.html` with `cache:"no-store"`, regexes out
`APP_VERSION`, compares, and shows an update banner if newer. Bump `APP_VERSION` on
EVERY user-facing change or installed users silently never update. Keep `VERSION` in
`sw.js` in lockstep. MAJOR.MINOR.PATCH; minor = feature, patch = fix.

## Content model
Base JSON is keyed to the schema: `CG Apps\Base Guides\MilHousing-Base-Guide-Schema-v0.1.md`.
Rendering is **schema-driven and generic** - a base's `sections[]` array drives the UI;
adding bases/sections needs NO code change. Section `type`s so far: `facts`, `prose`,
`killer`, `list`, `places_pending`, `pending`.
The base's long-form story is NOT in the base JSON: it is fetched on demand from the backend
(`/api/bases/<slug>/story`, the same story milspoliving.com shows, from the shared database) and
drawn as a `story` section after the decision (`killer`) section. Its figures arrive filled by the
database; one that could not be filled reads "[figure missing]" and the section shows a notice.
A section the website converted to advice (`"advice": true`, `"confirm_with"`, no `verified`) shows
"Our advice. Confirm with <who>." in place of a date, never as checked (`SrcLine` in `index.html`).
**The June 2026 labels** (Chris's card "Label them honestly", 2026-11-23; section JUNE 2026 LABELS, app 0.40.1): a
section on the website's list of June sections no official page can confirm shows the website's words while it keeps the
listed date: label "advice" reads "Our advice, based on our June 2026 research." in place of the date; label
"not-rechecked" reads "Checked 2026-06-25. Not yet rechecked against an official page." A newer date ends the label by
itself. `JUNE_CHECK_LABELS` is a COPY of the website's `data/guide-patches/recheck/unconfirmable.json` (357 sections);
change both, then run `checks/june-labels.mjs` against the website's checkout (below).
A section's source line lists its `source`, then its `more_sources` in the stored order, each address once
(`sectionSources`; the same rule as the website's `src/lib/section-sources.ts`, audit #76, 2026-12-05).
**The EFMP line** (audit #105, Chief's card "EFMP line", 2026-12-05; section EFMP LINE, `EFMP_LINE`, app 0.37.0):
every guide's Special Needs part (id `special_needs`) opens with "The Exceptional Family Member Program (EFMP)
supports military families with special medical or educational needs." and its own source line (Military OneSource,
EFMP MilLife Guide, checked 2026-12-05). The website shows the same sentence and source; change both together.
**Terms on first use** (audit #110, Chief's cards "Acronyms" and "Timing", 2026-12-05; section TERMS ON FIRST USE,
`guideTextSpelledOut`, app 0.37.0): PCS, DoDEA, EFMP, DEERS, TRICARE, VA (only in "VA loan"), MHA and AETC are written out
the first time the guide screen shows them, in the order the reader meets them: the summary line, then the parts from the
top, the story after the decision part, the EFMP line counted as read in Special Needs. Later uses keep the letters. Titles,
source lines, quotes, web addresses and story headings stay as stored; the fetched guide is not changed. It is a COPY of the
website's `src/lib/guide-terms.ts`: change both, then run `node checks/guide-terms.mjs` (the website's cases on this copy).
**Links in guide text** (audit #80, Chief's card "Next work", 2026-12-05; section LINKS IN GUIDE TEXT,
`GuideText`): a display rule, the stored text is unchanged. "Label (https://...)" draws Label as the
link and hides the address; a bare address is a link named by its host; http(s) only. A number becomes
a `tel:` link only when the number to dial is certain (the lead's rule 2026-12-05, the same on the website):
written with its country code after "+" or after 011 (the North American exit code, which "+" stands for:
"011-39-0434-30-6084" dials +390434306084), 8 to 15 digits, a country code not starting with 0, and no
trunk 0 after the code except Italy (39), whose plan has no trunk prefix ("+49-0631-..." stays text); or a
3-3-4 number in a guide for a U.S. place (50 states, DC, territories), which dials +1 and its ten digits
(the number only; "ext." or "option" after it stays text). Never a DSN number, never a 3-3-4 number
abroad, never a country code the text does not carry.

## The first screen (Home tab), from 0.28
Chris's decision cards 2026-11-25: the job is "the website is where a family decides; the app is
what they carry on the way and on the ground"; first build "My base first screen only"; look "Yes,
match the website"; paid lookups "Free data first, then a cap"; stores "Stay a web app for now".
- **With a My base** (the two MY BASE stores, unchanged): a hero in the website's guide-hero style
  (branch tone from `BRANCH_TONES`, the website's table), local time, weather, "Drive time from where
  you are now" as a button, the next step of the move (the first PCS checklist step not ticked) or
  "Set your report date", three actions (open the guide; ask a question, which opens the guide with the
  Ask field ready and sends nothing; places near the base, which opens the Map tab), then saved bases.
- **Without one:** one question, "Where are you headed?", with the BASE SEARCH picker; a pick sets
  My base. "Browse all bases" opens the list Home used to be (`BrowseAllBases`, kept whole).
- **Rules stated in the code** (section FIRST SCREEN in `index.html`): no paid lookup without a tap
  (`LIVE_DATA_COST` in CONFIG says which lookups are free; today weather = National Weather Service
  and directions = OSRM are free, places = Google and the AI relay are paid); the Ask box is not
  called from this screen; location is asked only at the drive time tap; a value that could not
  load says so.
- **Launch mark:** with a base, a script under the mark draws that base's hero at first paint from
  `bg_first_screen` (a copy the screen keeps on the phone; deleted when the reader has no base). Its
  markup is a COPY of the hero in `MyBaseFirstScreen`; change both together.
- **NOT built, on purpose** (same cards; each needs its own go-ahead): Near me, the shared checklist, reminders, a tab redesign, the other screens in the website's look. (Since 0.38.0
  the checklist's ticks and answers are shared with the website through the account; section "The PCS checklist".)
- Checks and how they were run: `docs/first-screen.md`.

## Names on the maps (app 0.50.17; audit #165, 2027-01-01)
Section MAP LABELS in index.html (`placeMapLabels`, `keepMapLabelsReadable`), used by the Map screen and the saved bases'
small map. A name never covers another name, the zoom buttons, the map credit or another place's dot, and the edge never
cuts it. The base's name is placed first and shown whenever its dot is on the map. A place's name with no room is left
off; it stays in the tap popup and in the list. Placed again after every zoom, drag and change of size. Test it only with
made-up places and a stubbed `/api/places/nearby`: opening a base's map asks the paid places service.

**Which map (app 0.50.18; Chris, card "Map tab", 2027-01-01: "Ask which base"; audit #166):** when the reader went back to
Home with another base's guide still open, the Map tab first asks which map to show, My base or the open guide's base
(`WhichMap`, `mapChoice` in `App`). No places lookup before the tap; the open guide, My base and the saved bases stay as they
are. With no My base, or the same base in both, the Map tab works as before.

## Ask about this base: where the chips come from
The app sends `want_sections: true` to the backend's `/api/ai/relay` (backend 0.4.0) and shows a
"From this guide" chip for each section the backend says the answer used (`namedChips`). When the
answer used none, or the model did not say, NO chip is shown (Chris, decision card 2026-11-26,
"App chips"). The older word-matching guess (`sourceChips`) is kept only for a backend that sends
no `sections` list.

## How Chris works
- Plain-English feedback; you read the code and edit directly. Iterate freely.
- Ask before building: feature work gets a SHORT proposal + sign-off first. One step
  at a time; wait for confirmation.
- Debug logs-first: ask for console output / network response / screenshot before
  theorizing. Do not guess.
- Direct, no hedging. Production-ready, not demos.
- Commands handed to Chris: ONE per code block, never grouped, wait for output.
- Address him as Chief (his words, 2026-11-29: "they call me chief").
- COPY BUTTONS (Chief, 2026-11-29: "why do you highlight but not give me a copy button. this needs to be
  in your rules"): anything Chief is meant to copy, type or paste elsewhere (a name, a value, a link, a
  command, a message) goes in its own fenced code block, which has a copy button. Never inline code or bold.
- STEPS IN ASD-STE100 (Chief, 2026-11-29: "use asd-ste when appropriate"): write steps, setup
  procedures, checklists and warnings for Chief in ASD-STE100 Simplified Technical English: one step
  per line, each step starts with a verb, at most 20 words a sentence, the condition first ("If X,
  do Y"), one meaning for each word. Summaries, reports and decision cards stay in plain English.
- Environment: Windows 11. Keep console/log output ASCII-safe (no emoji).

## Verify before delivering
- Run `npm run build` and `node checks/precompiled.mjs` (ends "0 failed") BEFORE delivering: the build
  compiles the JSX exactly as app.milspoliving.com will serve it. Then content-grep each change.
- For automated edits, assert each anchor string appears EXACTLY ONCE before replacing.
- After a change to TERMS ON FIRST USE, the story shapes or the EFMP line: `node checks/guide-terms.mjs` must pass.
- After a change to SPOUSE WORK: `node checks/spouse-work.mjs` must end "all passed".
- After a change to MAP LABELS: `node checks/map-labels.mjs` must end "all passed".
- After a change to BASE SEARCH, STATE SEARCH, TIERS or BASE NAMES: `node --experimental-strip-types checks/search-states.mjs <website>`
  must end "checks passed." (the website's path last; without it the website's own code is not compared).
- After adding a dropdown: `node checks/dropdown-names.mjs` must end "all passed" (each one has a name of its own, audit #159).
- After a change to the BAH card or SrcLine: `node checks/bah-source.mjs` must end "all passed".
- After a change to HOME AFFORDABILITY SCREEN: `node checks/home-afford.mjs` must end "all passed"; with the website's
  checkout as the last argument (and `--experimental-strip-types`) it also runs the website's own math, PMI tiers, fee
  format and input checks (`src/lib/home-afford-inputs.ts`) beside the copy.
- After a change to JUNE 2026 LABELS or `sectionCheckLine`, run the check against the website's checkout (its path
  last); it must end "all passed":
  `node --experimental-strip-types --import <website>/scripts/data/node/register.mjs checks/june-labels.mjs <website>`
- After a change to the PCS CHECKLIST section or Home's next step, run the check against the website's checkout (its
  path last); it must end "all passed":
  `node --experimental-strip-types --import <website>/scripts/data/node/register.mjs checks/pcs-checklist.mjs <website>`

## Rebranding / swapping artwork (BUILD PRINCIPLE - applies to all Forever Apps)
Brand assets are a **drop-in swap**, never hardcoded, so any app re-skins fast:
- **Names/text:** `APP_NAME`, `BRAND`, `HOME_TAGLINE` in the config block (top of the babel script), AND the
  launch mark in the HTML inside `#root`, which carries a copy of each (the app logs when they differ). `APP_NAME` is
  the wordmark in the top bar; `BRAND` is the coin over the first screen's question and the sign-in words.
- **Image assets:** routed through the `ASSETS` object (e.g. `ASSETS.logoMark`) - repoint or replace in place; don't inline image paths in components.
- **Icon set (fixed filenames at repo root):** replace these same-named files - `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon-32.png`, `logo-mark.png` (in-app coin, transparent bg).
- **Colors:** the token layer at the top of the `<style>` block ("THE NEW LOOK", Navy and Gold,
  Chris 2026-11-24): a light set `--nl-*` and a dark set `--nd-*`; the mode copies one into `--n-*`;
  today's names (`--bg`, `--text`, `--accent`, ...) point at `--n-*`, so a re-skin is a new pair of
  sets. WARNING: `--accent` is the INK, not the gold (the kit's rule; gold reads 4.06:1 on white);
  gold is for small details only, named `--n-accent` / `--n-accent-flat`. Plus `BRANCH_COLORS`
  (the 3px rule over a base's name).
- **The website's look (Home and, since 0.51.0, the PCS checklist):** the block "FIRST SCREEN LOOK" in the `<style>`
  block: tokens `--w-*` (light set `--wl-*`, dark set `--wd-*`) and roles `w-label`, `w-caption`,
  `w-display`, `w-btn-primary`, `w-btn-secondary`, `w-btn-quiet`, taken from milspoliving.com's
  `globals.css`; faces Playfair Display 500, Archivo 400/600, IBM Plex Mono 400 (second fonts link).
  The rest of the app follows screen by screen (Chris's card 2026-11-25); a screen moves over by
  using these tokens and roles. While one of those screens is up, `<html data-screen="first">` points
  the shell's `--n-*` tokens at this look so the top bar and the tab bar sit on its ground.
  `BRANCH_TONES` is the website's branch colour table (hero ground and mark).
- **Light or dark:** `<html data-mode="light|dark">`, set before first paint by the head script and
  kept by `applyLook` (section LOOK): the phone's setting unless the reader chose in the Appearance
  row under the account screen (device setting `bg_look_mode`, never the account's). One rule squares
  every corner; the circles kept are listed beside it. Fonts: Instrument Serif (headings), Outfit
  (body, wordmark), Crimson Pro (long-form reading). Details and the test record: `docs/app-look.md`.
- **Icon generation:** logo -> icon set via Pillow (navy square + white "coin" treatment for a light-background logo). Keep the generation approach repeatable for the next app.
RULE: route every brand string/color/asset path through config + standard filenames - never inline.

## Reference docs (read for full context; keep in sync)
- Scope + architecture:
  `C:\Users\cjgra\Dropbox\My AI\CG Apps\Base Guides\Base Guides Architecture & Design\base-guides-scope-and-architecture.md`
- Coverage catalog:
  `C:\Users\cjgra\Dropbox\My AI\CG Apps\Base Guides\Base Guides Architecture & Design\base-coverage-list-v1.md`
- Content schema:
  `C:\Users\cjgra\Dropbox\My AI\CG Apps\Base Guides\MilHousing-Base-Guide-Schema-v0.1.md`
- Forever Apps starter spec:
  `C:\Users\cjgra\Dropbox\My AI\CG Apps\Forever Apps\forever-apps-starter-spec.md`

## Address move (0.44.0; Chief, card "App address", 2026-12-10)
The app moves from cgramlich.github.io/base-guides-app to app.milspoliving.com (the Vercel project
base-guides-app, production = main). The old address stays live. There, MoveBanner offers "Move": it opens
the new address with the phone's saved keys (MOVE_KEYS) in the link's fragment; the first script of the
page at the new address writes each key only where none is set, and strips the fragment at once. Sign-in
and caches are not carried. Section MOVING TO app.milspoliving.com (sending and receiving ends).
WARNING: merge only once app.milspoliving.com serves the app, or "Move" leads nowhere.

**The old address keeps only a move page (Chief, card "github.io", 2026-12-14: "Small move page"; audit #142):**
`pages-site/` is all the old address serves once the Pages source is "GitHub Actions": `index.html` (no app, no
React, no Babel, nothing from a CDN; one "Move my saved bases" button that builds MoveBanner's exact link, on the tap
only; no saved data: just a link to app.milspoliving.com) and a retired `sw.js` (deletes Base Guides' caches,
unregisters itself, reloads an open old window). The page also unregisters the old worker of `/base-guides-app/`
and deletes Base Guides' caches; another cgramlich.github.io project's worker and caches are never touched.
`.github/workflows/pages.yml` publishes ONLY that folder on every push to main and copies `index.html` to `404.html`,
so old deep links land there too. The receiving end in `index.html` is unchanged. `.vercelignore` keeps the folder
off app.milspoliving.com. The Pages guard watches the job that really publishes (built-in job while the source is
"Deploy from a branch", `pages.yml` once it is "GitHub Actions"). Check: `node checks/move-page.mjs` (also run by
pages.yml before every upload): key lists in step with MOVE_KEYS here, the page's link run through the real
receiving script, no CDN/React/Babel, only pages-site uploaded. Change MOVE_KEYS here first, then in the move page.
ONE STEP AFTER MERGE (a repository setting, not code): switch the Pages source to "GitHub Actions". Until then
Pages keeps serving the repository root as before (the deploy job is skipped).

**Visit counting and thumbs (Chief, card "App thumbs", 2026-12-11; app 0.45.0):** the app counts visits and
two taps with Vercel Web Analytics, the same way as the website: no cookies, no personal details. Section VISIT
COUNTING in index.html loads `/_vercel/insights/script.js` only on app.milspoliving.com (not on GitHub Pages or
a local copy), drops visits from automated browsers (`navigator.webdriver`) and from a browser opted out with
`?analytics=off` (localStorage "msl.analytics-off" = "1", the website's switch), and strips that parameter from
the counted address. Two events only, with the website's names and shapes: `guide_rated {slug, outcome}` under
"Was this helpful?" above a guide's feedback block, and `guide_answer_rated {slug, outcome}` under an Ask answer
(slug `^[a-z0-9-]{1,120}$`, outcome up or down). A thumbs down on a guide lights the feedback block and focuses
its link. RULE: the website's privacy page carries Chief's sentence for this (privacy item 37: "The Base Guides
app counts visits and taps on "Was this helpful?" the same way: without cookies and without personal details.");
it went live before this app version. Adding any other event or fact needs Chief's card and new privacy text.
Web Analytics must be switched on for the Vercel project base-guides-app, or the counts stay empty.

**Old names (Chief, card "Old names", 2026-12-11; app 0.46.0):** a guide of a renamed base shows one line under
its title (.basehero-former, data-former-name), from FORMER_NAMES_BY_SLUG (section BASE NAMES), the website's
formerNameLine word for word: "Called Fort Liberty from 2023 to 2025" for the seven Army posts that went back
(kind "interim"; "Formerly" alone would be wrong), "Formerly Joint Base Charleston (2010 to 2026)" and the two
Alaska sectors (kind "formerly"; Sector Juneau has no official date, so no years). The Alaska old names also
find their guides in BASE SEARCH. Change the website table (src/lib/base-aliases.ts) first, then copy.

**Home affordability screen (Chief, decision card "App tool", 2026-12-12: "App screen, site data"; app 0.48.0):** the
one exception to WEBSITE TOOLS. A U.S. guide's housing help block (and the PCS checklist's) shows "See how much house you
can afford near <base>", which opens the app's own screen (section HOME AFFORDABILITY SCREEN in index.html; Back returns
to the guide). It replaced card "App" (2026-12-11, a link to the website's `/go/home-affordability/<slug>`, still the
fallback link). Roads not taken: a framed web page; a full copy of the tables in the app.
- Every figure comes from the website's kit, `GET HOME_AFFORD_URL + <slug>` (CONFIG; format `HOME_AFFORD_FORMAT` = 1; the
  website's `src/lib/home-afford-for-app.ts`): BAH by grade (and last January's before January 1), pay and BAS tables, the
  day's rates, tax and insurance estimates, lending rules, sentences, each with its source. 404 or another format: website
  link only. No copy on the phone (rates change daily); `sw.js` leaves the route to the network.
- The arithmetic is a COPY of the website's `src/lib/home-afford-math.ts` (the authority). THE PARITY RULE: the kit's
  `examples` run through the copy before any figure; a miss over $1 shows no figure, logs `[AFFORD] parity failed` and
  links the website tool. Change the website file first, then the copy, then run the check.
- PRIVACY: the privacy line and its link, as the website's tool shows since card "Privacy" (2026-12-22; "Privacy line"
  above). Until then Chief's sentence of 2026-12-12, "The numbers you type stay in your browser. We do not send or keep
  them." The rule behind it is unchanged: the only request is the GET of the kit; typed numbers stay in screen state (no storage, log or analytics). The saved
  pay grade is read to fill in the grade; dependents are asked on the screen, and no price shows until they are picked.
- v1 leaves residual income, cash to close, state closing taxes and the credit score choice to the website (FHA figures
  assume 580 or more); the screen says so and links the full tool.
- WARNING, GOING LIVE: the website's `/home-affordability/data/<slug>` route must be live (with this app's origin allowed)
  before this merges, or the screen says the figures could not load.
- **Level with the website's audit #134 and card "Fold calculator text" (app 0.49.0; website release 73366364,
  2026-12-12):** a typed conventional PMI rate is two tiers, none from the kit's `conventionalMiDownShare` (20%) down
  (`affordConventionalMiTiers`, the website's `conventionalMiTiers`), so the solve and its tier edges see the drop; the
  screen says "Mortgage insurance: $0 at <price>" in step 3 and beside the result. The VA funding fee shows two decimals
  (2.15%, `affordFeePercentOf`) with its dollars, and the FHA upfront premium its dollars. FHA at $0 down says why the
  top price is $0, from the kit's `rules.fhaMinDown` and its source. Every typed figure is checked (not a number, below
  0, over a sanity limit): a message under the field, the figure left out of the solve, a line beside the result; the
  limits `AFFORD_FIELD_LIMITS` are a COPY of the website's `src/lib/home-afford-inputs.ts` (sanity limits, not policy;
  typing is never blocked). The fine print folds behind "How this is figured" (`AffordMoreInfo`, the website's
  `MoreInfo`: a native `<details>`, 44 px summary, focus ring, the input named for a screen reader). NEVER folded:
  every warning, a field's message, the result, the estimate line, the privacy line and the website link
  (`checks/home-afford.mjs`, section 6). The app has no household field (no VA residual income step), so the website's
  household rule has nothing to apply to. A base abroad already showed no top price (0.48.0).
- **Typed amounts (audit #161, app 0.50.16):** a comma counts only between groups of three digits; "25,00" is asked about, never
  read as 2,500 (`affordPlainNumber`, a copy of the website's `src/lib/typed-number.ts`; change that file first).
- WAITING ON THE KIT: the website prints the CFPB sentence under the PMI $0 line (`CONVENTIONAL_MI_NOT_REQUIRED`) and
  HUD's sentence for FHA at $0 down (`FHA_MIN_DOWN_NOTE`); neither is in `kit.words` (live Fort Hood kit, 2026-12-12),
  so the app prints neither. Once the kit carries them, draw them with `AffordWords`. The kit's examples run PMI as a
  flat rate under 20% down, so they do not test the tiers; the check compares the tiers with the website's own math.

