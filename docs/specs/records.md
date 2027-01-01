# Records: tables, forms and deleting

Part of the Accountable spec. The summary and index are in `docs/spec.md`. These rules are shared. Each record's own columns, fields and delete effects are in `organizations.md`, `contacts.md`, `deals.md`, `activities.md` and `products.md`. The company settings aren't a record. Their limits, and who last changed them, are in `company-settings.md`.

## Tables

These apply to Organizations, Contacts, Deals and Products.

- **R8** A search box filters as you type, ignoring case. An accented letter matches however it's stored, as in R50.
- **R9** Clicking a heading sorts ascending, then descending. Blanks always come last. Stages sort in pipeline order, and statuses from Lead to Customer.
- **R10** Tables show 50 rows a page. Search, filter, sort and page are kept in the address, so the back button returns to the same view. Changing them replaces the address, so Back leaves the table in one step. A new search, filter or sort starts at the first page.
- **R11** Each table has an add button, and each row has edit and delete. Products have archive or restore in place of delete (R58). Clicking the record's name opens its page.

## Forms

- **R14** These limits apply:
  - Names, industries, job titles and phone numbers have up to 200 characters, and notes and descriptions up to 10,000.
  - Deal values and product prices are from $0 to $100 billion, with up to two decimals. Probability is a whole number from 0 to 100.
  - An email address must look like one.
  - A half-typed date is refused, and so is a year before 1900, such as 27 typed for 2027.
- **R16** Typing a new name in the organization or contact field offers "Create" and the name. The new record is saved together with the form, so canceling leaves nothing behind. If the name already exists there, ignoring case and however its accents are stored, the existing record is used.
- **R18** A link left blank by a delete shows as "No organization" or "No contact". The next edit of that record must fill it in. Moving a card on the board isn't an edit, so it still works.
- **R19** Closing a form, leaving the page or closing the tab with unsaved changes asks first. A half-typed date counts as a change. Moving to another record closes an open edit form, after the same question if there are changes. The Settings page asks too.
  - **Leaving during a save** asks "Leave before the save finishes?" and says that leaving won't stop the save. Anything else typed on the page is lost. If the save works while the question is open and nothing else is unsaved, the page that was asked for opens by itself. If it fails, or something else is unsaved, the usual question takes its place.
  - **Closing a panel** asks only about that panel, even while another form on the page is saving. A panel can't be closed during its own save.

## Deleting

- **R20** Deleting asks first, naming the record and giving real counts, for example: "Delete Harbor Foods? Its 3 contacts and 2 deals will be kept, with no organization. This can't be undone." Products are archived instead, which doesn't ask (R58).

## Record pages

Each page shows the record's details, with edit and delete. A product's has archive or restore in place of delete.

## Who added what

- **R51** Every organization, contact, deal, activity and product records who added it and who last changed it. The person is whoever is signed in (R45), and nobody can set or edit it.
  - A record's page shows it below the details: "Added by Jane Smith on Dec 12, 2026. Last changed by Alex Rivera." The second sentence appears once someone has changed the record.
  - Timelines show it on every entry, and recent activity on the dashboard shows who added each one. Tables, cards and the other lists don't show it.
  - Sample records show "Sample data" as who added them.

| Action | What it records |
|---|---|
| Saving an edit form | The person changed that record |
| Creating an organization or contact inside another form (R16) | The person added it |
| Moving a deal to another stage | The person changed the deal and added its stage entry |
| Moving a card within its column | Nothing, because only its place changes |
| A deal's save or move changing its contact: becoming a customer (R21) or joining an organization (R17) | The person changed the contact too |
| Winning a deal whose contact is already a customer | Nothing on the contact |
| Marking a follow-up done or not done | The person changed the activity |
| Logging an activity | The person added it. The contact or deal itself hasn't changed. |
| Archiving or restoring a product | The person changed the product |
| Deleting a record that others link to | Nothing on the records that are kept |

## Known limits

- **The last save wins.** If two people edit the same record at once, the second save replaces every field in the form, including what the first person changed, without a warning.
- **Other people's changes don't appear by themselves.** They show when a page is opened, after a save, or on coming back to the window.
- **Deletes leave no trace.** Nobody can see who deleted a record.
