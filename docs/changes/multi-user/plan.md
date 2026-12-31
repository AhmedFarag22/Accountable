# Plan: sign-in, search and a user menu

This plan builds `intent.md`, as `docs/spec.md` and its area files describe it. R numbers point to the spec's requirements.

**The approach.** The app runs in one of two ways. *Team* is the default: Postgres on Supabase, real sign-in, and it won't start without the settings. *Practice* is on only when `npm run dev` or a test sets `ACCOUNTABLE_PRACTICE`: a SQLite file and made-up teammates. Both use the same tables, the same token check and the same frontend build. One check in front of every `/api` address refuses anyone who isn't signed in.

## Files that change

There are ten parts. Each file belongs to exactly one part, and only that part's agent edits it, in any phase. When a part needs a line in another part's file, such as search in `main.py`, the file's owner adds it. Each part's new tests are its own.

### 1. Running it
- `package.json`, `package-lock.json`, `frontend/package.json`, `pyproject.toml`, `uv.lock`: the new libraries and commands. `restore` goes.
- New `scripts/prepare.mjs`: installing and building, moved out of `dev.mjs` so that `npm start` can share it
- New `scripts/start.mjs` (`npm start`) and `scripts/team-command.mjs` (`npm run seed` and `clear`)
- New `scripts/settings.mjs` and `settings.test.mjs`: reads `.env` with Node.js's own loader. Settings already in the environment win.
- `scripts/dev.mjs`: turns practice on and never reads `.env`
- `scripts/checks.mjs`, `checks.test.mjs`: name the command that was run, not always `npm run dev`
- `scripts/stop-hook.mjs` and new `scripts/browser-tests.mjs`: the Stop hook waits for running browser tests, because the secrets check would take their practice sign-in tokens for real secrets. Added during step 4, at your request.
- `scripts/stop-hook.test.mjs`: tests of that wait, and changes to make it faster
- New `render.yaml` and `.env.example`, with no values from Supabase
- `frontend/vite.config.ts`, `.gitignore`: the new library, and a comment about saved copies

New dependencies, and why each is needed:
- `psycopg[binary]`: SQLAlchemy needs a driver to reach Postgres.
- `pyjwt[crypto]`: checks token signatures. This shouldn't be written by hand.
- `tzdata`: Windows has no list of time zones that Python can read, and a Linux server may not have one either. Python uses the system's own list first.
- `@supabase/supabase-js`: signs in, renews the session and keeps tabs in step.

### 2. Database
- `backend/config.py`: team or practice, and the settings, each checked with a plain message that never shows its value
- `backend/clock.py`: the team's time zone (R4)
- `backend/startup.py`: migrates, fills and marks a new database in one transaction
- `backend/commands.py`: `seed` and `clear` with the typed confirmation (R53), and `seed:practice` and `clear:practice`
- `backend/db/database.py`: takes an address instead of a file, and holds the write lock and the connection limits
- `backend/db/migrate.py`, `backend/db/migrations/env.py`: run inside the caller's transaction, and can write out Postgres SQL without a database
- `backend/db/tables.py`: 64-bit money, `created_by` and `updated_by`
- New `backend/db/migrations/versions/0002_ready_for_postgres.py`: 64-bit money and row-level security
- New `backend/db/migrations/versions/0003_who_added_what.py`: the two new columns. Existing rows get `sample`.
- Deleted: `backend/db/copies.py`
- `backend/tests/`: `test_clock.py`, `test_commands.py`, `test_migrations.py`, new `test_config.py`, new `test_postgres_sql.py`

### 3. Sign-in, backend
- `backend/main.py`: puts the parts together, and allows Render's own host name
- `backend/errors.py`: words that suit a website, not a terminal
- New `backend/auth/people.py`: the person, their name and initials (R47)
- New `backend/auth/tokens.py`: checks Supabase tokens, and makes and checks practice ones
- New `backend/auth/guard.py`: the check in front of every `/api` address (R45)
- New `backend/auth/routes.py`: `/me`, `/sign-in-settings` and `/practice/sign-in`
- New `backend/pages.py`: serves the built frontend
- `backend/tests/`: `conftest.py`, `test_api.py`, new `test_people.py`, `test_tokens.py`, `test_sign_in.py`, `test_pages.py`

