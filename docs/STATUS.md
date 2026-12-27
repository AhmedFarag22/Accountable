# Status

The first version of Accountable is built: all seven phases of `docs/changes/mvp/plan.md`, in the River design (`docs/mockups/2-river.html`). `docs/spec.md` summarizes the whole product as it stands, and `docs/specs/` has the detail, with one file for each area. `npm test` passes.

Dark mode is built too: all four phases of `docs/changes/dark-mode/plan.md`, with screenshots of both modes beside it. The toggle is at the bottom of the sidebar.

Sign-in and going online come later (`docs/TECH_STACK.md`).

## Set up

1. Install [Node.js](https://nodejs.org) 24 or later. npm comes with it.
2. Install [uv](https://docs.astral.sh/uv/getting-started/installation/). It installs Python if you don't have it.
3. In the project folder, run `npm run dev`.

The first start installs the libraries, which needs the internet, then opens the app at `http://127.0.0.1:5173` with sample data. Later starts work offline. Press Ctrl+C to stop; if Windows asks "Terminate batch job", answer Y.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app and opens it in the browser |
| `npm run dev -- --live` | The same, but shows changes to the frontend code as you make them. Pages open more slowly. |
| `npm run seed` | Saves a copy, then resets to the sample data |
| `npm run clear` | Saves a copy, then leaves an empty CRM for your own data |
| `npm run restore` | Lists the saved copies |
| `npm run restore <file>` | Saves a copy, then restores the one named |
| `npm test` | Checks formatting, lint rules, types and secrets, and runs all the tests, on their own data. Needs Google Chrome and [gitleaks](https://github.com/gitleaks/gitleaks#installing). |
| `npm run check` | The same as `npm test` |
| `npm run check:quick` | The same, without the end-to-end tests |
| `npm run format` | Fixes the formatting |

You can use seed, clear and restore while the app is running. Refresh the browser afterwards.

After changing backend code, restart `npm run dev`. After changing frontend code, restart it or use `--live`.

## Hooks

- **Before each commit:** lefthook formats the staged files, then runs lint, types and gitleaks, in about 12 seconds. A failure stops the commit. `npm install` sets it up, or run `npx lefthook install`.
- **When Claude Code finishes a turn:** `npm run check:quick` runs, in about 45 seconds. A failure goes back to Claude Code to fix, once.
- **When Claude Code tries to edit `.env`:** it's blocked, as is any shell command that names the file. Edit `.env` yourself.

The two Claude Code hooks are in `.claude/settings.json`, and other coding agents don't run them.

## Subagents

Two Claude Code subagents are in `.claude/agents/`, and both run on Sonnet. Claude Code loads them when it starts.

- **reviewer:** reviews a branch or a commit against `docs/REVIEW.md` and reports its findings by severity. It has no editing tools, and a hook (`scripts/read-only-hook.mjs`) blocks every shell command that isn't on a short list of ones that only read.
- **ui-check:** checks the running app in the browser against the brand skill and the spec. Start the app first. Its screenshots go in `.playwright-mcp/`, which git ignores.

## CI

On every push to any branch, GitHub Actions (`.github/workflows/ci.yml`) looks for secrets in git's history, then runs `npm run check:quick` on Linux. It leaves out the end-to-end tests, so run `npm run check` on your own computer before each merge.

## Improving the harness

At Deploy, after the review fixes and before the merge, `docs/IMPROVE.md` turns repeated mistakes into rules or checks.

## Your data

Everything is in the `data` folder, which git ignores. It isn't encrypted, so turn on disk encryption (BitLocker on Windows, FileVault on a Mac) before adding real customers. The saved copies are in the same folder, so also copy `data` somewhere else regularly, with the app stopped.

Restore refuses a damaged copy. If your own data file is damaged, stop the app, move `data/accountable.db` to another folder, then restore a saved copy.

## Checked

- `npm run check`: formatting, lint rules, a complexity limit of 15, types, secrets, unit test coverage of at least 80%, and all the tests. `scripts/dev.mjs` has no unit tests, so the coverage figure leaves it out.
- `npm test`: every figure, rule, screen and command in the Proof section of `docs/changes/mvp/plan.md`.
- Speed, with 500 organizations, 500 contacts, 500 deals and 5,000 activities: every screen opens in under half a second, and search and sort take under 0.1 seconds.
- In Chrome on Windows, by scripts that press real keys and take screenshots: the main tasks using only the keyboard, every screen in grayscale, every screen at 1440 and 1280 pixels wide, and the dashboard and pipeline next to River. At 1440 pixels, the labels they share are in the same place to within 3 pixels, with the same fonts and colors. The sample figures differ, because the app has more sample records than River.
- Dark mode, in Chrome on Windows, from screenshots with the sample data: every screen at 1440 and 1280 pixels wide, with forms, a delete question, messages, chart tooltips, a card being dragged, and loading, empty and error states. Some were also checked in grayscale. With `npm run dev -- --live`, the page is plain dark for about 0.1 seconds before the colors load.
- Light mode, compared pixel by pixel with screenshots from before dark mode: only the toggle differs. The loading bars pulse, so they can't be compared exactly.
- The hooks: real commits in a copy of the project, a real Claude Code session ending with a lint error, and real attempts to edit `.env`. The two Claude Code hooks also have unit tests.
- A first start in a new copy of the project, Ctrl+C, and a later start with no network.

## Not checked

- Mac, Linux, and browsers other than Chrome.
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
