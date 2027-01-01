# Status

The first version of Accountable is built: all seven phases of `docs/changes/mvp/plan.md`, in the River design (`docs/mockups/2-river.html`). `docs/spec.md` summarizes the whole product as it stands, and `docs/specs/` has the detail, with one file for each area. `npm test` passes.

Dark mode is built too: all four phases of `docs/changes/dark-mode/plan.md`, with screenshots of both modes beside it. The theme is chosen in the user menu, at the right of the top bar.

Sign-in, a shared database, search and a user menu are built, following `docs/changes/multi-user/plan.md`. The full `npm test` passed after each of these steps, and again after the review fixes:

- **Step 1:** the database can be SQLite for practice or Postgres for the team.
- **Step 2:** signing in.
- **Step 3:** who added and last changed each record.
- **Step 5:** the top bar, with a search for organizations, contacts and deals. Products joined it later.
- **Step 6:** the user menu, with the theme (Light, Dark or System) and signing out.

Two checks are left, both listed under "Not checked": a real person saving a record in the team database, and the live address on Render.

The `prepare` branch is merged into `main` too. In it, the code that any business area needs moved out of the CRM's, so that areas such as products, settings and invoices can be built beside it. The app does the same as before. `docs/specs/technical.md` lists what is shared and where it is.

Company settings are built on the `company-settings` branch, following `docs/changes/company-settings/plan.md`. The Settings page, opened from the user menu, holds the company's details for quotes and invoices, which come later. They're in a new `company_settings` table, added by migration 0005, which comes after products' 0004. The branch has been reviewed, and the Important findings are fixed. It hasn't been tried on the team database. **Until `main` has company settings, don't run `npm start`, `npm run seed` or `npm run clear` from the branch.** They would move the team database to version 0005, and the app on `main`, live or not, refuses to start on a newer version.

Products, the team's price list, is built on the `products` branch: steps 1 to 6 of `docs/changes/products/plan.md`. Its review found nothing Important, and one of its three nits is fixed. The other two are open. The team database doesn't have the `products` table yet. The first `npm start` with products in the code adds it, with no sample products. Run that from `main`, not from `company-settings`.

## Set up

