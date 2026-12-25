# Spec: the Accountable MVP

The requirements and design for what `docs/intent.md` describes, built with `docs/TECH_STACK.md` and the brand skill (`.claude/skills/brand/SKILL.md`).

## Concerns

The defaults below were agreed on 2026-12-25, and the rest of this spec follows them.

### Decided

1. **White text on two brand colors is hard to read.** White on Cerulean has a contrast of 3.96:1 and on Raspberry 3.62:1. The usual accessibility minimum for small text is 4.5:1. *Default:* small text uses darker shades of these colors, and the exact brand colors are kept for shapes, chart marks and large text.
2. **There are six stages and five brand colors, and Raspberry also means "alert".** If a stage were Raspberry, it would compete with late deals. *Default:* the four open stages use the first four colors in brand order, Won is Midnight, Lost is a muted slate, and Raspberry is only for late, overdue and destructive things.
3. **A wrong drag to Won has side effects.** It changes the close date and makes the contact a customer. The intent doesn't say what happens when the deal is dragged back. *Default:* the earlier close date comes back, and the contact stays a customer, since they may be one for other reasons. The status can be edited by hand.
4. **Which deals has a stage "reached" in the funnel?** *Default:* an open deal counts for every stage up to its current one, a won deal counts for all of them, and a lost deal counts up to the stage it was lost from. Deals closed more than 12 months ago are left out.
5. **Automatic stage entries can't be edited or deleted.** The intent says activities can be, but these entries are a record of what happened. *Default:* only notes, calls and emails can be changed.
6. **A contact's timeline includes their deals.** The intent asks for "everything that has happened with them". *Default:* it shows the contact's own activities and those on deals where they are the main contact, each labeled with its deal. Deleting the contact removes only their own.

### Risks to know about

7. **First-time setup needs the internet and two installs.** Node.js and uv must be installed first, and the first start downloads the libraries. After that, one command works offline.
8. **There is no regular backup.** Copies are saved only before a reset, clear or restore, and on the same disk. The database isn't encrypted. A lost laptop means lost or exposed customer data, so the setup guide will recommend disk encryption and copying the `data` folder somewhere safe.
9. **Sample dates get old.** They are set relative to the day the data is created, so after a few weeks most sample follow-ups are overdue. `npm run seed` makes them fresh.
10. **Won and Lost columns keep growing.** The board shows every deal, as the intent asks. This is fine at 500 deals, but a later version may need to hide old ones.

### Additions to the agreed documents

11. **Two extra commands.** `TECH_STACK.md` has no command to start empty or restore. This spec adds `npm run clear` and `npm run restore`.
12. **A "Deals needing attention" panel on the dashboard.** The intent's dashboard list doesn't mention late deals, but success criterion 10 needs them.
13. **Alembic, for database changes.** The salesperson's real data must survive later versions, so the database needs a safe way to change its structure from the start.

## Requirements

### Rules for the whole app

- **R1** The sidebar links to Dashboard, Organizations, Contacts, Deals and Pipeline. `/` opens the dashboard.
- **R2** Every change is saved to the database before the app reports it as saved.
- **R3** Money is US dollars, shown as `$48,000`. Cents appear only when a deal's own value has them. Totals are rounded once, after adding.
- **R4** "Today" is the computer's local date.
- **R5** Every screen has loading, empty and error states. An error says what happened and what to do next, and a failed save keeps what was typed.
- **R6** Everything works by keyboard, including moving cards on the board. Color is never the only sign of a state.
- **R7** With 500 organizations, 500 contacts, 500 deals and 5,000 activities, each screen is usable within 1 second, and searching or sorting responds within 200 ms on a typical laptop.

### Tables

These apply to Organizations, Contacts and Deals.

- **R8** A search box filters as you type, ignoring case.
- **R9** Clicking a heading sorts ascending, then descending. Blanks always come last. Stages sort in pipeline order.
- **R10** Tables show 50 rows a page. Search, filter, sort and page are kept in the address, so the back button returns to the same view.
- **R11** Each table has an add button, and each row has edit and delete. Clicking the record's name opens its page.

