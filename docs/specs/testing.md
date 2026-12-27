# Testing

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

- **Start-up (Node.js's own test runner):** the checks in R40, each with its message and fix.
- **Backend (pytest):** stage rules, deletes and their counts, positions, required links, migrations, sample data, dashboard figures checked against hand-worked examples, month and year ends, and the seed, clear and restore commands, including failures partway.
- **Frontend (Vitest):** money and dates, stage rules, table search and sort, board totals, form checks, and loading, empty and error states.
- **End to end (Playwright, installed Chrome):** the main tasks in every section, including a restart, with any unexpected console error failing the test. One run uses 500 records of each kind to check R7. Another checks that the mode toggle works and is remembered after a reload.
- Tests use a temporary database and a fixed date, and the end-to-end tests start their own servers on other ports. They never touch `data/`.
- **By hand:** use every section and action in a real browser and check each screen by eye against the brand, in light and dark mode. `docs/STATUS.md` records what was and wasn't checked.
