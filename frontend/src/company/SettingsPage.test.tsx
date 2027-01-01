import { act, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import type { CompanySettings, CompanySettingsInput } from '../api/company'
import { type Call, mockApi, Refused, renderAt, setupUser } from '../testing'
import { SettingsPage } from './SettingsPage'

const GET = 'GET /company-settings'
const PATCH = 'PATCH /company-settings'

const DETAILS: CompanySettingsInput = {
  name: 'Northwind Trading',
  address: '12 Long Lane\nAlbany, NY 12207',
  email: 'hello@northwind.example.com',
  phone: '(518) 555-0100',
  tax_label: 'VAT',
  tax_rate_thousandths: 8100,
  payment_terms_days: 45,
  quote_prefix: 'Q-',
  invoice_prefix: 'B-',
}
const SAVED: CompanySettings = {
  ...DETAILS,
  updated_at: '2027-01-04T09:40:00',
  updated_by_name: 'Jordan Lee',
  is_sample: false,
}
const BLANK: CompanySettings = {
  name: null,
  address: null,
  email: null,
  phone: null,
  tax_label: null,
  tax_rate_thousandths: null,
  payment_terms_days: null,
  quote_prefix: null,
  invoice_prefix: null,
  updated_at: null,
  updated_by_name: null,
  is_sample: false,
}

let user: ReturnType<typeof setupUser>
beforeEach(() => void (user = setupUser()))

/** Opens the page on a made-up backend that keeps what's saved, as the real one does. */
async function open(settings: CompanySettings, replies: Record<string, unknown> = {}) {
  const backend = { settings }
  const save = ({ body }: Call) =>
    (backend.settings = { ...SAVED, ...body, updated_at: '2027-01-05T14:05:00', updated_by_name: 'Alex Rivera' })
  const calls = mockApi({ [GET]: () => backend.settings, [PATCH]: save, ...replies })
  const view = renderAt(<SettingsPage />)
  await screen.findByRole('button', { name: 'Save changes' })
  return {
    ...view,
    backend,
    save,
    sent: () => calls.filter((call) => call.method === 'PATCH').map((call) => call.body),
  }
}

/** The label without "(optional)". */
const field = (label: string) =>
  screen.getByLabelText<HTMLInputElement>((text) => text.replace(' (optional)', '') === label)

/** Replaces what's in a field, all at once. */
async function fill(label: string, text: string) {
  await user.click(field(label))
  field(label).select()
  if (text) await user.paste(text)
  else await user.keyboard('{Backspace}')
}

const pressSave = () => user.click(screen.getByRole('button', { name: 'Save changes' }))
const comeBackToTheWindow = () => act(async () => void window.dispatchEvent(new Event('visibilitychange')))

/** Leaving the page asks first, because something is unsaved (R19). */
async function expectLeavingToAsk(router: Awaited<ReturnType<typeof open>>['router']) {
  void router.navigate('/elsewhere')
  expect(await screen.findByRole('alertdialog', { name: 'Leave without saving?' })).toBeVisible()
}

test('the whole form is saved as the API expects it, and then nothing is unsaved', async () => {
  const { router, sent } = await open(BLANK)
  await fill('Company name', ' Larkfield ')
  await fill('Address', '48 Larkfield Row\nNew York')
  await fill('Email', 'accounts@larkfield.example.com')
  await fill('Phone', '(212) 555-0142')
  await fill('Tax label', 'Sales tax')
  await fill('Tax rate (%)', '8.500')
  await fill('Payment terms (days)', '30')
  await fill('Quote prefix', 'QT-')
  await fill('Invoice prefix', 'INV-')
  await pressSave()
  expect(await screen.findByText('Settings saved.')).toBeVisible()
  expect(sent()).toEqual([
    {
      name: 'Larkfield',
      address: '48 Larkfield Row\nNew York',
      email: 'accounts@larkfield.example.com',
      phone: '(212) 555-0142',
      tax_label: 'Sales tax',
      tax_rate_thousandths: 8500,
      payment_terms_days: 30,
      quote_prefix: 'QT-',
      invoice_prefix: 'INV-',
    },
  ])
  // The fields show what was saved.
  expect(field('Company name')).toHaveValue('Larkfield')
  expect(field('Tax rate (%)')).toHaveValue('8.5')
  expect(screen.getByText('Last changed by Alex Rivera on Jan 5, 2027 at 2:05 PM.')).toBeVisible()
  await act(async () => router.navigate('/elsewhere'))
  expect(screen.getByText('Another page')).toBeVisible()
})

test('saved settings fill the fields, and saving them unchanged still counts (R58)', async () => {
  const { sent } = await open(SAVED)
  expect(field('Address')).toHaveValue('12 Long Lane\nAlbany, NY 12207')
  expect(field('Tax rate (%)')).toHaveValue('8.1')
  expect(field('Payment terms (days)')).toHaveValue('45')
  await pressSave()
  expect(await screen.findByText(/^Last changed by Alex Rivera/)).toBeVisible()
  expect(sent()).toEqual([DETAILS])
})

const LETTERS = 'Use up to 10 letters, digits and hyphens, such as'
test.each([
  ['Company name', 'This is required.', ' '],
  ['Company name', 'Use 200 characters or fewer.', 'a'.repeat(201)],
  ['Address', 'Use 500 characters or fewer.', 'a'.repeat(501)],
  ['Email', 'Enter an email address like name@company.com.', 'hello@northwind'],
  ['Phone', 'Use 200 characters or fewer.', '1'.repeat(201)],
  ['Tax label', 'Use 50 characters or fewer.', 'a'.repeat(51)],
  ['Tax rate (%)', 'Enter a tax rate from 0 to 100, with up to three decimals.', '150'],
  ['Tax rate (%)', 'Enter a tax rate from 0 to 100, with up to three decimals.', '8.8755'],
  ['Payment terms (days)', 'Enter a whole number of days from 0 to 365.', '400'],
  ['Payment terms (days)', 'Enter a whole number of days from 0 to 365.', '1.5'],
  ['Payment terms (days)', 'Enter a whole number of days from 0 to 365.', '-1'],
  ['Quote prefix', `${LETTERS} QT-.`, 'Q_'],
  ['Quote prefix', `${LETTERS} QT-.`, 'ABCDEFGH-12'],
  ['Invoice prefix', `${LETTERS} INV-.`, 'É-'],
])('%s: "%s" shows beside the field, and nothing is sent (R56)', async (label, message, text) => {
  const { sent } = await open(SAVED)
  await fill(label, text)
  await pressSave()
  expect(field(label)).toHaveAccessibleDescription(message)
  expect(field(label)).toBeInvalid()
  expect(field(label)).toHaveFocus()
  expect(sent()).toEqual([])
})

test('the largest values are accepted, and only the company name is required', async () => {
  const { sent } = await open(BLANK)
  await fill('Company name', 'a'.repeat(200))
  await fill('Tax rate (%)', '100')
  await fill('Payment terms (days)', '365')
  await fill('Quote prefix', 'ABCDEFGH-1')
  await pressSave()
  await screen.findByText('Settings saved.')
  const { name, tax_rate_thousandths, payment_terms_days, quote_prefix, ...others } = sent()[0]!
  expect([name, tax_rate_thousandths, payment_terms_days, quote_prefix]).toEqual([
    'a'.repeat(200),
    100_000,
    365,
    'ABCDEFGH-1',
  ])
  expect(Object.values(others)).toEqual([null, null, null, null, null])
})

test('a refusal from the backend shows beside its field and keeps what was typed (R5)', async () => {
  const refused = new Refused(422, 'Check the highlighted fields.', {
    tax_rate_thousandths: 'Made-up rate problem.',
    payment_terms_days: 'Made-up terms problem.',
  })
  const { router } = await open(SAVED, { [PATCH]: refused })
  await fill('Tax rate (%)', '9.5')
  await pressSave()
  expect(await screen.findByRole('alert')).toHaveTextContent('Check the highlighted fields.')
  expect(field('Tax rate (%)')).toHaveAccessibleDescription('Made-up rate problem.')
  expect(field('Payment terms (days)')).toHaveAccessibleDescription('Made-up terms problem.')
  expect(field('Tax rate (%)')).toHaveValue('9.5')
  expect(screen.queryByText('Settings saved.')).toBeNull()
  await expectLeavingToAsk(router)
})

test.each([
  ['sample data', { updated_by_name: 'Sample data', is_sample: true }, 'Sample data, added on Jan 4, 2027 at 9:40 AM.'],
  ['a teammate', {}, 'Last changed by Jordan Lee on Jan 4, 2027 at 9:40 AM.'],
  // Someone whose email is sample.data@ has the same name.
  [
    'a teammate called Sample Data',
    { updated_by_name: 'Sample data' },
    'Last changed by Sample data on Jan 4, 2027 at 9:40 AM.',
  ],
  ['nobody yet', BLANK, 'Nobody has filled in these details yet.'],
])('the page says who last changed the settings: %s (R58, R59)', async (_, changes, line) => {
  await open({ ...SAVED, ...changes })
  expect(screen.getByText(line)).toBeVisible()
})

test.each([
  ['0', 0],
  ['', null],
])('"%s" is shown and saved apart from the other of blank and 0', async (shown, value) => {
  const { sent } = await open({ ...SAVED, tax_rate_thousandths: value, payment_terms_days: value })
  expect(field('Tax rate (%)')).toHaveValue(shown)
  expect(field('Payment terms (days)')).toHaveValue(shown)
  await pressSave()
  await screen.findByText('Settings saved.')
  expect(sent()[0]).toMatchObject({ tax_rate_thousandths: value, payment_terms_days: value })
  expect(field('Tax rate (%)')).toHaveValue(shown)
})

const TEAMMATES = { ...SAVED, name: 'Renamed by Sam', phone: '1', updated_by_name: 'Sam Patel' }

test("with nothing unsaved, a teammate's changes reach the fields (R57)", async () => {
  const { backend } = await open(SAVED)
  backend.settings = TEAMMATES
  await comeBackToTheWindow()
  expect(await screen.findByText(/^Last changed by Sam Patel/)).toBeVisible()
  expect(field('Company name')).toHaveValue('Renamed by Sam')
  expect(field('Phone')).toHaveValue('1')
})

test("with something unsaved, every field stays as it is and the line shows the teammate's name (R57)", async () => {
  const { backend, router } = await open(SAVED)
  await fill('Company name', 'Half a thought')
  backend.settings = TEAMMATES
  await comeBackToTheWindow()
  expect(await screen.findByText(/^Last changed by Sam Patel/)).toBeVisible()
  expect(field('Company name')).toHaveValue('Half a thought')
  expect(field('Phone')).toHaveValue('(518) 555-0100')
  await expectLeavingToAsk(router)
})

test("once what was typed is put back, a teammate's changes reach the fields at the next visit", async () => {
  const { backend } = await open(SAVED)
  await fill('Phone', '2')
  backend.settings = TEAMMATES
  await comeBackToTheWindow()
  await screen.findByText(/^Last changed by Sam Patel/)
  await fill('Phone', SAVED.phone!)
  expect(field('Company name')).toHaveValue(SAVED.name)
  await comeBackToTheWindow()
  await waitFor(() => expect(field('Company name')).toHaveValue('Renamed by Sam'))
  expect(field('Phone')).toHaveValue('1')
})

test('a message beside a field stays when the same values are loaded again', async () => {
  await open(BLANK)
  await pressSave()
  await comeBackToTheWindow()
  expect(field('Company name')).toHaveAccessibleDescription('This is required.')
})

/** Saves these changes, and types in the phone number before the backend has answered. */
async function typeDuringASave(changes: Record<string, string>, phone: string) {
  let isSaving = false
  let answer = () => {}
  const waiting = new Promise<void>((resolve) => (answer = resolve))
  const view = await open(SAVED, {
    [PATCH]: async (call: Call) => {
      await waiting
      return view.save(call)
    },
    // Loading again takes a moment, so what was saved reaches the page before the save has finished.
    [GET]: async () => {
      if (!isSaving) return SAVED
      await new Promise((resolve) => setTimeout(resolve, 20))
      return view.backend.settings
    },
  })
  for (const [label, text] of Object.entries(changes)) await fill(label, text)
  isSaving = true
  await pressSave()
  expect(screen.getByRole('button', { name: 'Saving' })).toBeDisabled()
  await fill('Phone', phone)
  await act(async () => answer())
  await screen.findByText('Settings saved.')
  return view
}

test('text typed during a save stays, and counts as unsaved', async () => {
  const { router, sent } = await typeDuringASave({ 'Tax rate (%)': '8.500', Phone: '2' }, '3')
  expect(sent()[0]).toMatchObject({ phone: '2' })
  expect(field('Phone')).toHaveValue('3')
  expect(field('Tax rate (%)')).toHaveValue('8.5')
  await expectLeavingToAsk(router)
})

test('putting a field back as it was during a save counts as unsaved too', async () => {
  const { router } = await typeDuringASave({ Phone: '2' }, SAVED.phone!)
  expect(field('Phone')).toHaveValue(SAVED.phone)
  await expectLeavingToAsk(router)
})

test("a teammate's save that arrives with this one's reply reaches the fields", async () => {
  const { backend } = await open(SAVED, {
    [PATCH]: () => {
      backend.settings = TEAMMATES
      return { ...SAVED, phone: '2', updated_by_name: 'Alex Rivera' }
    },
  })
  await fill('Phone', '2')
  await pressSave()
  await screen.findByText('Settings saved.')
  expect(screen.getByText(/^Last changed by Sam Patel/)).toBeVisible()
  await waitFor(() => expect(field('Phone')).toHaveValue('1'))
})

test('a save shows even when the settings cannot be loaded again', async () => {
  let working = true
  await open(SAVED, {
    [GET]: () => (working ? SAVED : new Refused(500, 'Something went wrong.')),
    [PATCH]: ({ body }: Call) => {
      working = false
      return { ...SAVED, ...body, updated_by_name: 'Alex Rivera' }
    },
  })
  await fill('Phone', '2')
  await pressSave()
  expect(await screen.findByText('Settings saved.')).toBeVisible()
  expect(field('Phone')).toHaveValue('2')
  expect(screen.getByText(/^Last changed by Alex Rivera/)).toBeVisible()
})

/** A reply that waits until the test gives it. */
function held<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((give) => (resolve = give))
  return { promise, resolve }
}

