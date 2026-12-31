# Pipeline

Part of the Accountable spec. The summary and index are in `docs/spec.md`. The stage rules (R21) and late deals (R13) are in `deals.md`. Colors are in `look-and-feel.md`.

## Board

- **R23** The board has a column for each of the six stages, showing every deal. A card shows the deal's name, organization, value, probability and close date. Clicking it opens the deal.
- **R24** A card can be dropped anywhere in any column, including an empty one, and stays there after a refresh and a restart. A move within a column changes only its place.
- **R25** The top of the board shows the total value and expected revenue of open deals. Each column shows its number of deals, total value and expected revenue.
- **R26** All figures change as soon as the card is dropped. If the save fails, the card and figures go back and a message says so.
- **R27** Each column has an add button that opens the deal form at that stage. New deals, and deals whose stage changes in the form, go to the top of the column.

Expected revenue is value times probability, added up.

On the keyboard, Space picks up and drops a card, the arrow keys move it, Escape cancels and Enter opens the deal.

## Look

**Pipeline layout.** One panel for each column, with its cards in the page color. Above each open stage's column, a color block shows its total value, with the solid part showing expected revenue. The open value and expected revenue totals sit above Won and Lost.

**Late cards.** A late card has its own background, pale Raspberry in light mode and deep Raspberry in dark, and a label such as "Late 5 days".

## Known limits

- **Won and Lost columns keep growing.** This is fine at 500 deals, but a later version may need to hide old ones.
