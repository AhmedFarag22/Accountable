// R55 to R58: the price list.
import type { Locator, Page } from '@playwright/test'
import { App, expect, JORDAN, test } from './fixtures'
import type { Servers } from './servers'

const message = (page: Page, text: string) => page.getByRole('status').filter({ hasText: text })
const tableSearch = (page: Page) => page.getByRole('searchbox', { name: 'Search products' })
const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY))

async function restart(page: Page, servers: Servers) {
  await servers.restart()
  await page.reload()
  await expect(page.getByRole('row').nth(1)).toBeVisible()
}

test('a product can be added, found, sorted and edited, and changes are kept', async ({ page, app, servers }) => {
  const kite = app.row('Zephyr kite')
  await page.goto('/products')
  await app.button('Add product').click()
  await page.getByLabel('Name', { exact: true }).fill('Zephyr kite')
  await page.getByLabel('Unit price in US dollars').fill('$1,200')
  await page.getByLabel('Description').fill('Flies in a light wind.')
  await app.submit('Add product')
  await restart(page, servers)
  await expect(kite).toContainText('Flies in a light wind.')
  await expect(kite).toContainText('$1,200.00')

  await app.search('products', 'LIGHT wind')
  await app.expectNames(['Zephyr kite'])
  await expect(page.getByRole('status')).toHaveText('1 of 13 products')
  await app.search('products', '')
  await app.button('Unit price').click()
  await app.expectFirst('Onboarding call')
  await app.button('Unit price').click()
  await app.expectFirst('Priority support plan')

  await app.button('Edit Zephyr kite').click()
  await expect(page.getByLabel('Unit price in US dollars')).toHaveValue('1,200.00')
  await page.getByLabel('Unit price in US dollars').fill('49.5')
  await app.submit('Save changes')
  await restart(page, servers)
  await expect(kite).toContainText('$49.50')
})

test('a product can be archived and restored, and both are kept', async ({ page, app, servers }) => {
  const license = app.row('Crew app license')
  await page.goto('/products')
  await app.button('Archive Crew app license').click()
  await expect(message(page, 'Crew app license archived')).toBeVisible()
  await expect(license).toHaveCount(0)
  await restart(page, servers)
  await expect(license).toHaveCount(0)

  await page.goto('/products?status=Archived')
  await expect(license).toContainText('Archived')
  await app.button('Restore Crew app license').click()
  await expect(message(page, 'Crew app license restored')).toBeVisible()
  await expect(license).toHaveCount(0)
  await page.goto('/products')
  await restart(page, servers)
  await expect(license).toBeVisible()
  await expect(license).not.toContainText('Archived')
})

test('a name already in use is refused in other capitals, and so is an archived one (R56)', async ({
  page,
  app,
  expectedErrors,
}) => {
  expectedErrors.push(/422/)
  await page.goto('/products')
  await app.button('Add product').click()
  const form = page.getByRole('dialog')
  const name = form.getByLabel('Name', { exact: true })
  await form.getByLabel('Unit price in US dollars').fill('5')
  for (const { typed, problem } of [
    {
      typed: 'CREW APP license',
      problem: "There's already a product called Crew app license. Use another name.",
    },
    {
      typed: 'printed USER guide',
      problem: "There's an archived product called Printed user guide. Restore it, or use another name.",
    },
  ]) {
    await name.fill(typed)
    await form.getByRole('button', { name: 'Add product' }).click()
    await expect(name).toHaveAccessibleDescription(problem)
    await expect(name).toBeFocused()
    await expect(name).toHaveValue(typed)
  }
  await name.fill('Crew app license, monthly')
  await app.submit('Add product')
  await expect(app.row('Crew app license, monthly')).toContainText('$5.00')
  await expect(page.getByRole('status')).toHaveText('11 of 13 products')
})

