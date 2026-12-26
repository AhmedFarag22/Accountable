import type { Page } from '@playwright/test'
import { type App, expect, test } from './fixtures'

const column = (page: Page, stage: string) => page.getByRole('region', { name: stage, exact: true })
const card = (page: Page, name: string) => page.locator('[data-deal]').filter({ hasText: name })
const cards = (page: Page, stage: string) =>
  column(page, stage)
    .locator('[data-deal]')
    .evaluateAll((all) => all.map((item) => item.firstElementChild!.textContent))
const figures = (page: Page, stage: string) => column(page, stage).locator('header').innerText()
const openTotals = (page: Page) => page.locator('dl[aria-label="Open deals"] dd').allInnerTexts()
const dollars = (text: string) => Number(text.replace(/[$,]/g, ''))

async function open(page: Page) {
  await page.goto('/pipeline')
  await expect(page.locator('[data-deal]').first()).toBeVisible()
}

/** The space held open where the card being dragged would land. */
const gapIn = (page: Page, stage: string) => expect(column(page, stage).locator('[data-gap]')).toBeVisible()

async function pickUp(page: Page) {
  await page.keyboard.press('Space')
  await expect(page.locator('[data-gap]')).toBeVisible()
}

/** Drags a card by mouse onto another card, or into a column's empty space. */
async function drag(page: Page, name: string, to: { stage: string; card?: string }) {
  const from = (await card(page, name).boundingBox())!
  const target = to.card ? card(page, to.card) : column(page, to.stage).locator('header + div')
  const end = (await target.boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + 15)
  await page.mouse.down()
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + 25, { steps: 3 })
  await page.mouse.move(end.x + end.width / 2, end.y + (to.card ? end.height / 2 : Math.min(end.height / 2, 200)), {
    steps: 12,
  })
  await gapIn(page, to.stage)
  await page.mouse.up()
}

const saved = (page: Page) => page.waitForResponse((reply) => reply.url().endsWith('/move') && reply.ok())

async function emptyColumn(page: Page, app: App, stage: string) {
  for (const name of await cards(page, stage)) {
    await card(page, name!).click()
    await app.button('Delete').click()
    await app.button('Delete deal').click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await open(page)
  }
}

