import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import { routes } from '../routes'
import {
  makeContact,
  makeDeal,
  makeOrganization,
  makeProduct,
  mockApi,
  Refused,
  renderRoutes,
  setupUser,
} from '../testing'

const RECORDS = {
  'GET /organizations': [makeOrganization({ id: 1, open_value_cents: 4_650_000, won_value_cents: 100_000 })],
  'GET /contacts': [makeContact({ id: 1 })],
  'GET /deals': [makeDeal({ id: 1, close_date: '2020-01-01', is_late: true })],
  'GET /products': [makeProduct({ id: 1 })],
  'GET /contacts/1/timeline': [],
  'GET /deals/1/timeline': [],
}

describe.each([
  ['organizations', 'organization', 'Harbor Foods'],
  ['contacts', 'contact', 'Dana Reyes'],
  ['deals', 'deal', 'Kitchen refit'],
  ['products', 'product', 'Crew app license'],
])('a page in %s', (kind, noun, name) => {
  test('shows the record', async () => {
    mockApi(RECORDS)
    renderRoutes(routes, `/${kind}/1`)
    expect(await screen.findByRole('heading', { level: 1, name })).toBeVisible()
  })

  test('says who added it, and who last changed it once someone has', async () => {
    const [record] = RECORDS[`GET /${kind}` as 'GET /organizations']
    let updated_by_name: string | null = null
    mockApi({ ...RECORDS, [`GET /${kind}`]: () => [{ ...record, updated_by_name }] })
    const first = renderRoutes(routes, `/${kind}/1`)
    expect(await screen.findByText('Added by Jane Smith on Jan 1, 2026.')).toBeVisible()
    first.unmount()

    updated_by_name = 'Alex Rivera'
    renderRoutes(routes, `/${kind}/1`)
    expect(await screen.findByText('Added by Jane Smith on Jan 1, 2026. Last changed by Alex Rivera.')).toBeVisible()
  })

  test('says when the record is gone', async () => {
    mockApi(RECORDS)
    renderRoutes(routes, `/${kind}/99`)
    expect(await screen.findByRole('heading', { name: `This ${noun} no longer exists` })).toBeVisible()
    expect(screen.getByRole('link', { name: `See your ${noun}s` })).toHaveAttribute('href', `/${kind}`)
  })

  test('says when it is loading and when that fails', async () => {
    mockApi({ ...RECORDS, [`GET /${kind}`]: new Refused(500, 'Something went wrong.') })
    renderRoutes(routes, `/${kind}/1`)
    expect(screen.getByText(`Loading the ${noun}`)).toBeInTheDocument()
    expect((await screen.findAllByRole('alert'))[0]).toHaveTextContent(`Your ${noun}s couldn't be loaded`)
  })
})

test('a late deal says so on its page and in lists of deals', async () => {
  mockApi(RECORDS)
  const { router } = renderRoutes(routes, '/deals/1')
  expect(await screen.findByText(/^Late [\d,]+ days$/)).toBeVisible()
  await router.navigate('/organizations/1')
  const deals = await screen.findByRole('region', { name: 'Deals' })
  expect(within(deals).getByText(/^Late [\d,]+ days$/)).toBeVisible()
})

test('missing links are shown on a deal and a contact', async () => {
  mockApi({
    ...RECORDS,
    'GET /deals': [
      makeDeal({ id: 1, organization_id: null, organization_name: null, contact_id: null, contact_name: null }),
    ],
    'GET /contacts': [makeContact({ id: 1, organization_id: null, organization_name: null })],
  })
  const { router } = renderRoutes(routes, '/deals/1')
  expect(await screen.findByText('No organization')).toBeVisible()
  expect(screen.getByText('No contact')).toBeVisible()
  await router.navigate('/contacts/1')
  expect(await screen.findByRole('heading', { level: 1, name: 'Dana Reyes' })).toBeVisible()
  expect(screen.getByText('No organization')).toBeVisible()
  expect(await screen.findByText('No deals with Dana Reyes yet.')).toBeVisible()
})

let user: ReturnType<typeof setupUser>
beforeEach(() => void (user = setupUser()))

test("adding from an organization's page fills in the organization", async () => {
  mockApi(RECORDS)
  renderRoutes(routes, '/organizations/1')
  for (const name of ['Add contact', 'Add deal']) {
    await user.click(await screen.findByRole('button', { name }))
    const panel = await screen.findByRole('dialog', { name })
    expect(within(panel).getByRole('combobox', { name: 'Organization' })).toHaveValue('Harbor Foods')
    await user.click(within(panel).getByRole('button', { name: 'Cancel' }))
  }
})

test('deleting from a page leaves it without asking about the deleted record again', async () => {
  let deleted = false
  const calls = mockApi({
    ...RECORDS,
    'GET /contacts': () => (deleted ? [] : RECORDS['GET /contacts']),
    'GET /contacts/1/delete-impact': { activities: 0, follow_ups: 0, deals: 0 },
    'DELETE /contacts/1': () => void (deleted = true),
  })
  renderRoutes(routes, '/contacts/1')
  // Something typed about the record goes with it, so it isn't asked about either.
  await user.type(await screen.findByLabelText('Description'), 'Half a thought')
  await user.click(screen.getByRole('button', { name: 'Delete' }))
  await user.click(await screen.findByRole('button', { name: 'Delete contact' }))
  expect(await screen.findByText('No contacts yet')).toBeVisible()
  expect(screen.queryByText('Leave without saving?')).toBeNull()
  const after = calls.slice(calls.findIndex((call) => call.method === 'DELETE') + 1)
  expect(after.filter((call) => call.path.startsWith('/contacts/1'))).toEqual([])
})
