import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import type { Activity, Dashboard } from '../api/types'
import { today } from '../lib/dates'
import { makeDeal, mockApi, Refused, renderAt } from '../testing'
import { axisTicks, monthRange } from './Charts'
import { DashboardPage } from './DashboardPage'

const months = Array.from({ length: 12 }, (_, i) => ({
  month: `2026-${String(i + 1).padStart(2, '0')}`,
  won_count: i,
  won_cents: i * 100_000,
}))
const EMPTY: Dashboard = {
  deal_count: 0,
  open: { count: 0, value_cents: 0, expected_cents: 0 },
  stages: (['New', 'Qualified', 'Proposal', 'Negotiation'] as const).map((stage) => ({
    stage,
    count: 0,
    value_cents: 0,
    expected_cents: 0,
  })),
  months: months.map((month) => ({ ...month, won_count: 0, won_cents: 0 })),
  funnel: (['New', 'Qualified', 'Proposal', 'Negotiation', 'Won'] as const).map((stage) => ({ stage, value_cents: 0 })),
  attention: [],
  follow_ups: [],
  recent: [],
}
const followUp: Activity = {
  id: 5,
  type: 'call',
  description: 'Call about the quote',
  occurred_at: '2026-01-05T09:40:00',
  follow_up_date: '2020-01-01',
  done: false,
  contact_id: 7,
  contact_name: 'Dana Reyes',
  deal_id: null,
  deal_name: null,
  organization_name: 'Harbor Foods',
  created_by_name: 'Jane Smith',
  updated_by_name: null,
}
const FILLED: Dashboard = {
  ...EMPTY,
  deal_count: 5,
  open: { count: 2, value_cents: 4_750_000, expected_cents: 2_350_050 },
  months,
  funnel: EMPTY.funnel.map((item, i) => ({
    ...item,
    value_cents: [9_000_000, 4_000_000, 3_000_000, 2_000_000, 10_000][i],
  })),
  attention: [
    makeDeal({ id: 3, close_date: '2020-01-01', is_late: true }),
    makeDeal({ id: 4, name: 'Closing', close_date: today() }),
  ],
  follow_ups: [followUp],
  recent: [
    {
      ...followUp,
      id: 6,
      type: 'stage_change',
      description: 'Moved from New to Won',
      contact_id: null,
      contact_name: null,
      deal_id: 3,
      deal_name: 'Kitchen refit',
    },
  ],
}

test('says when it is loading, and when that fails', async () => {
  mockApi({ 'GET /dashboard': new Refused(500, 'Something went wrong.') })
  renderAt(<DashboardPage />)
  expect(screen.getByText('Loading the dashboard')).toBeInTheDocument()
  expect(await screen.findByRole('alert')).toHaveTextContent("Your dashboard couldn't be loaded")
})

test('an empty CRM says how to add the first deal, and each list says what belongs in it', async () => {
  mockApi({ 'GET /dashboard': EMPTY, 'GET /organizations': [], 'GET /contacts': [] })
  renderAt(<DashboardPage />)
  expect(await screen.findByText('Add your first deal to start your pipeline.')).toBeVisible()
  expect(screen.getByText(/^No open deals are late/)).toBeVisible()
  expect(screen.getByText(/^Nothing to follow up/)).toBeVisible()
  expect(screen.getByText(/^Nothing yet/)).toBeVisible()
  await userEvent.click(screen.getAllByRole('button', { name: 'Add deal' })[1])
  expect(await screen.findByRole('dialog', { name: 'Add deal' })).toBeVisible()
})

test('deals worth nothing are not described as no deals', async () => {
  mockApi({ 'GET /dashboard': { ...EMPTY, deal_count: 1 } })
  renderAt(<DashboardPage />)
  expect(await screen.findByRole('img', { name: /^Sales funnel/ })).toBeVisible()
  expect(screen.queryByText('No deals yet')).toBeNull()
})

test('shows every figure, rounded once', async () => {
  mockApi({ 'GET /dashboard': FILLED })
  renderAt(<DashboardPage />)
  const key = await screen.findByRole('region', { name: 'Key figures' })
  for (const text of ['$47,500', '$23,501', '$11,000', '11']) expect(within(key).getByText(text)).toBeVisible()
  expect(within(key).getByRole('img')).toHaveAccessibleName(
    /New \$90,000, Qualified \$40,000, Proposal \$30,000, Negotiation \$20,000, Won \$100$/,
  )
  expect(
    within(screen.getByRole('table', { name: 'Revenue won each month' })).getByRole('row', {
      name: 'Dec 2026 $11,000',
    }),
  ).toBeInTheDocument()
  expect(
    within(screen.getByRole('table', { name: 'Deals won each month' })).getByRole('row', { name: 'Feb 2026 1' }),
  ).toBeInTheDocument()
})

