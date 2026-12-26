export type Mode = 'light' | 'dark'

/** index.html reads this name too, to set the mode before the page first shows. */
const SAVED_AS = 'accountable-mode'

/** theme.css takes its colors from this attribute, so nothing else needs to know the mode. */
export const currentMode = (): Mode => (document.documentElement.dataset.mode === 'dark' ? 'dark' : 'light')

export function setMode(mode: Mode) {
  document.documentElement.dataset.mode = mode
  try {
    localStorage.setItem(SAVED_AS, mode)
  } catch {
    // The browser refuses storage, so the choice lasts until the page is reloaded.
  }
}
