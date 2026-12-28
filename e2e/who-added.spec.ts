// R51: every record and timeline entry shows who added it, and who last changed it.
import type { Page } from '@playwright/test'
import { App, expect, JORDAN, test } from './fixtures'

const record = (page: Page) => page.getByRole('main')
const entries = (page: Page) => page.getByRole('region', { name: 'Timeline' }).getByRole('listitem')

test('what a teammate adds shows their name to everyone', async ({ page, app, openAs }) => {
  const jordansPage = await openAs(JORDAN)
  const jordan = new App(jordansPage)
  await jordansPage.goto('/contacts')
  await jordan.button('Add contact').click()
  await jordansPage.getByLabel('Name', { exact: true }).fill('Aaron Aardvark')
  await jordan.pick('Organization', 'Harbor', 'Harbor Foods')
  await jordan.submit('Add contact')
  await jordan.row('Aaron Aardvark').getByRole('link', { name: 'Aaron Aardvark' }).click()
  await jordansPage.getByLabel('Description').fill('Talked about ovens')
  await jordan.button('Log call').click()
  await expect(entries(jordansPage)).toHaveCount(1)

  await page.goto(jordansPage.url())
  await expect(record(page)).toContainText('Added by Jordan Lee on Dec 25, 2026.')
  await expect(entries(page)).toContainText(['Today, 10:00 AM, added by Jordan Lee'])
  await expect(record(page)).not.toContainText('Last changed by')

  await app.button('Edit').click()
  await page.getByLabel('Job title').fill('Head chef')
  await app.submit('Save changes')
  await expect(record(page)).toContainText('Added by Jordan Lee on Dec 25, 2026. Last changed by Alex Rivera.')

  await page.goto('/')
  const latest = page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem').first()
  await expect(latest).toContainText('Talked about ovens')
  await expect(latest).toContainText('Jordan Lee')
})

test('sample records show "Sample data", then the teammate who changes them', async ({ page, openAs }) => {
  for (const address of ['/organizations/1', '/contacts/1', '/deals/1']) {
    await page.goto(address)
    await expect(record(page)).toContainText(/Added by Sample data on \w{3} \d+, \d{4}\./)
    await expect(record(page)).not.toContainText('Last changed by')
  }
  await expect(entries(page).first()).toContainText('added by Sample data')

  const jordansPage = await openAs(JORDAN)
  const jordan = new App(jordansPage)
  await jordansPage.goto('/deals/1')
  await jordan.button('Edit').click()
  await jordansPage.getByLabel('Stage').selectOption('Proposal')
  await jordan.submit('Save changes')

  await page.reload()
  await expect(record(page)).toContainText(/Added by Sample data on \w{3} \d+, \d{4}\. Last changed by Jordan Lee\./)
  await expect(entries(page).first()).toContainText('Moved from New to Proposal')
  await expect(entries(page).first()).toContainText('added by Jordan Lee')
})
