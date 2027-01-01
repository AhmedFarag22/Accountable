import { screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { makeContact, makeOrganization, mockApi, Refused, renderAt, setupUser } from '../testing'
import { ContactForm } from './ContactForm'

const LISTS = { 'GET /organizations': [makeOrganization({ id: 1 })] }

let user: ReturnType<typeof setupUser>
beforeEach(() => void (user = setupUser()))

test('a contact starts as a lead', () => {
  mockApi(LISTS)
  renderAt(<ContactForm onClose={vi.fn()} />)
  expect(screen.getByLabelText('Status')).toHaveValue('Lead')
})

test('a contact can be saved with only a name and organization', async () => {
  const calls = mockApi({ ...LISTS, 'POST /contacts': makeContact() })
  const onClose = vi.fn()
  renderAt(<ContactForm onClose={onClose} />)
  // Pasted, because the form is drawn again after every key.
  await user.click(screen.getByLabelText('Name'))
  await user.paste('Mei Tanaka')
  await user.click(screen.getByRole('combobox', { name: 'Organization' }))
  await user.paste('harb')
  await user.click(await screen.findByRole('option', { name: 'Harbor Foods' }))
  await user.click(screen.getByRole('button', { name: 'Add contact' }))
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(calls.find((call) => call.method === 'POST')?.body).toEqual({
    name: 'Mei Tanaka',
    status: 'Lead',
    email: null,
    phone: null,
    job_title: null,
    organization_id: 1,
    new_organization_name: null,
  })
})

test('an email address must look like one', async () => {
  mockApi(LISTS)
  renderAt(<ContactForm onClose={vi.fn()} organization={{ id: 1, name: 'Harbor Foods' }} />)
  await user.type(screen.getByLabelText('Name'), 'Mei')
  await user.type(screen.getByLabelText(/Email/), 'mei@nowhere')
  await user.click(screen.getByRole('button', { name: 'Add contact' }))
  expect(await screen.findByText('Enter an email address like name@company.com.')).toBeVisible()
})

test('a contact with a blank organization has to choose one at the next edit', async () => {
  mockApi(LISTS)
  renderAt(<ContactForm contact={makeContact({ organization_id: null, organization_name: null })} onClose={vi.fn()} />)
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(await screen.findByText('Choose an organization, or type a new name.')).toBeVisible()
})

test('a save works while the browser says it is offline, and a failed one keeps the typing', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  window.dispatchEvent(new Event('offline'))
  let working = false
  mockApi({
    ...LISTS,
    'POST /contacts': () => (working ? makeContact() : new Refused(500, 'Something went wrong and nothing was saved.')),
  })
  const onClose = vi.fn()
  renderAt(<ContactForm onClose={onClose} organization={{ id: 1, name: 'Harbor Foods' }} />)
  await user.type(screen.getByLabelText('Name'), 'Mei')
  await user.click(screen.getByRole('button', { name: 'Add contact' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('nothing was saved')
  expect(screen.getByLabelText('Name')).toHaveValue('Mei')

  working = true
  await user.click(screen.getByRole('button', { name: 'Add contact' }))
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  window.dispatchEvent(new Event('online'))
})

test('"Keep editing" goes back to the organization being typed', async () => {
  mockApi(LISTS)
  renderAt(<ContactForm onClose={vi.fn()} />)
  const organization = screen.getByRole('combobox', { name: 'Organization' })
  await user.type(organization, 'harb')
  // The first closes the list.
  await user.keyboard('{Escape}{Escape}')
  await user.click(await screen.findByRole('button', { name: 'Keep editing' }))
  await waitFor(() => expect(organization).toHaveFocus())
  expect(organization).toHaveValue('harb')
  await user.tab()
  expect(screen.getByLabelText('Status')).toHaveFocus()
})
