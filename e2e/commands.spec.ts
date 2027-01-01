import { expect, test } from './fixtures'

test('clear, start with your own data, then reset, all with the app open', async ({ page, app, servers }) => {
  await page.goto('/organizations')
  await expect(page.getByRole('status')).toHaveText('25 organizations')

  servers.command('clear')
  await page.reload()
  await expect(page.getByText('No organizations yet')).toBeVisible()
  for (const kind of ['contacts', 'deals', 'products']) {
    await page.goto(`/${kind}`)
    await expect(page.getByText(`No ${kind} yet`)).toBeVisible()
  }

  await page.goto('/organizations')
  await app.button('Add organization').first().click()
  await page.getByLabel('Name', { exact: true }).fill('My first customer')
  await app.submit('Add organization')
  await servers.restart()
  await page.reload()
  await expect(app.row('My first customer')).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('1 organization')

  servers.command('seed')
  await page.reload()
  await expect(app.row('Harbor Foods')).toContainText('Food and drink')
  await expect(app.row('My first customer')).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText('25 organizations')
  await page.goto('/products')
  await expect(page.getByRole('status')).toHaveText('10 of 12 products')
})

test('a clear leaves the company settings blank, and a seed brings the made-up company back (R63)', async ({
  page,
  app,
  servers,
}) => {
  servers.command('clear')
  await page.goto('/settings')
  await expect(page.getByText('Nobody has filled in these details yet.')).toBeVisible()
  const name = page.getByLabel('Company name')
  await expect(name).toHaveValue('')
  await app.button('Save changes').click()
  await expect(name).toHaveAccessibleDescription('This is required.')
  await name.fill('My own company')
  await app.button('Save changes').click()
  await expect(page.getByText('Settings saved.')).toBeVisible()
  await page.reload()
  await expect(name).toHaveValue('My own company')
  await expect(page.getByText(/^Last changed by Alex Rivera on /)).toBeVisible()

  servers.command('seed')
  await page.reload()
  await expect(name).toHaveValue('Larkfield Business Systems')
  await expect(page.getByText(/^Sample data, added on /)).toBeVisible()
})