| Table | Columns | Search covers | Default sort |
|---|---|---|---|
| Organizations | Name, industry, website, contacts (count), open deals (count), open value | Name, industry, website | Name |
| Contacts | Name, organization, job title, email, phone, status | Name, organization, job title, email, phone | Name |
| Deals | Name, organization, main contact, stage, value, probability, close date | Name, organization, main contact, stage | Close date |

- **R12** Contacts have a status filter: All, Lead, Qualified, Customer, each with its count.
- **R13** A late deal has a "Late" label with the number of days, in the table, on its card and on its page. A deal is late when it's open and its close date is before today.

### Records and forms

| Record | Required | Optional |
|---|---|---|
| Organization | Name | Website, industry, notes |
| Contact | Name, organization, status (starts as Lead) | Email, phone, job title |
| Deal | Name, organization, main contact, stage, value, probability, close date | None |
| Activity | Type, description, when it happened (starts as now) | Follow-up date, done |

- **R14** Names have up to 200 characters, and notes and descriptions up to 10,000. Values are $0 or more, with up to two decimals. Probability is a whole number from 0 to 100. An email address must look like one.
- **R15** A website typed without `https://` gets it added. Only `http` and `https` addresses are accepted.
- **R16** Typing a new name in the organization or contact field offers "Create" and the name. The new record is saved together with the form, so canceling leaves nothing behind. If the name already exists there, the existing record is offered.
- **R17** A deal's main contact is chosen from its organization's contacts. A contact created there joins that organization as a lead. If a contact later moves to another organization, their existing deals stay as they are. When a deal's contact has no organization, they join the one chosen in the deal's form, which says so.
- **R18** A link left blank by a delete shows as "No organization" or "No contact". The next edit of that record must fill it in. Moving a card on the board isn't an edit, so it still works.
- **R19** Closing a form with unsaved changes asks first.

### Deleting

- **R20** Deleting asks first, naming the record and giving real counts, for example: "Delete Harbor Foods? Its 3 contacts and 2 deals will be kept, with no organization."

| Deleted | Removed with it | Kept, with the link blank |
|---|---|---|
| Organization | Nothing | Its contacts and deals |
| Contact | Their own activities and follow-ups | Deals where they are the main contact, with those deals' activities |
| Deal | Its activities, follow-ups and stage entries | Nothing |
| Activity | Its follow-up | Nothing |

### Stages

| Stage | New | Qualified | Proposal | Negotiation | Won | Lost |
|---|---|---|---|---|---|---|
| Usual probability | 10% | 25% | 50% | 75% | 100% | 0% |

- **R21** The same rules apply whether the stage changes on the board or in the form:
  - The probability becomes the new stage's usual one. For an open deal it can then be set by hand, and stays until the stage changes. Won is always 100% and Lost always 0%.
  - Moving to Won or Lost sets the close date to today. It can be edited, but not to a future date.
  - Moving back to an open stage restores the close date the deal had before it closed. If it never had one, the date stays as it is.
  - Moving to Won makes the main contact a customer. This also applies to a deal created as Won.
  - A timeline entry is added, such as "Moved from Proposal to Negotiation".
- **R22** In the form, changing the stage updates the probability and close date fields straight away, so they can be checked before saving.

### Pipeline

- **R23** The board has a column for each of the six stages. A card shows the deal's name, organization, value, probability and close date. Clicking it opens the deal.
- **R24** A card can be dropped anywhere in any column, including an empty one, and stays there after a refresh and a restart. A move within a column changes only its place.
- **R25** The top of the board shows the total value and expected revenue of open deals. Each column shows its number of deals, total value and expected revenue.
- **R26** All figures change as soon as the card is dropped. If the save fails, the card and figures go back and a message says so.
- **R27** Each column has an add button that opens the deal form at that stage. New deals, and deals whose stage changes in the form, go to the top of the column.

