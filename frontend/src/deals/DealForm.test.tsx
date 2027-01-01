import { screen, waitFor } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Deal } from '../api/types'
import { today } from '../lib/dates'
import { type Call, makeContact, makeDeal, makeOrganization, mockApi, Refused, renderAt, setupUser } from '../testing'
import { DealForm } from './DealForm'

const LISTS = {
  'GET /organizations': [makeOrganization({ id: 1 }), makeOrganization({ id: 2, name: 'Juniper Hotels' })],
  'GET /contacts': [
    makeContact({ id: 1 }),
    makeContact({ id: 2, name: 'Omar Siddiqui' }),
    makeContact({ id: 3, name: 'Tomas Lind', organization_id: 2, organization_name: 'Juniper Hotels' }),
  ],
}
const HARBOR = { id: 1, name: 'Harbor Foods' }
const DANA = { id: 1, name: 'Dana Reyes' }
const SAVED = makeDeal({ id: 9, stage: 'Proposal', probability: 60, close_date: '2030-01-14' })

let user: ReturnType<typeof setupUser>
beforeEach(() => void (user = setupUser()))

function show(
  deal?: Deal,
  replies: Record<string, unknown> = {},
  start: Pick<ComponentProps<typeof DealForm>, 'organization' | 'contact'> = {},
) {
  const calls = mockApi({ ...LISTS, 'POST /deals': SAVED, 'PATCH /deals/9': SAVED, ...replies })
  const onClose = vi.fn()
  const view = renderAt(<DealForm deal={deal} onClose={onClose} {...start} />)
  return { onClose, ...view, saves: () => calls.filter((call: Call) => call.method !== 'GET') }
}

const field = (name: string) => screen.getByLabelText(name, { selector: 'input, select' })
const combo = (name: string) => screen.getByRole<HTMLInputElement>('combobox', { name })
/** Puts text in a field at once. The form is drawn again after every key, so typing a long text is slow. */
const fill = async (input: HTMLElement, text: string) => {
  await user.click(input)
  await user.paste(text)
}
/** Replaces whatever the field holds, then chooses from the list. */
const pick = async (name: string, text: string, option: string) => {
  const input = combo(name)
  await user.click(input)
  input.select()
  await user.paste(text)
  await user.click(await screen.findByRole('option', { name: option }))
}
const submit = (name = 'Add deal') => user.click(screen.getByRole('button', { name }))

test('required fields are named beside each field and nothing is sent', async () => {
  const { saves } = show()
  await submit()
  expect(field('Name')).toHaveAccessibleDescription('This is required.')
  expect(field('Name')).toBeInvalid()
  expect(field('Value in US dollars')).toHaveAccessibleDescription('This is required.')
  expect(field('Expected close date')).toHaveAccessibleDescription('This is required.')
  expect(screen.getByText('Choose an organization, or type a new name.')).toBeVisible()
  expect(saves()).toEqual([])
})

test('a new deal is saved as it was typed', async () => {
  const { onClose, saves } = show(undefined, {}, { organization: HARBOR, contact: DANA })
  await fill(field('Name'), 'Refit')
  await fill(field('Value in US dollars'), '$1,250.50')
  await fill(field('Expected close date'), '2030-02-01')
  await submit()
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(saves()[0]).toMatchObject({ method: 'POST', path: '/deals' })
  expect(saves()[0].body).toEqual({
    name: 'Refit',
    organization_id: 1,
    new_organization_name: null,
    contact_id: 1,
    new_contact_name: null,
    stage: 'New',
    value_cents: 125_050,
    probability: 10,
    close_date: '2030-02-01',
  })
})

test('a deal can be saved with a new organization and contact', async () => {
  const nobody = { organization_id: null, organization_name: null, contact_id: null, contact_name: null }
  const { onClose, saves } = show({ ...SAVED, ...nobody })
  expect(combo('Main contact')).toBeDisabled()
  await pick('Organization', 'Fern', 'Create "Fern"')
  await pick('Main contact', 'Mei', 'Create "Mei"')
  await submit('Save changes')
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(saves()[0].body).toEqual({
    name: 'Kitchen refit',
    organization_id: null,
    new_organization_name: 'Fern',
    contact_id: null,
    new_contact_name: 'Mei',
    stage: 'Proposal',
    value_cents: 4_650_000,
    probability: 60,
    close_date: '2030-01-14',
  })
})

