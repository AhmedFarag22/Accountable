# Spec: Accountable

This describes the whole product as it stands today: what it's for, what it does and how it's designed. It's the authority on both. A change to the product updates this file too.

It's built with the technology in `docs/TECH_STACK.md` and follows the brand skill (`.claude/skills/brand/SKILL.md`), which takes priority over general design guidance. `docs/STATUS.md` has the setup, command and restore instructions.

Requirements are numbered R1, R2 and so on. Code comments use these numbers, so a number keeps its meaning, and a new requirement takes the next free one.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies they deal with, who their contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a sales CRM for one salesperson, running on their own computer. It's a business management system that will grow into a full Business OS, including ERP.

The salesperson uses it every day for real customer data and may not be technical, so setup instructions and error messages must be clear. Accountable should feel sharp, modern and professional, and be a pleasure to use.

It has five sections:

- **Dashboard**, the landing page: how sales are going, and what needs attention.
- **Organizations**: the companies the business deals with.
- **Contacts**: the people it deals with, including leads and customers.
- **Deals**: the potential sales, with each one's stage, value and close date.
- **Pipeline**: the deals as cards on a board, one column per stage.

It keeps four kinds of record:

- **Organization**: a company. It has many contacts and many deals.
- **Contact**: a person at an organization, with a status of Lead, Qualified or Customer. A lead is a contact with the Lead status, so there's no separate list of leads.
- **Deal**: a potential sale to an organization, with a main contact.
- **Activity**: a note, call or email with a contact or deal, which can have a follow-up date. A follow-up is a task until it's marked done. Accountable also adds an entry by itself when a deal changes stage.

### Goals

- Within a minute of opening Accountable, the salesperson knows which deals and follow-ups need attention.
- Adding a contact or logging a call takes under 30 seconds.
- Someone seeing it for the first time takes it for a commercial product.

### Not included

- Sign-in, user accounts, several users or a record of who did what
- Use from any computer other than the one it runs on
- A layout for phones
- Following the computer's own dark mode setting
- AI features
- Email, calendar, phone or other integrations
- Currencies other than US dollars
- Reports beyond the dashboard
- Tags, custom fields or changes to the pipeline stages
- Importing or exporting data

## Requirements

### Rules for the whole app

- **R1** The sidebar links to Dashboard, Organizations, Contacts, Deals and Pipeline. `/` opens the dashboard.
- **R2** Every change to a record is saved to the database before the app reports it as saved. It's still there after a refresh and a restart.
- **R3** Money is US dollars, shown as `$48,000`. Cents appear only when a deal's own value has them. Totals are rounded once, after adding.
- **R4** "Today" is the computer's local date.
- **R5** Every screen has loading, empty and error states. An error says what happened and what to do next, and a failed save keeps what was typed.
- **R6** Everything works by keyboard, including moving cards on the board. Color is never the only sign of a state.
- **R7** With 500 organizations, 500 contacts, 500 deals and 5,000 activities, each screen is usable within 1 second, and searching or sorting responds within 200 ms on a typical laptop.
- **R42** The app has a light and a dark mode, and starts in light. A toggle on every page switches between them, and everything follows, including charts, forms, dialogs and messages. Switching changes nothing else: what's typed, open or filtered stays as it is.
- **R43** The mode is remembered in the browser, not the database. It's still there after a refresh and a restart, and `seed`, `clear` and `restore` don't change it. Another browser starts in light.

### Tables

These apply to Organizations, Contacts and Deals.

- **R8** A search box filters as you type, ignoring case.
- **R9** Clicking a heading sorts ascending, then descending. Blanks always come last. Stages sort in pipeline order, and statuses from Lead to Customer.
- **R10** Tables show 50 rows a page. Search, filter, sort and page are kept in the address, so the back button returns to the same view. Changing them replaces the address, so Back leaves the table in one step. A new search, filter or sort starts at the first page.
- **R11** Each table has an add button, and each row has edit and delete. Clicking the record's name opens its page.

| Table | Columns | Search covers | Default sort |
|---|---|---|---|
| Organizations | Name, industry, website, contacts (count), open deals (count), open value | Name, industry, website | Name |
| Contacts | Name, organization, job title, email, phone, status | Name, organization, job title, email, phone | Name |
| Deals | Name, organization, main contact, stage, value, probability, close date | Name, organization, main contact, stage | Close date |