### 4. Records, backend
- `backend/crm/`: `organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `dashboard.py`, `schemas.py`, `sample_data.py`
- `backend/tests/`: `test_records.py`, `test_activities.py`, `test_deletes.py`, `test_positions.py`, `test_dashboard.py`, `test_sample_data.py`, new `test_who_added_what.py`

### 5. App frame and sign-in, frontend
- `frontend/src/`: `main.tsx`, `routes.tsx`, `routes.test.tsx`, `test-setup.ts`
- `frontend/src/api/client.ts`: sends the token, and on a 401 renews it and tries once more. New `client.test.ts` and `me.ts`.
- `frontend/src/lib/dates.ts`, `dates.test.ts`: the team's time zone
- `frontend/src/components/Sidebar.tsx`, new `Logo.tsx` and `TopBar.tsx`
- New `frontend/src/sign-in/`: `session.ts` (what the app needs from any kind of sign-in), `supabase.ts`, `practice.ts`, `SignInGate.tsx`, `SignInScreen.tsx`, `SignInAgain.tsx` and their tests

### 6. Records, frontend
- `frontend/src/api/types.ts`, `frontend/src/testing.tsx`
- `frontend/src/components/RecordPage.tsx`, `RecordPage.test.tsx`, new `AddedBy.tsx`
- `OrganizationPage.tsx`, `ContactPage.tsx` and `DealPage.tsx`, in their folders
- `frontend/src/activities/Timeline.tsx`, `Timeline.test.tsx`
- `frontend/src/dashboard/`: `Lists.tsx`, `DashboardPage.tsx`, `DashboardPage.test.tsx`, `River.tsx`
- `ContactForm.test.tsx` and `DealForm.test.tsx`: only to make them faster

### 7. Search
- New `backend/crm/search.py`, with the shape of its reply, and `backend/tests/test_search.py`
- New `frontend/src/api/search.ts`, `frontend/src/search/SearchBox.tsx` and `SearchBox.test.tsx`
- New `e2e/search.spec.ts`

### 8. User menu and theme
- New `frontend/src/components/UserMenu.tsx` and `UserMenu.test.tsx`
- `frontend/src/components/UnsavedChanges.tsx`: signing out can ask about every open form
- `frontend/src/lib/mode.ts`, `mode.test.ts`, `frontend/index.html`: Light, Dark or System
- `frontend/src/theme.css`, `theme.test.ts`: only if the menu needs a new token
- Deleted: `ModeToggle.tsx`, `ModeToggle.test.tsx`
- `e2e/mode.spec.ts`, new `e2e/user-menu.spec.ts`

### 9. End-to-end tests
- `e2e/servers.ts`: practice on, and `seed` and `clear` run their practice versions
- `e2e/fixtures.ts`: signs each test in as a teammate
- `e2e/large_data.py`, and the specs `activities`, `commands`, `dashboard`, `links`, `pipeline`, `records`, `speed` and `start`
- New `e2e/sign-in.spec.ts`, `e2e/who-added.spec.ts`

### 10. Documents
- `docs/STATUS.md`, `docs/TECH_STACK.md`, this plan
- `.claude/agents/ui-check.md`: sign in as a teammate, and use the theme menu
- `docs/spec.md` and `docs/specs/`: already written. They change only if the build shows that something is wrong.

## Order of work

A step is done when its tests are written, `npm test` passes and the app opens with no console errors. Then mark it done here and commit. Parts named together in a step can be built at the same time.

### Phase 1: Sign-in and the database

**Step 1. The database can be either kind** (parts 1, 2, 3, 6 and 9) - done
- Add the libraries first, because every other part needs them.
- Five existing unit tests already take over a second. Find out why, then fix the cause without losing what they check:
  - frontend: a deal saved with a new organization (1.7 seconds), a contact saved with only a name and organization (1.2) and "When it happened" (1.0)
  - `stop-hook.test.mjs`: the two tests of a failing check (2.4 and 2.1). Both start `concurrently` through `npx`, which is the first thing to look at.
- Add practice and team settings, `data/practice.db`, the time zone in the backend, migration 0002 and the new commands. Remove restore and the saved copies.
- `main.py` and `conftest.py` turn to the new settings. Nobody signs in yet, so this step stays on this computer.

**Step 2. Signing in** (parts 3, 5 and 9) - done
- Agree these before splitting up, so that the parts fit together:
  - `/me` gives `name`, `email`, `initials` and `time_zone`. A blank zone means the computer's own.
  - `/sign-in-settings` gives `practice`, then either `teammates` or `supabase_url` and `publishable_key`.
  - `/practice/sign-in` gives `token`, and the name it's saved under in the browser.
  - In the backend, a route asks for `CurrentPerson`. In the frontend, a component calls `usePerson()`.
  - `session.ts` offers the token, renew, sign in, sign out and a notice when any of them changes.
- Backend: the check on every address, both kinds of token, and the three new addresses.
- Frontend: the sign-in screen, the "sign in again" dialog, the token on each request, and dates in the team's time zone. No page is drawn until `/me` has answered, so no date is ever worked out in the wrong zone.
- The end-to-end tests sign in by saving a practice token in the browser before the page opens. One test uses the screen itself.

**Step 3. Who added what** (parts 2, 4, 6 and 9) - done
- Migration 0003 first, then R51's table of actions in the backend, then the names on record pages, timelines and recent activity.

**Step 4. Against Supabase, the way Render runs it** (parts 1 and 3)
- `npm start`, `backend/pages.py` and `render.yaml`.
- **Needed from you before this step:** a Supabase project that uses JWT signing keys, "Allow new users to sign up" turned off, one person added, the three settings in `.env`, and the team's time zone for `render.yaml`.
- Run `npm start`, sign in, and add, edit, move and delete a record. Run `npm run seed`, then add another record. Check Supabase's security advisors.
- Doing this now, before search and the menu, finds anything that only Postgres does while little depends on it.
- **Where it stands:**
  - Built: `npm start`, `pages.py` and `render.yaml`, which sets the time zone to `Africa/Cairo`. The full `npm test` passed.
  - Worked on the real project, through the session pooler: migrations 0001 to 0003, seeding, then adding, editing, moving and deleting. Search worked there too. A stand-in took the place of the token check for all of this. Four saves of the same new organization at once made one, and $3 billion was kept exactly.
  - Security there: the signing keys are ES256. Row-level security is on for all six tables, and the public Data API returns no rows.
  - Left: a real person signing in and saving a record. "Allow new users to sign up" is still on, and must be off before the first deploy.
  - Advisor notices accepted: "RLS enabled, no policy", because that's how the design shuts the Data API, and "Leaked password protection" being off, which is the user's choice.

### Phase 2: Search

**Step 5.** (part 7, then 3, 5 and 9) - done
- `/search` in the backend, comparing names in Python as R16 does, and the search box. `main.py` adds the address.
- `TopBar.tsx` arrives with the search box in it, on every page and in view while the page scrolls.
- The existing table tests now find two search boxes, so `fixtures.ts`, `records.spec.ts` and `speed.spec.ts` name the one they mean.
- Measure the dashboard at 1440 x 900. If R36 no longer fits, part 6 takes the room from the river's height, not from the lists.

### Phase 3: The user menu

**Step 6.** (part 8, then 5) - done
- The theme with System, applied before the page first shows. The saved name stays `accountable-mode`, so an earlier choice still counts.
- The menu, with signing out. `TopBar.tsx` gets it, the unsaved-changes guard moves up to cover the bar, and `Sidebar.tsx` loses the toggle.
- Until this step nobody can sign out, which is fine on a branch that isn't merged.

### Phase 4: Check it all and record it

**Step 7.** (parts 9 and 10)
- Every screen in light and dark at 1440 and 1280 pixels wide, by eye and with ui-check.
- Repeat step 4's check with everything built, plus search and signing out.
- Time every unit test again.
- Update `docs/STATUS.md`, `docs/TECH_STACK.md` and `ui-check.md`.
- Review, then `docs/IMPROVE.md`, then merge. The merge deploys to Render for the first time, so check the live address straight after.
- **Where it stands:**
  - Done: every screen in light and dark at both widths, the unit test times, the documents and the review. `npm run check` passes with no Supabase settings, and with wrong ones.
  - Done against Supabase: `npm start` opens the built app and refuses every signed-out request, and the security advisors show only the two accepted notices.
  - Left for a person: sign in on `npm start`, add, edit, move and delete a record, search and sign out. Turn off sign-ups in Supabase. Then merge, and check the live address.

## Risks

**The data**
1. **Something works on SQLite and fails on Postgres.** The automatic tests use only SQLite, so they can't show it. One case is certain: the sample data chooses its own ids, and Postgres would then give the next new record an id already in use. Seeding must move Postgres's counters on. Totals of 64-bit money also come back as a different type. Step 4 is early for this reason.
2. **Real data is lost for good.** There's no undo on Supabase. Seed and clear ask for `yes`, refuse to run where nobody can type, and change everything or nothing. Practice commands have different names and can't open the team database.
3. **`npm start` changes the team database from any branch.** The spec accepts this. Until the merge, that database should hold only sample data.
4. **Two copies start or save at once.** The lock belongs to the transaction, so it's let go even if a copy crashes. The version check happens inside the lock, or both copies would migrate.
5. **The connections run out.** Supabase's free plan allows few, and an old and a new version overlap during a deploy. Each copy keeps a small number and checks a connection before using it.

**Security**

6. **An address is left open.** The check refuses everything except a short list, so forgetting one leaves it shut. A test reads the app's own list of addresses.
7. **The project signs tokens the old way.** Supabase's older shared-secret tokens (`HS256`) are refused, so nobody could sign in. Step 4 needs a project with [signing keys](https://supabase.com/docs/guides/auth/signing-keys), and the log says so if it sees an old token.
8. **Practice sign-in opens on the web.** It needs a setting that only `npm run dev` and the tests make. With it on, the app ignores the Supabase settings and answers only on this computer.
9. **The database password leaks in an error.** Every message about `DATABASE_URL` names the setting and never repeats it. A test tries broken addresses that contain a password.

**Signing in**

10. **Signing out ends the person's other devices too.** That's what supabase-js does unless told otherwise, so it must be told.
11. **A lost connection signs people out.** Only a refused renewal asks for sign-in. A network problem shows the ordinary error and keeps the session.
12. **Tests with a fixed date refuse good tokens.** The tests set the app's date to December 25, 2026. Tokens must use the real clock, never `clock.py`.

**Screens and tests**

13. **The top bar pushes the dashboard's lists off the screen.** R36 already has an end-to-end test, which fails if so.
14. **A flash of the wrong theme.** The small script in `index.html` has to work out System by itself. The test that holds back the app's code covers it.
15. **Agents get in each other's way while testing.** Two runs of the checks can't share a coverage folder or the end-to-end ports. Agents working at the same time each need their own worktree, and one agent runs `npm test` after joining the work.

**Render**

16. **The first deploy fails.** Render's Python is newer than the 3.12 this project uses, so `render.yaml` sets the [Python](https://render.com/docs/python-version) and Node.js versions. Render [deploys only after CI passes](https://render.com/docs/blueprint-spec) when told to. Its documents say that [every native runtime includes Node.js](https://render.com/docs/native-runtimes), so npm is there beside Python.

## Proof

`npm test` runs everything below with the tests that exist now. None is loosened. The tests for restore and saved copies go with the feature, and the sidebar toggle's tests become the menu's. For each new test, break the code it covers, see it fail for that reason, then restore the code.

### Unit tests: scripts (Node.js)
- `settings.test.mjs`: reads the settings file; a setting already in the environment wins; a missing file is fine.
- `checks.test.mjs`: each fix names the command that was run.

### Unit tests: backend (pytest)
`conftest.py` turns practice on, removes the Supabase settings and refuses any connection beyond this computer, so a test that tries to reach Supabase fails.

- `test_config.py`: each missing or wrong setting is named and its value never shown; practice ignores the Supabase settings; team never uses the practice file; an unknown time zone stops the app.
- `test_clock.py`: "today" in the team's zone when the server's date is different.
- `test_commands.py`: seed and clear name the server and project and never the password; only `yes` goes ahead; nowhere to type changes nothing; a failure partway changes nothing; practice commands need no answer; `restore` is gone.
- `test_migrations.py`: the tables match `tables.py`; existing records survive 0002 and 0003 with their links and get "Sample data"; a failure partway changes nothing.
- `test_postgres_sql.py`: the migrations written out as Postgres SQL have 64-bit money and row-level security on every table, including Alembic's; a write takes the lock; seeding moves the counters on.
- `test_people.py`: names and initials from emails: dots, hyphens, underscores, `+`, one word, capitals.
- `test_tokens.py`: a good token passes. These are refused: expired, changed, another project's, another key's, no email, not a signed-in user, `HS256` and unsigned. If the keys can't be fetched, the answer is a 503.
- `test_sign_in.py`: every address in the app's own list, and an unknown one, refuses a request with no token, apart from the open ones; practice tokens work after a restart and not in team; practice sign-in doesn't exist in team.
- `test_pages.py`: files are served; other addresses get the page; `/api` never does; nothing outside the build folder can be read.
- `test_api.py`: Render's host name and https address are accepted, and others refused.
- `test_who_added_what.py`: every row of R51's table, including those that record nothing; a request that tries to set the person is refused.
- `test_search.py`: part of a name in any case; "é" finds "É"; `%` and `_` are ordinary; spaces are trimmed; names that start with the text come first; five results with the full total; blank links.

### Unit tests: frontend (Vitest)
- `client.test.ts`: the token is sent; a 401 renews and tries once; a second 401 asks for sign-in; a network problem doesn't.
- `sign-in/*.test.tsx`: the form and its three messages with a stand-in for Supabase; teammates in practice; the page asked for opens; signing in again keeps what was typed; someone else starts on the dashboard; signing out ends only this browser's session.
- `dates.test.ts`: today and now in the team's zone when the browser is in another.
- `RecordPage.test.tsx`, `Timeline.test.tsx`, `DashboardPage.test.tsx`: who added it, and who changed it only when someone has.
- `SearchBox.test.tsx`: groups, second lines and "7 more"; nothing found; waiting; failure and trying again; a late answer to earlier text is ignored; arrows, Enter and Escape.
- `mode.test.ts`: Light by default; an earlier choice still counts; System follows the device as it changes; still works when the browser refuses storage.
- `UserMenu.test.tsx`: name, email and initials; the current theme is ticked; choosing one leaves the menu open; signing out asks first with unsaved changes.

### End-to-end tests (Playwright)
Any unexpected console error fails the test, and so does any request beyond this computer.

- `sign-in.spec.ts`: signed out, every page shows only the sign-in screen; choosing a teammate opens the page asked for; still signed in after a reload and a restart; a session that ends mid-form asks again and keeps the text. One run starts the backend with made-up Supabase settings and shows that practice ignores them.
- `who-added.spec.ts`: a second teammate's name shows on the record and activity they add, and on a record they change; sample records show "Sample data".
- `search.spec.ts`: finds an organization, a contact and a deal by part of a name in any case, using only the keyboard, and opens each one.
- `user-menu.spec.ts`: signing out returns to the sign-in screen in every tab; it asks first with unsaved changes; the next person sees their own name on the dashboard.
- `mode.spec.ts`: the choice is remembered after a reload, a restart and signing out; System follows the device while the app is open; no flash; the menu, results and sign-in screen can be read in dark.
- `commands.spec.ts`: clear, add your own data, restart, then reset, with the app open.
- `dashboard.spec.ts`: R36 still holds with the top bar.
- `speed.spec.ts`: every screen as before, and the top bar's search, within R7's limits with 500 of each record.

### By hand
- Against Supabase, in steps 4 and 7. The automatic tests can't cover it.
- `npm run check` twice: once with no Supabase settings, and once with wrong ones set in the terminal. Both must pass.
- Unit test times, from the reports of pytest, Vitest and Node.js's test runner: each under a second. This isn't an automatic check, because CI is slower and would fail for no reason.
- On Render after the merge: the address opens, a real account signs in, and a refresh on a record's page works.

### Success criteria
1. **The check never touches Supabase:** the connection guards in `conftest.py` and the end-to-end tests, and the two runs by hand.
2. **Signed out, everything refuses:** `test_sign_in.py` and `sign-in.spec.ts`. Signed in, everything works as before: the existing specs.
3. **Every record and activity shows who added it:** `test_who_added_what.py` and `who-added.spec.ts`.
4. **Search finds all three kinds:** `test_search.py` and `search.spec.ts`.
5. **The theme is remembered, and System follows the device:** `mode.spec.ts`.
6. **The built app runs here as on Render:** `npm start` against Supabase, in steps 4 and 7.
