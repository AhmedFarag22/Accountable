# Activities and timelines

Part of the Accountable spec. The summary and index are in `docs/spec.md`. The form and delete rules shared by every record, and who added what (R51), are in `records.md`. Follow-ups on the dashboard are in `dashboard.md`.

## Fields

| Record | Required | Optional |
|---|---|---|
| Activity | Type, description, when it happened (starts as now) | Follow-up date, done |

## Form and timeline

- **R31** Contact and deal pages have an activity form that is always visible above the timeline. Logging a call takes a type, a description and Save. The time stays "Now" until it's changed, and is filled in on saving.
- **R32** Timelines show newest first. Notes, calls and emails can be edited and deleted, and follow-ups marked done or not done. Stage entries can't be changed or deleted, because they are a record of what happened. A done follow-up given a new date is to do again. An activity can't be dated in the future; that's what the follow-up date is for.

Each entry shows when it happened and who added it, such as "Today, 9:40 AM, added by Jane Smith", then "Last changed by Alex Rivera" if someone has changed it. For a stage entry, it's the person who moved the deal.

## Deleting

| Deleted | Removed with it | Kept, with the link blank |
|---|---|---|
| Activity | Its follow-up | Nothing |
