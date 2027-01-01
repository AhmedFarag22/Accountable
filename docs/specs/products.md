# Products

Part of the Accountable spec. The summary and index are in `docs/spec.md`. The table and form rules shared by every record, and who added what (R51), are in `records.md`. The search box in the top bar is in `search.md`, and the sample products are in `data.md`.

Products are the team's price list: what the business sells, and what each thing costs. They aren't linked to organizations, contacts or deals. Quotes and invoices will use them later.

## Table

| Table | Columns | Search covers | Default sort |
|---|---|---|---|
| Products | Name, description, unit price | Name, description | Name |

- **R55** The table shows active products until someone chooses otherwise. A filter offers Active, Archived and All, each with its count, and the counts follow the search. An archived product has an "Archived" label beside its name, in the table and on its page. A long name is cut off before the label is.
- A description is cut off at one line. Pointing at it shows more, and the product's page shows all of it.
- When a search finds nothing in the chosen view, the counts show whether the other view has a match. "Show every product" clears the search and chooses All.

## Fields

| Record | Required | Optional |
|---|---|---|
| Product | Name, unit price | Description |

- **R56** No two products have the same name, ignoring case, including accented letters: "CAFÉ KIT" is the same as "Café kit". Spaces at either end don't count. This includes archived products, which keep their names. The backend checks it on every save, so two people adding the same name at once can't both succeed. The message appears beside the name:
  - "There's already a product called Crew app license. Use another name."
  - "There's an archived product called Crew app license. Restore it, or use another name."
- **R57** A unit price is from $0 to $100 billion, in dollars and cents. It always shows both, such as `$49.50`, `$1,200.00` and `$0.00`, including in the form and in search results. The field starts empty, so nobody saves a free product by accident. It accepts what people usually type, such as `1200`, `$1,200` or `49.5`, and refuses a third decimal instead of rounding it.

A new product is active. The form doesn't show whether a product is active, because archiving has its own button. An archived product can still be edited, for example to free its name.

## Page

Product: its name, unit price, description and who added it, with Edit and Archive. An archived product has Restore in place of Archive.

## Archiving

- **R58** Products are archived, never deleted. Each row and each product's page has an Archive button, or Restore if the product is archived.
  - Archiving happens at once, without asking first, because it can be undone. A message says "Crew app license archived", with Undo. Restoring shows "Crew app license restored".
  - When archiving or restoring takes a row out of the table, the focus moves to the table's search box, so someone using the keyboard isn't sent back to the top of the page (R6). After a click with the mouse, the page doesn't scroll.
  - If it fails, a message says so and the row stays.
  - An archived product keeps its details, its name and its page, so links to it still work.
  - Archiving, restoring and Undo each count as a change to the product (R51). Archiving a product that's already archived changes nothing, and neither does restoring an active one.
  - Saving the edit form never archives or restores a product, even if someone else did so while the form was open.

## Known limits

- **A product can't be removed one at a time.** One added by mistake can be archived, or edited into something else. Only the seed and clear commands remove products, along with every other record.
- **Old prices aren't kept.** Changing a price replaces it, and nothing shows what it was before.
