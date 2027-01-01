# Technical design

Part of the Accountable spec. The summary and index are in `docs/spec.md`. The commands and environment settings are in `data.md`.

## Overview

```
On the web, and with npm start:

Browser -- page and /api --> FastAPI -- SQLAlchemy --> Postgres on Supabase
   |                            |
   +-- email and password --> Supabase Auth <-- public signing keys

For practice, with npm run dev:

Browser --> Vite (port 5173) -- /api --> FastAPI (port 8000) --> data/practice.db
```

**On the web.** One FastAPI service on Render serves the built frontend and the API from one address. An address that isn't a file or under `/api` gets the app's page, so links and refreshes work. `npm start` runs the same thing at `http://127.0.0.1:8000`.

**For practice.** `npm run dev` builds the frontend when it has changed, and Vite serves the build, which opens pages faster than its development server. Vite passes `/api` requests to the backend.

The same frontend build works for both. It asks the backend how to sign in, so no setting is built into it.

```
package.json, pyproject.toml, uv.lock
render.yaml  how Render builds and runs the app
scripts/     start-up and checks, in plain Node.js
frontend/    React app
backend/     API, database, sign-in, migrations, sample data and commands
e2e/         Playwright tests
data/        the practice database (ignored by git)
```

In the backend, `crm/` has the sales features, `products/` the price list, `company/` the company settings and `db/` the database code. `crm/`, `products/` and `company/` use `db/`, never the reverse, and never import each other. Checking who is signed in is in one place, which both kinds of sign-in go through.

Each business area beside the CRM, such as products and the company settings, and later invoices, gets a folder of its own beside the CRM and never imports the CRM's code for what every area needs. That code is at the top level:

| Need | Backend | Frontend, in `frontend/src/` |
|---|---|---|
| Who added and last changed a record (R51) | `WhoAddedIt` in `schemas.py`, or `ChangedByName` for who last changed it alone | `WhoAdded` in `api/types.ts`, and `components/AddedBy.tsx` |
| Checks on what's sent (R14) | Names, text, emails, web addresses, amounts and dates in `schemas.py` | The rules in `components/FormPanel.tsx`, and `registerDate` in `components/fields.tsx` |
| A save's errors beside its fields | `errors.py` | `saveOrShowErrors` in `components/FormPanel.tsx` |
| Loading, saving and deleting records | `db/database.py` | `api/records.ts` |
| A table screen, a record's page and the delete question | | `RecordsPage`, `RecordPage` and `DeleteQuestion` in `components/`. The CRM's sections pass in their own words for what a delete does. Products pass in archive and restore instead. |

In the backend, only `main.py` and `startup.py`, which put the app together, import `crm/`, `products/` or `company/`, and a test checks this. The frontend has no `crm/` folder: each section has its own folder in `frontend/src/`. `api/crm.ts` loads and saves organizations, contacts and deals, and `api/products.ts` does the same for products. The Settings page is in `company/` there, and `api/company.ts` loads and saves it.

## Security

- Every `/api` address needs a token, sent as `Authorization: Bearer`. The check covers all of them by default, including unknown ones, so a new address is refused until someone signs in. The open ones are named one by one in the table under API.
- Supabase Auth signs each token. The backend checks the signature against the project's public keys, and that the token hasn't run out, is from this project, is for a signed-in user and has an email. It keeps the keys for a few minutes, so most requests don't wait for Supabase. A token still works for 30 seconds after it runs out, because this computer's clock and Supabase's can differ a little. It accepts only public-key signatures (`ES256` or `RS256`).
- A missing, wrong or expired token gets a 401. If the keys can't be fetched, the answer is a 503 with a plain message, so a network problem never signs anyone out. After a failed fetch, the backend waits 5 seconds before trying again.
- Practice tokens are signed with a key kept in the practice database, so they work after a restart and nowhere else. Practice sign-in is turned on only by `npm run dev` and the tests. When it's on, the backend always uses the practice database and answers only on this computer, whatever else is set.
- The backend accepts only its own host name: the `onrender.com` one on Render, and local ones elsewhere. `/api/health` is the exception. It accepts only JSON requests and allows no other origins, so other websites can't use it. `npm run dev` and `npm start` listen on `127.0.0.1` only.
- Supabase's own Data API would let anyone with the publishable key read the tables. Row-level security is on for every table, including Alembic's, with no policies, so that way in is shut. The backend connects as the tables' owner, which isn't affected. Every migration that adds a table turns it on.
- The browser holds the publishable key and the person's own session, in its local storage. It never gets `DATABASE_URL` or another person's sign-in email.
- Errors and logs never show the values being saved, on either database.

