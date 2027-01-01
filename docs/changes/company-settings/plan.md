# Plan: company settings

This plan builds `intent.md`, as `docs/specs/company-settings.md` (R59 to R63) and the other area files describe it. It ends when the build is finished and `npm run check` passes.

**The approach.** A new `company/` folder sits beside `crm/` in the backend, and another in the frontend. One table holds one row, and no row means that nobody has filled in the settings. The page is a form that's always open. It reuses the existing fields, checks, messages and unsaved-changes question. There are no new dependencies.

## Files that change

### Backend

| File | Change |
|---|---|
| New `backend/company/__init__.py` | Makes the folder a package |
| New `backend/company/settings.py` | GET and PATCH `/api/company-settings`. A save updates the row, or adds it if there's none, inside `database.write()`. |
| New `backend/company/schemas.py` | The request, with each limit and message in R60, and the reply |
| New `backend/company/sample_data.py` | Larkfield Business Systems (R41) |
| New `backend/db/migrations/versions/0005_company_settings.py` | Adds the empty table, with row-level security on |
| `backend/db/tables.py` | `company_settings`. Its `id` can only be 1, and the database checks the ranges of the rate and the days. It isn't in `RECORD_TABLES`. |
| `backend/schemas.py` | The "who last changed it" name becomes a type of its own, so `company/` can use it without "who added it" |
| `backend/startup.py` | Filling adds the sample settings, and clearing removes the row |
| `backend/commands.py` | The warning names the company settings (R53) |
| `backend/main.py` | Adds the new addresses |

### Frontend, in `frontend/src/`

| File | Change |
|---|---|
| New `api/company.ts` | The settings' types, loading and saving |
| New `company/SettingsPage.tsx` | The page: three panels, "Save changes", and who last changed the settings |
| New `company/taxRate.ts` | Turns typed text into thousandths of a percent and back, using the digits and never a decimal number, as `money.ts` does for cents |
| `components/UserMenu.tsx` | "Settings", with a gear, above the theme |
| `lib/dates.ts` | "Jan 4, 2027 at 9:40 AM" |
| `routes.tsx` | `/settings` |

### Tests

- New: `backend/tests/test_company_settings.py`, `company/SettingsPage.test.tsx`, `company/taxRate.test.ts` and `e2e/settings.spec.ts`
- More cases in `test_commands.py`, `test_migrations.py`, `test_postgres_sql.py`, `test_layout.py`, `dates.test.ts`, `UserMenu.test.tsx` and `routes.test.tsx`
- More cases in `commands.spec.ts`, `mode.spec.ts`, `sign-in.spec.ts`, `speed.spec.ts` and `user-menu.spec.ts`
- `DealForm.test.tsx` and `ContactForm.test.tsx`, and `DataTable.test.tsx` if it needs it: only to make them faster

### Documents

- `docs/STATUS.md`: what's built, and what wasn't checked
- `docs/specs/technical.md`: two details this plan adds, `is_sample` in the reply and that every field must be sent. Other spec files change only if the build shows they're wrong.
- `.claude/agents/ui-check.md`: `/settings` and its area file, so that the later check covers the page

## Order of work

A step is done when its tests are written, each new test has been seen to fail for the right reason, and `npm run check:quick` passes. Then mark it done here.

**Step 1. Make the slow tests fast** (done)
- Causes found: the form is drawn again after every key, at 10 to 40 ms each; jsdom loads its CSS engine in the first test of each file, which took over 0.1 seconds; and the table test searched each of 50 rows by role. The tests now paste long texts, `test-setup.ts` loads the CSS engine, and four tests that covered two things are split. `routes.test.tsx` had a slow test too.
- Timing everything at the end found two more, in `test_sign_in.py`, at up to 1.1 seconds. They built the app's whole OpenAPI description to get a list of addresses. They now read the same list from the routes.
- Two frontend tests took over a second in both runs on 2027-01-01: a deal saved with a new organization and contact (1.5 and 1.1 seconds), and a contact saved with only a name and organization (1.6 and 1.0). Three more were just over in one run: the contact list for an organization, "Create" for a new name, and 50 rows a page.
- This comes first, so the new tests don't hide the cause or copy it.
- Time each part of a slow test to find the cause, then fix that. The first things to look at are the search-and-create field, which draws its list again after each key, and searches by role over a whole page.
- Every check in those tests stays. If a test covers two things, it can become two tests. Aim for under 0.7 seconds, to leave room for a busy computer.

