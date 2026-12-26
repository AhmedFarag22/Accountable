# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the whole product as it stands today. Read this first
- `docs/changes/<branch name>/`: one folder for each change, with its `intent.md` and `plan.md`. Read only the current change's folder, the one named after the branch you're on. The others are history
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Read this before you write or change code
- `docs/STATUS.md`: what's done so far

## Checks

Run `npm run check` before you call a piece of work finished, and fix what it finds. Never weaken a rule to make it pass; if a rule doesn't suit the project, ask first. It checks formatting, lint rules, complexity, types and secrets, then runs `npm test`: the unit tests, which must cover at least 80% of the code, and the end-to-end tests. It takes about 3 minutes, needs Google Chrome and [gitleaks](https://github.com/gitleaks/gitleaks#installing), and never touches the app's own data.

While you work, `npm run check:quick` runs everything except the end-to-end tests, and `npm run format` fixes the formatting.

To run one part: `npm run lint:prettier`, `lint:eslint`, `lint:ruff-format`, `lint:ruff`, `lint:ty`, `lint:secrets`, `typecheck`, `test:scripts`, `test:backend`, `test:frontend` or `test:e2e`.

Update `docs/STATUS.md` when you finish a piece of work
