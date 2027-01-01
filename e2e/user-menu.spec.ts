import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const menuButton = (page: Page) => page.getByRole('button', { name: /^Your menu/ })
const signInScreen = (page: Page) => page.getByRole('region', { name: 'Sign in' })
const question = (page: Page) => page.getByRole('alertdialog', { name: 'Leave without saving?' })

async function pressSignOut(page: Page) {
  await menuButton(page).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
}

test('the menu shows who is signed in, and works by keyboard (R48)', async ({ page }) => {
  await page.goto('/')
  await expect(menuButton(page)).toHaveText('AR')
  await menuButton(page).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('alex.rivera@example.com')).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeFocused()
  for (const name of ['Light', 'Dark', 'System']) {
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('menuitemradio', { name })).toBeFocused()
  }
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(menuButton(page)).toBeFocused()

  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('End')
  await expect(page.getByRole('menuitem', { name: 'Sign out' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(signInScreen(page)).toBeVisible()
})

test('a long email stays inside the menu', async ({ page }) => {
  const email = `${'longname'.repeat(8)}@${'department'.repeat(6)}.example.com`
  await page.route('**/api/me', (route) =>
    route.fulfill({ json: { name: 'Longname'.repeat(8), email, initials: 'L', time_zone: '' } }),
  )
  await page.goto('/')
  await menuButton(page).click()
  await expect(page.getByText(email)).toBeInViewport({ ratio: 1 })
  const popover = page.getByRole('menu').locator('..')
  expect(await popover.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0)
  await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('menuitem', { name: 'Sign out' })).toBeInViewport({ ratio: 1 })
})

test('signing out closes every tab, and the next person starts on their own dashboard (R46, R48)', async ({ page }) => {
  await page.goto('/organizations/1')
  const otherTab = await page.context().newPage()
  await otherTab.goto('/deals')
  await expect(menuButton(otherTab)).toBeVisible()

  await pressSignOut(page)
  for (const tab of [page, otherTab]) {
    await expect(signInScreen(tab)).toBeVisible()
    await expect(tab.getByRole('navigation')).toHaveCount(0)
  }
  await page.reload()
  await expect(signInScreen(page)).toBeVisible()

  await page.getByRole('button', { name: 'Jordan Lee' }).click()
  await expect(menuButton(page)).toHaveAccessibleName('Your menu, Jordan Lee')
  await expect(menuButton(page)).toHaveText('JL')
  await expect(page).toHaveURL(/:\d+\/$/)
  await expect(page.getByRole('region', { name: 'Follow-ups' })).toBeVisible()
  await expect(menuButton(otherTab)).toHaveAccessibleName('Your menu, Jordan Lee')
})

test('signing out asks first when something typed is not saved (R19)', async ({ page }) => {
  await page.goto('/contacts/1')
  const description = page.getByLabel('Description')
  await description.fill('Half a thought')
  await pressSignOut(page)
  await expect(question(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(question(page)).toHaveCount(0)
  await expect(menuButton(page)).toBeFocused()
  await expect(description).toHaveValue('Half a thought')

  await pressSignOut(page)
  await question(page).getByRole('button', { name: 'Discard changes' }).click()
  await expect(signInScreen(page)).toBeVisible()
})
