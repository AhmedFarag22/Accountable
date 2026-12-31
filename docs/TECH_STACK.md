This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in one of two databases, with the same tables and queries for both, using SQLAlchemy Core and Alembic:

- **The team's:** Postgres on Supabase, reached with psycopg
- **For practice and tests:** a local SQLite file, which needs no account or password

Supabase Auth signs people in. The browser uses `@supabase/supabase-js`, and the backend checks each token with PyJWT. In practice, people sign in as made-up teammates instead.

The app is set up to run on Render as one web service, described in `render.yaml`. The backend serves the built frontend there, so the pages and the API share one address. `docs/specs/technical.md` has the full list of libraries and how the parts connect.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together, with the practice database
- `npm start` runs the app the way Render does, with the team database
- `npm test` runs Prettier, ESLint, ruff, tsc, ty and gitleaks as well as all the tests, and fails if anything fails
- `npm run check` is the same command
- `npm run seed` and `npm run clear` reset or empty the team database, after a confirmation
- `npm run seed:practice` and `npm run clear:practice` do the same to the practice database, without asking

lefthook, an npm package, runs the pre-commit hook.

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use databases of their own and never contact Supabase, so running them never changes your data.
