export const THEMES = ['light', 'dark', 'system'] as const
/** What the person chose. The mode is what it comes to: light or dark. */
export type Theme = (typeof THEMES)[number]

/** index.html reads this name too, to set the mode before the page first shows. */
const SAVED_AS = 'accountable-mode'
const DARK_DEVICE = '(prefers-color-scheme: dark)'

/** Kept on the page, where index.html puts the saved one, so it lasts even if the browser refuses storage. */
const page = document.documentElement.dataset

export const currentTheme = (): Theme => THEMES.find((theme) => theme === page.theme) ?? 'light'

/** theme.css takes its colors from this attribute, so nothing else needs to know the mode. */
function showMode() {
  const theme = currentTheme()
  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia(DARK_DEVICE).matches)
  page.mode = isDark ? 'dark' : 'light'
}

export function setTheme(theme: Theme) {
  page.theme = theme
  showMode()
  try {
    localStorage.setItem(SAVED_AS, theme)
  } catch {
    // The browser refuses storage, so the choice lasts until the page is reloaded.
  }
}

/** Keeps System in step with the device while the app is open, on every screen (R42). */
export const followDevice = () => window.matchMedia(DARK_DEVICE).addEventListener('change', showMode)