test('"Create" is offered only for a new name', async () => {
  show()
  await user.type(combo('Organization'), 'harbor')
  expect(await screen.findByRole('option', { name: 'Harbor Foods' })).toBeVisible()
  expect(screen.getByRole('option', { name: 'Create "harbor"' })).toBeVisible()
})

test('typing the whole name of an existing record chooses that record', async () => {
  show()
  await fill(combo('Organization'), 'harbor FOOD')
  await user.keyboard('S')
  await user.click(screen.getByRole('button', { name: /Show every organization/ }))
  expect(await screen.findByRole('option', { name: 'Harbor Foods' })).toHaveAttribute('aria-selected', 'true')
  expect(screen.queryByRole('option', { name: /Create/ })).toBeNull()
})

// É can be one character, or an E and then an accent. Both look the same.
test.each([
  { box: 'Organization', saved: 'Jos\u00e9', typed: 'JOSE\u0301' },
  { box: 'Organization', saved: 'Jose\u0301', typed: 'JOS\u00c9' },
  { box: 'Main contact', saved: 'Jos\u00e9', typed: 'JOSE\u0301' },
  { box: 'Main contact', saved: 'Jose\u0301', typed: 'JOS\u00c9' },
])('$box: a name is found however its accent is stored: $saved, $typed', async ({ box, saved, typed }) => {
  show(undefined, {
    'GET /organizations': [makeOrganization({ id: 1 }), makeOrganization({ id: 2, name: saved })],
    'GET /contacts': [makeContact({ id: 1 }), makeContact({ id: 2, name: saved })],
  })
  if (box === 'Main contact') await pick('Organization', 'harb', 'Harbor Foods')
  await user.type(combo(box), 'Jose')
  expect(await screen.findByRole('option', { name: 'Create "Jose"' })).toBeVisible()
  await user.clear(combo(box))
  // Part of a name lists the record. The whole name chooses it.
  await user.type(combo(box), typed.slice(1))
  expect(await screen.findByRole('option', { name: saved })).toBeVisible()
  await user.clear(combo(box))
  await user.type(combo(box), typed)
  expect(screen.queryByRole('option', { name: /Create/ })).toBeNull()
  await user.click(screen.getByRole('button', { name: new RegExp(`Show every .*${box}`) }))
  expect(await screen.findByRole('option', { name: saved })).toHaveAttribute('aria-selected', 'true')
})

test('a typed name that was never chosen has to be settled first', async () => {
  const { saves } = show()
  await user.type(combo('Organization'), 'Harb')
  await user.tab()
  await submit()
  expect(screen.getByText('Choose from the list, or pick Create to add "Harb".')).toBeVisible()
  expect(saves()).toEqual([])
})

test("the contact list holds the organization's own contacts, and changing it clears the contact", async () => {
  show(SAVED)
  await waitFor(() => expect(combo('Main contact')).toHaveValue('Dana Reyes'))
  await user.click(combo('Main contact'))
  expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual([
    'Dana Reyes',
    'Omar Siddiqui',
  ])
  await user.keyboard('{Escape}')
  await pick('Organization', 'Juniper', 'Juniper Hotels')
  expect(combo('Main contact')).toHaveValue('')
})

test('a contact who has moved stays on a deal saved with them', async () => {
  const moved = [makeContact({ id: 1, organization_id: 2 }), makeContact({ id: 2, name: 'Omar Siddiqui' })]
  const { onClose, saves } = show(SAVED, { 'GET /contacts': moved })
  await user.type(field('Name'), ' 2')
  await submit('Save changes')
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(saves()[0].body).toMatchObject({ name: 'Kitchen refit 2', organization_id: 1, contact_id: 1 })
})

test('a contact whose organization was deleted joins the one chosen for the deal', async () => {
  const free = [
    makeContact({ id: 1, organization_id: null, organization_name: null }),
    ...LISTS['GET /contacts'].slice(1),
  ]
  const { onClose, saves } = show(
    { ...SAVED, organization_id: null, organization_name: null },
    { 'GET /contacts': free },
  )
  await pick('Organization', 'Juniper', 'Juniper Hotels')
  expect(combo('Main contact')).toHaveValue('Dana Reyes')
  expect(screen.getByText('Dana Reyes has no organization, so they will join this one.')).toBeVisible()
  await submit('Save changes')
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(saves()[0].body).toMatchObject({ organization_id: 2, contact_id: 1 })
})

