# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section. The toggle is at the bottom of the sidebar: a moon or sun icon with a label under it, like the section links, and always in view.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- The choice is kept in the browser, not the database, and applied before the page first shows, so there's no flash of light mode. It survives seed, clear and restore. Another browser starts in light mode. R2 in spec.md covers records, not this preference, and the spec will say so.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- In dark mode, the Won stage is Sea Mist `#CDD8DB` with Midnight text, because Midnight almost disappears on black panels. The other stages keep their exact brand fills.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
