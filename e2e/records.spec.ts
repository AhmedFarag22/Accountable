import { expect, hold, test } from './fixtures'

test('organizations can be added, found, sorted, edited and deleted, and changes are kept', async ({
  page,
  app,
  servers,
}) => {
  await page.goto('/organizations')
  await app.button('Add organization').click()
  await page.getByLabel('Name', { exact: true }).fill('Zephyr Kites')
  await page.getByLabel('Website').fill('zephyrkites.example.com')
  await page.getByLabel('Industry').fill('Toys')
  await app.submit('Add organization')
  await expect(app.row('Zephyr Kites')).toContainText('Toys')
  await expect(page.getByRole('link', { name: 'zephyrkites.example.com' })).toHaveAttribute(
    'href',
    'https://zephyrkites.example.com',
  )

  await app.search('organizations', 'zEPhyr')
  await expect(page.getByRole('status')).toHaveText('1 of 26 organizations')
  await app.search('organizations', '')
  await expect(page).toHaveURL(/\/organizations$/)
  await app.button('Name').click()
  await expect(page).toHaveURL(/dir=desc/)
  await app.expectFirst('Zephyr Kites')

  await app.button('Edit Zephyr Kites').click()
  await page.getByLabel('Industry').fill('Games')
  await app.submit('Save changes')
  await page.reload()
  await expect(app.row('Zephyr Kites')).toContainText('Games')
  await servers.restart()
  await page.reload()
  await expect(app.row('Zephyr Kites')).toContainText('Games')

  await app.button('Delete Zephyr Kites').click()
  await expect(page.getByRole('alertdialog')).toContainText('It has no contacts or deals.')
  await app.button('Delete organization').click()
  await expect(app.row('Zephyr Kites')).toHaveCount(0)
  await servers.restart()
  await page.reload()
  await expect(page.getByRole('status')).toHaveText('25 organizations')
})

test('contacts can be added with a new organization, found, sorted, edited and deleted', async ({
  page,
  app,
  servers,
}) => {
  await page.goto('/contacts')
  await app.button('Add contact').click()
  await page.getByLabel('Name', { exact: true }).fill('Aaron Aardvark')
  await app.pick('Organization', 'Zephyr Kites', 'Create "Zephyr Kites"')
  await page.getByLabel('Email').fill('aaron@example.com')
  await app.submit('Add contact')
  await app.expectFirst('Aaron Aardvark')
  await expect(app.row('Aaron Aardvark')).toContainText('Lead')

  await app.button('Email').click()
  await app.expectFirst('Aaron Pike')
  await app.search('contacts', 'zephyr')
  await app.expectNames(['Aaron Aardvark'])

  await app.button('Edit Aaron Aardvark').click()
  await page.getByRole('dialog').getByLabel('Status').selectOption('Qualified')
  await app.submit('Save changes')
  await servers.restart()
  await page.reload()
  await expect(app.row('Aaron Aardvark')).toContainText('Qualified')
  await page.goto('/organizations?q=zephyr')
  await expect(app.row('Zephyr Kites')).toBeVisible()

  await page.goto('/contacts?q=aardvark')
  await app.button('Delete Aaron Aardvark').click()
  await app.button('Delete contact').click()
  await expect(page.getByText('No contacts match')).toBeVisible()
})

test('deals can be added, found, sorted, edited and deleted', async ({ page, app, servers }) => {
  await page.goto('/deals')
  await app.button('Add deal').click()
  await page.getByLabel('Name', { exact: true }).fill('Kite displays')
  await app.pick('Organization', 'Harbor', 'Harbor Foods')
  await app.pick('Main contact', 'Mina Kite', 'Create "Mina Kite"')
  await page.getByLabel('Value in US dollars').fill('1,999,999.50')
  await page.getByLabel('Expected close date').fill('2027-03-01')
  await app.submit('Add deal')

  await app.button('Value').click()
  await app.button('Value').click()
  await app.expectFirst('Kite displays')
  await expect(app.row('Kite displays')).toContainText('$1,999,999.50')
  await expect(app.row('Kite displays')).toContainText('10%')

  await app.button('Edit Kite displays').click()
  await page.getByLabel('Stage').selectOption('Won')
  await expect(page.getByLabel('Probability (%)')).toHaveValue('100')
  await expect(page.getByLabel('Closed on')).toHaveValue('2026-12-25')
  await app.submit('Save changes')
  await servers.restart()
  await page.reload()
  await expect(app.row('Kite displays')).toContainText('Won')
  await page.goto('/contacts?q=mina+kite')
  await expect(app.row('Mina Kite')).toContainText('Customer')

  await page.goto('/deals?q=kite')
  await app.button('Delete Kite displays').click()
  await expect(page.getByRole('alertdialog')).toContainText('Its 1 stage entry will be deleted too.')
  await app.button('Delete deal').click()
  await expect(page.getByText('No deals match')).toBeVisible()
})

