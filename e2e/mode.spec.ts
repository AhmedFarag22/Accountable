import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'

const menuButton = (page: Page) => page.getByRole('button', { name: /^Your menu/ })
const theme = (page: Page, name: 'Light' | 'Dark' | 'System') => page.getByRole('menuitemradio', { name, exact: true })
const expectDark = (page: Page) => expect(page.locator('body')).toHaveCSS('background-color', 'rgb(4, 35, 46)')
const expectLight = (page: Page) => expect(page.locator('body')).toHaveCSS('background-color', 'rgb(240, 244, 245)')

const PAGES = [
  '/',
  '/organizations',
  '/contacts',
  '/deals',
  '/pipeline',
  '/organizations/1',
  '/contacts/1',
  '/deals/1',
  // With an archived product in each, for its label.
  '/products?status=All',
  '/products/1',
  '/settings',
  '/no-such-page',
]

async function choose(page: Page, name: 'Light' | 'Dark' | 'System') {
  await menuButton(page).click()
  await theme(page, name).click()
  await expect(theme(page, name)).toBeChecked()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
}

async function openInDark(page: Page, address: string) {
  await page.goto(address)
  await choose(page, 'Dark')
  await expectDark(page)
}

async function signOut(page: Page) {
  await menuButton(page).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page.getByRole('region', { name: 'Sign in' })).toBeVisible()
}

/** Holds back the app's own code, so that only index.html has run. Returns how to let it go. */
async function holdBackTheApp(page: Page) {
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/*.js', async (route) => {
    await held
    await route.continue()
  })
  return release
}

async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab')
    if (await target.evaluate((element) => element === document.activeElement)) return
  }
  throw new Error('The Tab key never reached it.')
}

/** The text inside that has less contrast with what's behind it than the spec allows: 5:1, or 3:1 when it's large. */
const faintText = (area: Locator) =>
  area.evaluate((root) => {
    type Color = [red: number, green: number, blue: number, alpha: number]
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const read = (color: string): Color => {
      context.clearRect(0, 0, 1, 1)
      context.fillStyle = color
      context.fillRect(0, 0, 1, 1)
      const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data
      return [red, green, blue, alpha / 255]
    }
    const over = (top: Color, below: Color): Color => {
      const mix = (i: 0 | 1 | 2) => top[i] * top[3] + below[i] * (1 - top[3])
      return [mix(0), mix(1), mix(2), 1]
    }
    const behind = (element: Element | null): Color => {
      if (!element) return [255, 255, 255, 1]
      const color = read(getComputedStyle(element).backgroundColor)
      return color[3] === 1 ? color : over(color, behind(element.parentElement))
    }
    const luminance = (color: Color) => {
      const [red, green, blue] = color
        .slice(0, 3)
        .map((part) => part / 255)
        .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue
    }
    const shows = (element: Element) =>
      element.checkVisibility() &&
      element.getBoundingClientRect().width > 1 &&
      !element.closest('svg, .sr-only, :disabled')

    const faint: string[] = []
    let checked = 0
    const check = (element: Element, text: string, textColor: string) => {
      checked++
      const { fontSize, fontWeight } = getComputedStyle(element)
      const size = parseFloat(fontSize)
      const isLarge = size >= 24 || (size >= 18.66 && Number(fontWeight) >= 700)
      const background = behind(element)
      const levels = [luminance(over(read(textColor), background)), luminance(background)]
      const ratio = (Math.max(...levels) + 0.05) / (Math.min(...levels) + 0.05)
      if (ratio < (isLarge ? 3 : 5)) faint.push(`${ratio.toFixed(1)}:1 "${text.trim().slice(0, 40)}"`)
    }

    for (const element of [root, ...root.querySelectorAll('*')].filter(shows)) {
      const text = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE)
      const words = text.map((node) => node.textContent).join('')
      if (words.trim()) check(element, words, getComputedStyle(element).color)
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
        const part = element.value ? undefined : '::placeholder'
        check(element, element.value || element.placeholder, getComputedStyle(element, part).color)
      }
    }
    if (!checked) throw new Error('There was no text to check.')
    return faint
  })

