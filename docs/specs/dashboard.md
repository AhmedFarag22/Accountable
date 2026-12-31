# Dashboard

Part of the Accountable spec. The summary and index are in `docs/spec.md`. Late deals (R13) are in `deals.md`, follow-ups (R32) in `activities.md` and expected revenue in `pipeline.md`.

## Contents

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
| Recent activity | The 10 latest entries from the whole team, including stage moves, each with who added it (R51) under its time, such as "by Jordan Lee". A name too long for the column is cut off here, and shown in full on the timeline. |

In the funnel, an open deal counts for every stage up to its current one, a won deal counts for all of them, and a lost deal counts up to the stage it was lost from. Deals closed more than 12 months ago are left out.

- **R34** A won deal counts in the month of its close date. Months with no wins show as zero.
- **R35** Follow-ups can be marked done here, with an Undo. Every deal, contact and activity listed links to its record.
- **R36** Deals needing attention and follow-ups are visible without scrolling on a 1440 x 900 screen. Long lists scroll inside their panel. Deals needing attention and follow-ups show their total count.

## Look

**Dashboard layout.** For a 1440-pixel screen, top to bottom, below the top bar:

1. Key figures, above the sales funnel drawn as a river across the full width. Its height at each stage is the value that reached it. If a band is too thin for its amount, the amount goes above it.
2. Deals needing attention, follow-ups and recent activity, side by side
3. Revenue won (line), deals won (bar) and open pipeline by stage (columns), side by side

In the three lists, a title or second line too long for its column is cut off, and pointing at it shows all of it.