Expected revenue is value times probability, added up.

### Record pages

- **R28** Organization: its details, open value, won revenue, contacts and deals. Contacts and deals can be added from here with the organization filled in.
- **R29** Contact: their details, organization, deals and timeline.
- **R30** Deal: its details, organization, main contact and timeline.
- **R31** Contact and deal pages have an activity form that is always visible above the timeline. Logging a call takes a type, a description and Save.
- **R32** Timelines show newest first. Notes, calls and emails can be edited and deleted, and follow-ups marked done or not done. A done follow-up given a new date is to do again. An activity can't be dated in the future; that's what the follow-up date is for.

### Dashboard

- **R33** It shows these, all calculated from the saved records:

| Item | Shows |
|---|---|
| Key figures | Open pipeline value, expected revenue, revenue won this month, deals won this month |
| Line chart | Revenue won each month, for the last 12 months including this one |
| Bar chart | Number of deals won each month, for the same months |
| Pipeline by stage | Value and expected revenue in each open stage |
| Sales funnel | Value reaching each stage from New to Won, as defined in concern 4 |
| Deals needing attention | Late deals, then open deals closing in the next 7 days |
| Follow-ups | Every follow-up not done: overdue, then today, then upcoming, by date |
| Recent activity | The 10 latest entries, including stage moves |

- **R34** A won deal counts in the month of its close date. Months with no wins show as zero.
- **R35** Follow-ups can be marked done here, with an Undo. Every deal, contact and activity listed links to its record.
- **R36** Deals needing attention and follow-ups are visible without scrolling on a 1440 x 900 screen. Long lists scroll inside their panel and show their total count.

### Data and commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app and opens it in the browser. Installs the libraries the first time. |
| `npm run seed` | Saves a copy, then resets to the sample data |
| `npm run clear` | Saves a copy, then leaves an empty CRM |
| `npm run restore` | Lists the saved copies |
| `npm run restore <file>` | Saves a copy, then restores the one named |
| `npm test` | Runs all the tests, on a separate database |

- **R37** A new database is filled with sample data. A cleared one stays empty after a restart, and each empty screen says how to add the first record.
- **R38** If the copy can't be saved, nothing is changed. If a reset, clear or restore fails partway, the data stays as it was. Each command prints where the copy is.
- **R39** The commands are safe while the app is running. Refreshing the browser shows the result.
- **R40** If Node.js or uv is missing or too old, or a port is in use, `npm run dev` says so in plain words and how to fix it.
- **R41** Sample data: about 25 organizations in at least 6 industries, 60 contacts, 70 deals and 200 activities. It has every status and stage, wins and losses in each of the last 12 months, 4 or 5 late deals, and overdue, current and upcoming follow-ups. Names are invented, with `example.com` addresses and 555-01xx phone numbers.

## Design

### Overview

```
Browser (React, port 5173) -- /api --> FastAPI (port 8000) --> data/accountable.db
```

Vite passes `/api` requests to the backend. Both servers listen on `127.0.0.1` only, because there is no sign-in. The backend accepts only local host names and JSON requests, and allows no other origins, so other websites can't use it.

```
package.json, pyproject.toml, uv.lock
scripts/     start-up and checks, in plain Node.js
frontend/    React app
backend/     API, database, migrations, sample data and commands
e2e/         Playwright tests
data/        the database and backups/ (ignored by git)
```

### Libraries

| Need | Library |
|---|---|
| Pages and addresses | React Router |
| Loading and saving data | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit |
| Dialogs, menus, search-and-create fields | React Aria Components |
| Forms | React Hook Form |
| Styling | Tailwind CSS, with the brand as its theme |
| Icons and fonts | Lucide, Fontsource (bundled, so they work offline) |
| Database | SQLAlchemy Core, Alembic |
| Running both servers | concurrently |

