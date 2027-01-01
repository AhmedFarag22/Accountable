# Data, commands and running it

Part of the Accountable spec. The summary and index are in `docs/spec.md`. Signing in is in `sign-in.md`. How the parts connect is in `technical.md`. The business's own details are in `company-settings.md`.

## Two databases

| | Team database | Practice database |
|---|---|---|
| Holds | The team's real records | Sample data, for development and tests |
| Where | Postgres on Supabase | A SQLite file on this computer, `data/practice.db` |
| Used by | Render and `npm start` | `npm run dev` |
| Sign-in | Email and password | A made-up teammate, with no password |
| Needs the internet | Always | Only for the first start |

- **R52** The two are never mixed. `npm run dev` and the tests ignore the Supabase settings, wherever they're set, and never contact Supabase. `npm start` and Render never use the practice database, and don't start without the settings.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app with the practice database and opens it in the browser. Installs the libraries the first time. |
| `npm run dev -- --live` | The same, but shows changes to the frontend code as they're made |
| `npm start` | Builds the app and runs it on this computer the way Render does, with the team database, then prints its address |
| `npm run seed` | Resets the team database to the sample data, company settings included, after a confirmation |
| `npm run clear` | Empties the team database, company settings included, after a confirmation |
| `npm run seed:practice` | Resets the practice database to the sample data, company settings included |
| `npm run clear:practice` | Empties the practice database, company settings included |
| `npm test` | Runs all the checks and tests, on databases of their own |

They work the same on Mac, Linux and Windows.

- **R37** A new database is filled with sample data. A cleared one stays empty after a restart, and each empty screen says how to add the first record. Updating Accountable never adds sample data to a database that already exists, so Products starts empty there and the company settings start blank, never the made-up company's (R63). To see the sample products and settings in an older practice database, run `npm run seed:practice`.
- **R38** Each seed or clear runs in one transaction, with any migration it needs. If it fails partway, the data stays as it was, and the command says so.
- **R39** The commands are safe while the app is running. Refreshing the browser shows the result.
- **R40** If Node.js is too old, uv is missing or too old, or a port is in use, `npm run dev` and `npm start` say so in plain words and how to fix it. `npm start`, `npm run seed` and `npm run clear` do the same for a missing or wrong setting, naming the setting but never showing its value. They can't report a missing Node.js, because npm comes with Node.js, so the setup instructions start with installing it.
- **R41** Sample data: 25 organizations in 11 industries, 60 contacts, 70 deals, 200 activities, including stage entries, and 12 products. It has every status and stage, wins and losses in each of the last 12 months, late deals, and overdue, current and upcoming follow-ups. The products fit what the sample deals sell: licenses, support plans, training days and equipment, at prices a small business would charge. Two are archived, some prices have cents and one product is free. Names are invented, with `example.com` addresses and 555-01xx phone numbers. "Sample data" is shown as who added it all. The company settings are for Larkfield Business Systems, an invented supplier in New York that could have made these deals, with every field filled in: Sales tax at 8.875%, 30 days to pay, and the prefixes QT- and INV-.
- **R53** Before `npm run seed` or `npm run clear` changes the team database, it names the database by its server and Supabase project, never its password. It says that every record and the company settings will be replaced or deleted for the whole team and can't be brought back. It goes ahead only if `yes` is typed. Any other answer changes nothing, and neither does running it where nobody can type.

## Environment settings

| Setting | What it is |
|---|---|
| `DATABASE_URL` | The connection string for Supabase's session pooler, with the password |
| `SUPABASE_URL` | The Supabase project's address |
| `SUPABASE_PUBLISHABLE_KEY` | The key the browser uses to sign in. It's public by design. |
| `ACCOUNTABLE_TIME_ZONE` | The team's time zone (R4), such as `America/New_York`. If it's left out, the computer's own is used. A name that isn't a time zone stops the app from starting. |

On this computer they live in `.env`, which git ignores. On Render, the first three are entered in its dashboard, and `render.yaml` names the time zone. `DATABASE_URL` is the only secret. It never reaches the browser, the terminal or a log. It accepts no options except `sslmode`, and the connection is encrypted unless that says otherwise. The publishable key must start with `sb_publishable_`.

## On Render

- **R54** The app runs on Render's free plan as one web service, at its `onrender.com` address, over https. `render.yaml` describes it and holds no Supabase settings. Each push to `main` is deployed once CI passes. Migrations run as the app starts. If a migration or the start fails, the version before it stays live and the data stays as it was.

## Known limits

- **There's no undo or backup.** Supabase's free plan keeps no backups, and Accountable makes none. A deleted record, a seed or a clear can't be reversed.
- **The free plans go to sleep.** Render stops the app after 15 minutes without visits, and the next visit takes about a minute. Supabase pauses a project after about a week with little use, until someone resumes it in the dashboard.
- **`npm start` works on the team's real data.** Its migrations change the team database too, even from a branch that hasn't been merged.
- **The old version runs during a deploy.** For a short time it uses tables that the new version has already changed, so a save can fail and need trying again.
- **Changing the time zone doesn't change saved times.** They keep the clock time they were saved with.
- **Records from before the team database aren't moved.** The old `data/accountable.db` and its saved copies stay on the computer, unused and unchanged.
- **First-time setup needs the internet and two installs.** Node.js and uv must be installed first, and the first start downloads the libraries.
- **Two copies can clash on a new practice database.** If both start at the same moment, one can fail with "database is locked". Nothing is half-written, and starting it again works.
- **Sample dates get old.** They are set relative to the day the data is created, so after a few weeks most sample follow-ups are overdue. The seed commands make them fresh.
