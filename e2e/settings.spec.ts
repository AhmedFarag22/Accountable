// R55 to R59: the company's details for its documents, shared by the whole team.
import type { Locator, Page } from '@playwright/test'
import { expect, JORDAN, test } from './fixtures'

const CHANGES = [
  ['Company name', 'Northwind Trading'],
  ['Address', '12 Long Lane\nAlbany, NY 12207'],
  ['Email', 'hello@northwind.example.com'],
  ['Phone', '(518) 555-0100'],
  ['Tax label', 'VAT'],
  ['Tax rate (%)', '8.1'],
  ['Payment terms (days)', '0'],
  ['Quote prefix', 'Q-'],
  ['Invoice prefix', 'Bill-27-'],
] as const

const field = (page: Page, label: string) => page.getByRole('main').getByLabel(label)
const saveChanges = (page: Page) => page.getByRole('button', { name: 'Save changes' })
const lastChange = (page: Page) => page.getByText(/^(Last changed by|Sample data, added)/)
const question = (page: Page) => page.getByRole('alertdialog', { name: 'Leave without saving?' })

async function save(page: Page) {
  await saveChanges(page).click()
  await expect(page.getByText('Settings saved.')).toBeVisible()
}

/** What the browser says when a person switches back to its window. */
const comeBack = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))

/** That a field has the focus, and that the top bar covers neither it nor its label. */
async function expectFocusInView(page: Page, wanted: Locator) {
  await expect(wanted).toBeFocused()
  await expect(wanted).toBeInViewport({ ratio: 1 })
  const barEnds = await page.getByRole('banner').evaluate((bar) => bar.getBoundingClientRect().bottom)
  const label = page.locator(`label[for="${await wanted.getAttribute('id')}"]`)
  await expect(label).toBeInViewport({ ratio: 1 })
  expect((await label.boundingBox())!.y, 'the top of the label').toBeGreaterThanOrEqual(barEnds)
  expect((await wanted.boundingBox())!.y).toBeGreaterThanOrEqual(barEnds)
}

async function expectChanges(page: Page) {
  for (const [label, value] of CHANGES) await expect(field(page, label)).toHaveValue(value)
  await expect(lastChange(page)).toHaveText('Last changed by Alex Rivera on Dec 25, 2026 at 10:00 AM.')
}

test('every setting can be changed by keyboard alone, and is kept and shared (R2, R6, R55)', async ({
  page,
  servers,
  openAs,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: /^Your menu/ }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/settings$/)
  await expect(field(page, 'Company name')).toHaveValue('Larkfield Business Systems')
  await expect(lastChange(page)).toHaveText('Sample data, added on Dec 25, 2026 at 10:00 AM.')
  await expect(page.getByRole('menu')).toHaveCount(0)

  for (const [label, value] of CHANGES) {
    await page.keyboard.press('Tab')
    await expect(field(page, label)).toBeFocused()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type(value)
  }
  await page.keyboard.press('Tab')
  await expect(saveChanges(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Settings saved.')).toBeVisible()
  await expectChanges(page)

  await page.reload()
  await expectChanges(page)
  await servers.restart()
  await page.reload()
  await expectChanges(page)

  const jordansPage = await openAs(JORDAN)
  await jordansPage.goto('/settings')
  await expectChanges(jordansPage)
})

test('values out of range are refused, and the first wrong field is in view with the focus (R56)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 400 })
  await page.goto('/settings')
  await field(page, 'Company name').fill('')
  await field(page, 'Tax rate (%)').fill('150')
  await field(page, 'Payment terms (days)').fill('400')
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  const name = field(page, 'Company name')
  await expect(name).not.toBeInViewport()
  await saveChanges(page).click()

  await expectFocusInView(page, name)
  await expect(name).toHaveAccessibleDescription('This is required.')
  await expect(field(page, 'Tax rate (%)')).toHaveAccessibleDescription(
    'Enter a tax rate from 0 to 100, with up to three decimals.',
  )
  await expect(field(page, 'Payment terms (days)')).toHaveAccessibleDescription(
    'Enter a whole number of days from 0 to 365.',
  )

  // Chrome scrolls by itself to a field that's out of the window, but not to one behind the bar.
  await name.fill('Northwind')
  await field(page, 'Tax rate (%)').fill('15')
  const terms = field(page, 'Payment terms (days)')
  await terms.evaluate((input) => window.scrollBy(0, input.getBoundingClientRect().top - 20))
  await expect(saveChanges(page)).toBeInViewport({ ratio: 1 })
  await saveChanges(page).click()
  await expectFocusInView(page, terms)

  // The page asks before a reload too, and the test agrees to leave.
  page.on('dialog', (dialog) => void dialog.accept())
  await page.reload()
  await expect(name).toHaveValue('Larkfield Business Systems')
  await expect(field(page, 'Tax rate (%)')).toHaveValue('8.875')
  await expect(field(page, 'Payment terms (days)')).toHaveValue('30')
  await expect(lastChange(page)).toHaveText(/^Sample data/)
})

test('a refused save shows which field is empty, in a window of the usual height (R56)', async ({ page }) => {
  await page.goto('/settings')
  const name = field(page, 'Company name')
  await name.fill('')
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await saveChanges(page).click()
  await expectFocusInView(page, name)
  await expect(name).toHaveAccessibleDescription('This is required.')
})

