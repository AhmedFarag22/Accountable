import type { Page } from '@playwright/test'
import { expect, JORDAN, test } from './fixtures'

const PAGES = [
  '/',
  '/organizations',
  '/contacts',
  '/deals',
  '/pipeline',
  '/organizations/1',
  '/contacts/1',
  '/deals/1',
  '/settings',
  '/no-such-page',
]

const MADE_UP_SUPABASE = {
  DATABASE_URL: 'postgresql://127.0.0.1:1/made-up',
  SUPABASE_URL: 'https://made-up.invalid',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example',
}

const teammate = (page: Page, name: string) => page.getByRole('button', { name })
const sections = (page: Page) => page.getByRole('navigation', { name: 'Sections' })

async function expectOnlySignIn(page: Page) {
  for (const name of ['Alex Rivera', 'Jordan Lee', 'Sam Patel']) await expect(teammate(page, name)).toBeVisible()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await expect(page.getByRole('link')).toHaveCount(0)
}

/** The backend refuses the page's next request, as it does once a session has run out. */
const endSession = (page: Page) =>
  page.evaluate(() => localStorage.setItem('accountable-practice-token', 'no longer good'))

test.describe('signed out', () => {
  test.use({ teammate: null })

  test('every page shows only the sign-in screen (R44)', async ({ page }) => {
    for (const address of PAGES) {
      await page.goto(address)
      await expectOnlySignIn(page)
    }
  })

  test('choosing a teammate opens the page that was asked for, and they stay signed in (R44, R46)', async ({
    page,
    servers,
    openWith,
  }) => {
    const harborFoods = page.getByRole('heading', { level: 1, name: 'Harbor Foods' })
    await page.goto('/organizations/1')
    const me = page.waitForResponse((reply) => reply.url().endsWith('/api/me') && reply.ok())
    await teammate(page, 'Jordan Lee').click()
    expect(await (await me).json()).toMatchObject({ name: 'Jordan Lee', email: JORDAN })
    await expect(harborFoods).toBeVisible()
    await expect(page).toHaveURL(/\/organizations\/1$/)

    await page.reload()
    await expect(harborFoods).toBeVisible()
    await servers.restart()
    await page.reload()
    await expect(harborFoods).toBeVisible()

    const newTab = await page.context().newPage()
    await newTab.goto('/deals')
    await expect(sections(newTab)).toBeVisible()

    // Only what the browser saves to disk is left after it restarts.
    const reopened = await openWith(await page.context().storageState())
    await reopened.goto('/deals')
    await expect(sections(reopened)).toBeVisible()
  })

  test('practice ignores the Supabase settings (R52)', async ({ page, app, servers }) => {
    await servers.restart(MADE_UP_SUPABASE)
    try {
      await page.goto('/organizations')
      await expectOnlySignIn(page)
      await teammate(page, 'Alex Rivera').click()
      await expect(app.row('Harbor Foods')).toBeVisible()
    } finally {
      await servers.restart()
    }
  })
})

test('a session that ends while a form is open asks again and keeps the text (R46)', async ({
  page,
  app,
  expectedErrors,
}) => {
  expectedErrors.push(/401/)
  await page.goto('/organizations')
  await app.button('Add organization').first().click()
  const name = page.getByLabel('Name', { exact: true })
  await name.fill('Half a thought')
  await endSession(page)
  await page.getByRole('dialog').getByRole('button', { name: 'Add organization', exact: true }).click()

  const signInAgain = page.getByRole('dialog', { name: 'Sign in again' })
  await expect(signInAgain).toBeVisible()
  await page.keyboard.press('Escape')
  await signInAgain.getByRole('button', { name: 'Alex Rivera' }).click()
  await expect(signInAgain).toHaveCount(0)
  await expect(page.getByRole('dialog', { name: 'Add organization' })).toBeVisible()
  await expect(name).toHaveValue('Half a thought')
  await app.submit('Add organization')
  await expect(app.row('Half a thought')).toBeVisible()
})

test('teammates signed in at the same time share the records', async ({ page, app, openAs }) => {
  await page.goto('/organizations')
  await expect(app.row('Harbor Foods')).toBeVisible()
  const jordansPage = await openAs(JORDAN)
  await jordansPage.goto('/organizations')
  await app.button('Add organization').first().click()
  await page.getByLabel('Name', { exact: true }).fill('Added by Alex')
  await app.submit('Add organization')
  await jordansPage.reload()
  await expect(jordansPage.getByRole('link', { name: 'Added by Alex' })).toBeVisible()
})
