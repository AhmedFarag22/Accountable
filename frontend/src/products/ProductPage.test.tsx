import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { routes } from '../routes'
import { makeProduct, mockApi, renderRoutes, setupUser } from '../testing'

test('shows the description, the price with its cents and who added it', async () => {
  mockApi({
    'GET /products': [makeProduct({ id: 1, description: 'One person\nfor one year.', unit_price_cents: 4_950 })],
  })
  renderRoutes(routes, '/products/1')
  expect(await screen.findByRole('heading', { level: 1, name: 'Crew app license' })).toBeVisible()
  const details = screen.getByRole('region', { name: 'Details' })
  expect(within(details).getByText('$49.50')).toBeVisible()
  expect(within(details).getByText(/One person\s+for one year\./)).toBeVisible()
  expect(within(details).getByText('Added by Jane Smith on Jan 1, 2026.')).toBeVisible()
  expect(screen.queryByText('Archived')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
})

test('Archive becomes Restore and the label appears, then the other way round (R58)', async () => {
  let product = makeProduct({ id: 1 })
  const set = (archived: boolean) => () => (product = { ...product, archived, updated_by_name: 'Alex Rivera' })
  mockApi({
    'GET /products': () => [product],
    'POST /products/1/archive': set(true),
    'POST /products/1/restore': set(false),
  })
  const user = setupUser()
  renderRoutes(routes, '/products/1')
  await user.click(await screen.findByRole('button', { name: 'Archive' }))
  const restore = await screen.findByRole('button', { name: 'Restore' })
  expect(restore).toHaveFocus()
  expect(screen.queryByRole('button', { name: 'Archive' })).toBeNull()
  expect(screen.getByText('Archived')).toBeVisible()
  expect(screen.getByText(/Last changed by Alex Rivera\./)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Undo' })).toBeVisible()

  await user.click(restore)
  expect(await screen.findByRole('button', { name: 'Archive' })).toBeVisible()
  expect(screen.queryByText('Archived')).toBeNull()
})
