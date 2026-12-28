import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import type { Activity } from '../api/types'
import { today } from '../lib/dates'
import { mockApi, Refused, renderAt, setupUser } from '../testing'
import { Timeline } from './Timeline'

const entry = (values: Partial<Activity>): Activity => ({
  id: 1,
  type: 'call',
  description: 'Agreed the scope',
  occurred_at: '2026-01-05T09:40:30',
  follow_up_date: null,
  done: false,
  contact_id: 7,
  contact_name: 'Dana Reyes',
  deal_id: null,
  deal_name: null,
  organization_name: 'Harbor Foods',
  created_by_name: 'Jane Smith',
  updated_by_name: null,
  ...values,
})
const PATH = 'GET /contacts/7/timeline'
const show = () => renderAt(<Timeline parent={{ kind: 'contacts', id: 7 }} />)
const description = () => within(screen.getByRole('form')).getByLabelText('Description')

let user: ReturnType<typeof setupUser>
beforeEach(() => void (user = setupUser()))

test('logging a call takes a type, a description and Save, and the backend dates it', async () => {
  const calls = mockApi({ [PATH]: [], 'POST /activities': entry({}) })
  show()
  expect(await screen.findByText('Nothing yet. Log your first note, call or email above.')).toBeVisible()
  await user.type(description(), 'Agreed the scope')
  await user.click(screen.getByRole('button', { name: 'Log call' }))
  await waitFor(() => expect(description()).toHaveValue(''))
  expect(calls.find((call) => call.method === 'POST')?.body).toEqual({
    type: 'call',
    description: 'Agreed the scope',
    occurred_at: null,
    follow_up_date: null,
    contact_id: 7,
  })
})

