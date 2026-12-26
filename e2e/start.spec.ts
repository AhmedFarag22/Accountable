import { expect, test } from './fixtures'

/** Something from the sample data that each section shows. */
const SECTIONS = {
  Organizations: 'Harbor Foods',
  Contacts: 'Aaron Pike',
  Deals: 'Support contract',
  Pipeline: 'Cold storage monitoring',
  Dashboard: 'Kitchen refit, phase 2',
}

test('/ opens the dashboard, and the sidebar reaches every section with its sample data', async ({ page }) => {
  await page.goto('/')
  const sections = page.getByRole('navigation', { name: 'Sections' })
  await expect(page).toHaveTitle('Dashboard | Accountable')
  await expect(sections.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
  for (const [name, sample] of Object.entries(SECTIONS)) {
    await sections.getByRole('link', { name }).click()
    await expect(page).toHaveTitle(`${name} | Accountable`)
    await expect(sections.getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('main').getByRole('link', { name: sample }).first()).toBeVisible()
  }
})
