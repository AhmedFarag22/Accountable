# Search

Part of the Accountable spec. The summary and index are in `docs/spec.md`. This is the search box in the top bar. Each table's own search box (R8) is in `records.md`. The top bar's look is in `look-and-feel.md`.

## Rules

- **R49** The search box is in the top bar on every page. Results appear below it as you type, in three groups: Organizations, Contacts and Deals. Choosing one opens its page and clears the box.
- **R50** Search finds any organization, contact or deal whose name contains the text, in any case, including accented letters: "é" finds "É". Spaces at either end are ignored, and `%` and `_` are ordinary characters. It works the same on SQLite and Postgres.

## Results

| Result | Second line |
|---|---|
| Organization | Its industry |
| Contact | Their organization |
| Deal | Its organization and stage |

- A blank link reads "No organization", as elsewhere (R18). An organization with no industry has no second line.
- Each group shows up to five. Names that start with the text come first, then the rest, each in alphabetical order. A group with more says how many: "7 more. Keep typing to narrow it down."
- Empty groups are left out. With nothing found, it says: No matches for "harb".
- While it waits, it says "Searching...". If the search fails, it says so and offers to try again (R5). An answer to earlier text never replaces the answer to later text.

On the keyboard, the up and down arrows move through the results, Enter opens the highlighted one and Escape closes the list. The first result is highlighted, so typing a name and pressing Enter opens it.

## Known limits

- **It searches names only.** To find a contact by email, phone or job title, use the search box on Contacts.
