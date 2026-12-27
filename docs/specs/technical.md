# Technical design

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

## Overview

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

## Libraries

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

## Database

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

## API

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

## Frontend behavior

- Addresses are `/`, `/organizations`, `/contacts`, `/deals`, `/pipeline`, and `/<section>/<id>` for an organization, contact or deal. An unknown address or a deleted record says so and links back.
- After a save, all affected data is loaded again, including the dashboard. Data also reloads when the window regains focus, which keeps "late" and "overdue" right after midnight.
- Board moves show at once and are sent one at a time, so quick moves are saved in order.
- Add and edit forms open in a panel at the side, so the page behind stays in view.
- The mode is applied before the page first shows, so dark mode never flashes white on loading. If the browser won't store the choice, the toggle still works until the page is reloaded.
- Every color is a token in `frontend/src/theme.css`, with a light and a dark value. Components use the tokens and never check the mode.
