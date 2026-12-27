# Data and commands

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app and opens it in the browser. Installs the libraries the first time. |
| `npm run dev -- --live` | The same, but shows changes to the frontend code as they're made |
| `npm run seed` | Saves a copy, then resets to the sample data |
| `npm run clear` | Saves a copy, then leaves an empty CRM |
| `npm run restore` | Lists the saved copies |
| `npm run restore <file>` | Saves a copy, then restores the one named |
| `npm test` | Runs all the checks and tests, on a separate database |

They work the same on Mac, Linux and Windows. After the first start, no internet connection is needed.

- **R37** A new database is filled with sample data. A cleared one stays empty after a restart, and each empty screen says how to add the first record.
- **R38** If the copy can't be saved, nothing is changed. If a reset, clear or restore fails partway, the data stays as it was. Restore checks the whole copy first, and refuses one that is damaged or from a newer version. Each command prints where the copy is.
- **R39** The commands are safe while the app is running. Refreshing the browser shows the result.
- **R40** If Node.js is too old, uv is missing or too old, or a port is in use, `npm run dev` says so in plain words and how to fix it. It can't report a missing Node.js, because npm comes with Node.js, so the setup instructions start with installing it.
- **R41** Sample data: 25 organizations in 11 industries, 60 contacts, 70 deals and 200 activities, including stage entries. It has every status and stage, wins and losses in each of the last 12 months, late deals, and overdue, current and upcoming follow-ups. Names are invented, with `example.com` addresses and 555-01xx phone numbers.

## Known limits

- **First-time setup needs the internet and two installs.** Node.js and uv must be installed first, and the first start downloads the libraries.
- **There is no regular backup.** Copies are saved only before a reset, clear, restore or migration, and on the same disk. The database isn't encrypted, so a lost laptop means lost or exposed customer data. The setup instructions recommend disk encryption and copying the `data` folder somewhere safe.
- **Sample dates get old.** They are set relative to the day the data is created, so after a few weeks most sample follow-ups are overdue. `npm run seed` makes them fresh.
