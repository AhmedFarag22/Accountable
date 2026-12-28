import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import { routes } from '../routes'
import { makeContact, makeDeal, makeOrganization, mockApi, Refused, renderRoutes } from '../testing'
import { impactText } from './DeleteQuestion'

const ALL = { 'GET /organizations': [makeOrganization()], 'GET /contacts': [makeContact()], 'GET /deals': [makeDeal()] }

describe.each([
  ['organizations', 'organization', 'No organizations yet', 'Harbor Foods'],
  ['contacts', 'contact', 'No contacts yet', 'Dana Reyes'],
  ['deals', 'deal', 'No deals yet', 'Kitchen refit'],
])('the %s screen', (kind, noun, emptyTitle, name) => {
  test('shows that it is loading, then the records', async () => {
    let answer: ((records: unknown) => void) | undefined
    mockApi({ ...ALL, [`GET /${kind}`]: () => new Promise((resolve) => (answer = resolve)) })
    renderRoutes(routes, `/${kind}`)
    expect(screen.getByRole('status')).toHaveTextContent(`Loading ${noun}s`)
    await waitFor(() => expect(answer).toBeDefined())
    answer?.(ALL[`GET /${kind}` as keyof typeof ALL])
    expect(await screen.findByRole('link', { name })).toBeVisible()
  })

  test('says how to add the first record when empty', async () => {
    mockApi({ ...ALL, [`GET /${kind}`]: [] })
    renderRoutes(routes, `/${kind}`)
    expect(await screen.findByText(emptyTitle)).toBeVisible()
    await userEvent.click(screen.getAllByRole('button', { name: `Add ${noun}` })[1])
    expect(await screen.findByRole('dialog', { name: `Add ${noun}` })).toBeVisible()
  })

  test('says what went wrong and tries again', async () => {
    let working = false
    mockApi({
      ...ALL,
      [`GET /${kind}`]: () =>
        working ? ALL[`GET /${kind}` as keyof typeof ALL] : new Refused(500, 'Something went wrong.'),
    })
    renderRoutes(routes, `/${kind}`)
    expect(await screen.findByRole('alert')).toHaveTextContent(`Your ${noun}s couldn't be loaded`)
    working = true
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('link', { name })).toBeVisible()
  })
})

test('a reply that is not from the backend says the app has stopped', async () => {
  mockApi({ 'GET /deals': () => Promise.reject(new TypeError('Failed to fetch')) })
  renderRoutes(routes, '/deals')
  expect(await screen.findByRole('alert')).toHaveTextContent("Accountable isn't answering")
})

test('deleting asks first with real counts, and a failure is explained', async () => {
  const org = makeOrganization({ id: 5 })
  let working = false
  const calls = mockApi({
    ...ALL,
    'GET /organizations': () => (calls.some((call) => call.method === 'DELETE' && working) ? [] : [org]),
    'GET /organizations/5/delete-impact': { contacts: 3, deals: 2 },
    'DELETE /organizations/5': () => (working ? undefined : new Refused(500, 'Nothing was saved.')),
  })
  renderRoutes(routes, '/organizations')
  await userEvent.click(await screen.findByRole('button', { name: 'Delete Harbor Foods' }))
  const question = await screen.findByRole('alertdialog', { name: 'Delete Harbor Foods?' })
  await waitFor(() =>
    expect(question).toHaveTextContent('Its 3 contacts and 2 deals will be kept, with no organization.'),
  )
  expect(calls.some((call) => call.method === 'DELETE')).toBe(false)

  await userEvent.click(screen.getByRole('button', { name: 'Delete organization' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Nothing was saved.')
  working = true
  await userEvent.click(screen.getByRole('button', { name: 'Delete organization' }))
  expect(await screen.findByText('No organizations yet')).toBeVisible()
  expect(screen.queryByRole('alertdialog')).toBeNull()
})

test('the delete question is worded for what is linked', () => {
  const none = { contacts: 0, deals: 0, activities: 0, follow_ups: 0, stage_entries: 0 }
  expect(impactText('organizations', { ...none, deals: 1 })).toBe('Its 1 deal will be kept, with no organization.')
  expect(impactText('organizations', none)).toBe('It has no contacts or deals.')
  expect(impactText('contacts', { ...none, activities: 4, follow_ups: 1, deals: 2 })).toBe(
    "Their 4 activities (1 follow-up still to do) will be deleted. The 2 deals they're the main contact for will be kept, with no contact.",
  )
  expect(impactText('contacts', none)).toBe('They have no activities of their own.')
  expect(impactText('deals', { ...none, activities: 1, stage_entries: 2 })).toBe(
    'Its 2 stage entries and 1 activity will be deleted too.',
  )
  expect(impactText('deals', none)).toBe('It has no activities.')
})
