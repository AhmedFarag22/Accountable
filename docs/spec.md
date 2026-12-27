# Spec: Accountable

This summarizes the whole product as it stands today. The detail is in `docs/specs/`, with one file for each area. Together they are the spec: what the product is for, what it does and how it's designed. They're the authority on both. A change to the product updates them too.

It's built with the technology in `docs/TECH_STACK.md` and follows the brand skill (`.claude/skills/brand/SKILL.md`), which takes priority over general design guidance. `docs/STATUS.md` has the setup, command and restore instructions.

Requirements are numbered R1, R2 and so on. Code comments use these numbers, so a number keeps its meaning, and a new requirement takes the next free one. The area files share one set of numbers, so check all of them for the next free one.

## Areas

Read the files for the areas you're working on. Known limits are in the file for their area.

| File in `docs/specs/` | Covers | Requirements |
|---|---|---|
| `app.md` | Rules for every screen: saving, money, dates, errors, keyboard, speed, light and dark mode | R1 to R7, R42, R43 |
| `records.md` | Rules shared by every record: tables, forms, deleting and record pages | R8 to R11, R14, R16, R18 to R20 |
| `organizations.md` | Table, fields, page and deleting | R15, R28 |
| `contacts.md` | Table, status filter, fields, page and deleting | R12, R29 |
| `deals.md` | Table, late deals, fields, stage rules, page and deleting | R13, R17, R21, R22, R30 |
| `activities.md` | Notes, calls, emails, follow-ups and timelines | R31, R32 |
| `pipeline.md` | The board, its figures and its layout | R23 to R27 |
| `dashboard.md` | Figures, charts, lists and layout | R33 to R36 |
| `data.md` | Commands, sample data, saved copies and setup | R37 to R41 |
| `look-and-feel.md` | Screen size, mockup, type, colors, surfaces, sidebar, motion and words | None |
| `technical.md` | Architecture, libraries, database, API and frontend behavior | None |
| `testing.md` | What each kind of test covers | None |

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies they deal with, who their contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a sales CRM for one salesperson, running on their own computer. It's a business management system that will grow into a full Business OS, including ERP.

The salesperson uses it every day for real customer data and may not be technical, so setup instructions and error messages must be clear. Accountable should feel sharp, modern and professional, and be a pleasure to use.

It has five sections:

- **Dashboard**, the landing page: how sales are going, and what needs attention.
- **Organizations**: the companies the business deals with.
- **Contacts**: the people it deals with, including leads and customers.
- **Deals**: the potential sales, with each one's stage, value and close date.
- **Pipeline**: the deals as cards on a board, one column per stage.

It keeps four kinds of record:

- **Organization**: a company. It has many contacts and many deals.
- **Contact**: a person at an organization, with a status of Lead, Qualified or Customer. A lead is a contact with the Lead status, so there's no separate list of leads.
- **Deal**: a potential sale to an organization, with a main contact.
- **Activity**: a note, call or email with a contact or deal, which can have a follow-up date. A follow-up is a task until it's marked done. Accountable also adds an entry by itself when a deal changes stage.

### Goals

- Within a minute of opening Accountable, the salesperson knows which deals and follow-ups need attention.
- Adding a contact or logging a call takes under 30 seconds.
- Someone seeing it for the first time takes it for a commercial product.

### Not included

- Sign-in, user accounts, several users or a record of who did what
- Use from any computer other than the one it runs on
- A layout for phones
- Following the computer's own dark mode setting
- AI features
- Email, calendar, phone or other integrations
- Currencies other than US dollars
- Reports beyond the dashboard
- Tags, custom fields or changes to the pipeline stages
- Importing or exporting data
