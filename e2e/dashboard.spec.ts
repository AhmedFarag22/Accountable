import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const panel = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const figure = (page: Page, name: string) =>
  panel(page, 'Key figures').locator('dl > div').filter({ hasText: name }).locator('dd')
const table = async (page: Page, name: string) =>
  page
    .getByRole('table', { name })
    .locator('tbody tr')
    .evaluateAll((rows) => rows.map((row) => [...row.children].map((cell) => cell.textContent)))
const dollars = (text: string) => Number(text.replace(/[$,]/g, ''))
const money = (value: number) => `$${Math.round(value).toLocaleString('en-US')}`

type Row = { stage: string; value: number; probability: number; close: Date }

/** Every deal, read from the Deals table's pages. */
async function dealsTable(page: Page): Promise<Row[]> {
  await page.goto('/deals')
  await expect(page.locator('tbody tr').first()).toBeVisible()
  const headings = await page.getByRole('columnheader').allInnerTexts()
  const at = (name: string) => headings.findIndex((text) => text.trim().startsWith(name))
  const [stage, value, probability, close] = ['Stage', 'Value', 'Prob', 'Close'].map(at)
  const rows: Row[] = []
  for (let number = 1; number <= 2; number++) {
    await page.goto(`/deals?page=${number}`)
    await expect(page.locator('tbody tr').first()).toBeVisible()
    for (const cells of await page
      .locator('tbody tr')
      .evaluateAll((all) => all.map((row) => [...row.children].map((cell) => (cell as HTMLElement).innerText))))
      rows.push({
        stage: cells[stage].trim(),
        value: dollars(cells[value]),
        probability: parseInt(cells[probability]),
        close: new Date(/\w{3} \d+, \d{4}/.exec(cells[close])![0]),
      })
  }
  return rows
}

test('every figure matches the Deals table', async ({ page }) => {
  const deals = await dealsTable(page)
  expect(deals).toHaveLength(70)
  const total = (rows: Row[]) => rows.reduce((sum, deal) => sum + deal.value, 0)
  const expected = (rows: Row[]) => rows.reduce((sum, deal) => sum + deal.value * deal.probability, 0) / 100
  const isOpen = (deal: Row) => !['Won', 'Lost'].includes(deal.stage)
  const won = deals.filter((deal) => deal.stage === 'Won')
  const wonIn = (month: number) =>
    won.filter((deal) => deal.close.getFullYear() === 2026 && deal.close.getMonth() === month)

  await page.goto('/')
  await expect(figure(page, 'Open pipeline')).toHaveText(money(total(deals.filter(isOpen))))
  await expect(figure(page, 'Expected revenue')).toHaveText(money(expected(deals.filter(isOpen))))
  await expect(figure(page, 'Revenue won this month')).toHaveText(money(total(wonIn(11))))
  await expect(figure(page, 'Deals won this month')).toHaveText(String(wonIn(11).length))

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  expect(await table(page, 'Revenue won each month')).toEqual(
    months.map((name, i) => [`${name} 2026`, money(total(wonIn(i)))]),
  )
  expect(await table(page, 'Deals won each month')).toEqual(
    months.map((name, i) => [`${name} 2026`, String(wonIn(i).length)]),
  )
  const stages = ['New', 'Qualified', 'Proposal', 'Negotiation'].map((name) => {
    const rows = deals.filter((deal) => deal.stage === name)
    return [name, money(total(rows)), money(expected(rows))]
  })
  expect(await table(page, 'Open pipeline by stage')).toEqual(stages)
  const lastYear = new Date(2025, 11, 25)
  const funnel = (await panel(page, 'Key figures').getByRole('img').getAttribute('aria-label'))!
  expect(funnel).toContain(`New ${money(total(deals.filter((deal) => isOpen(deal) || deal.close >= lastYear)))}`)
  expect(funnel).toContain(`Won ${money(total(won.filter((deal) => deal.close >= lastYear)))}`)

  await page.goto('/pipeline')
  await expect(page.locator('dl[aria-label="Open deals"] dd')).toHaveText([
    money(total(deals.filter(isOpen))),
    money(expected(deals.filter(isOpen))),
  ])
})

