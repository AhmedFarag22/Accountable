# Deals

Part of the Accountable spec. The summary and index are in `docs/spec.md`. The table, form and delete rules shared by every record are in `records.md`. The board is in `pipeline.md` and the timeline is in `activities.md`.

## Table

| Table | Columns | Search covers | Default sort |
|---|---|---|---|
| Deals | Name, organization, main contact, stage, value, probability, close date | Name, organization, main contact, stage | Close date |

- **R13** A late deal has a "Late" label with the number of days, wherever the deal is listed, on its card and on its page. A deal is late when it's open and its close date is before today.

## Fields

| Record | Required | Optional |
|---|---|---|
| Deal | Name, organization, main contact, stage, value, probability, close date | None |

- **R17** A deal's main contact is chosen from its organization's contacts. A contact created there joins that organization as a lead. If a contact later moves to another organization, their existing deals stay as they are. When a deal's contact has no organization, they join the one chosen in the deal's form, which says so.

## Stages

| Stage | New | Qualified | Proposal | Negotiation | Won | Lost |
|---|---|---|---|---|---|---|
| Usual probability | 10% | 25% | 50% | 75% | 100% | 0% |

The first four are open stages. The probability is the deal's chance of closing.

- **R21** The same rules apply whether the stage changes on the board or in the form:
  - The probability becomes the new stage's usual one. For an open deal it can then be set by hand, and stays until the stage changes. Won is always 100% and Lost always 0%.
  - Moving to Won or Lost sets the close date to today. It can be edited, but not to a future date.
  - Moving back to an open stage restores the close date the deal had before it closed. If it never had one, the date stays as it is.
  - Moving to Won makes the main contact a customer. This also applies to a deal created as Won. If the deal is reopened, the contact stays a customer, since they may be one for other reasons.
  - A timeline entry is added, such as "Moved from Proposal to Negotiation".
- **R22** In the form, changing the stage updates the probability and close date fields straight away, so they can be checked before saving. Choosing the deal's saved stage again brings back its saved values.

## Page

- **R30** Deal: its details, organization, main contact and timeline. An open deal also shows its expected revenue.

## Deleting

| Deleted | Removed with it | Kept, with the link blank |
|---|---|---|
| Deal | Its activities, follow-ups and stage entries | Nothing |
