import { readdirSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from './fixtures'

test('clear, start with your own data, restore the copy, then reset, all with the app open', async ({
  page,
  app,
  servers,
}) => {
  await page.goto('/organizations')
  await app.button('Edit Harbor Foods').click()
  await page.getByLabel('Industry').fill('My own change')
  await app.submit('Save changes')

  const cleared = servers.command('clear')
  const [copy] = /accountable-[\d-]+\.db/.exec(cleared)!
  expect(readdirSync(path.join(servers.dataDir, 'backups'))).toContain(copy)
  await page.reload()
  await expect(page.getByText('No organizations yet')).toBeVisible()
  for (const kind of ['contacts', 'deals']) {
    await page.goto(`/${kind}`)
    await expect(page.getByText(`No ${kind} yet`)).toBeVisible()
  }

  await page.goto('/organizations')
  await app.button('Add organization').first().click()
  await page.getByLabel('Name', { exact: true }).fill('My first customer')
  await app.submit('Add organization')
  await servers.restart()
  await page.reload()
  await expect(page.getByRole('status')).toHaveText('1 organization')

  expect(servers.command('restore')).toContain(copy)
  servers.command('restore', copy)
  await page.reload()
  await expect(app.row('Harbor Foods')).toContainText('My own change')
  await expect(page.getByRole('status')).toHaveText('25 organizations')

  servers.command('seed')
  await page.reload()
  await expect(app.row('Harbor Foods')).toContainText('Food and drink')
})
