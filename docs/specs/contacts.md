# Contacts

Part of the Accountable spec. The summary and index are in `docs/spec.md`. The table, form and delete rules shared by every record are in `records.md`. The timeline is in `activities.md`. How a contact joins a deal's organization (R17) and becomes a customer (R21) is in `deals.md`.

## Table

| Table | Columns | Search covers | Default sort |
|---|---|---|---|
| Contacts | Name, organization, job title, email, phone, status | Name, organization, job title, email, phone | Name |

- **R12** Contacts have a status filter: All, Lead, Qualified, Customer, each with its count. The counts follow the search.

## Fields

| Record | Required | Optional |
|---|---|---|
| Contact | Name, organization, status (starts as Lead) | Email, phone, job title |

## Page

- **R29** Contact: their details, organization, deals and timeline. The timeline has their own activities and those on deals where they are the main contact, each labeled with its deal.

## Deleting

| Deleted | Removed with it | Kept, with the link blank |
|---|---|---|
| Contact | Their own activities and follow-ups | Deals where they are the main contact, with those deals' activities |
