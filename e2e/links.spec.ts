import { expect, test } from './fixtures'

test('the status filter shows one status, and its counts follow the search', async ({ page, app }) => {
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'Customer 13' }).click()
  await expect(page.getByRole('status')).toHaveText('13 of 60 contacts')
  for (const status of await page.locator('tbody tr td:nth-child(6)').allTextContents()) expect(status).toBe('Customer')

  await app.search('contacts', 'willow vets')
  await expect(page.getByRole('button', { name: 'All 2' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Customer 1' })).toBeVisible()
  await app.expectNames(['Anika Shah'])
})

test('links left blank by a delete are shown, and filled in at the next edit', async ({ page, app }) => {
  await page.goto('/organizations')
  await app.button('Delete Harbor Foods').click()
  await expect(page.getByRole('alertdialog')).toContainText(
    /Its 3 contacts and \d deals will be kept, with no organization\./,
  )
  await app.button('Delete organization').click()
  await expect(app.row('Harbor Foods')).toHaveCount(0)

  await page.goto('/contacts?q=dana')
  await expect(app.row('Dana Reyes')).toContainText('No organization')
  await app.button('Delete Dana Reyes').click()
  await expect(page.getByRole('alertdialog')).toContainText('will be kept, with no contact.')
  await app.button('Delete contact').click()
  await expect(page.getByText('No contacts match')).toBeVisible()

  await page.goto('/deals?q=cold+storage')
  await expect(app.row('Cold storage monitoring')).toContainText('No organization')
  await expect(app.row('Cold storage monitoring')).toContainText('No contact')
  await app.button('Edit Cold storage monitoring').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Choose an organization, or type a new name.')).toBeVisible()
  await app.pick('Organization', 'Marlow', 'Marlow Legal')
  await app.pick('Main contact', 'Grace', 'Grace Okafor')
  await app.submit('Save changes')
  await expect(app.row('Cold storage monitoring')).toContainText('Marlow Legal')
})

test('names open pages that show their linked records', async ({ page, app }) => {
  await page.goto('/organizations?q=harbor')
  await page.getByRole('link', { name: 'Harbor Foods' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Harbor Foods')
  const contacts = page.getByRole('region', { name: 'Contacts' })
  await expect(contacts.getByRole('listitem')).toHaveCount(3)

  await contacts.getByRole('link', { name: 'Dana Reyes' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dana Reyes')
  await expect(page.getByRole('link', { name: 'Harbor Foods' })).toBeVisible()

  const deals = page.getByRole('region', { name: 'Deals' })
  await deals.getByRole('link', { name: 'Cold storage monitoring' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cold storage monitoring')
  await page.getByRole('link', { name: 'Dana Reyes' }).click()
  await expect(page).toHaveURL(/\/contacts\/1$/)

  await app.button('Delete').click()
  await app.button('Delete contact').click()
  await expect(page).toHaveURL(/\/contacts$/)
  await expect(page.getByRole('status')).toHaveText('59 contacts')
})

test("a late deal's page says so", async ({ page }) => {
  await page.goto('/deals?q=kitchen')
  await page.getByRole('link', { name: 'Kitchen refit, phase 2' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kitchen refit, phase 2')
  await expect(page.getByText('Late 12 days')).toBeVisible()
})

test("an organization's figures match its deals, including one added from its page", async ({ page, app }) => {
  const dollars = (text: string) => Number(text.replace(/[$,]/g, ''))
  await page.goto('/organizations/1')
  const deals = page.getByRole('region', { name: 'Deals' })
  await app.button('Add deal').click()
  await page.getByLabel('Name', { exact: true }).fill('Extra ovens')
  await app.pick('Main contact', 'Dana', 'Dana Reyes')
  await page.getByLabel('Value in US dollars').fill('1000')
  await page.getByLabel('Expected close date').fill('2027-03-01')
  await app.submit('Add deal')
  await expect(deals.getByRole('link', { name: 'Extra ovens' })).toBeVisible()

  let open = 0
  let won = 0
  for (const text of await deals.getByRole('listitem').allInnerTexts()) {
    const value = dollars(/\$[\d,]+/.exec(text)![0])
    if (text.includes('Won')) won += value
    else if (!text.includes('Lost')) open += value
  }
  const details = page.getByRole('region', { name: 'Details' })
  await expect(details).toContainText(`$${open.toLocaleString('en-US')}`)
  await expect(details).toContainText(`$${won.toLocaleString('en-US')}`)
  expect(open).toBe(66_000)
})

test('a deal and its contact can be given a new organization together after theirs is deleted', async ({
  page,
  app,
}) => {
  await page.goto('/organizations')
  await app.button('Delete Harbor Foods').click()
  await app.button('Delete organization').click()
  await page.goto('/deals?q=cold+storage')
  await app.button('Edit Cold storage monitoring').click()
  await app.pick('Organization', 'Harbor Two', 'Create "Harbor Two"')
  await expect(page.getByText('Dana Reyes has no organization, so they will join this one.')).toBeVisible()
  await app.submit('Save changes')
  await expect(app.row('Cold storage monitoring')).toContainText('Harbor Two')
  await page.goto('/contacts?q=dana')
  await expect(app.row('Dana Reyes')).toContainText('Harbor Two')
})