test('archived products are hidden until they are chosen, and Back returns to the same view (R55)', async ({
  page,
  app,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Products' }).click()
  await expect(app.button('Active 10')).toHaveAttribute('aria-pressed', 'true')
  await expect(app.row('Crew app license')).toBeVisible()
  await expect(app.row('Printed user guide')).toHaveCount(0)

  await app.button('Archived 2').click()
  await app.expectNames(['Member app licenseArchived', 'Printed user guideArchived'])
  await page.getByRole('link', { name: 'Printed user guide' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Printed user guide')
  await expect(page.getByRole('main').getByText('Archived')).toBeVisible()
  await expect(app.button('Restore')).toBeVisible()

  await page.goBack()
  await expect(app.button('Archived 2')).toHaveAttribute('aria-pressed', 'true')
  await app.expectNames(['Member app licenseArchived', 'Printed user guideArchived'])
  await page.goBack()
  await expect(page).toHaveTitle('Dashboard | Accountable')
})

for (const { place, address, button } of [
  { place: 'the table', address: '/products', button: 'Archive Crew app license' },
  { place: "the product's page", address: '/products/2', button: 'Archive' },
])
  test(`Undo works after leaving ${place} (R58)`, async ({ page, app }) => {
    await page.goto(address)
    await app.button(button).click()
    await expect(message(page, 'Crew app license archived')).toBeVisible()
    await page.getByRole('link', { name: 'Contacts' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contacts')
    await app.button('Undo').click()
    await expect(message(page, 'Crew app license restored')).toBeVisible()
    await page.goto('/products')
    await expect(app.row('Crew app license')).toBeVisible()
  })

/** In view, and not behind the top bar. */
const canBeSeen = (box: Locator) =>
  box.evaluate((element) => {
    const { top, bottom } = element.getBoundingClientRect()
    return top >= document.querySelector('header')!.getBoundingClientRect().bottom && bottom <= window.innerHeight
  })

/** Opens the table in a short window, scrolled down so that its search box can't be seen. */
async function openScrolled(page: Page, down: number) {
  await page.setViewportSize({ width: 1280, height: 420 })
  await page.goto('/products')
  await expect(page.getByRole('row').nth(10)).toBeVisible()
  await page.evaluate((y) => window.scrollTo(0, y), down)
  expect(await canBeSeen(tableSearch(page))).toBe(false)
}

for (const { from, down, product } of [
  { from: 'far down the page', down: 400, product: 'Warehouse scanner' },
  { from: 'where the top bar covers the search box', down: 150, product: 'Fleet tracker' },
])
  test(`archiving by keyboard from ${from} moves the focus to the search box, in view (R6)`, async ({ page, app }) => {
    await openScrolled(page, down)
    await app.button(`Archive ${product}`).focus()
    expect(await scrollY(page)).toBeGreaterThanOrEqual(down - 50)
    await page.keyboard.press('Enter')
    await expect(app.row(product)).toHaveCount(0)
    await expect(tableSearch(page)).toBeFocused()
    await expect.poll(() => canBeSeen(tableSearch(page))).toBe(true)
  })

test('archiving with the mouse leaves a scrolled page where it is', async ({ page, app }) => {
  await openScrolled(page, 250)
  const archive = app.button('Archive Priority support plan')
  await archive.hover()
  const before = await scrollY(page)
  await archive.click()
  await expect(app.row('Priority support plan')).toHaveCount(0)
  await expect(tableSearch(page)).toBeFocused()
  expect(await scrollY(page)).toBe(before)
})

test('archiving by keyboard keeps the focus when the button stays (R6)', async ({ page, app }) => {
  await page.goto('/products/2')
  await app.button('Archive').focus()
  await page.keyboard.press('Enter')
  await expect(app.button('Restore')).toBeFocused()
})

test('a teammate who archives a product is shown as the last to change it (R51)', async ({ page, openAs }) => {
  const jordansPage = await openAs(JORDAN)
  await jordansPage.goto('/products')
  await new App(jordansPage).button('Archive Crew app license').click()
  await expect(message(jordansPage, 'Crew app license archived')).toBeVisible()
  await page.goto('/products/2')
  await expect(page.getByRole('main')).toContainText(
    /Added by Sample data on \w{3} \d+, \d{4}\. Last changed by Jordan Lee\./,
  )
  await expect(page.getByRole('main').getByText('Archived')).toBeVisible()
})