- **R12** Contacts have a status filter: All, Lead, Qualified, Customer, each with its count. The counts follow the search.
- **R13** A late deal has a "Late" label with the number of days, wherever the deal is listed, on its card and on its page. A deal is late when it's open and its close date is before today.

### Records and forms

| Record | Required | Optional |
|---|---|---|
| Organization | Name | Website, industry, notes |
| Contact | Name, organization, status (starts as Lead) | Email, phone, job title |
| Deal | Name, organization, main contact, stage, value, probability, close date | None |
| Activity | Type, description, when it happened (starts as now) | Follow-up date, done |

- **R14** These limits apply:
  - Names, industries, job titles and phone numbers have up to 200 characters, and notes and descriptions up to 10,000.
  - Values are from $0 to $100 billion, with up to two decimals. Probability is a whole number from 0 to 100.
  - An email address must look like one.
  - A half-typed date is refused, and so is a year before 1900, such as 27 typed for 2027.
- **R15** A website typed without `https://` gets it added. Only `http` and `https` addresses are accepted.
- **R16** Typing a new name in the organization or contact field offers "Create" and the name. The new record is saved together with the form, so canceling leaves nothing behind. If the name already exists there, ignoring case, the existing record is used.
- **R17** A deal's main contact is chosen from its organization's contacts. A contact created there joins that organization as a lead. If a contact later moves to another organization, their existing deals stay as they are. When a deal's contact has no organization, they join the one chosen in the deal's form, which says so.
- **R18** A link left blank by a delete shows as "No organization" or "No contact". The next edit of that record must fill it in. Moving a card on the board isn't an edit, so it still works.
- **R19** Closing a form, leaving the page or closing the tab with unsaved changes asks first. A half-typed date counts as a change.

### Deleting

- **R20** Deleting asks first, naming the record and giving real counts, for example: "Delete Harbor Foods? Its 3 contacts and 2 deals will be kept, with no organization. This can't be undone."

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

The first four are open stages. The probability is the deal's chance of closing.

- **R21** The same rules apply whether the stage changes on the board or in the form:
  - The probability becomes the new stage's usual one. For an open deal it can then be set by hand, and stays until the stage changes. Won is always 100% and Lost always 0%.
  - Moving to Won or Lost sets the close date to today. It can be edited, but not to a future date.
  - Moving back to an open stage restores the close date the deal had before it closed. If it never had one, the date stays as it is.
  - Moving to Won makes the main contact a customer. This also applies to a deal created as Won. If the deal is reopened, the contact stays a customer, since they may be one for other reasons.
  - A timeline entry is added, such as "Moved from Proposal to Negotiation".
- **R22** In the form, changing the stage updates the probability and close date fields straight away, so they can be checked before saving. Choosing the deal's saved stage again brings back its saved values.

### Pipeline

- **R23** The board has a column for each of the six stages, showing every deal. A card shows the deal's name, organization, value, probability and close date. Clicking it opens the deal.
- **R24** A card can be dropped anywhere in any column, including an empty one, and stays there after a refresh and a restart. A move within a column changes only its place.
- **R25** The top of the board shows the total value and expected revenue of open deals. Each column shows its number of deals, total value and expected revenue.
- **R26** All figures change as soon as the card is dropped. If the save fails, the card and figures go back and a message says so.
- **R27** Each column has an add button that opens the deal form at that stage. New deals, and deals whose stage changes in the form, go to the top of the column.

Expected revenue is value times probability, added up.

On the keyboard, Space picks up and drops a card, the arrow keys move it, Escape cancels and Enter opens the deal.

### Record pages

Each page shows the record's details, with edit and delete.

- **R28** Organization: its details, open value, won revenue, contacts and deals. Contacts and deals can be added from here with the organization filled in.
- **R29** Contact: their details, organization, deals and timeline. The timeline has their own activities and those on deals where they are the main contact, each labeled with its deal.
- **R30** Deal: its details, organization, main contact and timeline. An open deal also shows its expected revenue.
- **R31** Contact and deal pages have an activity form that is always visible above the timeline. Logging a call takes a type, a description and Save. The time stays "Now" until it's changed, and is filled in on saving.
- **R32** Timelines show newest first. Notes, calls and emails can be edited and deleted, and follow-ups marked done or not done. Stage entries can't be changed or deleted, because they are a record of what happened. A done follow-up given a new date is to do again. An activity can't be dated in the future; that's what the follow-up date is for.

### Dashboard

