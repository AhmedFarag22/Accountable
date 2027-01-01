# Search

Part of the Accountable spec. The summary and index are in `docs/spec.md`. This is the search box in the top bar. Each table's own search box (R8) is in `records.md`. The top bar's look is in `look-and-feel.md`.

## Rules

- **R49** The search box is in the top bar on every page. Results appear below it as you type, in four groups: Organizations, Contacts, Deals and Products. Choosing one opens its page and clears the box. Ctrl+click (Cmd+click on a Mac) or a middle click opens it in a new tab instead, and leaves this page as it was.
- **R50** Search finds any organization, contact, deal or active product whose name contains the text, in any case, including accented letters: "é" finds "É", however the accent is stored. "Cafe" doesn't find "Café". Spaces at either end are ignored, and `%` and `_` are ordinary characters. The box takes up to 200 characters, the longest a name can be (R14). It works the same on SQLite and Postgres.

## Results

| Result | Second line |
|---|---|
| Organization | Its industry |
| Contact | Their organization |
| Deal | Its organization and stage |
| Product | Its unit price, with cents (R57) |

- A blank link reads "No organization", as elsewhere (R18). An organization with no industry has no second line.
- Each group shows up to five. Names that start with the text come first, then the rest, each in alphabetical order. É sorts with E, and records with the same name go in the order they were added. A group with more says how many beside its name: "7 more. Keep typing to narrow it down."
- Empty groups are left out. With nothing found, it says: No matches for "harb".
- While it waits, it says "Searching..." inside the box. As someone types more of a name or deletes some of it, the last results stay until the new ones arrive. If the search fails, it says so and offers to try again (R5). An answer to earlier text never replaces the answer to later text. Searching for the same text again checks the records again, and so does coming back to the window with text still in the box, so records added or deleted since then are handled correctly.
- The box sends one search at a time. When that search finishes or fails, the box searches for the latest text and skips anything typed in between. This is because each copy of the app has only 3 database connections, which everyone shares.

On the keyboard, the up and down arrows move through the results, Enter opens the highlighted one and Escape closes the list. The first result is highlighted, so typing a name and pressing Enter opens it. Enter pressed before the results arrive opens the first one when it comes, unless Escape is pressed first. After a failure, Enter tries again.

A screen reader is told how many results there are when their number changes. It's told that there are none only when a search found none or failed, never while one is running, when the box is cleared or when a result is opened.

## Known limits

- **It searches names only.** To find a contact by email, phone or job title, use the search box on Contacts. To find a product by its description, use the one on Products.
- **It doesn't find archived products.** To find one, choose Archived or All on Products and search there.
- **It's slower on the team database.** A search there takes about 0.3 seconds, as loading a page does. At a normal typing speed, the final results come about 0.5 seconds after the last letter, or about 0.7 with five people typing at once. The 200 ms limit (R7) is measured with the practice database.
- **A stuck search holds up the next one.** If the connection drops, for example, nothing more is searched for until that search fails.
