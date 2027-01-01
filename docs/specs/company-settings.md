# Company settings

Part of the Accountable spec. The summary and index are in `docs/spec.md`. These are the business's own details, which quotes and invoices will need. The settings for running the app, such as the time zone, are in `data.md`. The page's look is in `look-and-feel.md`.

## Rules

- **R55** There's one set of company settings for the whole team, kept in the database. The Settings page shows them, and is opened from the user menu (R48). Anyone who is signed in can change them.
- **R56** The backend checks every value, and so does the page. A value outside the limits below is refused with the message beside its field, and nothing is saved. The page moves to the first field that needs changing, with its label in view.
- **R57** The fields are always open for editing, with "Save changes" below them. Saving keeps the page open and says "Settings saved." Leaving with unsaved changes asks first (R19), and a failed save keeps what was typed (R5). If someone else saves while there are unsaved changes here, what's typed stays as it is.
  - **Leaving during a save** asks "Leave before the save finishes?" and says that leaving won't stop the save. If the save works while the question is open, the page that was asked for opens by itself. If it fails, the usual question takes its place.
  - **Coming back to the page** always loads the settings again and shows that they're loading. Settings from an earlier visit are never shown.
- **R58** The page shows who last changed the settings and when: "Last changed by Alex Rivera on Jan 4, 2027 at 9:40 AM." The person is whoever is signed in (R45), the time is in the team's time zone (R4), and nobody can set or edit either. Every save counts, even if no value is different.
- **R59** A new database starts with a made-up company's settings (R41), and the page says "Sample data, added on Jan 4, 2027 at 9:40 AM." A database from before this page existed, or one that has been cleared, has blank settings. The page then says "Nobody has filled in these details yet."

## Fields

Only the company name is required. Spaces at either end are removed.

| Group | Field | Limits | Message when refused |
|---|---|---|---|
| Company | Company name | Required, up to 200 characters | "This is required." |
| Company | Address | Several lines, up to 500 characters | "Use 500 characters or fewer." |
| Company | Email | Must look like an email address | "Enter an email address like name@company.com." |
| Company | Phone | Up to 200 characters | "Use 200 characters or fewer." |
| Tax and payment | Tax label | Free text, such as Sales tax or VAT, up to 50 characters | "Use 50 characters or fewer." |
| Tax and payment | Tax rate (%) | From 0 to 100, with up to three decimals, such as 8.875 | "Enter a tax rate from 0 to 100, with up to three decimals." |
| Tax and payment | Payment terms (days) | A whole number from 0 to 365 | "Enter a whole number of days from 0 to 365." |
| Document numbers | Quote prefix | Up to 10 letters (A to Z, in either case), digits and hyphens, such as QT- | "Use up to 10 letters, digits and hyphens, such as QT-." |
| Document numbers | Invoice prefix | The same, such as INV- | "Use up to 10 letters, digits and hyphens, such as INV-." |

- A blank tax rate or payment terms means it hasn't been decided. It's kept apart from 0, which means no tax, or payment due at once.
- The tax rate is kept exactly as typed, never rounded. Zeros at the end of the decimals aren't shown, so 8.500 becomes 8.5.
- Prefixes keep the capitals they're typed with.

## Known limits

- **Nothing uses the settings yet.** Quotes and invoices come later. So do other currencies, a second tax rate and a logo.
- **The last save wins.** If two people change the settings at once, the second save replaces every field, including what the first person changed, without a warning. It's the same for records (`records.md`).
- **Only the last change is kept.** The page doesn't show what was changed, or who changed it before that.
- **The made-up company stays until someone replaces it.** This affects a new team database, and one that has been seeded.
