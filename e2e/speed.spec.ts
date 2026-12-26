// R7: with 500 of each record and 5,000 activities, each screen is usable within
// 1 second, and searching or sorting responds within 200 ms.
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const SCREENS = [
  { name: 'Dashboard', path: '/', ready: 'svg[role=img] path' },
  { name: 'Organizations', path: '/organizations', ready: 'tbody tr:nth-child(50)' },
  { name: 'Contacts', path: '/contacts', ready: 'tbody tr:nth-child(50)' },
  { name: 'Deals', path: '/deals', ready: 'tbody tr:nth-child(50)' },
  { name: 'Pipeline', path: '/pipeline', ready: '[data-deal="500"]' },
  { name: 'An organization', path: '/organizations/1', ready: 'section[aria-label=Deals] li' },
  { name: 'A contact', path: '/contacts/1', ready: 'section[aria-label=Timeline] li' },
  { name: 'A deal', path: '/deals/1', ready: 'section[aria-label=Timeline] li' },
]

const middle = (times: number[]) => [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)]

/** The usual time of several, so one hiccup on the computer doesn't decide it. */
async function usual(what: string, limit: number, measure: () => Promise<number>, runs: number) {
  const times: number[] = []
  for (let i = 0; i < runs; i++) times.push(Math.round(await measure()))
  console.log(`${what}: ${middle(times)} ms (${times.join(', ')})`)
  expect.soft(middle(times), `${what}, in ms`).toBeLessThan(limit)
}

/** Does something in the page and times it until the result has been drawn. */
const timeInPage = (page: Page, action: { search?: string; click?: string }, done: string) =>
  page.evaluate(
    ([action, done]) =>
      new Promise<number>((resolve) => {
        const isDone = new Function(`return ${done}`) as () => boolean
        const start = performance.now()
        if (action.search !== undefined) {
          const box = document.querySelector<HTMLInputElement>('input[type=search]')!
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, action.search)
          box.dispatchEvent(new Event('input', { bubbles: true }))
        } else document.querySelector<HTMLElement>(action.click!)!.click()
        const look = () =>
          isDone() ? requestAnimationFrame(() => resolve(performance.now() - start)) : requestAnimationFrame(look)
        look()
      }),
    [action, done] as const,
  )

test('each screen is usable within 1 second', async ({ page, servers }) => {
  servers.fillWithLargeData()
  test.setTimeout(120_000)
  await page.goto('/')
  const counts = await page.evaluate(() =>
    Promise.all(
      ['organizations', 'contacts', 'deals'].map(async (kind) => (await (await fetch(`/api/${kind}`)).json()).length),
    ),
  )
  expect(counts).toEqual([500, 500, 500])
  for (const { name, path, ready } of SCREENS) {
    await page.goto(path)
    await page.locator(ready).first().waitFor()
    await usual(
      `${name}, opened`,
      1000,
      async () => {
        const start = Date.now()
        await page.goto(path, { waitUntil: 'commit' })
        await page.locator(ready).first().waitFor()
        return Date.now() - start
      },
      3,
    )
  }
  const sections = page.getByRole('navigation', { name: 'Sections' })
  for (const { name, ready } of SCREENS.slice(0, 5)) {
    await usual(
      `${name}, from another section`,
      1000,
      async () => {
        await sections.getByRole('link', { name: name === 'Contacts' ? 'Organizations' : 'Contacts' }).click()
        await page.waitForTimeout(300)
        const start = Date.now()
        await sections.getByRole('link', { name }).click()
        await page.locator(ready).first().waitFor()
        return Date.now() - start
      },
      3,
    )
  }
})

test('searching and sorting respond within 200 ms', async ({ page, servers }) => {
  servers.fillWithLargeData()
  test.setTimeout(90_000)
  for (const [kind, word] of [
    ['organizations', 'organization'],
    ['contacts', 'contact'],
    ['deals', 'deal'],
  ]) {
    await page.goto(`/${kind}`)
    await page.locator('tbody tr:nth-child(50)').waitFor()
    await usual(
      `${kind}, search`,
      200,
      async () => {
        const time = await timeInPage(
          page,
          { search: `large ${word} 49` },
          `document.querySelectorAll('tbody tr').length < 50`,
        )
        await timeInPage(page, { search: '' }, `document.querySelectorAll('tbody tr').length === 50`)
        return time
      },
      5,
    )
    await usual(
      `${kind}, search cleared`,
      200,
      async () => {
        await timeInPage(page, { search: `large ${word} 49` }, `document.querySelectorAll('tbody tr').length < 50`)
        return timeInPage(page, { search: '' }, `document.querySelectorAll('tbody tr').length === 50`)
      },
      5,
    )
    let direction = 'descending'
    await timeInPage(
      page,
      { click: 'th button' },
      `document.querySelector('th[aria-sort=ascending], th[aria-sort=descending]')`,
    )
    await page.waitForTimeout(200)
    direction =
      (await page.locator('th').first().getAttribute('aria-sort')) === 'ascending' ? 'descending' : 'ascending'
    await usual(
      `${kind}, sort`,
      200,
      async () => {
        const time = await timeInPage(
          page,
          { click: 'th button' },
          `document.querySelector('th').getAttribute('aria-sort') === '${direction}'`,
        )
        direction = direction === 'ascending' ? 'descending' : 'ascending'
        return time
      },
      5,
    )
  }
})
