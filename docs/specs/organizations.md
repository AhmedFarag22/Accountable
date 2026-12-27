# Organizations

Part of the Accountable spec. The summary and index are in `docs/spec.md`. The table, form and delete rules shared by every record are in `records.md`.

## Table

| Table | Columns | Search covers | Default sort |
|---|---|---|---|
| Organizations | Name, industry, website, contacts (count), open deals (count), open value | Name, industry, website | Name |

## Fields

| Record | Required | Optional |
|---|---|---|
| Organization | Name | Website, industry, notes |

- **R15** A website typed without `https://` gets it added. Only `http` and `https` addresses are accepted.

## Page

- **R28** Organization: its details, open value, won revenue, contacts and deals. Contacts and deals can be added from here with the organization filled in.

## Deleting

| Deleted | Removed with it | Kept, with the link blank |
|---|---|---|
| Organization | Nothing | Its contacts and deals |