**Step 2. Database and API** (done)
- The table and migration 0005 first, then the sample settings, filling and clearing, then the addresses, then the warning.
- The page depends on these:
  - The reply has `name`, `address`, `email`, `phone`, `tax_label`, `tax_rate_thousandths`, `payment_terms_days`, `quote_prefix`, `invoice_prefix`, `updated_at`, `updated_by_name` and `is_sample`. With no row, `is_sample` is false and the rest are null.
  - `is_sample` lets the page say "Sample data, added on" without comparing names.
  - A PATCH must send all nine fields, and null means blank. A field left out is refused, so a partial request can't blank the tax rate by accident.
- A practice database that already exists gets blank settings. Run `npm run seed:practice` to see the made-up company.

**Step 3. The page** (done)
- `taxRate.ts` and the date format, then the page, then the menu and the address.
- After a save, the fields show what was saved, such as 8.5 for 8.500. Anything typed while the save was running stays, and counts as unsaved.
- When new values arrive, they reach the fields only if nothing is unsaved (R61). The line about who last changed the settings always updates.
- Before building on React Hook Form's reset, run it to see what it does to unsaved fields and to what counts as changed.

**Step 4. End-to-end tests and documents** (done)
- Write `settings.spec.ts` and extend the existing specs. Look at the page in light and dark, at 1440 and 1280 pixels wide.
- Update the documents.
- Run `npm run check`, then time every unit test again, in three runs. The build ends here.

## Risks

1. **Trying this branch on the team database can stop the live app.** `npm start` would move that database to version 0005. The code on `main` refuses to start on a newer version, and Render restarts the app each time it wakes up. The team could be locked out until this branch is merged. So nothing in this plan runs `npm start`, `npm run seed` or `npm run clear`. `docs/specs/testing.md` asks for a check against Supabase before a merge that touches the database. Do that straight before the merge, or with a separate Supabase project.
2. **Something works on SQLite and fails on Postgres.** The tests have no Postgres. The table is kept simple: its `id` is set by the app, so there's no counter to move on, and saving uses no database-specific command. The migration's Postgres SQL is checked as text.
3. **Typing is lost when data reloads.** The app reloads its data whenever the window regains focus, and this is the first form that stays open after a save. Steps 3 and 4 test this in both directions.
4. **The tax rate changes by a tiny amount.** Computers can't hold many decimals exactly, such as 8.1. The rate is a whole number of thousandths everywhere, and the page works from the typed digits.
5. **Blank turns into 0.** That would mean "no tax" instead of "not decided". Tests cover blank and 0 separately, on the page, in the API and in the database.
6. **An unclear message from the API.** The backend's usual wording for a number is "Enter a valid number." Each limit in R60 needs its own message, and the tests compare the exact words.
7. **The menu opens somewhere new.** With "Settings" first, it should have the focus when the menu opens by keyboard, where "Light" does now. Three existing tests expect "Light": one each in `UserMenu.test.tsx`, `user-menu.spec.ts` and `mode.spec.ts`. They change because the spec did, and still check the same things.
8. **The warning's words change.** `test_commands.py` checks the exact sentence, so it changes with R53 and still covers the whole warning.
9. **New tests are slow.** The page has nine fields, and typing into all of them is slow in a unit test. Only one unit test fills in the whole form. The others change one field each.

## Proof

`npm run check` runs everything below with the tests that exist now. None is loosened or skipped. For each new test, break the code it covers, see it fail for that reason, then restore the code.

### Unit tests: backend (pytest)