test('the theme can be changed by keyboard, and is remembered after a reload', async ({ page }) => {
  await page.goto('/')
  await expectLight(page)
  await tabTo(page, menuButton(page))
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(theme(page, 'Light')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expectDark(page)
  await expect(theme(page, 'Dark')).toBeChecked()
  await page.reload()
  await expectDark(page)

  await tabTo(page, menuButton(page))
  await page.keyboard.press('Space')
  await expect(theme(page, 'Dark')).toBeChecked()
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Space')
  await expectLight(page)
  await expect(theme(page, 'Light')).toBeChecked()
  await page.reload()
  await expect(menuButton(page)).toBeVisible()
  await expectLight(page)
})

test('the menu is in view on every page, and the theme stays on', async ({ page }) => {
  await openInDark(page, '/')
  for (const address of PAGES) {
    await page.goto(address)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
    await expect(menuButton(page)).toBeInViewport({ ratio: 1 })
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await expect(menuButton(page)).toBeInViewport({ ratio: 1 })
    await expectDark(page)
  }
})

test('in a short window, the menu stays in view and every section can be reached', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 400 })
  await page.goto('/contacts')
  await expect(page.getByRole('row').nth(1)).toBeVisible()
  await expect(menuButton(page)).toBeInViewport({ ratio: 1 })
  const last = page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Products' })
  await last.click()
  await expect(page).toHaveURL(/\/products$/)
  await expect(last).toBeInViewport({ ratio: 1 })
  await expect(menuButton(page)).toBeInViewport({ ratio: 1 })
  await menuButton(page).click()
  await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeInViewport({ ratio: 1 })
  await expect(theme(page, 'System')).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('menuitem', { name: 'Sign out' })).toBeInViewport({ ratio: 1 })
})

test('clearing the data and restarting leave the theme alone', async ({ page, servers }) => {
  await openInDark(page, '/organizations')
  servers.command('clear')
  await servers.restart()
  await page.reload()
  await expect(page.getByText('No organizations yet')).toBeVisible()
  await expectDark(page)
})

test('the theme outlasts signing out and a restart of the browser, and the next person gets it (R43)', async ({
  page,
  openWith,
}) => {
  await openInDark(page, '/contacts')
  await signOut(page)
  await expectDark(page)
  await page.reload()
  await expect(page.getByRole('region', { name: 'Sign in' })).toBeVisible()
  await expectDark(page)

  // Only what the browser saves to disk is left after it restarts.
  const reopened = await openWith(await page.context().storageState())
  await reopened.goto('/')
  await reopened.getByRole('button', { name: 'Jordan Lee' }).click()
  await expect(menuButton(reopened)).toHaveAccessibleName('Your menu, Jordan Lee')
  await expectDark(reopened)
  await menuButton(reopened).click()
  await expect(theme(reopened, 'Dark')).toBeChecked()
})

test('System follows the device while the app is open, signed in or out (R42)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(menuButton(page)).toBeVisible()
  await expectLight(page)
  await choose(page, 'System')
  await expectDark(page)
  await page.emulateMedia({ colorScheme: 'light' })
  await expectLight(page)

  await page.reload()
  await expect(menuButton(page)).toBeVisible()
  await expectLight(page)
  await page.emulateMedia({ colorScheme: 'dark' })
  await expectDark(page)
  await menuButton(page).click()
  await expect(theme(page, 'System')).toBeChecked()
  await page.keyboard.press('Escape')

  await signOut(page)
  await expectDark(page)
  await page.emulateMedia({ colorScheme: 'light' })
  await expectLight(page)
  await page.reload()
  await expect(page.getByRole('region', { name: 'Sign in' })).toBeVisible()
  await page.emulateMedia({ colorScheme: 'dark' })
  await expectDark(page)
})

for (const chosen of ['Dark', 'System'] as const) {
  test(`with ${chosen} chosen, dark mode is on before the app's own code runs`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: chosen === 'System' ? 'dark' : 'light' })
    await page.goto('/')
    await choose(page, chosen)
    await expectDark(page)
    const release = await holdBackTheApp(page)
    await page.reload({ waitUntil: 'commit' })
    await expectDark(page)
    await expect(page.locator('#root')).toBeEmpty()
    release()
    await expect(menuButton(page)).toBeVisible()
    await expectDark(page)
  })
}

