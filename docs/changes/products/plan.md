# Plan: products

This plan builds `intent.md`, as `docs/spec.md` and its area files describe it, mainly `docs/specs/products.md`. R numbers point to the spec's requirements.

**The approach.** Products are a new business area beside the CRM: `backend/products/` and `frontend/src/products/`. They use the code that every area shares and nothing from `crm/`. The table, form, record page and "Added by" line are the ones that exist already, with a few additions for archiving. Names are compared in Python inside the save, which runs one at a time, so two people can't add the same name. No new libraries are needed.

## Files that change

### 1. Backend
- `backend/db/tables.py`: the `products` table, with `unit_price_cents` as a 64-bit number that can't be negative, and `archived`, which starts as false. It joins `RECORD_TABLES`, which is what makes seed, clear and the id counters include it.
- New `backend/db/migrations/versions/0004_products.py`: adds the table, and turns on row-level security for it on Postgres. It adds no products.
- New `backend/products/`:
  - `__init__.py`
  - `schemas.py`: the request and the reply. The request has no `archived`, so sending it is refused.
  - `routes.py`: list, add, get, edit, archive and restore, and the check for a name already in use (R56)
  - `sample_data.py`: the 12 sample products below
- `backend/crm/search.py`: a Products group, with active products only, in the same single query (R50)
- `backend/main.py`: adds the product addresses
- `backend/startup.py`: fills a new database with both areas' sample data

### 2. Shared frontend code
- `frontend/src/components/DataTable.tsx`: a filter can start on one of its options, such as Active. All then comes last, and choosing it is kept in the address.
- `frontend/src/components/RecordsPage.tsx`, `RecordPage.tsx`: take either the words for a delete, as now, or an archive button to show in its place. The CRM's pages don't change.
- `frontend/src/components/labels.tsx`: the "Archived" label
- `frontend/src/components/icons.tsx`, `Sidebar.tsx`: the price tag, and Products as the last section
- `frontend/src/components/TopBar.tsx`: a wider search box
- `frontend/src/lib/money.ts`: a price, which always shows its cents, for the page and for the form (R57). Deal values stay as they are.
- `frontend/src/api/types.ts`, `frontend/src/testing.tsx`: the product's shape, and a made-up one for tests

### 3. Products pages
- New `frontend/src/api/products.ts`: loads, saves, archives and restores
- New `frontend/src/products/`: `ProductsPage.tsx`, `ProductPage.tsx`, `ProductForm.tsx` and `ArchiveButton.tsx`
- `frontend/src/routes.tsx`: `/products` and `/products/:id`

### 4. Search in the top bar
- `frontend/src/api/search.ts`, `frontend/src/search/SearchBox.tsx`: the Products group, each with its price, and the box's new words

### 5. Tests
- New `backend/tests/test_products.py`, and changes to `conftest.py`, `test_layout.py`, `test_migrations.py`, `test_postgres_sql.py`, `test_commands.py`, `test_sample_data.py`, `test_search.py` and `test_who_added_what.py`
- New `frontend/src/products/ProductsPage.test.tsx`, `ProductPage.test.tsx` and `ProductForm.test.tsx`, and changes to `DataTable.test.tsx`, `RecordsPage.test.tsx`, `labels.test.tsx`, `money.test.ts`, `SearchBox.test.tsx` and `routes.test.tsx`
- New `e2e/products.spec.ts`, and changes to `commands.spec.ts`, `search.spec.ts`, `top-bar.spec.ts`, `mode.spec.ts`, `speed.spec.ts` and `large_data.py`

### 6. Documents
- `docs/STATUS.md`: what's built, and what was and wasn't checked
- `.claude/agents/ui-check.md`: the two new pages. It must also be told not to press Archive or Restore, because they change a record without asking first.
- `docs/spec.md` and `docs/specs/`: already written. They change only if the build shows that something is wrong or missing.

### Sample products

Prices are for one of each. Six of them multiply up to the value of a sample deal.

| Product | Price | Fits the deal |
|---|---|---|
| Crew app license | $124.00 | Crew app licenses, $24,800, for 200 people |
| Warehouse scanner | $320.00 | Warehouse scanners, $38,400, for 120 |
| Cold storage sensor | $92.50 | Cold storage monitoring, $18,500, for 200 |
| Fleet tracker | $145.00 | Fleet tracking, $29,000, for 200 |
| Standard support plan | $4,200.00 | Annual support plan, $16,800, for four sites |
| Site safety training day | $1,700.00 | Site safety training, $11,900, for seven days |
| Priority support plan | $8,400.00 | |
| Staff training day | $1,450.00 | |
| Solar site survey | $2,250.00 | |
| Onboarding call | $0.00 | |
| Printed user guide (archived) | $18.75 | |
| Member app license (archived) | $34.95 | |