## Libraries

| Need | Library |
|---|---|
| Pages and addresses | React Router |
| Loading and saving data | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts. The sales funnel is drawn in SVG. |
| Drag and drop | dnd-kit (`@dnd-kit/react`) |
| Dialogs, menus, search and search-and-create fields | React Aria Components |
| Forms | React Hook Form |
| Styling | Tailwind CSS, with the brand as its theme |
| Icons and fonts | Lucide, Fontsource (bundled, so practice works offline) |
| Database | SQLAlchemy Core, Alembic, and psycopg to reach Postgres |
| Signing in, in the browser | `@supabase/supabase-js`, used only for sign-in |
| Checking tokens, in the backend | PyJWT, with cryptography |
| Time zone names, where the system has no list of its own | tzdata |
| Running both servers | concurrently |

## Database

| Table | Columns besides `id` and `created_at` |
|---|---|
| `organizations` | `name`, `website`, `industry`, `notes` |
| `contacts` | `name`, `email`, `phone`, `job_title`, `status`, `organization_id` |
| `deals` | `name`, `organization_id`, `contact_id`, `stage`, `position`, `value_cents`, `probability`, `close_date`, `prior_close_date`, `lost_from_stage` |
| `activities` | `type`, `contact_id`, `deal_id`, `description`, `occurred_at`, `follow_up_date`, `done`, `from_stage`, `to_stage` |
| `products` | `name`, `description`, `unit_price_cents`, `archived` |
| `company_settings` | `name`, `address`, `email`, `phone`, `tax_label`, `tax_rate_thousandths`, `payment_terms_days`, `quote_prefix`, `invoice_prefix`, `updated_at`, `updated_by`. No `created_at`. |
| `app_meta` | `key` and `value` only |

The first five also have `created_by` and `updated_by` (R51).

- The same tables, migrations and queries work on Postgres and SQLite. Raw SQL is used only for what SQLAlchemy has no words for, which is turning on row-level security.
- `created_by` and `updated_by` hold the person's email. `created_by` is never blank, and is `sample` for sample data. `updated_by` is blank until someone changes the record. Emails are stored rather than Supabase's user IDs, so a record keeps its name after the person is removed.
- `company_settings` has one row at most, and the database refuses a second. It has no row until someone saves the settings or the sample data is added, and clearing removes it. `updated_by` is never blank here, and is `sample` for sample data. The database also checks the ranges of the tax rate and payment terms.
- The tax rate is stored in whole thousandths of a percent, so 8.875% is 8875 and nothing is rounded.
- Money is stored in whole cents, in a 64-bit column, because Postgres's ordinary integer stops at about $21 million. Dates are plain dates. Times are the clock time in the team's time zone (R4), with no zone stored.
- `contacts.organization_id`, `deals.organization_id` and `deals.contact_id` become blank when the linked record is deleted. Deleting a contact or deal deletes its activities.
- An activity has exactly one of `contact_id` and `deal_id`. Its type is `note`, `call`, `email` or `stage_change`. The database checks both rules, and the allowed stages and statuses.
- SQLite ignores links between tables unless told otherwise. The backend turns this on for each connection with Python's `setconfig`, which avoids raw SQL.
- `prior_close_date` holds the open deal's date while it's closed (R21). `lost_from_stage` feeds the funnel. A deal created as Lost counts as lost from New, and one moved from Won to Lost as lost from Negotiation.
- `position` orders the cards in a column. A move renumbers the affected columns in one transaction.
- One write runs at a time. On Postgres each write takes a database-wide lock until it's saved, so this holds between Render, `npm start` and the commands. Two people moving cards or creating the same organization at once can't clash, and neither can two people adding a product with the same name (R56).
- A reply that needs several queries, such as the dashboard, reads them all as of the same moment.
- `app_meta` records that the database has been set up, in the same transaction as the sample data. A missing record means a new database, so a cleared one is never refilled.
- Migrations keep real data safe when the tables change. They run at start-up, in one transaction and under the same lock as a write, so two copies starting together can't both run them. On SQLite, links are off while they run, because rebuilding a table would otherwise delete the records linked to it.

