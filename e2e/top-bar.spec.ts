import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const SCROLLED = 700

const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY))
const searchBox = (page: Page) =>
  page.getByRole('combobox', { name: 'Search organizations, contacts, deals and products' })
const menuButton = (page: Page) => page.getByRole('button', { name: /^Your menu/ })

/** The name of what has the focus, if the top bar covers any of it. */
const hiddenBehindBar = (page: Page) =>
  page.evaluate(() => {
    const focused = document.activeElement!
    const isInPage = focused.closest('main') !== null
    const barEnds = document.querySelector('header')!.getBoundingClientRect().bottom
    const isHidden = isInPage && focused.getBoundingClientRect().top < barEnds
    return isHidden ? focused.textContent || focused.tagName : null
  })

async function openContactsScrolled(page: Page) {
  await page.goto('/contacts')
  await expect(page.getByRole('row').nth(40)).toBeVisible()
  await page.evaluate((y) => window.scrollTo(0, y), SCROLLED)
}

test('moving through the top bar by keyboard leaves a scrolled page where it is (R6)', async ({ page }) => {
  await openContactsScrolled(page)
  await page.getByRole('link', { name: 'Products' }).focus()
  for (const { key, reaches } of [
    { key: 'Tab', reaches: searchBox(page) },
    { key: 'Tab', reaches: menuButton(page) },
    { key: 'Shift+Tab', reaches: searchBox(page) },
  ]) {
    await page.keyboard.press(key)
    await expect(reaches).toBeFocused()
    expect(await scrollY(page), key).toBe(SCROLLED)
  }
  await page.keyboard.type('har')
  await expect(page.getByRole('option').first()).toBeVisible()
  expect(await scrollY(page), 'typing').toBe(SCROLLED)
  await page.keyboard.press('Escape')

  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Add contact' })).toBeFocused()
  expect(await hiddenBehindBar(page)).toBeNull()
})

test('the search box shows all of its words at 1280 pixels wide', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const { words, room } = await searchBox(page).evaluate(async (input: HTMLInputElement) => {
    await document.fonts.ready
    const { font, paddingLeft, paddingRight } = getComputedStyle(input)
    const copy = document.body.appendChild(document.createElement('span'))
    copy.style.cssText = `position: absolute; white-space: nowrap; font: ${font}`
    copy.textContent = input.placeholder
    return {
      words: copy.getBoundingClientRect().width,
      room: input.getBoundingClientRect().width - parseFloat(paddingLeft) - parseFloat(paddingRight),
    }
  })
  expect(words).toBeGreaterThan(200)
  expect(room).toBeGreaterThanOrEqual(words)
  await expect(menuButton(page)).toBeInViewport({ ratio: 1 })
})

test('tabbing back up a page never stops behind the top bar (R6)', async ({ page }) => {
  await openContactsScrolled(page)
  await page.getByRole('row').nth(30).getByRole('link').first().focus()
  const start = await scrollY(page)
  const hidden = []
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Shift+Tab')
    hidden.push(await hiddenBehindBar(page))
  }
  expect(hidden.filter(Boolean)).toEqual([])
  expect(await scrollY(page), 'the page moved up').toBeLessThan(start)
})
