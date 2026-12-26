# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the whole product as it stands today. Read this first
- `docs/changes/<branch name>/`: one folder for each change, with its `intent.md` and `plan.md`. Read only the current change's folder, the one named after the branch you're on. The others are history
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Read this before you write or change code
- `docs/STATUS.md`: what's done so far

## Tests

Run `npm test` before you call a piece of work finished, and fix what fails. It runs the type check and all the unit tests, then the end-to-end tests, and fails if any fail. It takes about 2 minutes, needs Google Chrome, and never touches the app's own data.

To run one part: `npm run typecheck`, `test:scripts`, `test:backend`, `test:frontend` or `test:e2e`.

Update `docs/STATUS.md` when you finish a piece of work
