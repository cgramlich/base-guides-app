# The app's account: what was built, what Chris must do, how to test

Built 2026-11-24 on the branch `app-same-account` from Chris's decision cards of 2026-11-24
("Yes, account then look", "6-digit code", "Yes, both now", "No social logins") and the
website's finished accounts slice (website repo, branch `accounts-slice-1`:
`src/lib/account.ts`, `account-settings.ts`, `saved-bases*.ts`, `docs/accounts-build.md`).
The code is in `index.html`, sections `ACCOUNT`, `SAVED BASES` and `ACCOUNT SCREENS`.

Wording rule for every public text: the publisher line is the website's word for word, "MilSpo
Living is published by MilSpo Life LLC." (`PUBLISHER_LINE`; Chief's card "App line", 2026-12-04,
audit #95). Nothing about ownership or company structure (Chris, 2026-11-23).

## What a reader gets

- The top bar makes the state obvious (Chris's rule, 2026-11-24, after the first test): a person
  icon and "Sign in" when signed out; the person icon and "Hi Chris" (the first name) when signed
  in, "Hi there" while no name is stored. The address is not in the top bar; it is on the account
  screen. Tapping the entry opens the account screen. While the stored session is still being
  read at launch the entry keeps the signed-out look and swaps once the session is known.
  Nothing is offered on an empty screen: the Saved screen offers "Sign in to keep them on every
  device" only under a list with something in it.
- Sign-in by a code emailed by Supabase Auth (its length is a Supabase Auth setting, 8 on 2026-11-24; the app accepts 6 to 10 digits): the address and "Send me a code", then the
  code field (numeric keypad, one-time-code autofill) and "Sign in". An optional password (from
  0.30.0, section "The password" below). No social sign-in. The first code makes the account.
- The account screen: the name (a "Name" row: "What should we call you?" with Save when the
  account has none - the one-line prompt an account made before the name existed sees - or the
  name and "Change"), email, role (Member / Editor / Owner, from `public.profiles`), the saved
  bases with Remove, "Sign out" (this device only), "Delete my account".
- Saved bases kept in the account once signed in, the same `public.saved_bases` rows the website
  reads, so a base saved in the app or on milspoliving.com shows in both. Signed out, or with
  accounts off, saved bases stay on the device exactly as before.

Not in this slice: any restyle, the ranked list, the checklist ticks (in the account since 0.38.0: "The PCS
checklist" below), the alert choices, a
privacy screen (the app has none; the website's privacy policy is the one place, and each form shows one line,
"We never sell your information.", with a "Privacy policy" link to it: Chris's card "Privacy", 2026-12-22).

## The switch

Accounts are ON when `SUPABASE_PUBLISHABLE_KEY` in the config block of `index.html` is set and
OFF when it is `""`. Off: no "Sign in" anywhere, nothing reaches Supabase, the device list is the
only list. The key is Supabase's publishable key, made for browsers; the two tables it can see
are closed by row level security to the signed-in user's own rows (website migration
`20261123210000_accounts_slice_1.sql`). If supabase-js fails to load from the CDN, accounts are
off for that visit and the rest of the app is unchanged.

ROAD NOT TAKEN: proxying auth through the Railway backend. It would add a hop and a session
store for no security gain; the backend's "keys never reach the client" rule is about secret
keys and still holds.

## Why a code and not the website's link

The website signs in with an emailed link that opens `/auth/callback` on the site. A store app
(Capacitor wrapper, appId `com.baseguides.app`, later) cannot rely on an emailed link opening the
app, and a link completes only on the device that asked for it (the PKCE verifier lives there).
A code is typed wherever the reader is: the web, the installed PWA, the native builds. Same
Supabase Auth, same user, same session storage (supabase-js keeps it in localStorage).

Calls: `signInWithOtp({ email, options: { shouldCreateUser: true, data: { first_name } } })` with NO
`emailRedirectTo` (the `data` is left out when no name was typed), then
`verifyOtp({ email, token, type: 'email' })`. Supabase allows one code
request per address every 60 seconds; that answer is "We sent you a code less than a minute
ago". A wrong, expired or reused code answers "That code did not work. Check the digits or ask
for a new code." The code is never logged; log lines carry a masked address (`c***@gmail.com`).

## Chris's step in the Supabase dashboard (before the first test)

WARNING: without this step readers get an email with a link and NO code, and the app cannot
sign them in.

DONE, and no longer a dashboard step: the website's job `auth-email-templates.yml` sets the email (its
`scripts/accounts/email-templates/sign-in.html`: the 6-digit code, no link). Change it there, not in the dashboard.

Also under Authentication, Providers, Email: "Enable email provider" on (it is). Under
Authentication, Rate Limits: the built-in mailer sends 2 emails an hour per project; the
website's build notes (`docs/accounts-build.md`, dashboard step 3) describe the Resend SMTP
switch that lifts it. The app shares that setting; nothing app-specific to set.

No redirect URL is needed for the app: the code flow never leaves it.

## Saved bases: the facade and the merge rule

`useSavedBases()` gives the screens `{ slugs, inAccount }`, `toggleSavedBase(slug)` is the one
action. Behind it:

- the DEVICE list, browser storage `bg_saved` (an array of slugs), when signed out, when
  accounts are off, or while the account list has not loaded yet;
- the ACCOUNT list, `public.saved_bases`, when signed in and loaded.

Names are looked up from the base list the app already loads (`/api/bases`); a slug the list
does not know (saved on the website for a base the app has no guide for) shows as its slug on
the account screen.

Merge rule (the website's `saved-bases-account.ts`; Chris approved the plan 2026-11-23): when
the account's list first loads on a device with its own list, the account's bases stay; a device
base the account lacks is added while there is room (up to 5, in the device order); nothing is
deleted from the account; the device list is then cleared. Logged as
`[ACCOUNT] saved bases merged: account=N device=M added=K`. Signing out therefore leaves the
device with no saved bases; signing in brings them back.

Cap: an account keeps at most 5 saved bases (the website's limit, because its compare page shows
at most 3 side by side). The app refuses a 6th with "Your account keeps up to 5 saved bases. Remove one
first." The database trigger `saved_bases_limit` is the guarantee; a write the database refuses
is logged (`[SAVED]`) and the list is read again. The device list is NOT capped (Chris's card:
saved bases stay on-device exactly as today when accounts are off); a longer device list is
merged as far as it fits.

## The first name (Chris, 2026-11-24)

The website's name slice, built in parallel, adds one column and one function; the app codes
against this contract:

| Piece | What it is |
| --- | --- |
| `public.profiles.first_name` (text, null, at most 40 characters) | Read with the profile (`select('*')`, the account's own row). |
| `supabase.rpc('set_first_name', { name })` | Trims, caps at 40 and stores the name; answers the stored name, null when blank. |
| `signInWithOtp(..., options.data.first_name)` | The typed name as user metadata; a database trigger copies it into the profile when the account is made. |

The app sends the typed name both ways: as metadata with the code request, and once more through
`set_first_name` right after a code is accepted when the profile has no name yet (an existing
account typing a name for the first time, or a trigger that did not copy it). The Name row on the
account screen writes only through `set_first_name`. Until the website's migration is applied
the function is missing and the row answers "Not available yet", exactly like the delete
functions; sign-in itself is not affected. `FIRST_NAME_MAX_CHARS` (40) caps the boxes so the
stored name is what was typed. Log lines say that a name was saved for a masked address and
never carry the name.

The sign-in screen's version moved to `2026-11-24-c` for the new box: a reader who signed up on
`-b` was never asked for a name and sees the prompt on the account screen instead.

## My base (Chris, 2026-11-24)

The one base the reader calls theirs, so the app can greet them with it and fill it into their own
tools instead of asking them to find their base every time (decision card "Yes, website and app").
The website's migration `profiles_current_base` is the contract for both:

| Piece | What it is |
| --- | --- |
| `public.profiles.current_base_slug` (text, null = none listed, slug shape `^[a-z0-9-]{1,80}$`) | Read with the profile (`select('*')`, the account's own row). |
| `supabase.rpc('set_current_base', { slug })` | A slug sets it, null clears it; answers the stored value. Signed-in readers only, their own row only. |

RULE: one current base per account, set only by the account holder, no history. It is shown
back to its owner (the Home row, the guide screen's button, the account screen's row) and filled
into the reader's own tools (the website's Compare link puts it first, then saved bases). Nothing
else uses it. ROAD NOT TAKEN: a flag on a saved base; the saved list is a capped shortlist and the
current base need not be among the five.

Two stores behind one facade (`useMyBase`, `setMyBase`), as for saved bases: the device value
(`bg_my_base`, `{slug, name}`) while signed out or before the profile is read; the account value
once it is. On a sign-in a device value with no account value is copied up once through the
function (`[ACCOUNT] my base copied up from this device: ok`), then the account wins and the
device value is cleared, so signing out leaves the device with no base listed. Until the
website's migration is applied the function is missing and the app answers "My base is not
available yet", like the name and delete functions.

Where it shows: Home, one row under the hero ("My base: Fort Hood" opens the guide; "No base
listed. Add your base" turns on a picking mode where every card gets a one-tap "This is my
base"); the guide screen, a "This is my base" button beside the bookmark (pressed again it clears,
and the notice names the base it replaced); the account screen, a "My base" row with Change and
Clear, or "Add your base" with a search box.

## The password (optional; Chris 2026-11-26 "Code now, password next", 2026-11-27 "Do next")

The shared contract with the website (2026-11-27). The code stays the main way in; nobody is asked
for a password to use anything.

| Piece | What it is |
| --- | --- |
| Sign-in screen, "Use a password instead" | Address + password, `signInWithPassword({ email, password })`; lands where a code sign-in lands. "Forgot it? Sign in with a code, then set a new one." (there is no reset flow). |
| Account screen, Password row | "Not set" + "Set a password" (new password only), or "Set" + "Change" (new, and an OPTIONAL current box with "Forgot it? Leave this empty: you signed in with a code.", sent as `current_password` only when filled; Chris's card "Forgot flow", 2026-11-27). Every successful set or change also sends `data: { password_set: true }`. |
| Rules | At least 12 characters (`PASSWORD_MIN_CHARS`, said beside every box, enforced by the form), at most 72 (Supabase's limit), Show/Hide, autocomplete `current-password` / `new-password`. |
| Answers | Wrong: "That email and password do not match. Try again or sign in with a code." (never which part). Leaked (`weak_password`, reason `pwned`): "That password has appeared in a data leak. Choose another." Old session (`reauthentication_needed`): "Sign in again with a code, then change it." Current password demanded: "Enter your current password too." and the box appears. |

Chris's Supabase settings (2026-11-27, dashboard, not code): minimum length 12, leaked password
protection on; "secure password change" may be on. A fresh code sign-in passes the reauthentication
check, so a FIRST password set right after one needs nothing else.

WARNING: Supabase does not tell a client whether an account has a password, so the website and the
app keep the same flag in the user's metadata: `user_metadata.password_set`, written `true` with
every successful set or change. The row reads it: true = "Set" + "Change", otherwise "Not set" + "Set
a password". Only when the key is absent (a password set outside both clients, in the dashboard) does
a session opened with a password (the access token's `amr` claim) count as "Set". If the project
demands the current password, the form asks for it after the first refusal.

A password is never logged, never put in an address, and the boxes are emptied after every try.

## The pay grade (Chris 2026-11-27, card "Pay grade": "One pay grade that can be edited with changes like a promotion.")

ROAD NOT TAKEN: the rule until 2026-11-27, "a pay grade stays on the device, never in the account".

| Piece | What it is |
| --- | --- |
| `public.profiles.pay_grade` (text, null) | Read with the profile (`select('*')`); a row without the key means the column is not there yet. |
| `supabase.rpc('set_pay_grade', { g })` | Sets the caller's own row, null clears, answers the stored value. The website's migration `profiles_pay_grade`, applied by the lead. |
| The grades | E-1 to E-9, W-1 to W-5, O-1E to O-3E, O-1 to O-10: a copy of the website's `PAY_GRADES` (`src/lib/pay-grade-rules.ts`). |

Two stores behind one facade (`usePayGrade`, `setPayGrade`): the device (`bg_pay_grade`) while signed
out, before the profile is read, or while the column or function is missing ("Not available yet.
Saved on this device."); the account once the row is read. At sign-in the account's
grade wins, a grade only the phone has is copied up once (`[ACCOUNT] pay grade copied up from this
device: ok`), then the device copy is cleared. The log never carries the grade.

Where it shows: the account screen's "Pay grade" row (Change / Add your pay grade, and where it is
kept), and the guide's housing allowance card: with a grade, "Your rate, E-5" with dependents and
without (the app does not know which applies) and "Change grade"; without one, the calculator as
before with "Set your pay grade to see your rate". ACCURACY: every figure is a row of the backend's
`/api/bah` table; the backend's table stops at O-7 and leaves out O-1E to O-3E, so those grades read
"This table has no rate for O-8. Check the official DoD calculator." and no figure is derived.

## The report date (audit #94, Chief's card "Next work", 2026-12-05; app 0.36.0)

The PCS checklist's date is the website's ONE report date (Chris, decision card "Report date",
2026-11-27: "one date is the right answer, but it needs to be where they can edit it if something
changes"). The auditor set a date in the app and the website's My move said "No report date yet";
from 0.36.0 a signed-in reader's date is the account's, so both show the same one. WAITS for Chief's
approval of the privacy wording: the PR stays a draft until that wording is live.

| Piece | What it is |
| --- | --- |
| `public.profiles.report_date` (date, null, 2000-01-01 to 2100-12-31) | Read with the profile (`select('*')`); a row without the key means the column is not there yet. |
| `supabase.rpc('set_report_date', { d })` | Sets the caller's own row, null clears, answers the stored date. The website's migration `profiles_report_date` (2026-11-27). |
| What the date is | The day the reader reports at the new base: the day the website's checklist counts from (its mark "Arrival", offset 0). Each group of steps is dated from it. |

Two stores behind one facade (`useReportDate`, `setReportDate`): the device (`bg_pcs.moveDate`, the
key the checklist always used, so a date typed before 0.36.0 is kept) while signed out, before the
profile is read, or while the column or function is missing ("Not available yet. Saved on this
device."); the account once the row is read. At sign-in the account's date wins, a date
only the phone has is copied up once (`[ACCOUNT] report date copied up from this device: ok`), then the
device copy is cleared (the website's rule; signing out leaves the phone with no date). `bg_pcs.base`
("Moving to") stays on the phone; the ticks and answers are in the account since 0.38.0 ("The PCS checklist"
below). The log never carries the date; a failed write is logged
by its error code only, because a database message can quote the value.

Where it shows: the PCS checklist (field "Report date"; signed in, a line under it says where the date
is kept, since 0.51.0 while the field is open after "Change", and the "Not available yet" sentence always: "Saved to your account." or the "Not available yet" sentence; Chris's card "Privacy",
2026-12-22) and Home's next step. In 0.36.0 only the field's label changed; since 0.36.1 every word the reader sees says "report date"
(Chief's card "App words", 2026-12-05): "Set your report date", "Enter your report date to put a date on each group
of steps." (until 0.38.0 "on each step."),
"Your report date, <date>, has passed.", "Set a new report date", "Your report date was <date>".

## The PCS checklist (Chief's cards "Next gaps", 2026-12-05, and "Checklist", 2026-12-06; app 0.38.0)

"The app and website need to sync interchangeably" (card "Checklist"). The app shows the website's checklist
(fetched from `https://milspoliving.com/pcs-checklist/data`, format 1) and shares the reader's ticks and answers
with the website through the account. Section PCS CHECKLIST in index.html; every rule below is a port of the
website's `src/lib/pcs-checklist-merge.ts`, `pcs-checklist-account.ts` and `pcs-checklist-answers.ts`.

| Piece | What it is |
| --- | --- |
| `public.pcs_checklist_state` | The website's table (its migration `20261126221000_pcs_checklist_state.sql`): one row per account, `user_id` (key), `ticked_step_ids` (text[], at most 200), `answers` (jsonb, `{}` = not answered yet), `updated_at` (set by a trigger). Row level security: each account reads and writes only its own row. |
| Read | `supabase.from('pcs_checklist_state').select('ticked_step_ids, answers, updated_at').eq('user_id', uid).maybeSingle()`; no row = nothing saved yet. |
| Write | `supabase.from('pcs_checklist_state').upsert({ user_id, ticked_step_ids, answers }, { onConflict: 'user_id' })`, always the whole checklist. |
| Answers | `{ mode: 'answered', answers: { <question id>: true \| false } }`, or `{ mode: 'all', answers: {} }` for "Skip, show every step". A question not answered keeps its steps. |
| On the phone | `bg_pcs_progress` = `{ ticked: [ids], answers: <the same shape> \| null }` while signed out, while the row is read, and while the table is missing; `bg_pcs_list` = the last good checklist and the time it was fetched. |

The merge, once, when the row is first read on a phone holding ticks or answers of its own: ticks of both (a
tick is never lost); answers, the account's where both exist, the phone's for a question only the phone
answered, and the account's choice when either side chose "show every step". The merged checklist is written;
only when that write succeeds is the phone's copy cleared (a merge that changed nothing clears it without a
write). From then on the account wins, and signing out leaves the phone with no ticks (as saved bases).

Writes go one at a time; changes made during a write go as one next write. A failed write keeps the change on
the screen, puts the checklist back on the phone and says so once ("We could not save your last change to your
account. It is still on this phone, and we try again with your next change."). The row is read again when the app comes back into view, at most every 15 seconds,
because two devices ticking at the same moment can overwrite each other's last tick (the website's own limit).

A missing table or column (the website's codes, plus 42703 and PGRST204 for a missing column) keeps the ticks on
the phone with "Not available yet. Saved on this device." Ticks for steps the checklist does not
have are kept in the stored list but never shown or counted (the website drops them when it writes).

Logs: `[PCS] checklist loaded: N groups, N questions, N steps`, `[PCS] merged: account=N device=M together=K
ticks`, `[PCS] account checklist not saved (code X)`, `[PCS] account checklist not available yet (code X)`.
Never a step id, an answer or a user id; a database error by its code only.

WARNING, GOING LIVE: the app must not reach readers before the website's `/pcs-checklist/data` route and its new
privacy words are live. Until then the route does not answer: the screen says the checklist could not load and
links the website's page. Still unsourced: the calendar file is the app's own `PCS_MILESTONES`.

## The bot check (Chris 2026-11-29, cards "Bot guards": "All three layers" and "App": "Update the app first")

Built in 0.34.0, section `BOT CHECK` in `index.html`, from the website's branch `bot-guards`
(`src/components/bot-check.tsx`, `src/lib/account.ts` `withCaptcha`, `src/lib/bot-guard-rules.ts`,
`src/lib/sign-in-newsletter.ts`, `src/app/newsletter/signup/route.ts`; its PROJECT-MEMORY section 253).

What it does, the same as the website's sign-in screen:

- Cloudflare Turnstile above the button of each of the three sign-in forms (the code request, the code
  step, the password form). It starts on the reader's first touch of the form, so a reader who only opens
  the Account tab sends nothing to Cloudflare; the code step opens with its box focused, so its widget starts
  at once. Its height is kept from the first paint (65px; 140px for the compact widget a screen under 340px
  wide gets). Dark in the app's dark mode. Tab reaches it between the fields and the button.
- Its token goes with "Send me a code", "Send a new code" and the password's "Sign in" as
  `options.captchaToken` (supabase-js 2.119.2 sends `gotrue_meta_security.captcha_token`). Checking the
  emailed code needs none. A token is used once; after a request that carried one the widget makes a new one.
- Supabase's `captcha_failed` reads "The form was not sent. Wait until the check above the button is done,
  then send it again." A script that cannot load reads "The check against spam did not load. Reload the page,
  then try again." Both are the website's words (`BOT_GUARD_TEXT`).
- The newsletter box of the sign-in screen sends the session's address and its access token in
  `session_token`, whatever the switch below: the website checks that field from its own switch.
- `sw.js` never answers or stores anything from `challenges.cloudflare.com` (LIVE SERVICES).

The switch is `TURNSTILE_SITE_KEY` in CONFIG. Empty (as released in 0.34.0) = 0.33.10 exactly: no widget,
no request to Cloudflare, the same Supabase request bodies (checked against 0.33.10, below).

What has to happen, in this order (the lead and Chris; nothing here needs a secret):

1. The website's Turnstile widget (Cloudflare dashboard, Managed mode) lists `cgramlich.github.io` among its
   hostnames, beside milspoliving.com. The app must use THAT widget: Supabase checks every sign-in of the
   project against one secret, so a token from a second widget is refused.
2. Its public site key (the website's `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, visible in the live page) goes into
   `TURNSTILE_SITE_KEY`, with an `APP_VERSION` bump, and the app is released.
3. Give installed apps time to update: an open app keeps running the version it started with until it is
   reopened. Until then a reader on 0.33.x sends no token and no `session_token`.
4. The website's `TURNSTILE_SECRET_KEY` needs only 0.34.0 in readers' hands, with or without the key: it
   makes the website refuse the app's newsletter box without `session_token`, which every 0.34.0 sends.
5. Last, Supabase's own switch (Authentication, Bot and Abuse Protection, "Enable CAPTCHA protection",
   Turnstile, with the widget's secret). From then on a code request or a password sign-in with no good
   token is refused, in the app and on the website alike.

WARNING (a store build): inside the Capacitor wrapper the page's hostname is not `cgramlich.github.io`.
Before step 5 matters there, the widget must be seen to draw and pass inside the wrapper with that hostname
on the widget's list, or sign-in fails in the store app.

Privacy: the app has no privacy page of its own; the sign-in screen links the website's
(`https://milspoliving.com/privacy`). The website's proposed item 31 (Cloudflare among its service
providers, "a check against spam on our forms") would cover the app's sign-in screen too; no new privacy
text is in the app.

NOT in the app, on purpose: the website's time trap and trap field (the app sends no email form) and its
"no links in a name" rule for the first name (not in this brief; the website refuses such a name on its own
sign-in screen and drops it in `sendSignInLink`; the app still sends whatever was typed, cut to 40 characters).

## Delete my account (Apple rule 5.1.1(v); Chris 2026-11-23: 30 days, nothing sent while it waits)

The website's delete slice, built in parallel, adds two database functions and one column; the
app codes against this contract:

| Call | What it does |
| --- | --- |
| `supabase.rpc('request_account_deletion')` | Records the request for `auth.uid()`; returns the timestamp. |
| `supabase.rpc('cancel_account_deletion')` | Withdraws it. |
| `profiles.deletion_requested_at` (timestamptz, null when none) | The pending request, read with the profile. |

Screen: the button "Delete my account", then a confirm sheet ("Your account and your saved bases
are removed 30 days from today. Nothing is sent to you while it waits. You can cancel any time
before then by signing in."), then "Deletion requested on <date>. Your account is removed on
<date + 30 days>." with "Cancel deletion". Until the migration is applied, Postgres answers
"function does not exist" (or PostgREST `PGRST202`) and the screen says "Not available yet"; the
profile read uses `select('*')` so a missing column cannot fail it.

## Test procedure (Chris, on a phone and a laptop)

Do not send a code to any address but your own. Every account made while testing is a test
account: delete it in Supabase, Authentication, Users, before the store release.

1. Do the dashboard step above first.
2. Open the app, save one or two bases with the bookmark. Open Saved: "Saved on this device."
   and "Sign in to keep them on every device".
3. Press it (or the person icon). Enter your own address, press "Send me a code". The screen
   moves to the code step.
4. Open the email on any device, type the code, press "Sign in". The account screen shows
   your address, "Member", and the bases from step 2, now in the account. The console (Safari
   or Chrome remote debugging) shows `[ACCOUNT] saved bases merged: account=0 device=2 added=2`.
5. On milspoliving.com (a preview with accounts on), sign in with the same address: the same
   bases are there. Remove one on the website; the app shows it gone after a relaunch (or sign
   out and in).
6. Save a 6th base in the app: "Your account keeps up to 5 saved bases. Remove one first."
7. "Sign out": the top bar shows "Sign in" again and Saved is empty on this device. Sign in
   again: the bases are back.
7a. The name: sign in with "Chris" in the First name box; the top bar reads "Hi Chris" and the
   account screen's Name row shows Chris with "Change". Sign out, sign in with the box empty on
   an account that has no name: "Hi there" and the prompt "What should we call you?"; type a
   name, Save: "Hi <name>". On milspoliving.com the same account shows the same name. If the
   website's name migration is not applied yet, Save says "Not available yet."
8. A second code asked within 60 seconds: "We sent you a code less than a minute ago". A wrong
   code: "That code did not work".
9. "Delete my account", confirm: the pending sentence with the two dates and "Cancel deletion".
   If the website's delete migration is not applied yet: "Not available yet." Cancel it after
   the test, or delete the test user in the dashboard.

10. Password (0.30.0): signed in by code, account screen, Password, "Set a password", a 12-character
   password, Save: "Your password is set." Sign out, "Use a password instead", sign in with it: the
   account screen. A wrong one: "That email and password do not match...". "Change": current + new.
   Try a well-known leaked password (for example "password1234"): the leak sentence.
11. Pay grade (0.30.0, after the website's migration): signed out, set E-5 on a guide's housing
   allowance card, sign in: the account screen's Pay grade row shows E-5 "Saved to your account.";
   milspoliving.com shows the same grade on My move. Change it on the website; the app shows it after
   a relaunch. Before the migration: "Not available yet. Saved on this device."
12. Report date (0.36.0, after the website's migration `profiles_report_date`): signed out, set a
   report date on the PCS checklist, sign in, tap Change beside the date: the line under the field reads "Saved to your
   account."; milspoliving.com shows the same date on My move. Change it
   on the website; the app shows it after a relaunch. Sign out: the field is empty on this phone. Before
   the migration: "Not available yet. Saved on this device."

## Tests run on this branch (2026-11-24)

- The JSX of `index.html` run through Babel standalone 7.23.6 in Node: clean. No new non-ASCII
  text (the five pre-existing lines with a degree sign or a middle dot are untouched).
- Playwright (Chromium, 390 px, the file served locally, the base list from the repo's own
  `data/bases/index.json`):
  - with the real key and the real supabase-js from the CDN: no console errors on load, the
    Sign in entry, the sign-in screen with every sentence of `SIGN_IN_TEXT`, the two steps (the
    code step hidden until a code is sent), the screen version on the element, no horizontal
    overflow, the bad-address message with nothing sent;
  - with a fake `window.supabase` in place of the CDN script (so no mailbox or network): the
    code step after "Send me a code", a wrong code refused, a right code signing in, the
    account screen (address, Member, three bases), the merge log and the cleared device list,
    the save past the cap refused, Remove writing through, a refused insert reloading the list, the
    delete confirm sheet, the pending state with the dates, cancel, sign out emptying this
    device, "Not available yet" when the functions are missing, the too-soon message, a masked
    address and no code in any log line;
  - with the key emptied: no Sign in entry, the device save and the Saved screen as before.
  Screenshots: `app-account-shots/` in the session's scratchpad folder.
- Not tested here: a real code round trip (needs a mailbox and the dashboard step), the
  website's delete functions against the real database, the Capacitor wrapper.
- 2026-11-24, the first name (0.22.0), the same Babel and Playwright set-up: the signed-out top
  bar (icon + "Sign in"), the name box above the email box (optional, 40 characters, given-name
  autofill), the typed name as `signInWithOtp` metadata (none when blank), "Hi Chris" with a
  profile that carries `first_name`, "Hi there" without one, the Name row's Change and Save
  through `set_first_name`, the one `set_first_name` call after a sign-in that typed a name into
  an account without one, "Not available yet." with the function missing (sign-in still
  completes), no name and no full address in any log line, no console errors. Screenshots:
  `app-name-shots/` in the session's scratchpad folder. Not tested: the real trigger and
  function against the database (the website's migration).

The repository has no unit test runner; none was added.

## Tests run for 0.30.0 (2026-11-27, password and pay grade)

- Babel standalone 7.23.6 transform of the app script: clean. No new non-ASCII text.
- Playwright (Chromium, 390 px, the file served locally on port 3270; the base list and Fort Hood's
  guide from the repo, Fort Hood's real `/api/bah` table fetched once and served to the page), 98 of
  98 passed: the sign-in screen with the real supabase-js (version `2026-11-27-b`, the first line "We
  email you a code. A password is optional." (Chris's card "Sign-in line", 2026-11-27), "Use a password
  instead", the 12-character rule: Sign in disabled at 11, enabled at 12, Show/Hide, autocomplete,
  maxlength 72; nothing submitted); the pay grade on the device (set from the card, the table's E-5
  figures, kept over a reload, O-8 with no figure, removed); with a stand-in supabase-js (no network,
  no mailbox): password sign-in wrong and right, "Change" sending `current_password` when the box is
  filled and none when it is left empty, a first
  password sent without it, `data.password_set: true` sent with every set and change, the row read
  from `user_metadata.password_set` (true over a code session = "Set" + Change with the optional
  current box; false = "Not set" even over a password session), the leak and reauthentication sentences, the
  current password asked after a refusal, the pay grade copied up / account wins / column missing / function missing, no
  password or grade in any log line, no console errors from the app.
- At 320 and 390 px: the account screen's password form takes the card's full width, each Show
  button sits beside its box, at least 44 x 44 and inside the screen, with no sideways scroll; the
  sign-in screen's Show the same.
- Not tested here: the real Supabase password calls and settings, the website's pay grade migration.

## Tests run for 0.31.0 (2026-11-27, the newsletter box on the sign-in screen)

- Babel standalone 7.23.6 transform of the app script: clean.
- Playwright (Chromium, 390 px, the file served locally on port 4517, service worker blocked; the
  website's `GET /consent-region` and `POST /newsletter/signup` and Supabase Auth stood in for inside
  the browser: no real sign-up, no email), 17 of 17 passed: the box, "Send me MilSpo Minute", the
  line and "See past issues" (milspo-minute.beehiiv.com), version `2026-11-27-d`, no "weekly" on the
  screen, the box row at least 44 px, no sideways scroll; ticked for a U.S. answer, unticked for a
  Europe answer; no box on the password form; ticked: the code asked for, no signup call, then
  exactly one after the code is accepted, body `email=family@example.com, from=app-sign-in,
  newsletter=yes, website=` (empty); unticked by the reader, and Europe left unticked: no call.
- Not tested here: the live website's answers to this origin (they need the website branch
  `newsletter-signin` live; its own checks run the routes with the app's origin), a real beehiiv call.

## Tests run for 0.34.0 (2026-11-29, the bot check and the newsletter box's session token)

- Babel standalone 7.23.6 transform of the app script: clean. `node --check sw.js`: clean.
- Playwright (Chromium, 390 px and 320 px, the files served locally, service worker blocked except in E;
  Supabase Auth and its tables, the website's `/consent-region` and `/newsletter/signup` and the backend's
  `/api/bases` stood in for inside the browser: no request reached the real Supabase project, no email, no
  sign-up), 70 of 70 passed, with Cloudflare's published TEST site keys (Turnstile docs, "Testing": the
  always-pass and the always-block one) put into copies of the file outside the repository:
  - A. `TURNSTILE_SITE_KEY` empty, against 0.33.10 (origin/main) in the same walk: the email, code and
    password steps' markup identical; both code requests, the code check and the password sign-in send the
    same bodies (`gotrue_meta_security: {}`); no request to Cloudflare; the newsletter post adds only
    `session_token` (the session's access token).
  - B. always-pass key: nothing from Cloudflare until a field is touched; then `api.js?render=explicit` once,
    the widget (flexible, light; dark in dark mode; compact at 320 px), 65 px kept so the button does not
    move, inside the screen, no sideways scroll; the token sent as `gotrue_meta_security.captcha_token` by
    "Send me a code", "Send a new code" (twice: a fresh token after the first) and the password's "Sign in";
    none on the code check; Supabase's `captcha_failed` read as the website's sentence on the code step and
    on the password form (not as a wrong password); `session_token` on the newsletter post; no token, code
    or access token in any log line.
  - C. always-block key: no token, the request goes without one, Supabase's refusal said in the website's
    sentence; Cloudflare's failure handled (logged as "[BOT] the check did not pass (Cloudflare error
    600010).") instead of an uncaught exception.
  - D. Cloudflare's script blocked: "The check against spam did not load. Reload the page, then try again."
    and the code request still goes.
  - E. service worker on: `api.js` came from the network (`fromServiceWorker` false) and no cache holds
    anything from `challenges.cloudflare.com` after two loads (the CDN libraries are there).
  - No page errors in any run. Tab order checked separately: the fields, the widget, then the button.
- Not tested here: Cloudflare's real (non-test) widget and its hostname list, Supabase's real captcha switch,
  the website's real `/newsletter/signup` with its bot guards on, a store build.

## Tests run for 0.36.0 (2026-12-05, the report date, audit #94)

- Babel standalone transform of the app script: clean. `node --check sw.js`: clean.
- Playwright (Chromium, 390 px, the files served locally with a stand-in for the backend's guides; service
  worker blocked; supabase-js replaced in the browser by a stand-in client, and every request to supabase.co
  and milspoliving.com aborted: nothing reached the real Supabase project or the website), 48 of 48 passed:
  - signed out: the label reads "Report date"; no "kept" line; a date is stored in `bg_pcs.moveDate` with
    `bg_pcs.base` kept; the Arrival step falls on it; a date typed key by key ends stored; kept after a
    reload; Home's next step counts to it; clearing it clears only the date;
  - signed in, account empty and a date on the phone: one `set_report_date` call with that date, the phone's
    copy cleared, "Kept in your account and shown on every device you sign in on."; changes and a clear go
    through `set_report_date` (`d` = the day, then null) and nothing is written to the phone;
  - signed in, the account holds a date and the phone another: no write, the account's date shows on the
    checklist and Home, the phone's copy cleared; after "Sign out" the phone shows no date;
  - function missing: "Not available yet. Your report date stays on this phone.", the date kept on the
    phone, not sent again; column missing: the same sentence, nothing sent;
  - a failed write: "That did not work. Try again in a few minutes." and the field goes back to the
    account's date;
  - no log line carries a date; no script errors.
- The checks of 0.35.0 and 0.35.1 (links in guide text, the offline guide, "Moving to", Home's saved list, the
  Compare link) run again on this build: all passed (25, 13 and the link rule over 17,882 guide strings).
- Not tested here: the real Supabase project (the website's migration `profiles_report_date` and
  `set_report_date`), the website's My move showing the app's date, a real phone.

## Tests run for 0.38.0 (2026-12-06, the website's PCS checklist and the shared ticks)

- Babel standalone transform of the app script: clean. `node --check sw.js`: clean.
- `checks/pcs-checklist.mjs` (new; run against the website's checkout, path last): 109 cases, all passed. It cuts
  the PCS CHECKLIST rules, its stores and Home's next step out of index.html and runs them next to the website's
  own code (answers, merge, detail, countdown, for-app): the step rule and the count under all 19,683 answer
  mixes, the merge, the format check, the stores with a stand-in Supabase client (merge, coalesced writes, a
  failed write, missing table and column, the read on coming back into view), the dates and the past-date rule.
  Two deliberate breaks of the step rule were caught (4 failures); breaking the "show every step" merge order is
  not, because that order gives the same answers either way (an "all" answer has none).
- `checks/guide-terms.mjs`: all cases passed.
- Playwright (Chromium, deviceScaleFactor 1, 390 and 1280 px wide; a copy of the app served by
  `python3 -m http.server`; the backend answered from stored guide copies; `**/pcs-checklist/data` answered with the
  website's generated checklist (format 1: 6 groups, 9 questions, 43 steps); supabase-js replaced by a stand-in;
  every other request to supabase.co and milspoliving.com aborted), 82 of 82 passed at each width:
  - every group renders in the website's order with its title; all 43 steps with their sources; the 9 questions;
  - "No" to the pet question hides exactly its 3 steps (40 show), stored as `{ mode: "answered", answers: { pet:
    false } }`; the count is over the reader's steps; a tick and the answer survive a reload;
  - Home's next step is the website's first step, "As soon as you have orders, by March 17, 2027." for a report
    date of June 15, 2027; ticking it moves Home to the next one; the groups are dated by, from June 1, from
    June 15 (the report date) and by July 15, 2027;
  - the route answering 500, and no connection: the phone's copy shows with "Showing the copy kept on this
    phone, loaded <date>."; a format 2 answer: nothing of it shows, the copy is kept and not replaced;
  - no copy and no answer: "Open the PCS checklist on milspoliving.com" (the website's page), and Home says
    "The PCS checklist could not load." with no step;
  - signed in: ticks of both written once (`check-orders` from the account first), the phone's answer kept, the
    phone's copy cleared, "Your progress is saved to your account."; a new tick writes the whole list; table
    missing: "Not available yet. Your progress stays on this phone.", nothing sent; a refused write: the tick
    stays, the checklist goes back on the phone, one try, no loop;
  - no page errors; no sideways scroll; the `[PCS]` lines carry counts and error codes only.
- Not tested here: the website's real route (not live yet), the real Supabase table, a real phone, two devices
  at once.

## The code step survives a reload (0.50.10, Chris, card "Sign-in fixes", 2026-12-26)

A phone can reload the app while the reader is in the mail app. The code step is now kept in the tab
(`CODE STEP KEPT` in `index.html`: the rules, what is kept, when it is forgotten; the website's
`src/lib/sign-in-code-step.ts` has the same rules). The code itself is never kept. A refused code puts
the cursor back in the box, a new code empties it, and "Send a new code" counts down one minute.
Check: `node checks/sign-in-code-step.mjs`.

## Both ways to sign in on one screen, and Apple's text shortcuts (0.50.11, Chris, in chat, 2026-12-29)

- The password form stands under the code request, where it was behind "Use a password instead" (now a jump to it). WHY: a
  password manager fills a box only when the box is on the screen. Same words and screen version as the website
  (cgramlich/milspoliving#1160, docs/memory/2026-12-29-sign-in-both-ways.md there). Nothing about how a code or a password is
  checked changed. A message stands under the form it belongs to.
- The address and first-name boxes no longer say spellCheck={false}: Safari then switches Apple's Text Replacement off in the
  box (WebKit bug 214493, open on 2026-12-29). The password box keeps it.
- Not tested on a real iPhone.

## The sign-in button waits for the spam check (0.50.13, Chris, card "Form fix", 2026-12-29: "A")

- A button pressed before Cloudflare's check is done says "One moment. We are finishing a check against spam, then this
  sends by itself.", and sends once the check is done. It used to answer "The form was not sent".
- After 10 seconds, or when the check could not load, the request goes as before and that sentence shows.
- Checking the emailed code never waits. "Send a new code" does. A form that leaves the screen while it waits sends nothing.
- The website's rule and words: cgramlich/milspoliving#1191, docs/memory/2026-12-30-bot-check-waits.md there.

## One short sign-in form under two tabs (0.50.12, Chris, in chat and on two cards, 2026-12-29)

- "Make the app match the website": one address box under two tabs. "I am new" (Create an account, the newsletter box, "Create my
  account") and "I have an account" (Sign in, "Send me a code", "Sign in with a password instead"). Both send the same code, so
  the wrong tab still works. The top bar's "Sign in" opens the second; "Sign in to keep them on every device" opens the first.
- After the code that makes an account: "Your account is ready", with an optional password ("Save password" or "Skip and keep using
  codes"). New means that this code confirmed the address (`isFirstSignIn`).
- It replaces the two forms of 0.50.11 and the "First name" box (2026-11-24): a reader with no name is asked on the account
  screen, "What should we call you?".
- Same words and screen version (2026-12-29-b) as the website (cgramlich/milspoliving#1164,
  docs/memory/2026-12-29-sign-in-one-form.md there). How a code or a password is checked did not change.
- Not tested on a real iPhone.
