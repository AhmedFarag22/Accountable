# Plan: the Accountable MVP

This plan builds `docs/spec.md` in seven phases. R numbers point to the spec's requirements, which hold the detail. The plan adds what the spec leaves open.

## Files that change

Everything here is new except `.gitignore` and `docs/STATUS.md`. No other existing file changes.

**Root**
- `package.json`, `package-lock.json`: the npm commands, with `frontend/` as a workspace
- `pyproject.toml`, `uv.lock`: Python 3.12 and the backend's libraries
- `playwright.config.ts`: end-to-end tests in the installed Chrome
- `.gitignore`: add `data/`
- `docs/STATUS.md`: setup, commands, how to restore a copy, and what was checked by hand

**`scripts/`** (plain Node.js)
- `dev.mjs`: checks the computer, installs if needed, starts both servers, opens the browser
- `checks.mjs`, `checks.test.mjs`: the Node.js, uv and port checks, with their messages

**`backend/`** (the Python package, always run from the project root as `backend.main`)
- `main.py`, `config.py`, `clock.py`, `errors.py`: the app and its access checks, the data folder, the date and time, and the error shape
- `startup.py`, `commands.py`: preparing the database, and seed, clear and restore
- `db/`: the database code
  - `database.py`, `tables.py`, `copies.py`: the connection, the five tables, saved copies
  - `migrations/`: the first migration