test('"When it happened" is Now until it is changed, and refuses the future', async () => {
  const calls = mockApi({ [PATH]: [], 'POST /activities': entry({}) })
  show()
  await user.click(screen.getByRole('radio', { name: 'Note' }))
  await user.type(description(), 'Hello')
  await user.click(screen.getByRole('button', { name: /When it happened: Now/ }))
  const when = screen.getByLabelText('When it happened')
  expect((when as HTMLInputElement).value.slice(0, 10)).toBe(today())
  await user.clear(when)
  await user.type(when, '2099-01-01T09:00')
  await user.click(screen.getByRole('button', { name: 'Add note' }))
  expect(await screen.findByText(/This can't be in the future/)).toBeVisible()
  await user.clear(when)
  await user.type(when, '2026-01-02T09:00')
  await user.click(screen.getByRole('button', { name: 'Add note' }))
  await waitFor(() => expect(calls.find((call) => call.method === 'POST')?.body?.occurred_at).toBe('2026-01-02T09:00'))
  expect(await screen.findByRole('button', { name: /When it happened: Now/ })).toBeVisible()
})

test('a description is required, and a failed save keeps the typing', async () => {
  mockApi({ [PATH]: [], 'POST /activities': new Refused(500, 'Something went wrong and nothing was saved.') })
  show()
  await user.click(screen.getByRole('button', { name: 'Log call' }))
  expect(await screen.findByText('This is required.')).toBeVisible()
  await user.type(description(), 'Kept')
  await user.click(screen.getByRole('button', { name: 'Log call' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('nothing was saved')
  expect(description()).toHaveValue('Kept')
})

test('leaving with something typed asks first, but choosing a type is not a change', async () => {
  mockApi({ [PATH]: [] })
  const { router } = show()
  await user.click(screen.getByRole('radio', { name: 'Email' }))
  await user.type(description(), 'Half a thought')
  void router.navigate('/elsewhere')
  await user.click(await screen.findByRole('button', { name: 'Keep editing' }))
  await user.clear(description())
  void router.navigate('/elsewhere')
  expect(await screen.findByText('Another page')).toBeVisible()
})

test('stage entries cannot be changed, and logged ones can', async () => {
  mockApi({
    [PATH]: [
      entry({
        id: 2,
        type: 'stage_change',
        description: 'Moved from New to Won',
        contact_id: null,
        deal_id: 3,
        deal_name: 'Refit',
      }),
      entry({ id: 1 }),
    ],
  })
  show()
  const [stage, logged] = await screen.findAllByRole('listitem')
  expect(within(stage).queryByRole('button')).toBeNull()
  expect(within(stage).getByRole('link', { name: 'Refit' })).toHaveAttribute('href', '/deals/3')
  expect(within(stage).getByRole('img', { name: 'Stage change' })).toBeVisible()
  expect(within(logged).getByRole('button', { name: 'Edit call: Agreed the scope' })).toBeVisible()
})

test('every entry says who added it, and who last changed it once someone has', async () => {
  mockApi({
    [PATH]: [
      entry({ id: 3, updated_by_name: 'Alex Rivera' }),
      entry({ id: 2, type: 'stage_change', contact_id: null, deal_id: 3, deal_name: 'Refit' }),
      entry({ id: 1, occurred_at: `${today()}T09:40:00` }),
    ],
  })
  show()
  const [changed, moved, added] = await screen.findAllByRole('listitem')
  expect(changed).toHaveTextContent(/, 9:40 AM, added by Jane Smith\. Last changed by Alex Rivera$/)
  expect(moved).toHaveTextContent(/, 9:40 AM on Refit, added by Jane Smith$/)
  expect(added).toHaveTextContent(/Today, 9:40 AM, added by Jane Smith$/)
})

test('editing changes only what was edited and asks before losing changes', async () => {
  const calls = mockApi({ [PATH]: [entry({})], 'PATCH /activities/1': entry({}) })
  show()
  await user.click(await screen.findByRole('button', { name: /^Edit call/ }))
  const panel = await screen.findByRole('dialog', { name: 'Edit call' })
  await user.type(within(panel).getByLabelText('Description'), ' today')
  await user.click(within(panel).getByRole('button', { name: 'Cancel' }))
  await user.click(await screen.findByRole('button', { name: 'Keep editing' }))
  await user.click(within(panel).getByRole('button', { name: 'Save changes' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({
    type: 'call',
    description: 'Agreed the scope today',
    follow_up_date: null,
  })
})

test('an edited activity needs a time, and a year in full', async () => {
  const calls = mockApi({ [PATH]: [entry({})], 'PATCH /activities/1': entry({}) })
  show()
  await user.click(await screen.findByRole('button', { name: /^Edit call/ }))
  const panel = await screen.findByRole('dialog', { name: 'Edit call' })
  await user.clear(within(panel).getByLabelText('When it happened'))
  await user.type(within(panel).getByLabelText(/^Follow-up date/), '0027-01-05')
  await user.click(within(panel).getByRole('button', { name: 'Save changes' }))
  expect(await within(panel).findByText('This is required.')).toBeVisible()
  expect(within(panel).getByText('Enter the year in full, such as 2027.')).toBeVisible()
  expect(calls.some((call) => call.method === 'PATCH')).toBe(false)
})

test('a follow-up says when it is due and can be marked done and not done', async () => {
  let current = entry({ follow_up_date: '2020-01-01' })
  mockApi({
    [PATH]: () => [current],
    'PATCH /activities/1': (call: { body?: object }) => (current = { ...current, ...call.body }),
  })
  show()
  expect(await screen.findByText(/^Follow-up: Overdue/)).toBeVisible()
  const tick = screen.getByRole('checkbox', { name: 'Follow-up done: Agreed the scope' })
  await user.click(tick)
  await waitFor(() => expect(tick).toBeChecked())
  expect(screen.getByText(/^Follow-up done/)).toBeVisible()
  await user.click(tick)
  await waitFor(() => expect(tick).not.toBeChecked())
})

test('deleting asks first and mentions the follow-up', async () => {
  let items = [entry({ follow_up_date: '2099-01-01' })]
  mockApi({ [PATH]: () => items, 'DELETE /activities/1': () => void (items = []) })
  show()
  await user.click(await screen.findByRole('button', { name: /^Delete call/ }))
  expect(await screen.findByRole('alertdialog', { name: 'Delete this call?' })).toHaveTextContent(
    'Its follow-up will be deleted too.',
  )
  await user.click(screen.getByRole('button', { name: 'Delete call' }))
  expect(await screen.findByText(/^Nothing yet/)).toBeVisible()
})

test('a timeline that cannot be loaded says so', async () => {
  mockApi({ [PATH]: new Refused(500, 'Something went wrong.') })
  show()
  expect(await screen.findByRole('alert')).toHaveTextContent("Your timeline couldn't be loaded")
})
