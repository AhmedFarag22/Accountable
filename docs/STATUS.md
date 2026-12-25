# Status

The first version of Accountable is built: all seven phases of `docs/plan.md`, which implement `docs/spec.md` in the River design (`docs/mockups/2-river.html`). `npm test` passes.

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
| `npm test` | Runs all the tests, on their own data. Needs Google Chrome. |

You can use seed, clear and restore while the app is running. Refresh the browser afterwards.

After changing backend code, restart `npm run dev`. After changing frontend code, restart it or use `--live`.

## Your data

Everything is in the `data` folder, which git ignores. It isn't encrypted, so turn on disk encryption (BitLocker on Windows, FileVault on a Mac) before adding real customers. The saved copies are in the same folder, so also copy `data` somewhere else regularly, with the app stopped.

## Checked

- `npm test`: every figure, rule, screen and command in the plan's Proof section.
- Speed, with 500 organizations, 500 contacts, 500 deals and 5,000 activities: every screen opens in under half a second, and search and sort take under 0.1 seconds.
- In Chrome on Windows, by scripts that press real keys and take screenshots: the main tasks using only the keyboard, every screen in grayscale, every screen at 1440 and 1280 pixels wide, and the dashboard and pipeline next to River. At 1440 pixels, the labels they share are in the same place to within 3 pixels, with the same fonts and colors. The sample figures differ, because the app has more sample records than River.
- A first start in a new copy of the project, Ctrl+C, and a later start with no network.

## Not checked

- Mac, Linux, and browsers other than Chrome.
- A screen reader.
- A person using the app. Adding a contact and logging a call take a script a few seconds each, but nobody has timed them by hand against the 30-second goal, or tried to find what needs attention within a minute.