### Database

| Table | Columns besides `id` and `created_at` |
|---|---|
| `organizations` | `name`, `website`, `industry`, `notes` |
| `contacts` | `name`, `email`, `phone`, `job_title`, `status`, `organization_id` |
| `deals` | `name`, `organization_id`, `contact_id`, `stage`, `position`, `value_cents`, `probability`, `close_date`, `prior_close_date`, `lost_from_stage` |
| `activities` | `type`, `contact_id`, `deal_id`, `description`, `occurred_at`, `follow_up_date`, `done`, `from_stage`, `to_stage` |
| `app_meta` | `key`, `value` |

- Money is stored in whole cents. Dates are plain dates, and `occurred_at` is local time.
- `contacts.organization_id`, `deals.organization_id` and `deals.contact_id` become blank when the linked record is deleted. An activity's contact or deal takes the activity with it.
- An activity has exactly one of `contact_id` and `deal_id`. Its type is `note`, `call`, `email` or `stage_change`. The database checks both rules, and the allowed stages and statuses.
- SQLite ignores links between tables unless told otherwise. The backend turns this on for each connection with Python's `setconfig`, which avoids raw SQL.
- `prior_close_date` holds the open deal's date while it's closed (R21). `lost_from_stage` feeds the funnel. A deal created as Lost counts as lost from New, and one moved from Won to Lost as lost from Negotiation.
- `position` orders the cards in a column. A move renumbers the affected columns in one transaction.
- `app_meta` records that the database has been set up, in the same transaction as the sample data. A missing record means a new database, so a cleared one is never refilled.
- Migrations run at start-up, after saving a copy if there are any to apply.
- Copies are named like `data/backups/accountable-2026-12-25-143005.db`, made with SQLite's own backup function, and never deleted automatically.

### API

All addresses start with `/api`.

| Address | Methods |
|---|---|
| `/organizations`, `/contacts`, `/deals` | GET, POST |
| `/organizations/{id}`, `/contacts/{id}`, `/deals/{id}` | GET, PATCH, DELETE |
| `/organizations/{id}/delete-impact`, and the same for contacts and deals | GET |
| `/contacts/{id}/timeline`, `/deals/{id}/timeline` | GET |
| `/deals/{id}/move` | POST `{stage, before_deal_id}`; a blank `before_deal_id` means the end of the column |
| `/activities` | POST |
| `/activities/{id}` | PATCH, DELETE |
| `/dashboard` | GET |

- Lists return every record, and the browser searches, sorts and pages them. This is quick at 500 records and keeps the API small.
- Contact and deal requests take either an existing link's ID or a new name (`new_organization_name`, `new_contact_name`). Everything in one request is saved together or not at all.
- One backend function applies the stage rules (R21), used by create, edit and move. A probability or close date sent with the request replaces the default, within R21's limits.
- Responses include `is_late`, so lateness is decided in one place.
- Errors use one shape: `{message, fields}`. Problems with a field appear beside it. Unexpected errors are logged in the terminal and shown as a plain message.

### Frontend behavior

- Addresses are `/`, `/organizations`, `/contacts`, `/deals`, `/pipeline`, and `/<section>/<id>` for a record.
- After a save, all affected data is loaded again, including the dashboard. Data also reloads when the window regains focus, which keeps "late" and "overdue" right after midnight.
- Board moves show at once and are sent one at a time, so quick moves are saved in order.
- Add and edit forms open in a panel at the side, so the page behind stays in view.

### Look and feel

**Chosen mockup.** River, `docs/mockups/2-river.html`, with its screenshots beside it. The app should match it. Where the mockup and the requirements differ, the requirements win.

**Type.** Instrument Sans for headings and text. JetBrains Mono for money, percentages, dates and counts. Instrument Serif only for the tagline beside the Accountable name at the top of the dashboard: "Your customers and sales in one place".

**Color.**

