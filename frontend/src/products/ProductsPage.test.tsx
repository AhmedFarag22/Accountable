import { screen, waitFor, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { Product } from '../api/types'
import { routes } from '../routes'
import { makeProduct, mockApi, Refused, renderRoutes, setupUser } from '../testing'

const CREW = makeProduct({ id: 1, description: 'One person for one year.', unit_price_cents: 12_400 })
const SCANNER = makeProduct({ id: 2, name: 'Warehouse scanner', description: null, unit_price_cents: 32_000 })
const GUIDE = makeProduct({ id: 3, name: 'Printed user guide', unit_price_cents: 1_875, archived: true })
const CALL = makeProduct({ id: 4, name: 'Onboarding call', unit_price_cents: 0 })

/** Shows the page over a made-up backend that archives and restores. */
function show({ path = '/products', products = [CREW, SCANNER, GUIDE, CALL], refuse = false } = {}) {
  let saved: Product[] = products
  const set = (id: number, archived: boolean) => () => {
    if (refuse) return new Refused(500, 'Something went wrong and nothing was saved.')
    saved = saved.map((product) => (product.id === id ? { ...product, archived } : product))
    return saved.find((product) => product.id === id)
  }
  const calls = mockApi({
    'GET /products': () => saved,
    ...Object.fromEntries(
      products.flatMap(({ id }) => [
        [`POST /products/${id}/archive`, set(id, true)],
        [`POST /products/${id}/restore`, set(id, false)],
      ]),
    ),
  })
  const view = renderRoutes(routes, path)
  return { ...view, user: setupUser(), saves: () => calls.filter((call) => call.method === 'POST') }
}

const row = (name: string) => screen.getByRole('link', { name }).closest('tr')!
const names = () =>
  within(screen.getByRole('table'))
    .getAllByRole('link')
    .map((link) => link.textContent)
const filter = () => within(screen.getByRole('group', { name: 'Status' })).getAllByRole('button')
const box = () => screen.getByRole('searchbox', { name: 'Search products' })

test('archived products are hidden until they are chosen, and then labeled (R55)', async () => {
  const { user, router } = show()
  await screen.findByRole('link', { name: 'Crew app license' })
  expect(names()).toEqual(['Crew app license', 'Onboarding call', 'Warehouse scanner'])
  expect(filter().map((button) => button.textContent)).toEqual(['Active 3', 'Archived 1', 'All 4'])
  expect(filter()[0]).toHaveAttribute('aria-pressed', 'true')

  await user.click(screen.getByRole('button', { name: 'Archived 1' }))
  expect(names()).toEqual(['Printed user guide'])
  await user.click(screen.getByRole('button', { name: 'All 4' }))
  expect(names()).toHaveLength(4)
  expect(router.state.location.search).toBe('?status=All')
  expect(within(row('Printed user guide')).getByText('Archived')).toBeVisible()
  expect(within(row('Crew app license')).queryByText('Archived')).toBeNull()
})

test('the search covers descriptions, and the counts show a match in the other view', async () => {
  const { user } = show()
  await screen.findByRole('link', { name: 'Crew app license' })
  await user.type(box(), 'ONE PERSON')
  expect(names()).toEqual(['Crew app license'])
  await user.clear(box())
  await user.type(box(), 'guide')
  expect(screen.getByText('No products match')).toBeVisible()
  expect(filter().map((button) => button.textContent)).toEqual(['Active 0', 'Archived 1', 'All 1'])
})

test('prices show their cents, and sort by amount', async () => {
  const { user } = show({ path: '/products?status=All' })
  await user.click(await screen.findByRole('button', { name: 'Unit price' }))
  const prices = screen
    .getAllByRole('row')
    .slice(1)
    .map((line) => within(line).getAllByRole('cell')[2].textContent)
  expect(prices).toEqual(['$0.00', '$18.75', '$124.00', '$320.00'])
})

test('archiving happens at once, says so, and Undo restores it (R58)', async () => {
  const { user, saves } = show()
  await user.click(await screen.findByRole('button', { name: 'Archive Crew app license' }))
  expect(await screen.findByText('Crew app license archived')).toBeVisible()
  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(names()).toEqual(['Onboarding call', 'Warehouse scanner'])

  await user.click(screen.getByRole('button', { name: 'Undo' }))
  expect(await screen.findByText('Crew app license restored')).toBeVisible()
  expect(screen.queryByText('Crew app license archived')).toBeNull()
  expect(names()).toContain('Crew app license')
  expect(saves().map((call) => call.path)).toEqual(['/products/1/archive', '/products/1/restore'])
})

test('an archived product has Restore in its row', async () => {
  const { user } = show({ path: '/products?status=Archived' })
  const restore = await screen.findByRole('button', { name: 'Restore Printed user guide' })
  expect(screen.queryByRole('button', { name: /^Archive / })).toBeNull()
  await user.click(restore)
  expect(await screen.findByText('Printed user guide restored')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
})

test('a failed archive says so, and keeps the row and the focus', async () => {
  const { user } = show({ refuse: true })
  const archive = await screen.findByRole('button', { name: 'Archive Crew app license' })
  await user.click(archive)
  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong and nothing was saved.')
  expect(names()).toContain('Crew app license')
  expect(archive).toHaveFocus()
  expect(archive).toHaveAttribute('aria-disabled', 'false')
})

test('pressing twice archives once', async () => {
  const { user, saves } = show()
  await user.dblClick(await screen.findByRole('button', { name: 'Archive Crew app license' }))
  expect(await screen.findByText('Crew app license archived')).toBeVisible()
  expect(saves()).toHaveLength(1)
})

test('when the row leaves, the focus goes to the search box, and when it stays so does the focus (R6)', async () => {
  const { user } = show()
  const archive = await screen.findByRole('button', { name: 'Archive Crew app license' })
  archive.focus()
  await user.keyboard('{Enter}')
  await waitFor(() => expect(box()).toHaveFocus())

  await user.click(screen.getByRole('button', { name: /^All/ }))
  screen.getByRole('button', { name: 'Archive Onboarding call' }).focus()
  await user.keyboard('{Enter}')
  expect(await screen.findByRole('button', { name: 'Restore Onboarding call' })).toHaveFocus()
})
