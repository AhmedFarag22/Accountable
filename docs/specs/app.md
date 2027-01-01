# Whole app

Part of the Accountable spec. The summary and index are in `docs/spec.md`. Colors, type, the sidebar and the top bar are in `look-and-feel.md`.

## Rules for the whole app

- **R1** The sidebar links to Dashboard, Organizations, Contacts, Deals, Pipeline and Products. `/` opens the dashboard. The Settings page is opened from the user menu (R48).
- **R2** Every change to a record or the company settings is saved to the database before the app reports it as saved. It's still there after a refresh and a restart.
- **R3** Money is US dollars, shown as `$48,000`. Cents appear only when a deal's own value has them. Totals are rounded once, after adding. A product's price always shows its cents (R57).
- **R4** "Today" is the date in the team's time zone, wherever each person is. The server and the browser use the same zone for every date and time, including late deals, "Now" and the month a deal was won. It's a setting (`data.md`).
- **R5** Every screen has loading, empty and error states. An error says what happened and what to do next, and a failed save keeps what was typed.
- **R6** Everything works by keyboard, including moving cards on the board. Color is never the only sign of a state.
- **R7** With 500 organizations, 500 contacts, 500 deals, 500 products and 5,000 activities, each screen is usable within 1 second, and searching or sorting responds within 200 ms on a typical laptop. The search in the top bar does too. This is measured with the practice database, on one computer. On the web, the connection adds to it.
- **R42** The app has a light and a dark mode. The theme, chosen in the user menu (R48), is Light, Dark or System, and starts as Light. System follows the device's setting, and changes with it while the app is open. Everything follows the theme, including charts, forms, dialogs and messages. Switching changes nothing else: what's typed, open or filtered stays as it is.
- **R43** The theme is remembered in the browser, not the database. It's still there after a refresh, a restart and signing out, and the sign-in screen follows it. The seed and clear commands don't change it. Another browser starts in Light.

## Known limits

- **The theme belongs to the browser, not the person.** People who share a browser share the theme. Clearing the browser's site data returns it to Light, and signs out.
- **Open tabs don't change together.** A tab that was already open keeps its theme until it's reloaded.