| Use | Fill | Small text on white or the page background |
|---|---|---|
| Main buttons, New | Sea Green `#06D6A0`, Midnight text | `#04765A` |
| Qualified | Marigold `#FFC145`, Midnight text | `#8A5A00` |
| Proposal | Coral `#F78C6B`, Midnight text | Midnight |
| Negotiation, information | Cerulean `#118AB2` | `#0D6E8F` |
| Late, overdue, delete | Raspberry `#EF476F` | `#C2224B` |
| Won | Midnight `#073B4C`, white text | Midnight |
| Lost, secondary text | `#4A6B78`, white text | `#4A6B78` |

- Every text color in the last column has at least 5:1 contrast on both backgrounds. Delete buttons are white on `#C2224B`.
- Sea Green, Marigold and Coral are faint against white, so every chart has visible labels in Midnight as well as color.
- Contact statuses are Lead in Marigold, Qualified in Cerulean and Customer in Sea Green, always with the word.

**Surfaces.** The page is `#F0F4F5` with white rounded panels, no outlines and at most a soft shadow. The sidebar is a narrow white panel with a label under each icon, and the current section is filled with Sea Green. Tables use spacing and a light row tint instead of lines. Form fields have a `#F0F4F5` fill and a clear focus ring. No gradients, and no borders on a single edge.

**Late cards.** A pale Raspberry background (`#FDECF0`) and a label such as "Late 5 days".

**Dashboard layout.** For a 1440-pixel screen, top to bottom:

1. Key figures, above the sales funnel drawn as a river across the full width. Its height at each stage is the value that reached it.
2. Deals needing attention, follow-ups and recent activity, side by side
3. Revenue won (line), deals won (bar) and open pipeline by stage (columns), side by side

**Pipeline layout.** White columns with grey cards. Above each open stage's column, a color block shows its total value, with the solid part showing expected revenue. The open value and expected revenue totals sit above Won and Lost.

The app works from 1280 pixels wide. On narrower windows the board scrolls sideways.

**Motion.** Short and useful: a card lifts when dragged, and figures update smoothly. The computer's reduced-motion setting is respected.

**Words.** Short labels and plain sentences. Buttons say what they do: "Add deal", "Log call", "Delete contact". An empty screen reads like "No deals yet. Add your first deal to start your pipeline."

## Testing

- **Backend (pytest):** stage rules, deletes and their counts, positions, required links, dashboard figures checked against hand-worked examples, month and year ends, and the seed, clear and restore commands, including failures partway.
- **Frontend (Vitest):** money and dates, table search and sort, board totals, form checks, and empty and error states.
- **End to end (Playwright, installed Chrome):** each success criterion below that a browser can show, including a restart, with any console error failing the test. One run uses 500 records of each kind to check R7.
- Tests start their own servers on other ports with a temporary database and a fixed date. They never touch `data/`.
- **By hand:** use every section and action in a real browser and check each screen by eye against the brand. Start the app from a fresh copy on Windows, and on Mac and Linux where available. Record what was and wasn't checked in `docs/STATUS.md`.

## Success criteria covered

| Intent criterion | Requirements |
|---|---|
| 1. Starts with one command | R1, R37, R40, R41 |
| 2. Add, find, sort, edit, delete, keep | R2, R8 to R20, R38 |
| 3. Status filter and linked records | R12, R28 to R30 |
| 4. Pipeline | R13, R21 to R27 |
| 5. Activities and follow-ups | R21, R31, R32, R35 |
| 6. Dashboard matches the data | R33, R34 |
| 7 and 12. Professional and on brand | Look and feel, R5, R33 |
| 8. Used end to end in a browser | Testing |
| 9. Start empty and restore | R37 to R39 |
| 10. Attention within a minute | R13, R33, R36 |
| 11. Under 30 seconds to add or log | R16, R31 |

## Not included

Everything the intent lists as not in the MVP. `README.md` stays as it is, and `docs/STATUS.md` will hold the setup, command and restore instructions.
