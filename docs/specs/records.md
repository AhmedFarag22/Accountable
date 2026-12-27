# Records: tables, forms and deleting

Part of the Accountable spec. The summary and index are in `docs/spec.md`. These rules are shared. Each record's own columns, fields and delete effects are in `organizations.md`, `contacts.md`, `deals.md` and `activities.md`.

## Tables

These apply to Organizations, Contacts and Deals.

- **R8** A search box filters as you type, ignoring case.
- **R9** Clicking a heading sorts ascending, then descending. Blanks always come last. Stages sort in pipeline order, and statuses from Lead to Customer.
- **R10** Tables show 50 rows a page. Search, filter, sort and page are kept in the address, so the back button returns to the same view. Changing them replaces the address, so Back leaves the table in one step. A new search, filter or sort starts at the first page.
- **R11** Each table has an add button, and each row has edit and delete. Clicking the record's name opens its page.

## Forms

- **R14** These limits apply:
  - Names, industries, job titles and phone numbers have up to 200 characters, and notes and descriptions up to 10,000.
  - Values are from $0 to $100 billion, with up to two decimals. Probability is a whole number from 0 to 100.
  - An email address must look like one.
  - A half-typed date is refused, and so is a year before 1900, such as 27 typed for 2027.
- **R16** Typing a new name in the organization or contact field offers "Create" and the name. The new record is saved together with the form, so canceling leaves nothing behind. If the name already exists there, ignoring case, the existing record is used.
- **R18** A link left blank by a delete shows as "No organization" or "No contact". The next edit of that record must fill it in. Moving a card on the board isn't an edit, so it still works.
- **R19** Closing a form, leaving the page or closing the tab with unsaved changes asks first. A half-typed date counts as a change.

## Deleting

- **R20** Deleting asks first, naming the record and giving real counts, for example: "Delete Harbor Foods? Its 3 contacts and 2 deals will be kept, with no organization. This can't be undone."

## Record pages

Each page shows the record's details, with edit and delete.