test('winning a deal and logging a follow-up change the dashboard', async ({ page, app }) => {
  await page.goto('/')
  const before = {
    open: dollars(await figure(page, 'Open pipeline').innerText()),
    won: dollars(await figure(page, 'Revenue won this month').innerText()),
    count: Number(await figure(page, 'Deals won this month').innerText()),
  }
  await panel(page, 'Deals needing attention').getByRole('link', { name: 'Kitchen refit, phase 2' }).click()
  await app.button('Edit').click()
  await page.getByRole('dialog').getByLabel('Stage').selectOption('Won')
  await app.submit('Save changes')
  await page.getByLabel('Description').fill('Plan the kick-off')
  await page.getByLabel('Follow-up date').fill('2026-12-26')
  await app.button('Log call').click()
  await expect(page.getByLabel('Description')).toHaveValue('')

  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(figure(page, 'Open pipeline')).toHaveText(money(before.open - 46_500))
  await expect(figure(page, 'Revenue won this month')).toHaveText(money(before.won + 46_500))
  await expect(figure(page, 'Deals won this month')).toHaveText(String(before.count + 1))
  await expect(panel(page, 'Deals needing attention')).not.toContainText('Kitchen refit, phase 2')
  await expect(panel(page, 'Follow-ups').getByRole('listitem').filter({ hasText: 'Plan the kick-off' })).toContainText(
    'Due tomorrow',
  )
  await expect(panel(page, 'Recent activity').getByRole('listitem').nth(0)).toContainText('Plan the kick-off')
  await expect(panel(page, 'Recent activity').getByRole('listitem').nth(1)).toContainText('Moved from Proposal to Won')
})

test('a follow-up stays until it is done, and Undo brings it back', async ({ page, app }) => {
  await page.goto('/')
  const followUps = panel(page, 'Follow-ups')
  await expect(followUps).toContainText('8 to do')
  const first = await followUps.getByRole('listitem').first().innerText()
  await followUps.getByRole('checkbox').first().click()
  await expect(followUps).toContainText('7 to do')
  await app.button('Undo').click()
  await expect(followUps).toContainText('8 to do')
  expect(await followUps.getByRole('listitem').first().innerText()).toBe(first)
  await followUps.getByRole('checkbox').first().click()
  await expect(followUps).toContainText('7 to do')
  await page.reload()
  await expect(followUps).toContainText('7 to do')
  await expect(followUps).not.toContainText('Call about the revised quote')
})

test('every deal, contact and activity listed opens its record', async ({ page }) => {
  await page.goto('/')
  await expect(panel(page, 'Recent activity').getByRole('listitem')).toHaveCount(10)
  for (const name of ['Deals needing attention', 'Follow-ups', 'Recent activity']) {
    const links = panel(page, name).getByRole('link')
    const targets = await links.evaluateAll((all) => all.map((link) => link.getAttribute('href')))
    expect(targets.length).toBe(await panel(page, name).getByRole('listitem').count())
    for (const target of new Set(targets)) expect(target).toMatch(/^\/(deals|contacts)\/\d+(#activity-\d+)?$/)
  }
  // Open one from each list, and check it's the right record.
  for (const name of ['Follow-ups', 'Recent activity']) {
    const link = panel(page, name).getByRole('link').last()
    const title = link.locator('[title]:not([role=img])').first()
    const text = (await title.innerText()).trim()
    await link.click()
    const entry = page.getByRole('region', { name: 'Timeline' }).locator('li[aria-current]')
    await expect(entry).toContainText(text)
    await expect(entry).toBeInViewport()
    await page.goBack()
    await expect(panel(page, name)).toBeVisible()
  }
})

test('what needs attention shows without scrolling, and long lists scroll inside their panel', async ({ page }) => {
  await page.goto('/')
  for (const [name, count, text] of [
    ['Deals needing attention', '7 deals', /Late \d+ days/],
    ['Follow-ups', '8 to do', /Overdue \d+ days/],
  ] as const) {
    const region = panel(page, name)
    await expect(region).toContainText(count)
    await expect(region.getByText(text).first()).toBeInViewport({ ratio: 1 })
    const box = (await region.boundingBox())!
    expect(box.y + box.height).toBeLessThanOrEqual(900)
    const list = region.getByRole('list')
    expect(await list.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true)
    await list.getByRole('listitem').last().scrollIntoViewIfNeeded()
    await expect(list.getByRole('listitem').last()).toBeInViewport()
    expect(await page.evaluate(() => scrollY)).toBe(0)
  }
})