## Order of work

A step is done when its tests are written and pass, and `npm run check:quick` passes. Mark it done here. Leave the commits to the person.

**Step 1. The table and the API** (part 1 except `search.py`, with its tests). Done.
- Table and migration first, then sample data, then the addresses, then archiving.
- Saving a product checks, in this order: that the fields are valid, that the product still exists, and that no other product has the name. A product can keep its own name, or change only its capitals.
- Archiving a product that's already archived returns it unchanged and records nobody.

**Step 2. Shared frontend code** (part 2, with its tests). Done. Step 4 set the search box's width.
- The existing tests for Organizations, Contacts and Deals must pass unchanged. They show that nothing moved for the CRM.

**Step 3. The Products pages** (part 3, with its tests). Done.
- The table, then the form, then the product's page, then archiving with its message and Undo.
- When an archived row leaves the table, the focus moves to the table's search box, so someone using the keyboard isn't sent back to the top of the page (R6). Add this to `products.md`.

**Step 4. Search in the top bar** (part 4 and `crm/search.py`, with their tests). Done.
- Measure the new words in Chrome, then set the box's width to fit them.

**Step 5. End-to-end tests** (the rest of part 5). Done.
- Update the existing tests listed under Risk 4 first, so that a failure after that is a real one.

**Step 6. Finish the build** (part 6). Done.
- Time every unit test, and make any over a second faster without losing what it checks.
- Update `docs/STATUS.md` and `ui-check.md`, then run `npm run check`.

## Risks

**The data**
1. **The same name is saved twice.** The check has to happen inside the save, after the lock is taken, not before it. SQLite and Postgres disagree about capitals beyond A to Z, so neither database can make this check by itself. The same accented letter can also be stored in two ways that look alike, so names are put in one form before they're compared.
2. **Something works on SQLite and fails on Postgres.** The automatic tests use only SQLite. The likely places are the search query, where every group needs the same column types and a price is a number, and the id counters after a seed. Two tests read the Postgres SQL for these.
3. **Sample products reach the team's price list.** The migration adds none, and sample data is added only to a new database or by a seed. A test starts the app on a database from before products.

**Existing behavior**

4. **Existing tests fail for a good reason.** These counts and names really do change, and nothing is loosened:
   - Record counts in `test_commands.py` and `test_migrations.py` gain a fifth number.
   - `test_postgres_sql.py` checks that each table got its "added by" column in migration 0003. That applies only to the first four tables, because `products` starts with it. `test_migrations.py` still checks that no table accepts a record without that person.
   - A search for "a" gives 20 results instead of 15, in `search.spec.ts`. So does the search in `speed.spec.ts` that fills every group.
   - The last link in the sidebar is Products, not Pipeline, in `mode.spec.ts` and `top-bar.spec.ts`.
   - The search box has new words, in six test files.
   - No sample product's name contains "har", because `search.spec.ts` counts those results.
5. **The shared table and page change for the CRM too.** The additions are optional, so a page that doesn't use them gets what it had.
6. **Deal values start showing cents.** Prices get a function of their own, and the one for deals isn't touched.

**Archiving**

7. **Undo fails after leaving the page.** The message stays for 8 seconds and can outlive the page that showed it. An end-to-end test moves to another page, then presses Undo.
8. **An old form brings a product back.** The form never sends `archived`, and the backend refuses it.
9. **Two quick presses.** The button is off while it saves, and repeating the request changes nothing.

**Working beside `company-settings`**

10. **Both branches use the same numbers.** That branch's spec already uses R55 to R59, and this one uses R55 to R58. Both will also want migration 0004. Products merges first and keeps its numbers. Company settings then becomes R59 to R63, and its migration becomes 0005, after 0004. Code comments there need the same change.
11. **Both branches edit the same files**, such as `tables.py`, `main.py`, `startup.py`, `routes.tsx`, `types.ts` and `STATUS.md`. Adding lines without moving or renaming what's there keeps the conflicts small.

**Speed**

12. **The top bar's search slows down.** It reads 500 more names. It stays one query, and `speed.spec.ts` measures it.

## Proof

`npm run check` runs everything below with the tests that exist now. For each new test, break the code it covers, see it fail for that reason, then restore the code.

