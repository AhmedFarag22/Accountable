import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import type { Activity } from '../api/types'
import { today } from '../lib/dates'
import { mockApi, Refused, renderAt } from '../testing'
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
  ...values,
})
const PATH = 'GET /contacts/7/timeline'
const show = () => renderAt(<Timeline parent={{ kind: 'contacts', id: 7 }} />)
const description = () => within(screen.getByRole('form')).getByLabelText('Description')

test('logging a call takes a type, a description and Save, and the backend dates it', async () => {
  const calls = mockApi({ [PATH]: [], 'POST /activities': entry({}) })
  show()
  expect(await screen.findByText('Nothing yet. Log your first note, call or email above.')).toBeVisible()
  await userEvent.type(description(), 'Agreed the scope')
  await userEvent.click(screen.getByRole('button', { name: 'Log call' }))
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
  await userEvent.click(screen.getByRole('radio', { name: 'Note' }))
  await userEvent.type(description(), 'Hello')
  await userEvent.click(screen.getByRole('button', { name: /When it happened: Now/ }))
  const when = screen.getByLabelText('When it happened')
  expect((when as HTMLInputElement).value.slice(0, 10)).toBe(today())
  await userEvent.clear(when)
  await userEvent.type(when, '2099-01-01T09:00')
  await userEvent.click(screen.getByRole('button', { name: 'Add note' }))
  expect(await screen.findByText(/This can't be in the future/)).toBeVisible()
  await userEvent.clear(when)
  await userEvent.type(when, '2026-01-02T09:00')
  await userEvent.click(screen.getByRole('button', { name: 'Add note' }))
  await waitFor(() => expect(calls.find((call) => call.method === 'POST')?.body?.occurred_at).toBe('2026-01-02T09:00'))
  expect(await screen.findByRole('button', { name: /When it happened: Now/ })).toBeVisible()
})

test('a description is required, and a failed save keeps the typing', async () => {
  mockApi({ [PATH]: [], 'POST /activities': new Refused(500, 'Something went wrong and nothing was saved.') })
  show()
  await userEvent.click(screen.getByRole('button', { name: 'Log call' }))
  expect(await screen.findByText('This is required.')).toBeVisible()
  await userEvent.type(description(), 'Kept')
  await userEvent.click(screen.getByRole('button', { name: 'Log call' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('nothing was saved')
  expect(description()).toHaveValue('Kept')
})

test('leaving with something typed asks first, but choosing a type is not a change', async () => {
  mockApi({ [PATH]: [] })
  const { router } = show()
  await userEvent.click(screen.getByRole('radio', { name: 'Email' }))
  await userEvent.type(description(), 'Half a thought')
  void router.navigate('/elsewhere')
  await userEvent.click(await screen.findByRole('button', { name: 'Keep editing' }))
  await userEvent.clear(description())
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

test('editing changes only what was edited and asks before losing changes', async () => {
  const calls = mockApi({ [PATH]: [entry({})], 'PATCH /activities/1': entry({}) })
  show()
  await userEvent.click(await screen.findByRole('button', { name: /^Edit call/ }))
  const panel = await screen.findByRole('dialog', { name: 'Edit call' })
  await userEvent.type(within(panel).getByLabelText('Description'), ' today')
  await userEvent.click(within(panel).getByRole('button', { name: 'Cancel' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Keep editing' }))
  await userEvent.click(within(panel).getByRole('button', { name: 'Save changes' }))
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
  await userEvent.click(await screen.findByRole('button', { name: /^Edit call/ }))
  const panel = await screen.findByRole('dialog', { name: 'Edit call' })
  await userEvent.clear(within(panel).getByLabelText('When it happened'))
  await userEvent.type(within(panel).getByLabelText(/^Follow-up date/), '0027-01-05')
  await userEvent.click(within(panel).getByRole('button', { name: 'Save changes' }))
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
  await userEvent.click(tick)
  await waitFor(() => expect(tick).toBeChecked())
  expect(screen.getByText(/^Follow-up done/)).toBeVisible()
  await userEvent.click(tick)
  await waitFor(() => expect(tick).not.toBeChecked())
})

test('deleting asks first and mentions the follow-up', async () => {
  let items = [entry({ follow_up_date: '2099-01-01' })]
  mockApi({ [PATH]: () => items, 'DELETE /activities/1': () => void (items = []) })
  show()
  await userEvent.click(await screen.findByRole('button', { name: /^Delete call/ }))
  expect(await screen.findByRole('alertdialog', { name: 'Delete this call?' })).toHaveTextContent(
    'Its follow-up will be deleted too.',
  )
  await userEvent.click(screen.getByRole('button', { name: 'Delete call' }))
  expect(await screen.findByText(/^Nothing yet/)).toBeVisible()
})

test('a timeline that cannot be loaded says so', async () => {
  mockApi({ [PATH]: new Refused(500, 'Something went wrong.') })
  show()
  expect(await screen.findByRole('alert')).toHaveTextContent("Your timeline couldn't be loaded")
})