- **R33** It shows these, all calculated from the saved records:

| Item | Shows |
|---|---|
| Key figures | Open pipeline value, expected revenue, revenue won this month, deals won this month |
| Line chart | Revenue won each month, for the last 12 months including this one |
| Bar chart | Number of deals won each month, for the same months |
| Pipeline by stage | Value and expected revenue in each open stage |
| Sales funnel | Value that reached each stage from New to Won |
| Deals needing attention | Late deals, then open deals closing in the next 7 days |
| Follow-ups | Every follow-up not done: overdue, then today, then upcoming, by date |
| Recent activity | The 10 latest entries, including stage moves |

In the funnel, an open deal counts for every stage up to its current one, a won deal counts for all of them, and a lost deal counts up to the stage it was lost from. Deals closed more than 12 months ago are left out.

- **R34** A won deal counts in the month of its close date. Months with no wins show as zero.
- **R35** Follow-ups can be marked done here, with an Undo. Every deal, contact and activity listed links to its record.
- **R36** Deals needing attention and follow-ups are visible without scrolling on a 1440 x 900 screen. Long lists scroll inside their panel. Deals needing attention and follow-ups show their total count.

### Data and commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app and opens it in the browser. Installs the libraries the first time. |
| `npm run dev -- --live` | The same, but shows changes to the frontend code as they're made |
| `npm run seed` | Saves a copy, then resets to the sample data |
| `npm run clear` | Saves a copy, then leaves an empty CRM |
| `npm run restore` | Lists the saved copies |
| `npm run restore <file>` | Saves a copy, then restores the one named |
| `npm test` | Runs all the checks and tests, on a separate database |

They work the same on Mac, Linux and Windows. After the first start, no internet connection is needed.

- **R37** A new database is filled with sample data. A cleared one stays empty after a restart, and each empty screen says how to add the first record.
- **R38** If the copy can't be saved, nothing is changed. If a reset, clear or restore fails partway, the data stays as it was. Restore checks the whole copy first, and refuses one that is damaged or from a newer version. Each command prints where the copy is.
- **R39** The commands are safe while the app is running. Refreshing the browser shows the result.
- **R40** If Node.js is too old, uv is missing or too old, or a port is in use, `npm run dev` says so in plain words and how to fix it. It can't report a missing Node.js, because npm comes with Node.js, so the setup instructions start with installing it.
- **R41** Sample data: 25 organizations in 11 industries, 60 contacts, 70 deals and 200 activities, including stage entries. It has every status and stage, wins and losses in each of the last 12 months, late deals, and overdue, current and upcoming follow-ups. Names are invented, with `example.com` addresses and 555-01xx phone numbers.

## Design

### Overview

```
Browser (React, port 5173) -- /api --> FastAPI (port 8000) --> data/accountable.db
```

`npm run dev` builds the frontend when it has changed, and Vite serves the build, which opens pages faster than its development server. Vite passes `/api` requests to the backend. Both servers listen on `127.0.0.1` only, because there is no sign-in. The backend accepts only local host names and JSON requests, and allows no other origins, so other websites can't use it.

```
package.json, pyproject.toml, uv.lock
scripts/     start-up and checks, in plain Node.js
frontend/    React app
backend/     API, database, migrations, sample data and commands
e2e/         Playwright tests
data/        the database and backups/ (ignored by git)
```

In the backend, `crm/` has the sales features and `db/` the database code. `crm/` uses `db/`, never the reverse.

### Libraries

| Need | Library |
|---|---|
| Pages and addresses | React Router |
| Loading and saving data | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts. The sales funnel is drawn in SVG. |
| Drag and drop | dnd-kit (`@dnd-kit/react`) |
| Dialogs, search-and-create fields | React Aria Components |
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
| `app_meta` | `key` and `value` only |

- Money is stored in whole cents. Dates are plain dates, and `occurred_at` is local time.
- `contacts.organization_id`, `deals.organization_id` and `deals.contact_id` become blank when the linked record is deleted. Deleting a contact or deal deletes its activities.
- An activity has exactly one of `contact_id` and `deal_id`. Its type is `note`, `call`, `email` or `stage_change`. The database checks both rules, and the allowed stages and statuses.
- SQLite ignores links between tables unless told otherwise. The backend turns this on for each connection with Python's `setconfig`, which avoids raw SQL.
- `prior_close_date` holds the open deal's date while it's closed (R21). `lost_from_stage` feeds the funnel. A deal created as Lost counts as lost from New, and one moved from Won to Lost as lost from Negotiation.
- `position` orders the cards in a column. A move renumbers the affected columns in one transaction.
- `app_meta` records that the database has been set up, in the same transaction as the sample data. A missing record means a new database, so a cleared one is never refilled.
- Migrations keep real data safe when the tables change. They run at start-up, after saving a copy if there are any to apply. Links are off while they run, because rebuilding a table would otherwise delete the records linked to it.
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
| `/health` | GET, used at start-up to see that the backend is ready |

