# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: a short summary of the whole product as it stands today, with an index of the area files. Read this first
- `docs/specs/`: the detail, with one file for each product area, such as `docs/specs/deals.md`. Read only the ones the current change touches
- `docs/changes/<branch name>/`: one folder for each change, with its `intent.md` and `plan.md`. Read only the current change's folder, the one named after the branch you're on. The others are history
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Read this before you write or change code
- `docs/STATUS.md`: what's done so far

## Checks

Run `npm test` before you call a piece of work finished, and fix what it finds. Never weaken a rule to make it pass; if a rule doesn't suit the project, ask first. It checks formatting, lint rules, complexity, types and secrets, and runs every unit test (scripts, backend and frontend), which must cover at least 80% of the code. If all of that passes, it runs every end-to-end test. It fails if anything fails. `npm run check` is the same command. It takes 8 to 10 minutes, needs Google Chrome and [gitleaks](https://github.com/gitleaks/gitleaks#installing), and never touches the app's own data.

Fix the cause of a failure; never skip, delete or loosen a test to make it pass.

Prove that a new test or screenshot checks what it claims to. Break the code a test covers, see it fail for that reason, then restore the code. Look at each screenshot before you rely on it. Check that a test doesn't pass by luck of where it looks: try a scrolled page, and other settings in the terminal

Test scrolling and focus in an end-to-end test. Unit tests have no real layout, so both can behave differently in Chrome

Test the wait, not only the result. For each new load or save, hold back the reply in a test. While it waits, leave the page, come back to it and use whatever still works. Nothing old may look current, and nothing on the page may say something untrue

When a test checks that something is in view, check that nothing covers it, such as the top bar or a message. Check its label and the text beside it too

Before you state what a library does, in a finding, a document or a comment, run it or follow its code to the end, including what it does after an error

While you work, `npm run check:quick` runs everything except the end-to-end tests, and `npm run format` fixes the formatting.

CI (`.github/workflows/ci.yml`) runs `npm run check:quick` on every push, so the end-to-end tests run only on the person's computer. Run `npm run check` before each merge.

To run one part: `npm run lint:prettier`, `lint:eslint`, `lint:ruff-format`, `lint:ruff`, `lint:ty`, `lint:secrets`, `typecheck`, `test:scripts`, `test:backend`, `test:frontend` or `test:e2e`.

Hooks run some of this for you:

- Before each commit, lefthook (`lefthook.yml`) formats the staged files, then runs lint, types and gitleaks. Don't skip it with `--no-verify`
- When Claude Code finishes a turn, `scripts/stop-hook.mjs` runs `npm run check:quick` and sends back any failure once. Fix it before you stop again, because the second stop isn't checked. If agents share the folder, the failure may be someone else's unfinished edit or deliberate break. Ask its owner before you change anything. Don't end a turn while a check you started is running
- `scripts/env-hook.mjs` blocks Claude Code's edits to `.env`, and every shell command that names it. Only the person edits `.env`

Update `docs/STATUS.md` when you finish a piece of work. Don't write there whether a branch is merged, because that goes out of date at the merge and git already shows it

Before you rely on a note in `docs/STATUS.md` that something is still wrong or not done, check it against git or the service itself

Keep the spec up to date in the same change as any new behavior, including review fixes and limits that the plan accepts. Update every file in `docs/specs/` that the change affects, and `docs/spec.md` if its summary or index changes

When the person corrects you, or a check catches a mistake, add it to "Seen once" in `docs/IMPROVE.md` straight away, because a later session can't see this one

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`