test('a card shows its deal, and clicking it opens the deal', async ({ page }) => {
  await open(page)
  const text = await card(page, 'Cold storage monitoring').innerText()
  for (const part of ['Harbor Foods', '$18,500', '10%', 'Feb 12']) expect(text).toContain(part)
  await card(page, 'Cold storage monitoring').click()
  await expect(page).toHaveURL(/\/deals\/\d+$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cold storage monitoring')
  await page.goBack()
  await card(page, 'Cold storage monitoring').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cold storage monitoring')
})

test('a card can be dragged to another column and within one, and stays there', async ({ page, servers }) => {
  await open(page)
  const [first, second, third] = (await cards(page, 'New')) as string[]
  const target = (await cards(page, 'Qualified'))[1]!
  let reply = saved(page)
  await drag(page, first, { stage: 'Qualified', card: target })
  // It lands at once. If it slid into place, picking it up again straight away could miss it.
  const moving = await card(page, first).evaluate((element) =>
    element.getAnimations().map((animation) => (animation as CSSTransition).transitionProperty),
  )
  expect(moving).not.toContain('translate')
  await reply
  const qualified = await cards(page, 'Qualified')
  expect(qualified).toContain(first)
  expect(await cards(page, 'New')).not.toContain(first)
  await expect(page).toHaveURL(/\/pipeline$/)

  reply = saved(page)
  await drag(page, second, { stage: 'New', card: third })
  await reply
  await expect.poll(async () => (await cards(page, 'New')).slice(0, 2)).toEqual([third, second])

  await servers.restart()
  await page.reload()
  await expect.poll(() => cards(page, 'Qualified')).toEqual(qualified)
  expect((await cards(page, 'New')).slice(0, 2)).toEqual([third, second])
})

test('a card can be moved to an empty column by mouse and by keyboard', async ({ page, app }) => {
  test.setTimeout(60_000)
  await open(page)
  await emptyColumn(page, app, 'Negotiation')
  const [mouse] = (await cards(page, 'New')) as string[]
  let reply = saved(page)
  await drag(page, mouse, { stage: 'Negotiation' })
  await reply
  expect(await cards(page, 'Negotiation')).toEqual([mouse])
  reply = saved(page)
  await drag(page, mouse, { stage: 'New' })
  await reply
  expect(await cards(page, 'Negotiation')).toEqual([])

  // From the bottom of a column, where the nearest card is past the empty one.
  const keyboard = (await cards(page, 'Proposal')).at(-1)!
  await card(page, keyboard).focus()
  await pickUp(page)
  reply = saved(page)
  await page.keyboard.press('ArrowRight')
  await gapIn(page, 'Negotiation')
  await page.keyboard.press('Space')
  await reply
  await page.reload()
  await expect.poll(() => cards(page, 'Negotiation')).toEqual([keyboard])
})

test('the keyboard moves a card, keeps its place and can cancel', async ({ page }) => {
  await open(page)
  const press = (key: string) => page.keyboard.press(key)
  const before = (await cards(page, 'New')) as string[]
  await card(page, before[0]).focus()
  await pickUp(page)
  await press('ArrowDown')
  const down = saved(page)
  await press('Space')
  await down
  expect((await cards(page, 'New')).slice(0, 2)).toEqual([before[1], before[0]])
  await expect(card(page, before[0])).toBeFocused()

  await pickUp(page)
  await press('ArrowRight')
  await gapIn(page, 'Qualified')
  await press('Escape')
  await expect(page.locator('[data-gap]')).toHaveCount(0)
  expect(await cards(page, 'Qualified')).not.toContain(before[0])
  expect((await cards(page, 'New')).slice(0, 2)).toEqual([before[1], before[0]])
  await expect(card(page, before[0])).toBeFocused()

  await pickUp(page)
  await press('ArrowRight')
  const right = saved(page)
  await press('Space')
  await right
  await expect(card(page, before[0])).toBeFocused()
  await page.reload()
  await expect.poll(() => cards(page, 'Qualified')).toContain(before[0])
  expect(await cards(page, 'New')).not.toContain(before[0])
})

test('a quick drag on a busy computer lands where the pointer lets go', async ({ page }) => {
  await open(page)
  const browser = await page.context().newCDPSession(page)
  await browser.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const [first, second] = (await cards(page, 'New')) as string[]
  for (const [name, stage] of [
    [first, 'Lost'],
    [second, 'Proposal'],
    [first, 'Qualified'],
  ]) {
    const from = (await card(page, name).boundingBox())!
    const to = (await column(page, stage).boundingBox())!
    const reply = saved(page)
    await page.mouse.move(from.x + 50, from.y + 15)
    await page.mouse.down()
    await page.mouse.move(from.x + 60, from.y + 25, { steps: 2 })
    await page.mouse.move(to.x + 80, to.y + 250, { steps: 4 })
    await page.mouse.up()
    expect((await reply).request().postDataJSON().stage).toBe(stage)
    await expect.poll(() => cards(page, stage)).toContain(name)
  }
})

test('dropping a card outside the board, or pressing Escape, puts it back', async ({ page }) => {
  await open(page)
  page.on('request', (request) => expect(request.url()).not.toContain('/move'))
  const before = (await cards(page, 'New')) as string[]
  for (const cancel of [() => page.mouse.move(50, 700, { steps: 4 }), () => page.keyboard.press('Escape')]) {
    const from = (await card(page, before[0]).boundingBox())!
    await page.mouse.move(from.x + 50, from.y + 15)
    await page.mouse.down()
    await page.mouse.move(700, 500, { steps: 5 })
    await gapIn(page, 'Proposal')
    await cancel()
    await page.mouse.up()
    await expect(page.locator('[data-gap]')).toHaveCount(0)
    expect(await cards(page, 'New')).toEqual(before)
    await expect(page).toHaveURL(/\/pipeline$/)
  }
})

test('the figures match the cards, and change before the save finishes', async ({ page }) => {
  await open(page)
  const check = async () => {
    let total = 0
    for (const stage of ['New', 'Qualified', 'Proposal', 'Negotiation']) {
      const values = await column(page, stage).locator('[data-deal]').allInnerTexts()
      const sum = values.reduce((all, text) => all + dollars(/\$[\d,.]+/.exec(text)![0]), 0)
      expect(await figures(page, stage)).toContain(`$${sum.toLocaleString('en-US')}`)
      total += sum
    }
    expect(dollars((await openTotals(page))[0])).toBe(total)
  }
  await check()

  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/move', async (route) => {
    await held
    await route.continue()
  })
  const before = [await figures(page, 'New'), await figures(page, 'Won'), ...(await openTotals(page))]
  const [first, second] = (await cards(page, 'New')) as string[]
  await drag(page, first, { stage: 'Won' })
  await expect.poll(() => figures(page, 'Won')).not.toBe(before[1])
  expect(await figures(page, 'New')).not.toBe(before[0])
  expect((await openTotals(page))[0]).not.toBe(before[2])
  expect((await openTotals(page))[1]).not.toBe(before[3])
  await expect(card(page, first)).toContainText('100%')
  await check()

  // A second move while the first is still being saved.
  await drag(page, second, { stage: 'Lost' })
  await expect(card(page, second)).toContainText('0%')
  const after = [await figures(page, 'New'), await figures(page, 'Won'), await figures(page, 'Lost')]
  const both = page.waitForResponse(
    (reply) => reply.url().endsWith(`/move`) && reply.request().postDataJSON().stage === 'Lost',
  )
  release()
  await both
  await page.unroute('**/move')
  await page.reload()
  await expect(card(page, first)).toContainText('100%')
  expect([await figures(page, 'New'), await figures(page, 'Won'), await figures(page, 'Lost')]).toEqual(after)
})