test('changing the stage updates the probability and close date, and changing back restores them', async () => {
  show(SAVED)
  await user.selectOptions(field('Stage'), 'Negotiation')
  expect(field('Probability (%)')).toHaveValue('75')
  expect(field('Expected close date')).toHaveValue('2030-01-14')

  await user.selectOptions(field('Stage'), 'Won')
  expect(field('Probability (%)')).toHaveValue('100')
  expect(field('Probability (%)')).toHaveAttribute('readonly')
  expect(field('Closed on')).toHaveValue(today())

  await user.selectOptions(field('Stage'), 'Proposal')
  expect(field('Probability (%)')).toHaveValue('60')
  expect(field('Expected close date')).toHaveValue('2030-01-14')
})

test('reopening a closed deal brings back the close date it had', async () => {
  show({ ...SAVED, stage: 'Won', probability: 100, close_date: '2026-01-05', prior_close_date: '2030-03-03' })
  await user.selectOptions(field('Stage'), 'Negotiation')
  expect(field('Expected close date')).toHaveValue('2030-03-03')
  await user.selectOptions(field('Stage'), 'Won')
  expect(field('Closed on')).toHaveValue('2026-01-05')
})

test('a new deal keeps the date typed before trying another stage', async () => {
  show()
  await user.type(field('Expected close date'), '2030-02-01')
  await user.selectOptions(field('Stage'), 'Lost')
  expect(field('Closed on')).toHaveValue(today())
  await user.selectOptions(field('Stage'), 'Qualified')
  expect(field('Expected close date')).toHaveValue('2030-02-01')
  expect(field('Probability (%)')).toHaveValue('25')
})

test('a closed deal cannot have a future date, and probabilities are whole numbers', async () => {
  const { saves } = show(SAVED)
  await user.clear(field('Probability (%)'))
  await user.type(field('Probability (%)'), '12.5')
  await submit('Save changes')
  expect(field('Probability (%)')).toHaveAccessibleDescription('Enter a whole number from 0 to 100.')
  await user.selectOptions(field('Stage'), 'Won')
  await user.clear(field('Closed on'))
  await user.type(field('Closed on'), '2099-01-01')
  await submit('Save changes')
  expect(field('Closed on')).toHaveAccessibleDescription("A won deal can't close in the future.")
  expect(saves()).toEqual([])
})

test('a refused save shows the problem beside its field and keeps what was typed', async () => {
  const refused = new Refused(422, 'Check the highlighted fields.', {
    contact_id: 'This contact no longer exists. Choose another.',
  })
  const { onClose } = show(SAVED, { 'PATCH /deals/9': refused })
  await user.type(field('Name'), ' 2')
  await submit('Save changes')
  expect(await screen.findByRole('alert')).toHaveTextContent('Check the highlighted fields.')
  expect(screen.getByText('This contact no longer exists. Choose another.')).toBeVisible()
  expect(field('Name')).toHaveValue('Kitchen refit 2')
  expect(onClose).not.toHaveBeenCalled()
})

test('closing asks only when something has changed', async () => {
  const { onClose } = show(SAVED)
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onClose).toHaveBeenCalledTimes(1)

  await user.type(field('Name'), '!')
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(await screen.findByRole('alertdialog', { name: 'Leave without saving?' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Keep editing' }))
  expect(field('Name')).toHaveValue('Kitchen refit!')
  // Focus returns to the form a frame after the question closes, and Escape needs it there.
  await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus())
  await user.keyboard('{Escape}')
  await user.click(await screen.findByRole('button', { name: 'Discard changes' }))
  expect(onClose).toHaveBeenCalledTimes(2)
})

test('leaving the page and closing the tab ask too', async () => {
  const { router } = show(SAVED)
  const closeTab = () => {
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    return event.defaultPrevented
  }
  expect(closeTab()).toBe(false)
  await user.type(field('Name'), '!')
  expect(closeTab()).toBe(true)

  void router.navigate('/elsewhere')
  await user.click(await screen.findByRole('button', { name: 'Keep editing' }))
  expect(router.state.location.pathname).toBe('/')
  void router.navigate('/elsewhere')
  await user.click(await screen.findByRole('button', { name: 'Discard changes' }))
  expect(await screen.findByText('Another page')).toBeVisible()
  expect(closeTab()).toBe(false)
})
