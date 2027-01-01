# Look and feel

Part of the Accountable spec. The summary and index are in `docs/spec.md`. The dashboard and pipeline layouts are in `dashboard.md` and `pipeline.md`.

The app is for a laptop or desktop screen. It works from 1280 pixels wide, and on narrower windows the page scrolls sideways.

**Mockup.** The app matches River, `docs/mockups/2-river.html`, with its screenshots beside it. Where the mockup and this spec differ, the spec wins. The mockup has no top bar, user menu, Settings page, sign-in screen or Products section, so those follow this file. It shows light mode. Dark mode has the same layout, type and spacing, and only the colors change.

**Type.** Instrument Sans for headings and text. JetBrains Mono for money, percentages, dates and counts. Instrument Serif only for the tagline with the Accountable name, at the top of the dashboard and on the sign-in screen: "Your customers and sales in one place".

**Color in light mode.**

| Use | Fill | Small text on white or the page background |
|---|---|---|
| Main buttons, New | Sea Green `#06D6A0`, Midnight text | `#04765A` |
| Qualified | Marigold `#FFC145`, Midnight text | `#8A5A00` |
| Proposal | Coral `#F78C6B`, Midnight text | Midnight |
| Negotiation, information | Cerulean `#118AB2` | `#0D6E8F` |
| Late, overdue, delete | Raspberry `#EF476F` | `#C2224B` |
| Won | Midnight `#073B4C`, white text | Midnight |
| Lost, secondary text | `#4A6B78`, white text | `#4A6B78` |

**Color in dark mode.** Fills are the same as in light mode, except Won.

| Use | Fill | Small text on black or the page background |
|---|---|---|
| Main text | None | Sea Mist `#CDD8DB` |
| Main buttons, New | Sea Green `#06D6A0`, Midnight text | `#5FE6C1` |
| Qualified | Marigold `#FFC145`, Midnight text | `#FFD685` |
| Proposal | Coral `#F78C6B`, Midnight text | Sea Mist |
| Negotiation, information | Cerulean `#118AB2` | `#6CC5E2` |
| Late, overdue, delete | Raspberry `#EF476F` | `#FF8FA7` |
| Won | Sea Mist `#CDD8DB`, Midnight text | Sea Mist |
| Lost | `#4A6B78`, white text | `#A3B8C0` |
| Secondary text | None | `#A3B8C0` |

**Color in both modes.**

- The exact brand colors are for shapes, chart marks and large text. Small text uses the shades in the last column of each table, darker in light mode and lighter in dark. They all have at least 5:1 contrast on both of that mode's backgrounds. Delete buttons are white on `#C2224B`.
- Raspberry is only for late, overdue and destructive things, so no stage uses it.
- Sea Green, Marigold and Coral are faint against white, so every chart has visible labels as well as color, in Midnight in light mode and Sea Mist in dark.
- Contact statuses are Lead in Marigold, Qualified in Cerulean and Customer in Sea Green, always with the word.
- The "Archived" label on a product has the same slate colors as Lost. Active products have no label.
- The logo, the initials button, chart tooltips, ordinary messages and stage entry icons are Midnight with white in light mode, and Sea Mist with Midnight in dark. Error messages are white on `#C2224B` in both.

**Surfaces.** Panels are rounded, with no outlines and at most a soft shadow. Tables use spacing and a slight row tint instead of lines. Form fields have the page color as their fill and a clear focus ring. No gradients, and no borders on a single edge.

| Surface | Light mode | Dark mode |
|---|---|---|
| Page, form fields, pipeline cards | `#F0F4F5` | `#04232E` |
| Panels, sidebar, dialogs, pipeline columns, top bar search box | White | Black |
| Late cards | `#FDECF0` | `#3A1220` |

- Pale fills, such as those behind stage labels, are light tints in light mode and deep shades of the same colors in dark.
- Shadows don't show on black. In dark mode a wash of Midnight over the page sets dialogs and side panels apart from it, and a list opened from a form field, the search results, the user menu, or a card being dragged, is filled with Midnight. A late card keeps its own color when dragged.
- The browser's own controls, such as date pickers and scrollbars, follow the mode.

**Sidebar.** A narrow panel with a label under each icon, and the current section filled with Sea Green. Products comes last, with a price tag icon in the same line style as the others. In a short window, the links scroll.

**Top bar.** Above the page's heading, to the right of the sidebar, and in view while the page scrolls. The search box is on the left, with a search icon and the words "Search organizations, contacts, deals and products". It's wide enough to show them all at 1280 pixels. The initials are in a circle on the right. The bar has the page color, with no line or shadow under it. Its search box is filled like a panel, because it sits on the page color. On a 1440 x 900 screen it leaves room for R36.

**Search results and user menu.** Each opens in a rounded panel below its box or button, with a soft shadow. The highlighted row has a slight tint. In results, the group names and second lines are in secondary text. In the menu, Settings has a gear and comes first, above the theme. Light has a sun, Dark a moon and System a screen, each with its word, and the current one has a tick.

**Settings page.** Under the heading "Settings" is the line "Your company's details, ready for quotes and invoices." Below it are three panels, one under another: Company, Tax and payment, and Document numbers. They are about as wide as a form is comfortable to read, not the whole page. Short fields that belong together, such as the two prefixes, sit side by side. The tax rate, payment terms and prefixes are in JetBrains Mono. Under the panels are a Sea Green "Save changes" button and, in secondary text, who last changed the settings and when. No section is filled in the sidebar.

**Sign-in screen.** One panel in the middle of the page, with the logo, the Accountable name, the tagline, the two fields and a Sea Green "Sign in" button. There's no sidebar or top bar. In practice, three buttons with the teammates' initials and names take the place of the fields, under "Practice data. Choose who to sign in as."

**Motion.** Short and useful: a card lifts when dragged, and the color blocks above the board change height smoothly. The computer's reduced-motion setting is respected.

**Words.** Short labels and plain sentences. Buttons say what they do: "Add deal", "Log call", "Delete contact", "Archive", "Sign out". An empty screen reads like "No deals yet. Add your first deal to start your pipeline." or "No products yet. Add the first thing you sell to start your price list."

## Known limits

- **In a window 1280 to 1294 pixels wide, a page long enough to scroll also scrolls sideways a little.** Its scrollbar takes 15 of the 1280 pixels the page needs. Only the right margin is cut off.
