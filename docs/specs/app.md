# Whole app

Part of the Accountable spec. The summary and index are in `docs/spec.md`. Colors, type and the sidebar are in `look-and-feel.md`.

## Rules for the whole app

- **R1** The sidebar links to Dashboard, Organizations, Contacts, Deals and Pipeline. `/` opens the dashboard.
- **R2** Every change to a record is saved to the database before the app reports it as saved. It's still there after a refresh and a restart.
- **R3** Money is US dollars, shown as `$48,000`. Cents appear only when a deal's own value has them. Totals are rounded once, after adding.
- **R4** "Today" is the computer's local date.
- **R5** Every screen has loading, empty and error states. An error says what happened and what to do next, and a failed save keeps what was typed.
- **R6** Everything works by keyboard, including moving cards on the board. Color is never the only sign of a state.
- **R7** With 500 organizations, 500 contacts, 500 deals and 5,000 activities, each screen is usable within 1 second, and searching or sorting responds within 200 ms on a typical laptop.
- **R42** The app has a light and a dark mode, and starts in light. A toggle on every page switches between them, and everything follows, including charts, forms, dialogs and messages. Switching changes nothing else: what's typed, open or filtered stays as it is.
- **R43** The mode is remembered in the browser, not the database. It's still there after a refresh and a restart, and `seed`, `clear` and `restore` don't change it. Another browser starts in light.

## Known limits

- **The mode belongs to one browser.** Clearing the browser's site data returns the app to light mode.
- **Open tabs don't change together.** A tab that was already open keeps its mode until it's reloaded.
