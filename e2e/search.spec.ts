import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const box = (page: Page) => page.getByRole('combobox', { name: 'Search organizations, contacts, deals and products' })
const result = (page: Page, name: string) => page.getByRole('option', { name, exact: true })

async function tabToBox(page: Page) {
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab')
    if (await box(page).evaluate((element) => element === document.activeElement)) return
  }
  throw new Error('The Tab key never reached the search box.')
}

test('finds and opens each kind of record, using only the keyboard', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await tabToBox(page)
  for (const { typed, name, address } of [
    { typed: 'BOR FOO', name: 'Harbor Foods', address: /\/organizations\/1$/ },
    { typed: 'aNa rEy', name: 'Dana Reyes', address: /\/contacts\/1$/ },
    { typed: 'storage MON', name: 'Cold storage monitoring', address: /\/deals\/\d+$/ },
    { typed: 'DARD supp', name: 'Standard support plan', address: /\/products\/\d+$/ },
  ]) {
    await page.keyboard.type(typed)
    await expect(result(page, name)).toHaveAttribute('data-focused', 'true')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(address)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
    await expect(box(page)).toHaveValue('')
    await expect(page.getByRole('option')).toHaveCount(0)
  }
})

test('an archived product is not found', async ({ page }) => {
  await page.goto('/')
  await box(page).fill('printed user guide')
  await expect(page.getByText('No matches for "printed user guide".')).toBeVisible()
})

test('a screen reader hears how many results there are, and never that there are none while it waits', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.evaluate(() => {
    const heard = document.body.appendChild(document.createElement('pre'))
    heard.id = 'heard'
    new MutationObserver((changes) => {
      for (const { target, addedNodes } of changes)
        if (target instanceof Element && target.closest('[aria-live]'))
          for (const added of addedNodes) heard.append(`${added.textContent}\n`)
    }).observe(document.body, { childList: true, subtree: true })
  })
  const heard = page.locator('#heard')
  await box(page).pressSequentially('har', { delay: 150 })
  await expect(page.getByRole('option')).toHaveCount(3)
  await expect(heard).toHaveText(/3 options available\.\s*$/)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Harbor Foods')
  await expect(heard).not.toHaveText(/\b0 options/)

  await box(page).fill('nothing like this')
  await expect(heard).toHaveText(/\b0 options available\.\s*$/)
})

for (const { place, down } of [
  { place: 'at the top of a page', down: 0 },
  { place: 'further down a page', down: 700 },
])
  test(`${place}, the arrows reach every result without moving the page, and Escape closes the list`, async ({
    page,
  }) => {
    await page.goto('/contacts')
    await expect(page.getByRole('row').nth(50)).toBeVisible()
    await page.evaluate((down) => window.scrollTo(0, down), down)
    await box(page).focus()
    await page.keyboard.type('a')
    const results = page.getByRole('option')
    await expect(results).toHaveCount(20)
    await expect(page.getByText(/^\d+ more\. Keep typing to narrow it down\.$/)).toHaveCount(4)
    await expect(results.first()).toHaveAttribute('data-focused', 'true')
    for (let i = 1; i < 20; i++) {
      await page.keyboard.press('ArrowDown')
      await expect(results.nth(i)).toHaveAttribute('data-focused', 'true')
      await expect(results.nth(i)).toBeInViewport({ ratio: 1 })
    }
    expect(await page.evaluate(() => window.scrollY)).toBe(down)

    await page.keyboard.press('Escape')
    await expect(results).toHaveCount(0)
    await expect(box(page)).toHaveValue('a')
    await expect(page).toHaveURL(/\/contacts$/)
  })

test('a name typed and entered at once opens its page, however slow the answer', async ({ page }) => {
  await page.route('**/api/search?*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400))
    await route.continue()
  })
  await page.goto('/pipeline')
  await box(page).focus()
  await page.keyboard.type('marlow legal')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Searching...')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Marlow Legal')
})

test('opening a result asks first when something typed is not saved (R19)', async ({ page, app }) => {
  await page.goto('/contacts/1')
  await page.getByLabel('Description').fill('Half a thought')
  await box(page).fill('marlow legal')
  await result(page, 'Marlow Legal').click()
  await expect(page.getByRole('alertdialog', { name: 'Leave without saving?' })).toBeVisible()
  await app.button('Keep editing').press('Enter')
  await expect(box(page)).toBeFocused()
  await expect(page).toHaveURL(/\/contacts\/1$/)
  await expect(page.getByLabel('Description')).toHaveValue('Half a thought')

  await box(page).fill('marlow legal')
  await result(page, 'Marlow Legal').click()
  await app.button('Discard changes').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Marlow Legal')
})

for (const { how, options } of [
  { how: 'Ctrl and a click', options: { modifiers: ['ControlOrMeta' as const] } },
  { how: 'a middle click', options: { button: 'middle' as const } },
])
  test(`${how} opens a result in a new tab, and leaves this page alone`, async ({ page, context }) => {
    await page.goto('/pipeline')
    await box(page).fill('marlow legal')
    const newTab = context.waitForEvent('page')
    await result(page, 'Marlow Legal').click(options)
    await expect((await newTab).getByRole('heading', { level: 1 })).toHaveText('Marlow Legal')
    await expect(page).toHaveURL(/\/pipeline$/)
    expect(context.pages()).toHaveLength(2)
  })
