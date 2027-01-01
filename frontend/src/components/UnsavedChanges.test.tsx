// Every form is opened from its own page, because the question depends on what else is open there.
import { act, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import type { Activity } from '../api/types'
import { routes } from '../routes'
import { makeContact, makeDeal, makeOrganization, mockApi, Refused, renderRoutes, setupUser } from '../testing'

const CALL: Activity = {
  id: 1,
  type: 'call',
  description: 'Agreed the scope',
  occurred_at: '2026-01-05T09:40:00',
  follow_up_date: null,
  done: false,
  contact_id: 1,
  contact_name: 'Dana Reyes',
  deal_id: null,
  deal_name: null,
  organization_name: 'Harbor Foods',
  created_by_name: 'Jane Smith',
  updated_by_name: null,
}
const RECORDS = {
  'GET /organizations': [makeOrganization({ id: 1 })],
  'GET /contacts': [makeContact({ id: 1 })],
  'GET /deals': [makeDeal({ id: 1 })],
  'GET /contacts/1/timeline': [CALL],
  'GET /deals/1/timeline': [],
}

const DURING_SAVE = { name: 'Leave before the save finishes?' }
const NOT_SAVED = { name: 'Leave without saving?' }

let user: ReturnType<typeof setupUser>
beforeEach(() => void (user = setupUser()))

const press = async (name: string | RegExp) => user.click(await screen.findByRole('button', { name }))
const panel = () => within(screen.getByRole('dialog'))
const logForm = () => within(screen.getByRole('form', { name: 'Log an activity' }))

async function fill(field: HTMLElement, text: string) {
  await user.click(field)
  await user.paste(text)
}

/** Opens a page whose saves wait until `finish` gives the backend's answer. */
function open(path: string, save: string) {
  let finish!: (reply: unknown) => void
  const reply = new Promise<unknown>((resolve) => (finish = resolve))
  const calls = mockApi({ ...RECORDS, [save]: () => reply })
  const { router } = renderRoutes(routes, path)
  return {
    leave: () => void router.navigate('/nothing'),
    finish: (reply: unknown = {}) => act(async () => finish(reply)),
    saves: () => calls.filter((call) => call.method !== 'GET').length,
  }
}

async function changeInPanel(opener: string | RegExp, label: string) {
  await press(opener)
  await screen.findByRole('dialog')
  await fill(panel().getByLabelText(label), ' 2')
}

const savePanel = (name = 'Save changes') => user.click(panel().getByRole('button', { name }))

async function logCall() {
  await fill((await screen.findByRole('form')).querySelector('textarea')!, 'Talked about ovens')
  await user.click(logForm().getByRole('button', { name: 'Log call' }))
}

async function addDeal() {
  await changeInPanel('Add deal', 'Name')
  await user.click(panel().getByRole('combobox', { name: 'Main contact' }))
  await user.paste('Dana')
  await user.click(await screen.findByRole('option', { name: /^Dana Reyes/ }))
  await fill(panel().getByLabelText(/^Value/), '100')
  await user.type(panel().getByLabelText(/^Expected close/), '2099-01-01')
  await savePanel('Add deal')
}

async function addIn(noun: string) {
  await changeInPanel(`Add ${noun}`, 'Name')
  await savePanel(`Add ${noun}`)
}

async function edit(opener: string | RegExp, label: string) {
  await changeInPanel(opener, label)
  await savePanel()
}

const FORMS: [string, string, string, () => Promise<void>][] = [
  ['logging an activity', '/contacts/1', 'POST /activities', logCall],
  ['editing an activity', '/contacts/1', 'PATCH /activities/1', () => edit(/^Edit call/, 'Description')],
  ['adding an organization', '/organizations', 'POST /organizations', () => addIn('organization')],
  ['adding a contact', '/organizations/1', 'POST /contacts', () => addIn('contact')],
  ['adding a deal', '/organizations/1', 'POST /deals', addDeal],
  ['editing an organization', '/organizations/1', 'PATCH /organizations/1', () => edit('Edit', 'Name')],
  ['editing a contact', '/contacts/1', 'PATCH /contacts/1', () => edit('Edit', 'Name')],
  ['editing a deal', '/deals/1', 'PATCH /deals/1', () => edit('Edit', 'Name')],
]

describe.each(FORMS)('leaving during a save while %s (R19)', (_, path, save, startSave) => {
  test('never offers to discard what was sent', async () => {
    const { leave, saves } = open(path, save)
    await startSave()
    leave()
    expect(await screen.findByRole('alertdialog', DURING_SAVE)).toHaveTextContent("leaving won't stop that")
    expect(screen.queryByRole('button', { name: 'Discard changes' })).toBeNull()
    await press('Leave')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeVisible()
    expect(saves()).toBe(1)
  })
})

describe.each(FORMS.slice(0, 3))(
  'a save that ends with the question open while %s (R19)',
  (_, path, save, startSave) => {
    test('opens the page asked for if it worked', async () => {
      const { leave, finish } = open(path, save)
      await startSave()
      leave()
      await screen.findByRole('alertdialog', DURING_SAVE)
      await finish()
      expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeVisible()
      expect(screen.queryByRole('alertdialog')).toBeNull()
    })

    test('says that the changes will be lost if it failed', async () => {
      const { leave, finish } = open(path, save)
      await startSave()
      leave()
      await screen.findByRole('alertdialog', DURING_SAVE)
      await finish(new Refused(500, 'Nothing was saved.'))
      expect(await screen.findByRole('alertdialog', NOT_SAVED)).toBeVisible()
      await press('Keep editing')
      expect(await screen.findByText('Nothing was saved.')).toBeVisible()
    })
  },
)

test("closing a panel asks about its own changes, whatever another form's save is doing", async () => {
  const { finish } = open('/contacts/1', 'POST /activities')
  await logCall()
  await changeInPanel('Edit', 'Name')
  await user.click(panel().getByRole('button', { name: 'Cancel' }))
  expect(await screen.findByRole('alertdialog', NOT_SAVED)).toHaveTextContent("hasn't been saved and will be lost")
  await finish()
  expect(screen.getByRole('alertdialog', NOT_SAVED)).toBeVisible()
  await press('Keep editing')
  expect(panel().getByLabelText('Name')).toHaveValue('Dana Reyes 2')
})

test('leaving during a save says that anything typed in another form will be lost, and still asks about it', async () => {
  const { leave, finish } = open('/contacts/1', 'PATCH /contacts/1')
  await fill((await screen.findByRole('form')).querySelector('textarea')!, 'Half a thought')
  await edit('Edit', 'Name')
  leave()
  expect(await screen.findByRole('alertdialog', DURING_SAVE)).toHaveTextContent(
    "anything else you've typed will be lost either way",
  )
  await finish()
  expect(await screen.findByRole('alertdialog', NOT_SAVED)).toBeVisible()
  await press('Keep editing')
  expect(screen.getByLabelText('Description')).toHaveValue('Half a thought')
})