1. Install [Node.js](https://nodejs.org) 24 or later. npm comes with it.
2. Install [uv](https://docs.astral.sh/uv/getting-started/installation/). It installs Python if you don't have it.
3. In the project folder, run `npm run dev`.

The first start installs the libraries, which needs the internet, then opens the app at `http://127.0.0.1:5173` with sample data. Choose a made-up teammate to sign in as. Later starts work offline. Press Ctrl+C to stop; if Windows asks "Terminate batch job", answer Y.

### The team database

Only `npm start`, `npm run seed`, `npm run clear` and Render need this.

1. Create a [Supabase](https://supabase.com/dashboard) project that uses JWT signing keys.
2. Turn off "Allow new users to sign up", or anyone could make an account.
3. Add each person under Authentication, Users, with an email and a password.
4. Copy `.env.example` to `.env` and fill in the copy. The file explains each setting.

Render asks for the first three settings when the service is created from `render.yaml`, which has the time zone.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app with the practice database and opens it in the browser |
| `npm run dev -- --live` | The same, but shows changes to the frontend code as you make them. Pages open more slowly. |
| `npm start` | Runs the app at `http://127.0.0.1:8000` with the **team database**, the way Render does |
| `npm run seed` | Resets the **team database** to the sample data, after you type `yes` |
| `npm run clear` | Empties the **team database**, after you type `yes` |
| `npm run seed:practice` | Resets the practice database to the sample data, without asking |
| `npm run clear:practice` | Empties the practice database, without asking |
| `npm test` | Checks formatting, lint rules, types and secrets, and runs all the tests, on their own data. Needs Google Chrome and [gitleaks](https://github.com/gitleaks/gitleaks#installing). |
| `npm run check` | The same as `npm test` |
| `npm run check:quick` | The same, without the end-to-end tests |
| `npm run format` | Fixes the formatting |

Seeding also puts the made-up company's settings back, and clearing leaves them blank. You can seed or clear while the app is running. Refresh the browser afterwards.

A practice database from before products or the company settings has no sample products and blank settings. Run `npm run seed:practice` to see the sample ones.

After changing backend code, restart `npm run dev`. After changing frontend code, restart it or use `--live`.

## Hooks

- **Before each commit:** lefthook formats the staged files, then runs lint, types and gitleaks, in 12 to 20 seconds. A failure stops the commit. `npm install` sets it up, or run `npx lefthook install`.
- **When Claude Code finishes a turn:** `npm run check:quick` runs, in 2 to 5 minutes, depending on how busy the computer is. A failure goes back to Claude Code to fix, once. If browser tests are running, it first waits for them to end, for up to 4 minutes, because the secrets check would take their practice sign-in tokens for real secrets. A browser run that was killed can leave a `.playwright-artifacts` folder in `test-results/`, and then every turn waits the full 4 minutes until that folder is deleted.
- **When Claude Code tries to edit `.env`:** it's blocked, as is any shell command that names the file. Edit `.env` yourself.

The two Claude Code hooks are in `.claude/settings.json`, and other coding agents don't run them.

## Subagents

Two Claude Code subagents are in `.claude/agents/`, and both run on Sonnet. Claude Code loads them when it starts.

- **reviewer:** reviews a branch or a commit against `docs/REVIEW.md` and reports its findings by severity. It has no editing tools, and a hook (`scripts/read-only-hook.mjs`) blocks every shell command that isn't on a short list of ones that only read.
- **ui-check:** checks the running app in the browser against the brand skill and the spec. Start the app first with `npm run dev`. It signs in as a made-up teammate. Its screenshots go in `.playwright-mcp/`, which git ignores.

## CI

On every push to any branch, GitHub Actions (`.github/workflows/ci.yml`) looks for secrets in git's history, then runs `npm run check:quick` on Linux. It leaves out the end-to-end tests, so run `npm run check` on your own computer before each merge.

## Improving the harness

At Deploy, after the review fixes and before the merge, `docs/IMPROVE.md` turns repeated mistakes into rules or checks.

## Your data

- **The team's records** are in Supabase. **There's no undo and no backup:** a deleted record, a seed or a clear can't be reversed. `npm start` works on this data too, from any branch.
- **The practice data** is in `data/practice.db`, which git ignores.
- **Records from the first version** stay in `data/accountable.db`, with its saved copies beside it. The app no longer uses them, and `npm run restore` is gone. The `data` folder isn't encrypted, so if those records are real, turn on disk encryption (BitLocker on Windows, FileVault on a Mac).

## Checked

- `npm test`: formatting, lint rules, a complexity limit of 15, types, secrets, unit test coverage of at least 80%, and all the tests. It also passes with no Supabase settings in the terminal, and with wrong ones.
- Every unit test takes under a second when timed on its own. The slowest takes about 0.9 seconds.
- Speed, in practice with 500 organizations, 500 contacts, 500 deals, 500 products and 5,000 activities: every screen, including Settings, opens within 1 second, and searching and sorting take under 0.2 seconds, including the search in the top bar.
- On the real Supabase project, through the session pooler: the migrations, seeding, search, and adding, editing, moving and deleting records. A stand-in took the place of the token check. Row-level security is on for every table, and Supabase's public Data API returns no rows.
- `npm start` on the same project: the built app starts in about 7 seconds, refuses requests without a sign-in, and turns away a wrong password with a clear message.
- The search in the top bar: 19 searches gave the same results on Postgres 16 as on SQLite. `docs/specs/search.md` has its times on the team database.
- Products on a throwaway Postgres 18 on this computer: the new table, search, archiving, two people adding the same name at once, a seed and a clear. A database that was already set up got no sample products.
- Products by eye, from screenshots in practice at 1280 x 900: the table, the form with an error and a very long name in light mode, and the table, search results, an archived product's page and the empty table in dark mode.
- The screens that products adds or changes, on 2027-01-01, by the ui-check subagent in practice: the table, both forms, active and archived products, search results, Dashboard and Contacts, in light and dark, at 1440 x 900 and 1280 x 900. It found nothing broken or off-brand, and no console errors or failed requests. It doesn't press Archive, Restore or Undo. The end-to-end tests do.
- The team's time zone, Africa/Cairo: the backend and the browser code agree for every half hour of 2026 and 2027, including Egypt's clock changes.
- The Settings page and the user menu, on 2027-01-01, by the ui-check subagent in practice: in light and dark, at 1440 x 900 and 1280 x 900, with the errors, the saved message and the leave question. It found one fault, now fixed: after a refused save, the top bar hid the label of the field to change.
- The screens, on 2026-12-28, by the ui-check subagent in practice: every screen in light and dark, at 1440 x 900 and 1280 x 900, with the top bar, search results, user menu and sign-in screen. There were no console errors or failed requests, and nothing hid behind the bar. The email and password form was looked at separately, with `npm start`, in both themes. These were also looked at in practice, in light and dark, at 1280 x 800: the loading state on Contacts, the error states on Deals and in the search box, and the "Sign in again" dialog over a half-filled contact form, which kept what was typed. With System chosen, the app was light on a light device and dark on a dark one.
- Public sign-ups are off in Supabase, by its own `/auth/v1/settings` address on 2026-12-31 and again on 2027-01-01. The backend's token check also loads the project's real signing key, and its issuer matches the project's. The security advisors show only the two accepted notices, also on 2027-01-01.

These were checked before sign-in and the top bar were added:

- In Chrome on Windows, by scripts that press real keys and take screenshots: the main tasks using only the keyboard, every screen in grayscale, every screen at 1440 and 1280 pixels wide, and the dashboard and pipeline next to River. At 1440 pixels, the labels they share are in the same place to within 3 pixels, with the same fonts and colors. The sample figures differ, because the app has more sample records than River.
- Dark mode, in Chrome on Windows, from screenshots with the sample data: every screen at 1440 and 1280 pixels wide, with forms, a delete question, messages, chart tooltips, a card being dragged, and loading, empty and error states. Some were also checked in grayscale. With `npm run dev -- --live`, the page is plain dark for about 0.1 seconds before the colors load.
- Light mode, compared pixel by pixel with screenshots from before dark mode: only the toggle differs. The loading bars pulse, so they can't be compared exactly.
- The hooks: real commits in a copy of the project, a real Claude Code session ending with a lint error, and real attempts to edit `.env`. The two Claude Code hooks also have unit tests.
- A first start in a new copy of the project, Ctrl+C, and a later start with no network.

## Not checked

- **A real person saving a record** on the team database. Supabase shows that its one account signed in on 2026-12-31, but on 2027-01-01 no record there had been added or changed by a person.
- **Render.** `render.yaml` has been on `main` since 2026-12-31, but nobody has recorded that the app runs there. Its documents say that every native runtime includes Node.js, so the build command can use npm beside Python. Check the live address straight after each merge.
- **Products on the team database.** Use `npm start` from `main`, which has products but not the company settings. It adds the `products` table there.
- By eye, since sign-in and the top bar were added: the dashboard's and pipeline's own loading and error states.
- **The company settings on Postgres.** The tests use SQLite and read the migration's Postgres SQL as text. Straight before the merge, or with a separate Supabase project, start the app with `npm start`, save the settings with a real account, and check Supabase's security advisors.
- Mac, Linux, and browsers other than Chrome. CI runs the unit tests on Linux.
- A screen reader.
- A person using the app. Adding a contact and logging a call take a script a few seconds each, but nobody has timed them by hand against the 30-second goal, or tried to find what needs attention within a minute.

## Review findings

Found on 2026-12-25 by reviewing the branch against `docs/REVIEW.md`. All are fixed, each with a test.

| Severity | Finding | Fix |
|---|---|---|
| Important | A half-typed follow-up date was dropped without a warning | Every date field refuses an incomplete date, with a message beside it |
| Important | Clearing part of the time when editing an activity changed it to now | The same check, and an edited activity must have a time |
| Nit | A completed follow-up given a new date stayed done, so it never returned to the dashboard | A new date makes it to do again |
| Nit | A two-digit year was saved as typed, such as 0027 | Years before 1900 are refused, asking for the year in full |
| Nit | The dashboard said "No deals yet" when the only deals were worth $0 or closed over a year ago | It says so only when there are no deals at all |
| Nit | After an organization was deleted, its deal couldn't be given another without first editing the contact | The deal's contact joins the organization chosen for the deal, and the form says so |
| Nit | Deleting a record asked about unsaved text after the record had gone | It no longer asks |

### Second review

Found on 2026-12-25 by reviewing the branch again, with the fixes above.

| Severity | Finding | Fix |
|---|---|---|
| Important | Restoring a damaged copy replaces good data and reports success | Restore checks the whole copy first, and refuses it if anything can't be read |
| Nit | A damaged database can't be restored over, and the message doesn't say what to do | The message says how to move the damaged file away and restore a copy |
| Nit | Two rules from the first round of fixes aren't in `docs/spec.md` | Added to R17 and R32 |
| Nit | Leaving with only a half-typed date doesn't ask about unsaved changes | It asks, whether closing a form or leaving the page |

### Dark mode review

Found on 2026-12-26 by reviewing the branch against `docs/REVIEW.md`. All are fixed, the first two with a test.

| Severity | Finding | Fix |
|---|---|---|
| Nit | With `npm run dev -- --live`, dark mode flashed white as the page opened | The page is dark before the colors load |
| Nit | In a window under 511 pixels tall, the toggle was cut off | The section links scroll, so the toggle stays in view |
| Nit | The spec didn't say that open tabs can show different modes | Added to its known limits |

### Multi-user review

Found on 2026-12-28 by reviewing the branch against `docs/REVIEW.md`. All are fixed. The fixes to the search box and signing out have tests. The one for the id counters has a test that reads its SQL, and it was also tried on a real Postgres 16: after a seed made to fail, the old code gave duplicate ids and the new code didn't. The test helper and the line above the top bar were checked by hand.

| Severity | Finding | Fix |
|---|---|---|
| Important | A search for a text searched before showed the old answer as if it were current, and Enter could do nothing | Every search checks the records again, and Enter waits for the new answer |
| Nit | Escape didn't cancel an early Enter in the search box | It does now |
| Nit | A seed on Postgres that failed at the last moment could leave the id counters too low, so new records were refused | The counters never move back |
| Nit | A test helper could have replaced the team's records if run by hand with the team's settings | It refuses to run unless practice is on |
| Nit | The browser tests didn't watch a "restarted" browser for errors | Those browsers have the same checks as every other |
| Nit | Signing out left the last person's records in memory for up to 5 minutes | They're removed at once, even during a save |
| Nit | The plan didn't mention that the Stop hook waits for browser tests | Added to its list of files |
| Nit | No test showed that a host name which only ends like the app's own on Render is refused | The test tries one |
| Nit | From the screen check: with the display at 125%, a one-pixel line of the page showed above the top bar when scrolled | The bar covers that pixel |
| Nit | From the screen check on 2026-12-31: while a search ran, and when the box was cleared or a result opened, screen readers were told "0 options available" | The list opens only once there's an answer, and closes before its results go |
| Nit | From the same check: on the dashboard at 1280 pixels wide, a cut-off second line couldn't be read in full | Pointing at it shows all of it |

Also looked at, and left alone:

- An error from Supabase when signing out is ignored, because its library nearly always removes the session before it returns one. The exception is in the second review, below.
- In a window 1280 to 1294 pixels wide, a page long enough to scroll also scrolls sideways a little. This is older than the change, and is now in the known limits in `docs/specs/look-and-feel.md`.

### Second multi-user review

Found on 2026-12-31 by reviewing the branch again. It found no Important bug in the code.

| Severity | Finding | Where it stands |
|---|---|---|
| Important | Public sign-ups were recorded as still on in Supabase | They're off, checked on the live project |
| Important | No real account has signed in and saved a record | The account signed in on 2026-12-31. Saving a record is still to do by hand |
| Nit | If Supabase refuses to renew a session in its last minute, and the person signs out within a minute of that and after it runs out, this tab isn't signed out and shows no message | Not fixed. Confirmed by running the library against a stand-in for Supabase |

### Company settings review

Found on 2027-01-01 by reviewing the branch against `docs/REVIEW.md`. The fixes have unit tests and end-to-end tests.

| Severity | Finding | Where it stands |
|---|---|---|
| Important | Leaving the Settings page during a save offered to discard changes that had already been sent | Fixed. The question says that the save goes on |
| Important | Coming back to the Settings page showed the last visit's settings while the latest loaded, and saving then could undo a teammate's change | Fixed. Each visit waits for the latest settings |
| Nit | If a teammate saves while something is unsaved here, and it's then put back as it was, the fields stay old until the window is next returned to | Not fixed |
| Nit | The page accepts an email address over 320 characters, which the backend refuses | Not fixed |
| Nit | The "Log an activity" form also offers to discard changes that are already being saved. So do the add and edit panels, on the browser's Back button. Found while fixing the first finding, and confirmed with a temporary test | Fixed, with a test for each form. Closing a panel still asks only about that panel while another form is saving |

### Products review

Found on 2027-01-01 by reviewing the branch against `docs/REVIEW.md`. It found nothing Important. All three nits were confirmed by running the app or its code. The first is fixed, with tests.

| Severity | Finding | Where it stands |
|---|---|---|
| Nit | The top bar and the table miss a name whose accented letter is stored the other way, though adding that name again is refused as already in use. The other records' searches did the same | Both searches match an accented letter however it's stored. So do the organization and contact fields in forms, which used to offer to create a second record |
| Nit | A product a teammate has just added, opened from the top bar, says "This product no longer exists" until the list reloads. The other records' pages do the same | Open |
| Nit | After archiving by keyboard, Undo is 34 presses of Tab away with the sample products, and goes after 8 seconds. Restore, under Archived, still works by keyboard | Open |