## API

All addresses start with `/api`.

| Address | Methods |
|---|---|
| `/organizations`, `/contacts`, `/deals` | GET, POST |
| `/organizations/{id}`, `/contacts/{id}`, `/deals/{id}` | GET, PATCH, DELETE |
| `/organizations/{id}/delete-impact`, and the same for contacts and deals | GET |
| `/contacts/{id}/timeline`, `/deals/{id}/timeline` | GET |
| `/deals/{id}/move` | POST `{stage, before_deal_id}`; a blank `before_deal_id` means the end of the column |
| `/products` | GET, POST |
| `/products/{id}` | GET, PATCH. There's no DELETE. |
| `/products/{id}/archive`, `/products/{id}/restore` | POST `{}`, as there's nothing to send. Each gives back the product. |
| `/activities` | POST |
| `/activities/{id}` | PATCH, DELETE |
| `/dashboard` | GET |
| `/company-settings` | GET, PATCH. Every value is blank until the settings are filled in. |
| `/search?q=` | GET, with up to five results and the total for each kind (R49) |
| `/me` | GET, the person's name, email and initials, and the team's time zone |
| `/health` | GET, open. Says only that the backend is ready. Used at start-up and by Render. |
| `/sign-in-settings` | GET, open. Supabase's address and the publishable key, or the practice teammates. |
| `/practice/sign-in` | POST `{email}`, open, and there only in practice. Gives a token for a made-up teammate. |

- Lists return every record, and the browser searches, sorts and pages them. This is quick at 500 records and keeps the API small. The list of products includes archived ones, and the browser hides them (R55).
- The search in the top bar runs in the backend. It reads every kind of record in one query, leaving out archived products. It compares names in Python, as R16 and R56 do, because SQLite and Postgres disagree about upper and lower case beyond A to Z.
- Records and activities come with `created_by_name` and `updated_by_name`, worked out from the email (R47). Requests can't include either.
- The company settings come with `updated_by_name`, `updated_at` and `is_sample`, which requests can't include. `is_sample` is true for the made-up company's settings, so the page doesn't have to compare names. The tax rate is sent both ways as `tax_rate_thousandths`, a whole number.
- A PATCH to an organization, contact, deal, product or the company settings sends the whole form. For the company settings, a field left out is refused and null means blank, so a partial request can't blank the tax rate by accident. One to an activity changes only what is sent. A request that saves a product can't include `archived`, so an old form can't undo someone else's archiving (R58).
- Contact and deal requests take either an existing link's ID or a new name (`new_organization_name`, `new_contact_name`). Everything in one request is saved together or not at all.
- One backend function applies the stage rules (R21), used by create, edit, move and the sample data. A probability or close date sent with the request replaces the default, within R21's limits. The frontend has the same rules, to show the result before it's saved, and both are tested with the same cases.
- Deal responses include `is_late`, decided in one place in the backend. The board works it out itself only for a card whose move is still being saved.
- Errors use one shape: `{message, fields}`. Problems with a field appear beside it. Unexpected errors are logged in the terminal, or in Render's log, and shown as a plain message.

## Frontend behavior

- Addresses are `/`, `/organizations`, `/contacts`, `/deals`, `/pipeline`, `/products`, `/settings`, and `/<section>/<id>` for an organization, contact, deal or product. An unknown address or a deleted record says so and links back.
- When a request gets a 401, the browser renews its token and tries once more. If that fails too, it asks the person to sign in again (R46).
- After a save, all affected data is loaded again, including the dashboard. Data also reloads when the window regains focus, which keeps "late" and "overdue" right after midnight and brings in other people's changes. On the Settings page, new values reach the fields only when nothing there is unsaved, and each visit loads its own copy instead of showing the last one while it waits (R61).
- Board moves show at once and are sent one at a time, so quick moves are saved in order.
- Add and edit forms open in a panel at the side, so the page behind stays in view. Two forms are always open on the page instead: the company settings, and the activity form above a timeline (R31).
- The theme is applied before the page first shows, so dark mode never flashes white on loading, including when System chooses it. It's saved under the same name as before, so an earlier choice of light or dark still counts. If the browser won't store the choice, the menu still works until the page is reloaded.
- Every color is a token in `frontend/src/theme.css`, with a light and a dark value. Components use the tokens and never check the mode.
