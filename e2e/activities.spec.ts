import { expect, test } from './fixtures'

for (const { path, on } of [
  { path: '/contacts/1', on: 'a contact' },
  { path: '/deals/1', on: 'a deal' },
]) {
  test(`an activity can be logged, edited and deleted on ${on}`, async ({ page, app }) => {
    await page.goto(path)
    const entries = page.getByRole('region', { name: 'Timeline' }).getByRole('listitem')
    await expect(entries.first()).toBeVisible()
    const before = await entries.count()

    await page.getByLabel('Description').fill('Talked about ovens')
    await page.getByLabel('Follow-up date').fill('2026-12-28')
    await app.button('Log call').click()
    await expect(entries.first()).toContainText('Talked about ovens')
    await expect(entries.first()).toContainText('Today, 10:00 AM')
    await expect(entries.first()).toContainText('Follow-up: Due Dec 28')
    await expect(page.getByLabel('Description')).toHaveValue('')

    await app.button('Edit call: Talked about ovens').click()
    const panel = page.getByRole('dialog')
    await panel.getByText('Email', { exact: true }).click()
    await panel.getByLabel('Description').fill('Wrote about ovens')
    await app.submit('Save changes')
    await entries.first().getByRole('checkbox').click()
    await expect(entries.first()).toContainText('Follow-up done')
    await page.reload()
    await expect(entries.first()).toContainText('Wrote about ovens')
    await expect(entries.first().getByRole('checkbox')).toBeChecked()

    await app.button('Delete email: Wrote about ovens').click()
    await app.button('Delete email').click()
    await expect(entries).toHaveCount(before)
  })
}

test("a stage change appears in the deal's timeline and its contact's", async ({ page, app }) => {
  await page.goto('/deals/1')
  await app.button('Edit').click()
  await page.getByLabel('Stage').selectOption('Proposal')
  await app.submit('Save changes')
  const first = page.getByRole('region', { name: 'Timeline' }).getByRole('listitem').first()
  await expect(first).toContainText('Moved from New to Proposal')
  await expect(first.getByRole('button')).toHaveCount(0)
  await page.getByRole('link', { name: 'Dana Reyes' }).click()
  await expect(first).toContainText('Moved from New to Proposal')
  await expect(first).toContainText('Cold storage monitoring')
})
