import { expect, hold, test } from './fixtures'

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

// Chrome reports a half-typed date as blank, which only a real browser shows.
test('a half-typed date or time is refused, and nothing is lost', async ({ page, app }) => {
  await page.goto('/contacts/1')
  const entries = page.getByRole('region', { name: 'Timeline' }).getByRole('listitem')
  await expect(entries.first()).toBeVisible()
  const before = await entries.count()
  const refusal = page.getByText('Enter a full, valid date.')

  await page.getByLabel('Description').fill('Asked for a call back')
  const followUp = page.getByLabel('Follow-up date')
  await followUp.focus()
  await page.keyboard.type('0105')
  await app.button('Log call').click()
  await expect(refusal).toBeVisible()
  await expect(entries).toHaveCount(before)
  await followUp.fill('2027-01-05')
  await app.button('Log call').click()
  await expect(entries.first()).toContainText('Follow-up: Due Jan 5')

  await app.button('Edit call: Asked for a call back').click()
  const when = page.getByRole('dialog').getByLabel('When it happened')
  await when.focus()
  await page.keyboard.press('Delete')
  expect(await when.inputValue()).toBe('')
  await app.button('Save changes').click()
  await expect(refusal).toBeVisible()
  await when.fill('2026-11-01T09:30')
  await app.submit('Save changes')
  await expect(page.getByRole('region', { name: 'Timeline' })).toContainText('Nov 1, 9:30 AM')
})

test('leaving with only a half-typed date asks first', async ({ page, app }) => {
  await page.goto('/contacts/1')
  const question = page.getByRole('alertdialog', { name: 'Leave without saving?' })
  await page.getByLabel('Follow-up date').focus()
  await page.keyboard.type('0105')
  await page.getByRole('link', { name: 'Deals', exact: true }).click()
  await app.button('Keep editing').click()

  // Closing another form asks only about that form.
  await app.button('Edit').click()
  await app.button('Cancel').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(question).toHaveCount(0)

  // Deleting the contact takes what was typed with it.
  await app.button('Delete').click()
  await app.button('Delete contact').click()
  await expect(page).toHaveURL(/\/contacts$/)
  await expect(question).toHaveCount(0)
})

test('leaving while an activity is saving says that the save goes on, and it does (R19)', async ({ page, app }) => {
  await page.goto('/contacts/1')
  const release = await hold(page, 'POST', 'activities')
  await page.getByLabel('Description').fill('Talked about ovens')
  await app.button('Log call').click()
  await page.getByRole('link', { name: 'Deals', exact: true }).click()
  await expect(page.getByRole('alertdialog', { name: 'Leave before the save finishes?' })).toBeVisible()
  await expect(app.button('Discard changes')).toHaveCount(0)
  await app.button('Leave').click()
  await expect(page).toHaveURL(/\/deals$/)
  const saved = page.waitForResponse((response) => response.request().method() === 'POST')
  release()
  expect((await saved).ok()).toBe(true)
  await page.goto('/contacts/1')
  await expect(page.getByRole('region', { name: 'Timeline' }).getByRole('listitem').first()).toContainText(
    'Talked about ovens',
  )
})