- `test_company_settings.py`:
  - sample settings on a new database, with `is_sample` true
  - a save keeps every field, and a second teammate gets the same values
  - each limit from both sides, with its exact message: rates of 0, 8.875 and 100 pass, and 100.001, 150 and -0.001 are refused; 0 and 365 days pass, and -1, 366, 400 and 1.5 are refused
  - text lengths, emails, and prefixes with spaces, accented letters, underscores or 11 characters
  - a refused save changes nothing, including who changed the settings last
  - only the company name is required, and spaces alone don't count; blank stays apart from 0
  - a field left out is refused, and so is a request that tries to set who or when
  - who and when come from the person signed in and the team's clock, even when no value is different
  - a save with no row adds one, and the database refuses a second row, a rate over 100 and terms over 365
- `test_commands.py`: seed puts the made-up company back; clear leaves the settings blank, also after a restart; a seed that fails partway keeps the old settings; the warning names the company settings; any answer but `yes` keeps them.
- `test_migrations.py`: a database at 0003 or 0004 that's already in use gets blank settings and keeps its records.
- `test_postgres_sql.py`: row-level security on the new table, which the existing test picks up; the table's `id` has no counter; seeding adds the settings.
- `test_layout.py`: nothing outside `company/` imports it except `main.py` and `startup.py`, and `crm/` and `company/` never import each other.
- `test_sign_in.py` needs no change. It reads the app's own list of addresses, so it covers the new one. See that it does.

### Unit tests: frontend (Vitest)

- `taxRate.test.ts`: 8.875, 0, 100, 8.500 and blank in both directions; 8.8755, 100.001, -1 and words are refused.
- `SettingsPage.test.tsx`:
  - the whole form is saved as the API expects it, then "Settings saved." shows and leaving asks nothing
  - each problem appears beside its field and nothing is sent
  - a refusal from the backend shows beside its field and keeps what was typed
  - the line for sample data, for a teammate and for nobody yet
  - blank and 0 look different
  - new values arrive with nothing unsaved, and with something unsaved
  - text typed during a save stays
  - loading, and a failed load that can be tried again
- `dates.test.ts`: morning, noon and midnight in the new format.
- `UserMenu.test.tsx`: "Settings" comes first, opens the page, and asks first if something is unsaved.
- `routes.test.tsx`: `/settings` opens with its own title, and no section is marked as current in the sidebar.

### End-to-end tests (Playwright)

- `settings.spec.ts`:
  - open Settings from the menu using only the keyboard, change every field and save; the values are there after a reload and a restart
  - a second teammate sees the same settings, with the first one's name and the time
  - a rate of 150 and terms of 400 are refused with their messages, and a reload shows the old values; in a short, scrolled window, the first wrong field gets the focus and the top bar doesn't cover it
  - a teammate saves while this page has unsaved text: on coming back to the window, the text stays and the line shows the teammate's name. With nothing unsaved, the new values appear.
  - leaving by the sidebar, the search or signing out asks first
- `commands.spec.ts`: after a clear, the page says nobody has filled in the details, and the first save needs a company name; a seed brings the made-up company back.
- `user-menu.spec.ts`: the keyboard order with "Settings"; the whole menu still fits with a long email.
- `mode.spec.ts`: the page, its errors and "Settings saved." can be read in dark mode; the menu fits in a short window.
- `sign-in.spec.ts`: signed out, `/settings` shows only the sign-in screen.
- `speed.spec.ts`: Settings opens within R7's 1 second.

### By hand

- Unit test times from the reports of pytest, Vitest and Node.js's test runner: each under a second in all three runs. This stays a check by hand, because CI is slower and would fail for no reason.
- The page in light and dark at both widths, from screenshots.

### Success criteria

1. **`npm run check` passes:** step 4.
2. **Settings are saved and shared:** `test_company_settings.py` and `settings.spec.ts`.
3. **Wrong values are refused clearly:** `test_company_settings.py` for the API, and `SettingsPage.test.tsx` and `settings.spec.ts` for the page.
4. **The page shows who and when:** `test_company_settings.py` and `settings.spec.ts`.
