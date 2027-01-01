# Testing

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

Nothing in `npm run check` contacts Supabase or needs the internet, a password or any setting. It gives the same result whether or not the Supabase settings are there, and CI has no secrets.

- **Start-up (Node.js's own test runner):** the checks in R40, each with its message and fix, and how the settings file is read.
- **Backend (pytest):** stage rules, deletes and their counts, positions, required links, migrations, sample data, dashboard figures checked against hand-worked examples, month and year ends, "today" in the team's time zone, and the seed and clear commands, including the confirmation and failures partway. Also:
  - every API address, taken from the app's own list, refuses a request with no token, apart from the open ones
  - tokens that are expired, changed, from another project, signed with another key or missing an email are refused, using keys made by the test
  - who added and last changed a record, for each action in R51, and that a request can't set it
  - the company settings: each limit from both sides, blank kept apart from 0, tax rates kept exactly, who changed them and when, one row at most, and what a new, older, seeded and cleared database holds
  - names and initials from emails, and search, including accented letters and `%`
  - the built pages are served, nothing outside the build can be read, and only the app's own host name is accepted
  - products: names refused whatever the case, including an archived product's, prices kept as whole cents, archiving and restoring, and that there's no way to delete one
  - a database from before products keeps its records and gets no sample products
  - nothing outside `crm/`, `products/` or `company/` imports them, apart from the two files that put the app together
  - the migrations written out as Postgres SQL, without a database, to check that money columns are 64-bit and that every table has row-level security
- **Frontend (Vitest):** money and dates, including prices that always show cents, the filter for archived products, stage rules, table search and sort, board totals, form checks, the sign-in form and its messages with a stand-in for Supabase, search results, the user menu and theme, the Settings page and its messages, and loading, empty and error states.
- **End to end (Playwright, installed Chrome):** the main tasks in every section, including a restart, with any unexpected console error failing the test. One run uses 500 records of each kind to check R7. Each test signs in as a made-up teammate (`sign-in.md`). Others check that every page shows the sign-in screen when signed out, that a second teammate's name appears on what they add, that search finds each kind of record, that a product can be added, edited, found, archived and restored, that company settings saved by one teammate are there for another with the first one's name, that what's typed on the Settings page survives someone else's save, that leaving that page, a panel or the activity form during a save doesn't stop the save, that coming back to the Settings page never shows old settings, and that the theme is remembered after a reload and System follows the device.
- Tests use a temporary database and a fixed date, and the end-to-end tests start their own servers on other ports. They never touch `data/`.
- Every unit test takes less than a second on the computer it's written on, because CI is much slower.
- **ui-check** looks at the app started with `npm run dev`, signed in as a made-up teammate.
- **By hand:** use every section and action in a real browser and check each screen by eye against the brand, in light and dark mode. The automatic tests can't cover Supabase itself, so before a merge that touches sign-in, the database or start-up, also use `npm start` against the team database: sign in with a real account, add, edit, move and delete a record, search, sign out, and check Supabase's security advisors. `docs/STATUS.md` records what was and wasn't checked.