test('the empty page is dark before the colors load', async ({ page, expectedErrors }) => {
  await openInDark(page, '/')
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
  expectedErrors.push(/Failed to load resource/)
  await page.route('**/*.css', (route) => route.abort())
  await page.reload()
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
  await choose(page, 'Light')
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'normal')
})

test('switching loses nothing that was typed or filtered', async ({ page, app }) => {
  await page.goto('/contacts')
  await app.search('contacts', 'willow vets')
  await page.getByRole('button', { name: 'Customer 1' }).click()
  await app.expectNames(['Anika Shah'])
  await choose(page, 'Dark')
  await expectDark(page)
  await app.expectNames(['Anika Shah'])
  await expect(page.getByRole('searchbox', { name: 'Search contacts' })).toHaveValue('willow vets')

  await page.goto('/contacts/1')
  await page.getByLabel('Description').fill('Half a thought')
  await choose(page, 'Light')
  await expectLight(page)
  await expect(page.getByLabel('Description')).toHaveValue('Half a thought')
})

test('all the text on every page can be read in dark mode', async ({ page }) => {
  await openInDark(page, '/')
  for (const address of PAGES) {
    await page.goto(address)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
    await expectDark(page)
    expect(await faintText(page.locator('body')), address).toEqual([])
  }
})

test('forms, questions, messages and chart labels can be read in dark mode', async ({ page, app }) => {
  await openInDark(page, '/deals')
  await app.button('Add deal').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Add deal' }).click()
  await expect(page.getByText('Choose an organization, or type a new name.')).toBeVisible()
  expect(await faintText(page.getByRole('dialog'))).toEqual([])
  await page.getByRole('combobox', { name: 'Organization', exact: true }).fill('Har')
  await expect(page.getByRole('option', { name: 'Harbor Foods' })).toBeVisible()
  expect(await faintText(page.getByRole('listbox'))).toEqual([])

  await page.goto('/organizations')
  await expectDark(page)
  await app.button('Delete Harbor Foods').click()
  await expect(page.getByRole('alertdialog')).toContainText('3 contacts')
  expect(await faintText(page.getByRole('alertdialog'))).toEqual([])

  await page.goto('/')
  await expectDark(page)
  await page.getByRole('region', { name: 'Follow-ups' }).getByRole('checkbox').first().click()
  const message = page.getByRole('status').filter({ hasText: 'Done:' })
  await expect(message).toBeVisible()
  expect(await faintText(message)).toEqual([])
  await page.getByRole('img', { name: /Sales funnel/ }).hover()
  const label = page.getByText(/reached \w+ in the last 12 months/)
  await expect(label).toBeVisible()
  expect(await faintText(label)).toEqual([])
})

test("the settings' problems and message can be read in dark mode", async ({ page, app }) => {
  await openInDark(page, '/settings')
  const form = page.locator('main form')
  await page.getByLabel('Company name').fill('')
  await page.getByLabel('Tax rate (%)').fill('150')
  await app.button('Save changes').click()
  await expect(form.getByText('This is required.')).toBeVisible()
  expect(await faintText(form)).toEqual([])

  await page.getByLabel('Company name').fill('Northwind Trading')
  await page.getByLabel('Tax rate (%)').fill('15')
  await app.button('Save changes').click()
  const message = page.getByRole('status').filter({ hasText: 'Settings saved.' })
  await expect(message).toBeVisible()
  expect(await faintText(message)).toEqual([])
  expect(await faintText(form)).toEqual([])
})

test('the menu, the search results and the sign-in screen can be read in dark mode', async ({ page }) => {
  await openInDark(page, '/')
  await menuButton(page).click()
  await expect(theme(page, 'Dark')).toBeChecked()
  expect(await faintText(page.getByRole('menu').locator('..'))).toEqual([])
  await page.keyboard.press('Escape')

  await page.getByRole('combobox', { name: 'Search organizations, contacts, deals and products' }).fill('harbor')
  await expect(page.getByRole('option', { name: 'Harbor Foods' })).toBeVisible()
  expect(await faintText(page.getByRole('listbox'))).toEqual([])
  await page.keyboard.press('Escape')

  await signOut(page)
  await expectDark(page)
  expect(await faintText(page.locator('body'))).toEqual([])
})