test("a teammate's save never replaces what's typed here, and appears when nothing is (R57)", async ({
  page,
  openAs,
}) => {
  await page.goto('/settings')
  await field(page, 'Company name').fill('Half a thought')
  const jordansPage = await openAs(JORDAN)
  await jordansPage.goto('/settings')
  await field(jordansPage, 'Phone').fill('(518) 555-0100')
  await save(jordansPage)

  await comeBack(page)
  await expect(lastChange(page)).toHaveText('Last changed by Jordan Lee on Dec 25, 2026 at 10:00 AM.')
  await expect(field(page, 'Company name')).toHaveValue('Half a thought')
  await expect(field(page, 'Phone')).toHaveValue('(212) 555-0142')
  await save(page)
  await expect(lastChange(page)).toHaveText(/^Last changed by Alex Rivera/)

  // Jordan has nothing unsaved, so this save reaches the fields.
  await comeBack(jordansPage)
  await expect(field(jordansPage, 'Company name')).toHaveValue('Half a thought')
  await expect(field(jordansPage, 'Phone')).toHaveValue('(212) 555-0142')
  await expect(lastChange(jordansPage)).toHaveText(/^Last changed by Alex Rivera/)
})

test('leaving asks first when something is not saved, whichever way it is done (R19)', async ({ page, app }) => {
  await page.goto('/settings')
  const name = field(page, 'Company name')
  await name.fill('Half a thought')
  const ways = [
    () => page.getByRole('link', { name: 'Deals' }).click(),
    async () => {
      await page.getByRole('combobox', { name: 'Search organizations, contacts and deals' }).fill('harbor')
      await page.getByRole('option', { name: 'Harbor Foods' }).click()
    },
    async () => {
      await page.getByRole('button', { name: /^Your menu/ }).click()
      await page.getByRole('menuitem', { name: 'Sign out' }).click()
    },
  ]
  for (const leave of ways) {
    await leave()
    await expect(question(page)).toBeVisible()
    await app.button('Keep editing').click()
    await expect(question(page)).toHaveCount(0)
    await expect(name).toHaveValue('Half a thought')
    await expect(page).toHaveURL(/\/settings$/)
  }

  await save(page)
  await page.getByRole('link', { name: 'Deals' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible()
  await expect(page).toHaveURL(/\/deals$/)
})

/** Holds back every request of one kind for the settings, until the returned function is called. */
async function hold(page: Page, method: 'GET' | 'PATCH') {
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/company-settings', async (route) => {
    if (route.request().method() === method) await released
    await route.continue()
  })
  return release
}

test('leaving during a save says that it goes on, and it does (R19)', async ({ page, app }) => {
  await page.goto('/settings')
  const release = await hold(page, 'PATCH')
  const duringSave = page.getByRole('alertdialog', { name: 'Leave before the save finishes?' })
  const phone = field(page, 'Phone')
  const deals = page.getByRole('link', { name: 'Deals' })
  await phone.fill('(518) 555-0100')
  await saveChanges(page).click()
  await deals.click()
  await expect(duringSave).toBeVisible()
  await expect(app.button('Discard changes')).toHaveCount(0)
  await app.button('Keep editing').click()
  await expect(duringSave).toHaveCount(0)
  await expect(page).toHaveURL(/\/settings$/)

  await deals.click()
  await app.button('Leave').click()
  await expect(page).toHaveURL(/\/deals$/)
  release()
  await expect(page.getByText('Settings saved.')).toBeVisible()
  await page.goto('/settings')
  await expect(phone).toHaveValue('(518) 555-0100')
})

test('a save that works while the question is open opens the page that was asked for (R19)', async ({ page }) => {
  await page.goto('/settings')
  const release = await hold(page, 'PATCH')
  await field(page, 'Tax rate (%)').fill('8.500')
  await saveChanges(page).click()
  await page.getByRole('link', { name: 'Deals' }).click()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  release()
  await expect(page).toHaveURL(/\/deals$/)
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await expect(page.getByText('Settings saved.')).toBeVisible()
})

test("coming back to the page never shows settings from before a teammate's save (R57)", async ({ page, openAs }) => {
  await page.goto('/settings')
  await expect(field(page, 'Phone')).toHaveValue('(212) 555-0142')
  await page.getByRole('link', { name: 'Deals' }).click()
  const jordansPage = await openAs(JORDAN)
  await jordansPage.goto('/settings')
  await field(jordansPage, 'Phone').fill('(518) 555-0100')
  await save(jordansPage)

  const release = await hold(page, 'GET')
  await page.getByRole('button', { name: /^Your menu/ }).click()
  await page.getByRole('menuitem', { name: 'Settings' }).click()
  await expect(page.getByText('Loading the settings')).toBeAttached()
  await expect(field(page, 'Phone')).toHaveCount(0)
  await expect(lastChange(page)).toHaveCount(0)
  release()
  await expect(field(page, 'Phone')).toHaveValue('(518) 555-0100')
  await expect(lastChange(page)).toHaveText(/^Last changed by Jordan Lee/)
})
