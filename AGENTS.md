# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

## Tests

Run `npm test` before you call a piece of work finished, and fix what fails. It runs the type check and all the unit tests, then the end-to-end tests, and fails if any fail. It takes about 2 minutes, needs Google Chrome, and never touches the app's own data.

To run one part: `npm run typecheck`, `test:scripts`, `test:backend`, `test:frontend` or `test:e2e`.

Update `docs/STATUS.md` when you finish a piece of work