- Lists return every record, and the browser searches, sorts and pages them. This is quick at 500 records and keeps the API small.
- A PATCH to an organization, contact or deal sends the whole form. One to an activity changes only what is sent.
- Contact and deal requests take either an existing link's ID or a new name (`new_organization_name`, `new_contact_name`). Everything in one request is saved together or not at all.
- One backend function applies the stage rules (R21), used by create, edit, move and the sample data. A probability or close date sent with the request replaces the default, within R21's limits. The frontend has the same rules, to show the result before it's saved, and both are tested with the same cases.
- Deal responses include `is_late`, decided in one place in the backend. The board works it out itself only for a card whose move is still being saved.
- Errors use one shape: `{message, fields}`. Problems with a field appear beside it. Unexpected errors are logged in the terminal and shown as a plain message.

### Frontend behavior

- Addresses are `/`, `/organizations`, `/contacts`, `/deals`, `/pipeline`, and `/<section>/<id>` for an organization, contact or deal. An unknown address or a deleted record says so and links back.
- After a save, all affected data is loaded again, including the dashboard. Data also reloads when the window regains focus, which keeps "late" and "overdue" right after midnight.
- Board moves show at once and are sent one at a time, so quick moves are saved in order.
- Add and edit forms open in a panel at the side, so the page behind stays in view.
- The mode is applied before the page first shows, so dark mode never flashes white on loading. If the browser won't store the choice, the toggle still works until the page is reloaded.
- Every color is a token in `frontend/src/theme.css`, with a light and a dark value. Components use the tokens and never check the mode.

### Look and feel

**Mockup.** The app matches River, `docs/mockups/2-river.html`, with its screenshots beside it. Where the mockup and this spec differ, the spec wins. The mockup shows light mode. Dark mode has the same layout, type and spacing, and only the colors change.

**Type.** Instrument Sans for headings and text. JetBrains Mono for money, percentages, dates and counts. Instrument Serif only for the tagline beside the Accountable name at the top of the dashboard: "Your customers and sales in one place".

**Color in light mode.**

| Use | Fill | Small text on white or the page background |
|---|---|---|
| Main buttons, New | Sea Green `#06D6A0`, Midnight text | `#04765A` |
| Qualified | Marigold `#FFC145`, Midnight text | `#8A5A00` |
| Proposal | Coral `#F78C6B`, Midnight text | Midnight |
| Negotiation, information | Cerulean `#118AB2` | `#0D6E8F` |
| Late, overdue, delete | Raspberry `#EF476F` | `#C2224B` |
| Won | Midnight `#073B4C`, white text | Midnight |
| Lost, secondary text | `#4A6B78`, white text | `#4A6B78` |

**Color in dark mode.** Fills are the same as in light mode, except Won.

| Use | Fill | Small text on black or the page background |
|---|---|---|
| Main text | None | Sea Mist `#CDD8DB` |
| Main buttons, New | Sea Green `#06D6A0`, Midnight text | `#5FE6C1` |
| Qualified | Marigold `#FFC145`, Midnight text | `#FFD685` |
| Proposal | Coral `#F78C6B`, Midnight text | Sea Mist |
| Negotiation, information | Cerulean `#118AB2` | `#6CC5E2` |
| Late, overdue, delete | Raspberry `#EF476F` | `#FF8FA7` |
| Won | Sea Mist `#CDD8DB`, Midnight text | Sea Mist |
| Lost | `#4A6B78`, white text | `#A3B8C0` |
| Secondary text | None | `#A3B8C0` |

**Color in both modes.**

