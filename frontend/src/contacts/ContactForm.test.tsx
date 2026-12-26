import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { makeContact, makeOrganization, mockApi, Refused, renderAt } from '../testing'
import { ContactForm } from './ContactForm'

const LISTS = { 'GET /organizations': [makeOrganization({ id: 1 })] }

test('a contact starts as a lead and can be saved with only a name and organization', async () => {
  const calls = mockApi({ ...LISTS, 'POST /contacts': makeContact() })
  const onClose = vi.fn()
  renderAt(<ContactForm onClose={onClose} />)
  await userEvent.type(screen.getByLabelText('Name'), 'Mei Tanaka')
  await userEvent.type(screen.getByRole('combobox', { name: 'Organization' }), 'harb')
  await userEvent.click(await screen.findByRole('option', { name: 'Harbor Foods' }))
  await userEvent.click(screen.getByRole('button', { name: 'Add contact' }))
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
  await userEvent.type(screen.getByLabelText('Name'), 'Mei')
  await userEvent.type(screen.getByLabelText(/Email/), 'mei@nowhere')
  await userEvent.click(screen.getByRole('button', { name: 'Add contact' }))
  expect(await screen.findByText('Enter an email address like name@company.com.')).toBeVisible()
})

test('a contact with a blank organization has to choose one at the next edit', async () => {
  mockApi(LISTS)
  renderAt(<ContactForm contact={makeContact({ organization_id: null, organization_name: null })} onClose={vi.fn()} />)
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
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
  await userEvent.type(screen.getByLabelText('Name'), 'Mei')
  await userEvent.click(screen.getByRole('button', { name: 'Add contact' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('nothing was saved')
  expect(screen.getByLabelText('Name')).toHaveValue('Mei')

  working = true
  await userEvent.click(screen.getByRole('button', { name: 'Add contact' }))
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  window.dispatchEvent(new Event('online'))
})