### Unit tests: backend (pytest)
- `test_products.py`:
  - a product is added, listed, read and edited, and the list includes archived ones
  - name and price are required; a name has up to 200 characters and a description up to 10,000
  - a name already in use is refused on adding and on editing, with the message beside the name: in other capitals, with accented letters, with spaces at the ends, and with an accented letter stored the other way
  - a clash with an archived product says so
  - a product can be saved with its own name, or with only its capitals changed
  - two requests at once with the same name save one product
  - prices: $0 and $100 billion are kept exactly; a negative one, a decimal, text and anything higher are refused
  - archive and restore; doing either twice changes nothing; an unknown product gives a 404
  - a request with `archived` is refused; there's no DELETE
- `test_who_added_what.py`: adding, editing, archiving and restoring record the right person, a repeated archive records nobody, and a request can't set the person.
- `test_search.py`: a product is found with its price; an archived one isn't, and is again once restored; still one trip to the database; Postgres is told the type of every column.
- `test_sample_data.py`: 12 products with names that differ whatever the case, two archived, one free, some with cents, and none added in the future.
- `test_migrations.py`: records from before products survive 0004 with their links; a database that was already set up starts with no products; a product without the person who added it, or with a negative price, is refused.
- `test_postgres_sql.py`: `products` has row-level security and a 64-bit price, and a seed moves its id counter on.
- `test_commands.py`: seed gives 12 products and clear leaves none, for the team and for practice.
- `test_layout.py`: nothing outside `crm/` or `products/` imports them, apart from `main.py` and `startup.py`, and neither imports the other.
- `test_sign_in.py` needs no change. It reads the app's own list of addresses, so it covers the new ones.

### Unit tests: frontend (Vitest)
- `money.test.ts`: prices always show cents: `$0.00`, `$49.50` and `$1,200.00`. A form's price reads back as the same amount. Deal values are unchanged.
- `DataTable.test.tsx`: a filter that starts on an option, its counts, All kept in the address, and the way out when nothing matches.
- `RecordsPage.test.tsx`: Products joins the loading, empty and error tests.
- `labels.test.tsx`: the "Archived" label has its word.
- `ProductsPage.test.tsx`: archived products are hidden at first, shown by the filter and labeled; the search covers the description; prices sort by amount; archiving shows the message, and Undo restores; a failed archive says so and keeps the row.
- `ProductPage.test.tsx`: details, price and who added it; Archive becomes Restore, and the label appears.
- `ProductForm.test.tsx`: the price starts empty and is required; `1200`, `$1,200` and `49.5` are sent as whole cents; a third decimal is refused; a name already in use shows its message and keeps what was typed; `archived` isn't sent.
- `SearchBox.test.tsx`: the Products group, with each price.
- `routes.test.tsx`: the search and user menu are on both new pages.

### End-to-end tests (Playwright)
- `products.spec.ts`:
  - a product is added, found, sorted, edited, archived and restored, and each change is still there after a reload and a restart
  - a name already in use is refused in other capitals, and so is an archived product's
  - archived products are hidden until chosen, and Back returns to the same view
  - Undo works after moving to another page
  - by keyboard, on a scrolled page: archiving moves the focus to the table's search box, and the top bar doesn't cover it
  - a second teammate's name shows on a product they archive
  - the table, the page and the label can be read in dark mode
- `search.spec.ts`: finds and opens a product using only the keyboard, and doesn't find an archived one.
- `top-bar.spec.ts`: the search box shows all of its words at 1280 pixels wide.
- `mode.spec.ts`: in a short window, Products can be reached in the sidebar.
- `commands.spec.ts`: Products is empty after a clear, and full after a seed.
- `speed.spec.ts`: Products and a product's page open within 1 second, and searching, sorting and the top bar's search take under 200 ms, with 500 products.

### By hand
- Unit test times, from the reports of pytest and Vitest: each under a second on this computer. This isn't an automatic check, because CI is slower and would fail for no reason.

The team database isn't tried during the build, because the automatic tests can't reach it. The new table, search and archiving were tried once on a throwaway Postgres 18 on this computer, and they worked. `docs/specs/testing.md` asks for a check with `npm start` before the merge, since this change touches the database. Running it adds the `products` table to the team database, even from this branch.

### Success criteria
1. **`npm run check` passes:** step 6.
2. **A product can be added, edited, found, archived and restored:** `products.spec.ts` and `search.spec.ts`.
3. **Prices show dollars and cents everywhere:** `money.test.ts`, and the table, page, form and search tests.
4. **Two products can't share a name:** `test_products.py` for the API, and `products.spec.ts` for the page.
5. **The sample data has products, and clearing removes them:** `test_sample_data.py`, `test_commands.py` and `commands.spec.ts`.