test('canceling a form leaves nothing behind', async ({ page, app }) => {
  await page.goto('/deals')
  await app.button('Add deal').click()
  await page.getByLabel('Name', { exact: true }).fill('Never saved')
  await app.pick('Organization', 'Ghost Ltd', 'Create "Ghost Ltd"')
  await app.pick('Main contact', 'Nobody', 'Create "Nobody"')
  await app.button('Cancel').click()
  await app.button('Discard changes').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText('70 deals')
  await page.goto('/organizations?q=ghost')
  await expect(page.getByText('No organizations match')).toBeVisible()
  await page.goto('/contacts?q=nobody')
  await expect(page.getByText('No contacts match')).toBeVisible()
})

test('late deals are labeled in the table', async ({ page, app }) => {
  await page.goto('/deals?q=Kitchen+refit')
  await expect(app.row('Kitchen refit, phase 2')).toContainText('Late 12 days')
  await page.goto('/deals?q=Site+safety')
  await expect(app.row('Site safety training')).not.toContainText('Late')
})

test('Back returns to the same view of a table', async ({ page, app }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Contacts' }).click()
  await app.search('contacts', 'manager')
  await page.getByRole('button', { name: /^Lead/ }).click()
  await app.button('Organization').click()
  await expect(page).toHaveURL(/sort=organization/)
  const names = await app.names()
  await page.getByRole('link', { name: 'Deals' }).click()
  await expect(page).toHaveTitle('Deals | Accountable')
  await page.goBack()
  await expect(page.getByRole('searchbox', { name: 'Search contacts', exact: true })).toHaveValue('manager')
  await app.expectNames(names)
  await page.goBack()
  await expect(page).toHaveTitle('Dashboard | Accountable')
})

test('going back while a panel is saving says that the save goes on, and it does (R19)', async ({ page, app }) => {
  const duringSave = page.getByRole('alertdialog', { name: 'Leave before the save finishes?' })
  await page.goto('/contacts')
  await page.getByRole('link', { name: 'Organizations', exact: true }).click()
  await app.button('Add organization').click()
  await page.getByLabel('Name', { exact: true }).fill('Zephyr Kites')
  const releaseAdd = await hold(page, 'POST', 'organizations')
  await page.getByRole('dialog').getByRole('button', { name: 'Add organization' }).click()
  await page.goBack()
  await expect(duringSave).toBeVisible()
  await expect(app.button('Discard changes')).toHaveCount(0)
  await app.button('Leave').click()
  await expect(page).toHaveURL(/\/contacts$/)
  releaseAdd()
  await page.getByRole('link', { name: 'Organizations', exact: true }).click()
  await expect(app.row('Zephyr Kites')).toBeVisible()

  // This time the save works while the question is open, so the page that was asked for opens.
  await app.button('Edit Zephyr Kites').click()
  await page.getByLabel('Industry').fill('Toys')
  const releaseEdit = await hold(page, 'PATCH', 'organizations/*')
  await app.button('Save changes').click()
  await page.goBack()
  await expect(duringSave).toBeVisible()
  releaseEdit()
  await expect(page).toHaveURL(/\/contacts$/)
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await page.getByRole('link', { name: 'Organizations', exact: true }).click()
  await expect(app.row('Zephyr Kites')).toContainText('Toys')
})