/** Changes the phone number, saves, and leaves before the backend has answered. `finish` lets it answer. */
async function leaveDuringASave(phone: string, reply?: Refused) {
  const { promise: waiting, resolve: finish } = held<void>()
  const view = await open(SAVED, {
    [PATCH]: async (call: Call) => {
      await waiting
      return reply ?? view.save(call)
    },
  })
  await fill('Phone', phone)
  await pressSave()
  void view.router.navigate('/elsewhere')
  const question = await screen.findByRole('alertdialog')
  return { ...view, question, finish: () => act(async () => finish()) }
}

const LEAVE_DURING_SAVE = 'Leave before the save finishes?'

test('leaving during a save never offers to discard it, and the save goes on (R19)', async () => {
  const { question, backend, finish } = await leaveDuringASave('2')
  expect(question).toHaveAccessibleName(LEAVE_DURING_SAVE)
  expect(question).toHaveTextContent("leaving won't stop that")
  expect(screen.queryByRole('button', { name: 'Discard changes' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Leave' }))
  expect(await screen.findByText('Another page')).toBeVisible()
  await finish()
  expect(backend.settings.phone).toBe('2')
})

test('once the save works, the page asked for opens without an answer (R19)', async () => {
  const { finish } = await leaveDuringASave('2')
  await finish()
  expect(await screen.findByText('Another page')).toBeVisible()
  expect(screen.queryByRole('alertdialog')).toBeNull()
})

test('if the save fails while the question is open, it says that the changes will be lost (R19)', async () => {
  const { finish } = await leaveDuringASave('2', new Refused(500, 'Something went wrong.'))
  await finish()
  expect(await screen.findByRole('alertdialog', { name: 'Leave without saving?' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Keep editing' }))
  expect(field('Phone')).toHaveValue('2')
  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong.')
})

/** Opens the page, leaves, and comes back while `reply` is what the backend answers. */
async function comeBackToThePage(reply: () => unknown) {
  let isBack = false
  const view = await open(SAVED, { [GET]: () => (isBack ? reply() : SAVED) })
  await act(async () => view.router.navigate('/elsewhere'))
  isBack = true
  await act(async () => view.router.navigate('/'))
  return view
}

test('on coming back, the old settings are never shown while the latest ones load', async () => {
  const { promise, resolve } = held<CompanySettings>()
  await comeBackToThePage(() => promise)
  expect(screen.getByRole('status')).toHaveTextContent('Loading the settings')
  expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull()
  expect(screen.queryByText(/^Last changed by/)).toBeNull()
  await act(async () => resolve(TEAMMATES))
  expect(await screen.findByDisplayValue('Renamed by Sam')).toBeVisible()
  expect(screen.getByText(/^Last changed by Sam Patel/)).toBeVisible()
})

test('on coming back, a failed load shows the problem and not the old settings (R5)', async () => {
  await comeBackToThePage(() => new Refused(500, 'Something went wrong.'))
  expect(await screen.findByRole('alert')).toHaveTextContent("Your settings couldn't be loaded")
  expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull()
})

test('a save that ends after leaving is not kept to show as current later', async () => {
  const { backend, router, finish } = await leaveDuringASave('2')
  await user.click(screen.getByRole('button', { name: 'Leave' }))
  await finish()
  backend.settings = TEAMMATES
  await act(async () => void router.navigate('/'))
  expect(screen.queryByDisplayValue('2')).toBeNull()
  expect(await screen.findByDisplayValue('Renamed by Sam')).toBeVisible()
})

test('a save that ends after coming back reaches the fields, even if the settings loaded are older', async () => {
  const { promise: loading, resolve: load } = held<CompanySettings>()
  const { promise: saving, resolve: save } = held<CompanySettings>()
  let loads = 0
  const saved = { ...SAVED, phone: '2', updated_by_name: 'Alex Rivera' }
  const { router } = await open(SAVED, {
    [GET]: () => [SAVED, loading][loads++] ?? new Refused(500, 'Something went wrong.'),
    [PATCH]: () => saving,
  })
  await fill('Phone', '2')
  await pressSave()
  void router.navigate('/elsewhere')
  await user.click(await screen.findByRole('button', { name: 'Leave' }))
  await act(async () => void router.navigate('/'))
  await act(async () => save(saved))
  await act(async () => load(SAVED))
  expect(await screen.findByText(/^Last changed by Alex Rivera/)).toBeVisible()
  expect(field('Phone')).toHaveValue('2')
})

test('it shows that it is loading, and a failed load can be tried again (R5)', async () => {
  let reply: unknown = new Refused(500, 'Something went wrong.')
  mockApi({ [GET]: () => reply })
  renderAt(<SettingsPage />)
  expect(screen.getByRole('heading', { name: 'Settings' })).toBeVisible()
  expect(screen.getByRole('status')).toHaveTextContent('Loading the settings')
  expect(await screen.findByRole('alert')).toHaveTextContent("Your settings couldn't be loaded")
  expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull()
  reply = SAVED
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByDisplayValue('Northwind Trading')).toBeVisible()
})