- `crm/`: the sales features
  - `organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `dashboard.py`: the addresses and queries for each
  - `stages.py`, `schemas.py`, `sample_data.py`: the stage rules, the request and response shapes, the sample data
- `tests/`: the pytest tests, and `stage_cases.json`, which the frontend's tests read too

**`frontend/`**
- `package.json`, `index.html`, `vite.config.ts`, `tsconfig.json`
- `src/main.tsx`, `src/routes.tsx`, `src/theme.css`: start-up, page addresses, the brand as a Tailwind theme
- `src/organizations/`, `src/contacts/`, `src/deals/`: each record's table page, record page and form
- `src/activities/`: the activity form and the timeline
- `src/pipeline/`: the board, its cards, and `board.ts`, which works out the order and figures
- `src/dashboard/`: the river, charts and lists
- `src/components/`: pieces that several sections share: sidebar, table, form panel, search-and-create field, date field, delete question, labels and messages
- `src/api/`: requests, types, loading and saving
- `src/lib/`: `money.ts`, `dates.ts` and `stages.ts`, plain functions with no React
- `*.test.ts`, `*.test.tsx`: beside the code they test

**`e2e/`**
- `servers.ts`, `fixtures.ts`: servers, ports and a temporary data folder for each test worker, with the same fixed date in the backend and the browser
- `*.spec.ts`: the end-to-end tests in Proof

**Keeping the structure simple**
- In the backend, the top-level files use `crm/` and `db/`, and `crm/` uses `db/`, never the reverse. Both can use `config.py`, `clock.py` and `errors.py`.
- Each record's addresses and queries stay together in one file. There are no service or repository layers, shared base classes or `utils` folders.
- Split a file only when it becomes hard to follow. `deals.py` is the likeliest.
- A later business area, such as invoicing, gets its own folder beside `crm/`.

## Order of work

Build each phase with its tests; Proof gives the phase for each one. A phase is done when `npm test` passes and the app opens with no console errors. Then mark it done here and update `docs/STATUS.md`.

A requirement appears in every phase that builds part of it. These rules apply to every screen, along with the brand skill:
- It has loading, empty and error states (R5).
- It works by keyboard, and anything shown by color also has a word, number or icon (R6).
- From Phase 3 on, saves follow R2 and money follows R3.

### Phase 1: One command opens an empty app (R1, R4, R40) - done
- `npm run dev` checks Node.js, uv and both ports, waits for the backend, then opens the browser. It installs only when a lockfile has changed, so later starts need no internet.
- The backend has its host, origin and JSON checks and the error shape. Vite passes `/api` to `127.0.0.1:8000`.
- The sidebar, page addresses, brand theme and bundled fonts.
- `npm test` runs a first test of each kind. `ACCOUNTABLE_DATA_DIR` and `ACCOUNTABLE_NOW` give the tests their own data folder and fixed date.
- By hand on Windows: start from a fresh copy, stop with Ctrl+C, then start again with the network off.

### Phase 2: Safe data and the stage rules (R21, R37 to R39, R41) - done
- The five tables with their checks, and the first migration. The connection uses `autocommit=False`, so a change that fails partway can be undone.
- The stage rules as one function that doesn't touch the database. Create, edit, move and the sample data all use it.
- Sample data that obeys the app's own rules, such as a won deal's contact being a customer.
- Saved copies, then seed, clear and restore. Restore checks the chosen file, copies the current data, updates a temporary version of the file to the current tables, then loads it in one step.

### Phase 3: Tables, forms and deletes (R2, R3, R8 to R22, R27) - done
- Organizations first, then contacts, then deals. Each gets its addresses, table, form and delete question. Names link to record pages, which arrive in Phase 4.
- Saving a deal applies the stage rules: it adds the timeline entry, makes a won deal's contact a customer, and puts a new or restaged deal at the top of its column.
- Every route commits before it returns, so nothing is reported as saved too early.
- Tables need `sortDescFirst: false`, `enableSortingRemoval: false` and `sortUndefined: 'last'`, with blanks passed as `undefined`. TanStack Table's defaults don't meet R9.
- Search, sort, filter and page changes replace the current address, so Back leaves the table in one step. A new search starts at page 1, and the status counts follow the search.
- A deal's contact must belong to its organization, unless neither has changed since the last save (R17).
- A new name that matches an existing record, ignoring case, uses that record. A double click then can't create two.
- Choosing the deal's saved stage again in the form brings back its saved probability and close date.
- The question about unsaved changes covers closing the panel, leaving the page and closing the tab.

### Phase 4: Record pages, activities and follow-ups (R11, R13, R14, R18 to R20, R28 to R32) - done
- The three record pages, with contacts and deals added from the organization's page. They show late deals and missing links the way the tables do.
- The timeline, with the activity form always open above it. A contact's timeline includes their deals.
- "When it happened" shows "Now" until it's changed, and the backend fills in the time on saving. A page left open for an hour still records the right time.
- Notes, calls and emails can be edited, deleted and marked done, with the same limits, delete question and unsaved changes question as the other forms. Stage entries can't be changed.

### Phase 5: Pipeline (R13, R18, R21, R23 to R27) - done
- Start with a trial: 500 plain cards using `@dnd-kit/react`, moved by mouse and by keyboard. Style the board once that works.
- The move address, which applies the stage rules and renumbers the affected columns in one transaction. It works for deals with a blank link.
- The board shows the saved deals with any unsaved moves applied on top, worked out by one function in `board.ts`. If a save fails, its move drops out, so the card and figures go back.
- Moves save one at a time through a TanStack Query mutation `scope`, and the deals load again after each.
- Space picks up and drops a card, the arrow keys move it, Escape cancels, and Enter opens the deal.

### Phase 6: Dashboard (R1, R33 to R37) - done
- One request returns every figure, so they all describe the same moment. Totals are sent unrounded, and the frontend rounds them once with the function the board uses.
- Build from the top: key figures and river, the three lists, then the three charts.
- "The next 7 days" runs from today to 7 days from now. The funnel leaves out deals closed before this date last year.
- The river is drawn in SVG, because Recharts' funnel has a different shape. If a band is too thin for its amount, the amount goes above it.
- The spec asks for three things River doesn't show: every row links to its record, marking a follow-up done has an Undo, and the charts cover the last 12 months, which can span two years.

### Phase 7: Finish (R6, R7) - done
- Run the speed test and fix what's slow.
- Use the whole app with only the keyboard, then look at every screen in grayscale to check that nothing depends on color.
- Compare each screen with River at 1440 x 900, and check the layout at 1280 pixels wide.
- Do the checks by hand in Proof, then finish `docs/STATUS.md`.

## Risks

1. **The pipeline is the riskiest step.** Quick moves and failed saves can leave the board out of step with the database. That is why Phase 5 opens with a trial and keeps its rules in a function that tests can check without a browser.
2. **The drag-and-drop library is young.** `@dnd-kit/react` is at version 0.5. The older `@dnd-kit/core` has had no release since December 2024, and the documentation now describes the new one. Only `src/pipeline/` uses it, so if the trial fails, the older one can take its place.
3. **Restoring could damage real data.** In a test on this computer, Windows refused to replace the database file while it was open. SQLite's own backup function restored into the open file safely, so copies and restores use that.
4. **A later migration could delete linked records.** Alembic changes a SQLite table by dropping and rebuilding it. In a test here, dropping a table with links enforced deleted every record linked to it. Migrations run with links off.
5. **"Saved" could appear before the save.** By default, FastAPI runs a shared connection's closing code after it sends the reply. A commit placed there could fail after the app said "saved".
6. **Losing the internet could stop the app saving.** TanStack Query pauses when the computer is offline, even though the backend is on the same computer. Set `networkMode: 'always'`.
7. **The stage rules exist twice,** because the form and board show the result before it's saved. The backend decides, and both sets of tests run the same cases from `stage_cases.json`.
8. **Dates can slip by a day.** JavaScript reads `2026-12-25` as midnight UTC, which is still the day before in America. All dates go through `dates.ts`.
9. **Speed is harder on the development server,** which is what `npm run dev` runs. If the app misses R7, `npm run dev` can build the frontend first and serve that.
10. **Windows can leave a server running after Ctrl+C,** so the next start finds the port in use. The backend runs without auto-reload, which makes this less likely, and Phase 1 checks it.
11. **Several libraries have new major versions,** including TanStack Table 9, React Router 8 and TypeScript 7. Follow their current documentation, because older examples may not work.
12. **R40 can't be met exactly as written.** `npm run dev` can't report a missing Node.js, because npm comes with it. `docs/STATUS.md` will start with installing Node.js.
13. **Only Chrome on Windows gets tested here.** `docs/STATUS.md` will list Mac, Linux and other browsers as unchecked.

## Proof

`npm test` runs the type check, the unit tests, then the end-to-end tests, and fails if any fail. The tests have their own ports, a temporary data folder and the fixed date 2026-12-25. They never touch `data/`. Where a test names two phases, each part is written in its own phase.

### Unit tests: start-up (Node.js's own test runner)
- `checks.test.mjs` (Phase 1): old Node.js, missing uv, old uv and a port in use each get their own message and fix.

### Unit tests: backend (pytest)
- `test_clock.py` (Phase 1): with no fixed date set, today is the computer's local date, even when the date in UTC is different.
- `test_api.py` (Phases 1 and 3): other hosts, other origins and requests that aren't JSON are refused, and every error has the one shape. From Phase 3, a failed commit is reported as an error.
- `test_stages.py` (Phase 2): every case in `stage_cases.json`: usual and hand-set probabilities, Won and Lost fixed at 100% and 0%, close dates on closing and reopening, no future close date on a closed deal, Won to Lost and back, deals created as Won or Lost, when the contact becomes a customer, and the timeline wording.
- `test_sample_data.py` (Phase 2): the amounts and variety in R41, and no broken rules, for data created on January 1, February 29 and December 31.
- `test_commands.py` (Phase 2): seed, clear and restore while the app has the database open; a cleared database stays empty after a restart; a failed copy or a failure partway changes nothing; an older copy is updated; a file that isn't a copy is refused.
- `test_migrations.py` (Phase 2): the migrations build the same tables as `tables.py`, save a copy first, and keep linked records.
- `test_records.py` (Phase 3):
  - Required fields, lengths, money, emails, websites, and probability as a whole number from 0 to 100.
  - New names saved with the form or not at all. A contact created in the deal form joins that organization as a lead.
  - A contact from another organization refused, but a saved pair still valid after the contact moves.
  - A blank link must be filled in at the next edit.
  - Saving a deal as Won makes its contact a customer and adds the timeline entry.
- `test_deletes.py` (Phases 3 and 4): the counts in the question match what is removed and kept. Activities are added in Phase 4.
- `test_positions.py` (Phases 3 and 5): new deals and stage changes in the form go to the top. From Phase 5, moves to the top, middle, end, an empty column and the same place, and a move of a deal with a blank link.
- `test_activities.py` (Phase 4): the length limit, no future dates, stage entries can't be changed, a contact's timeline includes their deals, and newest first even when times match.
- `test_dashboard.py` (Phase 6): every figure against a hand-worked example; a year end, a month with no wins, a lost deal and an old one in the funnel; late, due today and 7 days away.

### Unit tests: frontend (Vitest)
- `money.test.ts` (Phase 3): `$48,000`, cents only when a deal has them, totals rounded once.
- `dates.test.ts` (Phase 3): the same day in time zones behind and ahead of UTC, "Late 1 day" and "Late 5 days".
- `stages.test.ts` (Phase 3): every case in `stage_cases.json`.
- `labels.test.tsx` (Phase 3): every stage, status, late and overdue label includes its word.
- `DataTable.test.tsx` (Phase 3): search, both sort directions, blanks last, stages in pipeline order, 50 rows a page, and the view kept in the address.
- Form tests (Phases 3 and 4): required fields, errors beside their fields, typing kept after a failed save, "Create" for a new name only, and the question about unsaved changes. In the deal form, changing the stage updates the probability and close date at once, and changing it back restores them. The activity form joins in Phase 4.
- Screen tests (each screen's phase): loading, empty and error states, with the empty state saying how to add the first record. Saving still works while the browser says it's offline.
- `board.test.ts` (Phase 5): order, column figures and board totals after each kind of move, with several moves waiting, and with one of them failing.

### End-to-end tests (Playwright), by success criterion
Any unexpected console error fails the test.
- `start.spec.ts` (1; Phases 1 and 6): `/` opens the dashboard, and the sidebar reaches every section. By Phase 6, every section shows sample data.
- `records.spec.ts` (2; Phase 3): add, search, sort, edit and delete each kind of record, with every change kept after a refresh and a restart. Canceling a form leaves nothing behind. Late deals are labeled in the table.
- `commands.spec.ts` (9; Phase 3): with the app open, clear, add a first record, restart, restore the copy, then reset to the sample data.
- `links.spec.ts` (3; Phases 3 and 4):
  - Phase 3: the status filter and its counts, and links left blank by a delete.
  - Phase 4: clicking a name opens its page, each page shows its linked records, a late deal's page says so, and an organization's open value and won revenue match its deals.
- `activities.spec.ts` (5; Phase 4): the form shows without opening anything; log, edit and delete on a contact and a deal; stage entries appear.
- `pipeline.spec.ts` (4; Phase 5):
  - A card shows its name, organization, value, probability and close date, and clicking it opens the deal.
  - Moves by mouse and keyboard to another column, an empty one and a new place in the same one, kept after a refresh and a restart.
  - Figures change before the save finishes, and a failed save goes back.
  - Adding in a column, and late deals.
- `dashboard.spec.ts` (5, 6, 10; Phase 6):
  - The figures match the tables, and change after a win and a new follow-up.
  - A follow-up stays until it's done, and Undo brings it back.
  - Every deal, contact and activity listed opens its record.
  - Late deals and follow-ups show without scrolling at 1440 x 900. Long lists scroll inside their panel and show their total count.
- `speed.spec.ts` (R7; Phase 7): with 500 of each record and 5,000 activities, screens are usable within 1 second, and search and sort respond within 200 ms. It runs alone, after the others.

### By hand
- Use every section and action in Chrome as a salesperson would, and compare each screen with River and the brand (7, 8, 12).
- Time adding a contact and logging a call, each under 30 seconds (11).
- Find what needs attention within a minute of opening the app (10).

### Where each requirement is built and tested
- R1: Phases 1 and 6. `start.spec`
- R2: Phases 3 to 6. `test_api`, `records.spec`
- R3: Phases 3 to 6. `money.test`
- R4: Phase 1. `test_clock`, `dates.test`
- R5: every phase. Screen and form tests
- R6: every phase, final check in Phase 7. `labels.test`, `pipeline.spec`, by keyboard and in grayscale by hand
- R7: Phase 7, with a trial in Phase 5. `speed.spec`
- R8, R9, R10: Phase 3. `DataTable.test`
- R11: Phases 3 and 4. `records.spec`, `links.spec`
- R12: Phase 3. `links.spec`
- R13: Phases 3, 4 and 5. `dates.test`, `records.spec`, `links.spec`, `pipeline.spec`
- R14: Phases 3 and 4. `test_records`, `test_activities`
- R15: Phase 3. `test_records`
- R16: Phase 3. `test_records`, form tests, `records.spec`
- R17: Phase 3. `test_records`
- R18: Phases 3, 4 and 5. `test_records`, `test_positions`, `links.spec`
- R19: Phases 3 and 4. Form tests
- R20: Phases 3 and 4. `test_deletes`
- R21: Phases 2, 3 and 5. `test_stages`, `test_records`, `pipeline.spec`
- R22: Phase 3. `stages.test`, form tests
- R23, R24: Phase 5. `pipeline.spec`, `test_positions`
- R25, R26: Phase 5. `board.test`, `pipeline.spec`
- R27: Phases 3 and 5. `test_positions`, `pipeline.spec`
- R28, R29, R30: Phase 4. `links.spec`
- R31: Phase 4. `activities.spec`
- R32: Phase 4. `test_activities`, `activities.spec`
- R33, R34: Phase 6. `test_dashboard`, `dashboard.spec`
- R35, R36: Phase 6. `dashboard.spec`
- R37: Phases 2 to 6. `test_commands`, `commands.spec`, screen tests
- R38: Phase 2. `test_commands`
- R39: Phase 2. `test_commands`, `commands.spec`
- R40: Phase 1. `checks.test`. A missing Node.js is covered only by `docs/STATUS.md`
- R41: Phase 2. `test_sample_data`
