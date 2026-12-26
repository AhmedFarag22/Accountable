# Plan: dark mode

This plan adds the dark mode in `intent.md`, as `docs/spec.md` describes it, in four phases. R numbers point to the spec's requirements. It needs no new dependencies, and nothing changes in the backend or the database.

**The approach.** Every color is a token in `theme.css`. A `data-mode="dark"` attribute on the page's `<html>` element gives the tokens their dark values, so the browser recolors everything, charts included, without React drawing it again. Only the toggle knows which mode is on.

## Files that change

**New**
- `frontend/src/lib/mode.ts`: reads the current mode, switches it and remembers it in the browser
- `frontend/src/components/ModeToggle.tsx`: the toggle
- `frontend/src/theme.test.ts`, `frontend/src/lib/mode.test.ts`, `frontend/src/components/ModeToggle.test.tsx`: unit tests
- `e2e/mode.spec.ts`: end-to-end tests
- `docs/changes/dark-mode/`: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png`

**Tokens and start-up**
- `frontend/src/theme.css`: the new tokens below, then the dark values and the dark setting for the browser's own controls
- `frontend/index.html`: a few lines of script in the head that set the mode before the page first shows

New tokens, for colors that do two jobs today or aren't tokens yet. Their light values are the colors used now:
- `ink`: main text. Midnight, then Sea Mist in dark. `midnight` stays fixed, for text on Sea Green, Marigold and Coral.
- `panel`: panels, sidebar and dialogs. White, then black.
- `solid` and `on-solid`: Won, logo, chart tooltips, ordinary messages and stage entry icons. Midnight with white, then Sea Mist with Midnight.
- `lost` and `danger`: fixed fills for the Lost stage, and for delete buttons and error messages. `slate` and `raspberry-ink` become text colors only, so they can lighten in dark.
- `popover` and `lifted`: a list opened from a form field, and a card being dragged. White and the page color, then Midnight for both.
- `wash`, `grid` and `track`: the layer behind dialogs, chart grid lines, and the "Total value" key in the stage chart.

**Components that move to the new tokens**
- `frontend/src/components/`: `Button`, `DataTable`, `Dialogs`, `labels`, `Notices`, `RecordPage`, `RecordsPage`, `SearchCreateField`, `Sidebar`, `Tip`
- `frontend/src/dashboard/`: `Charts`, `DashboardPage`, `Lists`, `River`
- `frontend/src/pipeline/`: `Card`, `Column`, `PipelinePage`
- `frontend/src/activities/`: `ActivityForm`, `Timeline`, `icons`

Other components already use tokens that only need a dark value, so they don't change.

**Documents**
- `docs/STATUS.md`: what's done and what was checked
- `docs/spec.md`: already updated. It changes again only if the build shows that something in it is wrong.

## Order of work

A phase is done when its tests are written, `npm test` passes and the app opens with no console errors. Then mark it done here.

### Phase 1: Every color is a token, and light mode looks the same - done
- Before any change, take light mode screenshots of every screen, a form, a delete question, a message and a chart tooltip. Use the end-to-end tests' servers, sample data and fixed date, and keep the screenshots outside the repo.
- Add the new tokens with today's colors, and move the components to them.
- Set Midnight text directly on Sea Green buttons and the current sidebar link. They inherit the main text color today, which would become Sea Mist in dark.
- Take the same screenshots again. They must match the first set exactly.

### Phase 2: The dark colors (R42) - done
- Add the dark values from the spec's color and surface tables.
- Choose the values the spec leaves open: the pale fills, `grid`, `track` and `wash`. The contrast tests decide whether they pass.
- Set the browser's own controls, such as date pickers and scrollbars, to dark.
- Turn the attribute on by hand and look at every screen, before there is a toggle.

### Phase 3: The toggle, remembered (R6, R42, R43) - done
- `mode.ts` and the script in `index.html`. An unknown or missing saved value means light. If the browser refuses storage, the toggle still works until a reload.
- The toggle at the bottom of the sidebar, outside the list of sections, styled like the section links. It's a button that names the mode it switches to, with Lucide's moon or sun.
- The sidebar's contents become as tall as the window, so the toggle stays in view on long pages.
- The end-to-end tests.

### Phase 4: Check it all and record it - done
- Look at every screen in both modes at 1440 and 1280 pixels wide, including loading, empty and error states, forms, dialogs, messages, tooltips and a card being dragged. Check them in grayscale too (R6).
- Repeat Phase 1's comparison. In light mode, only the toggle may differ.
- Save the four screenshots at 1440 x 900, and update `docs/STATUS.md`.

## Risks

1. **Light mode changes by accident.** Phase 1 touches 20 components. It ships no visible change, so any difference in the screenshots is a mistake.
2. **Sea Mist text lands on a bright fill.** Text inherits its color, so a missed spot is unreadable in dark and looks fine in light. The end-to-end contrast test checks the text on every screen.
3. **A flash of white on loading.** The app's own script runs too late to prevent it, so the small script in `index.html` sets the mode first. The name it saves under is then written in two files, and the reload test fails if they stop matching.
4. **Dialogs and dragged cards blend into black.** Shadows don't show there. The spec's answer is a Midnight wash and Midnight fills, which nobody has seen on screen yet. If they look wrong in Phase 2, I'll show you before changing the spec.
5. **Some dark colors are my choice.** The brand skill has no dark text shades, and your answer about Sea Mist covered only Won. The spec extends it to the logo, tooltips, messages and stage entry icons. Tell me before Phase 2 if you want something else.
6. **New code brings back a fixed color.** A unit test refuses hex colors, white and black in components.
7. **Two open tabs can show different modes.** The other tab catches up when it's reloaded. Keeping them in step isn't in the intent, so it's left out.

## Proof

`npm test` runs everything below with the tests that exist now, which must pass without being loosened. The tests have their own servers and data, and never touch `data/`.

### Unit tests (Vitest)
- `theme.test.ts`
  - Phase 1: no component contains a hex color, or uses white or black directly.
  - Phase 2: every color token has a dark value, or is listed as the same in both modes.
  - Phase 2: small text has at least 5:1 contrast in dark on the page, panels, late cards, pale fills, popovers and dragged cards. So does the text on `solid`, `danger` and the stage fills, except Negotiation's large white amount, which needs 3:1 and is the same in light today.
- `mode.test.ts` (Phase 3): starts in light; switches and saves the choice; still switches when the browser refuses storage.
- `ModeToggle.test.tsx` (Phase 3): is a button named "Dark mode" in light and "Light mode" in dark, and pressing it switches the mode and the name.

### End-to-end tests (Playwright): `mode.spec.ts` (Phase 3)
Any unexpected console error fails the test.
- **It works and is remembered:** the app opens in light. Using only the keyboard, the toggle switches to dark, which is still on after a reload. Switching back to light is remembered too.
- **It's on every page:** the toggle is in view and dark mode stays on in all five sections, the three record pages and the "Page not found" page, including at the bottom of a long page.
- **The data commands leave it alone:** dark mode is still on after `clear`, and after the servers restart.
- **No flash:** with the app's own script held back, the page is already dark.
- **Nothing is lost:** a table's search and filter, and a half-written activity on a contact's page, are still there after switching.
- **Everything follows, and can be read:** in dark mode, the text on every screen, in a form, a delete question, a message and a chart tooltip has at least 5:1 contrast with what's behind it, or 3:1 for large text. Text drawn inside charts is covered by `theme.test.ts`.

### By hand
- The light mode comparison in Phases 1 and 4.
- Every screen by eye in both modes, against the brand skill and the spec.

### Success criteria
1. `npm run check` passes: every phase.
2. The toggle works and is remembered after a reload: the first test in `mode.spec.ts`.
3. The dashboard and pipeline screenshots in both modes are saved: Phase 4.