- The exact brand colors are for shapes, chart marks and large text. Small text uses the shades in the last column of each table, darker in light mode and lighter in dark. They all have at least 5:1 contrast on both of that mode's backgrounds. Delete buttons are white on `#C2224B`.
- Raspberry is only for late, overdue and destructive things, so no stage uses it.
- Sea Green, Marigold and Coral are faint against white, so every chart has visible labels as well as color, in Midnight in light mode and Sea Mist in dark.
- Contact statuses are Lead in Marigold, Qualified in Cerulean and Customer in Sea Green, always with the word.
- The logo, chart tooltips, ordinary messages and stage entry icons are Midnight with white in light mode, and Sea Mist with Midnight in dark. Error messages are white on `#C2224B` in both.

**Surfaces.** Panels are rounded, with no outlines and at most a soft shadow. Tables use spacing and a slight row tint instead of lines. Form fields have the page color as their fill and a clear focus ring. No gradients, and no borders on a single edge.

| Surface | Light mode | Dark mode |
|---|---|---|
| Page, form fields, pipeline cards | `#F0F4F5` | `#04232E` |
| Panels, sidebar, dialogs, pipeline columns | White | Black |
| Late cards | `#FDECF0` | `#3A1220` |

- Pale fills, such as those behind stage labels, are light tints in light mode and deep shades of the same colors in dark.
- Shadows don't show on black. In dark mode a wash of Midnight over the page sets dialogs and side panels apart from it, and a list opened from a form field, or a card being dragged, is filled with Midnight. A late card keeps its own color when dragged.
- The browser's own controls, such as date pickers and scrollbars, follow the mode.

**Sidebar.** A narrow panel with a label under each icon, and the current section filled with Sea Green. The mode toggle is at the bottom and always in view, in the style of the section links. In a short window, the links scroll above it. It names the mode it switches to: a moon and "Dark mode" in light, a sun and "Light mode" in dark.

**Late cards.** A late card has its own background, pale Raspberry in light mode and deep Raspberry in dark, and a label such as "Late 5 days".

**Dashboard layout.** For a 1440-pixel screen, top to bottom:

1. Key figures, above the sales funnel drawn as a river across the full width. Its height at each stage is the value that reached it. If a band is too thin for its amount, the amount goes above it.
2. Deals needing attention, follow-ups and recent activity, side by side
3. Revenue won (line), deals won (bar) and open pipeline by stage (columns), side by side

**Pipeline layout.** One panel for each column, with its cards in the page color. Above each open stage's column, a color block shows its total value, with the solid part showing expected revenue. The open value and expected revenue totals sit above Won and Lost.

The app is for a laptop or desktop screen. It works from 1280 pixels wide, and on narrower windows the page scrolls sideways.

**Motion.** Short and useful: a card lifts when dragged, and the color blocks above the board change height smoothly. The computer's reduced-motion setting is respected.

**Words.** Short labels and plain sentences. Buttons say what they do: "Add deal", "Log call", "Delete contact". An empty screen reads like "No deals yet. Add your first deal to start your pipeline."

## Known limits

- **First-time setup needs the internet and two installs.** Node.js and uv must be installed first, and the first start downloads the libraries.
- **There is no regular backup.** Copies are saved only before a reset, clear, restore or migration, and on the same disk. The database isn't encrypted, so a lost laptop means lost or exposed customer data. The setup instructions recommend disk encryption and copying the `data` folder somewhere safe.
- **Sample dates get old.** They are set relative to the day the data is created, so after a few weeks most sample follow-ups are overdue. `npm run seed` makes them fresh.
- **The mode belongs to one browser.** Clearing the browser's site data returns the app to light mode.
- **Open tabs don't change together.** A tab that was already open keeps its mode until it's reloaded.
- **Won and Lost columns keep growing.** This is fine at 500 deals, but a later version may need to hide old ones.

## Testing

- **Start-up (Node.js's own test runner):** the checks in R40, each with its message and fix.
- **Backend (pytest):** stage rules, deletes and their counts, positions, required links, migrations, sample data, dashboard figures checked against hand-worked examples, month and year ends, and the seed, clear and restore commands, including failures partway.
- **Frontend (Vitest):** money and dates, stage rules, table search and sort, board totals, form checks, and loading, empty and error states.
- **End to end (Playwright, installed Chrome):** the main tasks in every section, including a restart, with any unexpected console error failing the test. One run uses 500 records of each kind to check R7. Another checks that the mode toggle works and is remembered after a reload.
- Tests use a temporary database and a fixed date, and the end-to-end tests start their own servers on other ports. They never touch `data/`.
- **By hand:** use every section and action in a real browser and check each screen by eye against the brand, in light and dark mode. `docs/STATUS.md` records what was and wasn't checked.