test('a band too thin for its amount has it above', async () => {
  mockApi({ 'GET /dashboard': FILLED })
  renderAt(<DashboardPage />)
  const middle = 102
  expect(Number((await screen.findByText('$90,000')).getAttribute('y'))).toBeGreaterThan(middle)
  const thin = screen.getByText('$100')
  expect(Number(thin.getAttribute('y'))).toBeLessThan(middle - 5)
  expect(thin).toHaveAttribute('fill', 'var(--color-ink)')
})

test('pointing at a stage of the river says what reached it', async () => {
  mockApi({ 'GET /dashboard': FILLED })
  renderAt(<DashboardPage />)
  const label = '$40,000 reached Qualified in the last 12 months'
  const amount = await screen.findByText('$40,000')
  await userEvent.hover(amount)
  expect(screen.getByText(label)).toBeVisible()
  await userEvent.unhover(amount)
  expect(screen.queryByText(label)).not.toBeInTheDocument()
})

test('every deal and activity links to its record, and late ones say so', async () => {
  mockApi({ 'GET /dashboard': FILLED })
  renderAt(<DashboardPage />)
  const attention = await screen.findByRole('region', { name: 'Deals needing attention' })
  expect(within(attention).getByText('2 deals')).toBeVisible()
  const [late, soon] = within(attention).getAllByRole('link')
  expect(late).toHaveAttribute('href', '/deals/3')
  expect(late).toHaveTextContent(/Late [\d,]+ days/)
  expect(soon).toHaveTextContent('Closes today')
  const link = within(screen.getByRole('region', { name: 'Follow-ups' })).getByRole('link')
  expect(link).toHaveAttribute('href', '/contacts/7#activity-5')
  expect(link).toHaveTextContent(/Dana Reyes, Harbor Foods.*Overdue/)
  expect(within(screen.getByRole('region', { name: 'Recent activity' })).getByRole('link')).toHaveAttribute(
    'href',
    '/deals/3#activity-6',
  )
})

test('pointing at either line of an item shows all of it, in case it is cut off', async () => {
  mockApi({ 'GET /dashboard': FILLED })
  renderAt(<DashboardPage />)
  const followUps = await screen.findByRole('region', { name: 'Follow-ups' })
  for (const line of ['Call about the quote', 'Dana Reyes, Harbor Foods'])
    expect(within(followUps).getByText(line)).toHaveAttribute('title', line)
})

test('recent activity shows who added each one, and the other lists do not', async () => {
  const recent = [
    { ...FILLED.recent[0], created_by_name: 'Alex Rivera' },
    { ...followUp, updated_by_name: 'Jordan Lee' },
  ]
  mockApi({ 'GET /dashboard': { ...FILLED, recent } })
  renderAt(<DashboardPage />)
  const list = await screen.findByRole('list', { name: 'Recent activity' })
  const [moved, logged] = within(list).getAllByRole('listitem')
  expect(moved).toHaveTextContent(/[AP]M\s*by Alex Rivera$/)
  expect(logged).toHaveTextContent(/[AP]M\s*by Jane Smith$/)
  expect(screen.getAllByText(/^by /)).toHaveLength(2)
})

test('a follow-up can be marked done, and Undo brings it back', async () => {
  let done = false
  const calls = mockApi({
    'GET /dashboard': () => ({ ...FILLED, follow_ups: done ? [] : [followUp] }),
    'PATCH /activities/5': (call: { body?: { done: boolean } }) => ({ ...followUp, done: (done = call.body!.done) }),
  })
  renderAt(<DashboardPage />)
  await userEvent.click(await screen.findByRole('checkbox', { name: 'Follow-up done: Call about the quote' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  expect(await screen.findByRole('checkbox', { name: 'Follow-up done: Call about the quote' })).not.toBeChecked()
  expect(calls.filter((call) => call.method === 'PATCH').map((call) => call.body)).toEqual([
    { done: true },
    { done: false },
  ])
})

test('a follow-up that could not be saved stays, with a message', async () => {
  mockApi({
    'GET /dashboard': FILLED,
    'PATCH /activities/5': new Refused(500, 'Something went wrong and nothing was saved.'),
  })
  renderAt(<DashboardPage />)
  const tick = await screen.findByRole('checkbox', { name: /Call about the quote/ })
  await userEvent.click(tick)
  expect(await screen.findByRole('alert')).toHaveTextContent('nothing was saved')
  await waitFor(() => expect(tick).not.toBeChecked())
})

describe('chart axes', () => {
  test.each([
    [0, [0, 10_000]],
    [9_550_000, [0, 2_500_000, 5_000_000, 7_500_000, 10_000_000]],
    [10_000_000, [0, 2_500_000, 5_000_000, 7_500_000, 10_000_000]],
    [310_000, [0, 100_000, 200_000, 300_000, 400_000]],
  ])('%s cents', (highest, expected) => expect(axisTicks(highest)).toEqual(expected))

  test('the years shown can be one or two', () => {
    expect(monthRange(months)).toBe('2026')
    expect(monthRange([...months.slice(1), { month: '2027-01', won_count: 0, won_cents: 0 }])).toBe(
      'Feb 2026 to Jan 2027',
    )
  })
})