test.describe('when a save fails', () => {
  test.use({ expectedErrors: [/500/] })

  test('the card and figures go back, and a message says so', async ({ page }) => {
    await open(page)
    const look = async () => [
      await cards(page, 'New'),
      await cards(page, 'Won'),
      await figures(page, 'New'),
      await figures(page, 'Won'),
      await openTotals(page),
    ]
    const before = await look()
    await page.route('**/move', (route) =>
      route.fulfill({ status: 500, json: { message: 'Something went wrong and nothing was saved.', fields: {} } }),
    )
    const [first] = (await cards(page, 'New')) as string[]
    await drag(page, first, { stage: 'Won' })
    await expect(page.getByRole('alert')).toHaveText(
      `${first} wasn't moved. Something went wrong and nothing was saved.`,
    )
    await expect.poll(look).toEqual(before)
  })
})

test('adding in a column starts at its stage and goes to the top', async ({ page, app }) => {
  await open(page)
  await app.button('Add deal in Proposal').click()
  await expect(page.getByLabel('Stage')).toHaveValue('Proposal')
  await expect(page.getByLabel('Probability (%)')).toHaveValue('50')
  await page.getByLabel('Name', { exact: true }).fill('Brand new deal')
  await app.pick('Organization', 'Harbor', 'Harbor Foods')
  await app.pick('Main contact', 'Dana', 'Dana Reyes')
  await page.getByLabel('Value in US dollars').fill('1234.56')
  await page.getByLabel('Expected close date').fill('2026-12-24')
  await app.submit('Add deal')
  expect((await cards(page, 'Proposal'))[0]).toBe('Brand new deal')
  await expect(card(page, 'Brand new deal')).toContainText('$1,234.56')
  await expect(card(page, 'Brand new deal')).toContainText('Late 1 day')
  await expect(card(page, 'Kitchen refit, phase 2')).toContainText('Late 12 days')
})

test('a card with no organization can still be moved', async ({ page, app }) => {
  await page.goto('/organizations?q=harbor')
  await app.button('Delete Harbor Foods').click()
  await app.button('Delete organization').click()
  await expect(app.row('Harbor Foods')).toHaveCount(0)
  await open(page)
  await expect(card(page, 'Cold storage monitoring')).toContainText('No organization')
  const reply = saved(page)
  await drag(page, 'Cold storage monitoring', { stage: 'Won' })
  await reply
  await page.reload()
  await expect.poll(() => cards(page, 'Won')).toContain('Cold storage monitoring')
})
