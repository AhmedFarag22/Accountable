import { act, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { createAppRouter, routes } from './routes'
import { Entrance } from './sign-in/entrance'
import { SignInGate } from './sign-in/SignInGate'
import { currentSession } from './sign-in/session'
import { makeContact, mockApi, renderRoutes, setupUser } from './testing'

test('an unknown address says so and links to the dashboard', async () => {
  renderRoutes(routes, '/nothing-here')
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  await setupUser().click(screen.getByRole('link', { name: 'Go to the dashboard' }))
  expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
})

test.each(['/', '/contacts', '/deals/5', '/pipeline', '/settings', '/nothing-here'])(
  'signed out, %s shows the sign-in screen and asks for no records (R44)',
  async (path) => {
    window.history.replaceState(null, '', path)
    const calls = mockApi({ 'GET /sign-in-settings': { practice: true, teammates: [] } })
    const entrance = new Entrance(createAppRouter)
    render(<SignInGate entrance={entrance} />)
    await act(entrance.start)
    expect(screen.getByRole('region', { name: 'Sign in' })).toBeVisible()
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(calls).toHaveLength(1)
  },
)

test('an edit form belongs to its own contact, so going back to another one closes it', async () => {
  const user = setupUser()
  mockApi({
    'GET /organizations': [],
    'GET /contacts': [makeContact({ id: 7 }), makeContact({ id: 8, name: 'Omar Haddad' })],
    'GET /deals': [],
    'GET /contacts/7/timeline': [],
    'GET /contacts/8/timeline': [],
  })
  const { router } = renderRoutes(routes, '/contacts/7')
  await screen.findByRole('heading', { name: 'Dana Reyes' })
  await act(async () => router.navigate('/contacts/8'))
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  expect(await screen.findByLabelText('Name')).toHaveValue('Omar Haddad')
  await act(async () => router.navigate(-1))
  expect(await screen.findByRole('heading', { name: 'Dana Reyes' })).toBeVisible()
  expect(screen.queryByRole('dialog')).toBeNull()
})

const topBarSearch = () => screen.getByRole('combobox', { name: 'Search organizations, contacts, deals and products' })

const userMenu = () => screen.getByRole('button', { name: 'Your menu, Alex Rivera' })

test('the search and the user menu are in the top bar on every page (R48, R49)', async () => {
  mockApi({
    'GET /organizations': [],
    'GET /contacts': [],
    'GET /deals': [],
    'GET /products': [],
    'GET /company-settings': {},
  })
  const { router } = renderRoutes(routes, '/nothing-here')
  const box = topBarSearch()
  const menu = userMenu()
  for (const path of [
    '/organizations',
    '/organizations/1',
    '/contacts',
    '/contacts/1',
    '/deals',
    '/deals/1',
    '/pipeline',
    '/products',
    '/products/1',
    '/settings',
  ]) {
    await act(async () => router.navigate(path))
    expect(topBarSearch(), path).toBe(box)
    expect(userMenu(), path).toBe(menu)
  }
})

test('/settings has its own title, and no section is marked as the current one (R1)', async () => {
  mockApi({ 'GET /company-settings': { name: 'Northwind Trading' } })
  renderRoutes(routes, '/settings')
  expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
  expect(await screen.findByLabelText('Company name')).toHaveValue('Northwind Trading')
  expect(document.title).toBe('Settings | Accountable')
  const sections = within(screen.getByRole('navigation', { name: 'Sections' })).getAllByRole('link')
  expect(sections).toHaveLength(6)
  for (const section of sections) expect(section).not.toHaveAttribute('aria-current')
})

/** Types a description for a contact's activity, then opens another contact from the search. */
async function typeThenOpenAnother() {
  const user = setupUser()
  mockApi({
    'GET /contacts': [makeContact({ id: 7 }), makeContact({ id: 8, name: 'Omar Haddad' })],
    'GET /deals': [],
    'GET /contacts/7/timeline': [],
    'GET /contacts/8/timeline': [],
    'GET /search?q=omar': {
      organizations: { total: 0, shown: [] },
      contacts: { total: 1, shown: [{ id: 8, name: 'Omar Haddad', organization_name: null }] },
      deals: { total: 0, shown: [] },
      products: { total: 0, shown: [] },
    },
  })
  const { router } = renderRoutes(routes, '/contacts/7')
  await user.click(await screen.findByLabelText('Description'))
  await user.paste('Agreed the scope')
  await user.click(topBarSearch())
  await user.paste('omar')
  await user.click(await screen.findByRole('option', { name: 'Omar Haddad' }))
  return { user, router }
}

test('opening a search result asks before losing what was typed (R19)', async () => {
  const { user, router } = await typeThenOpenAnother()
  await user.click(await screen.findByRole('button', { name: 'Keep editing' }))
  expect(router.state.location.pathname).toBe('/contacts/7')
  expect(screen.getByLabelText('Description')).toHaveValue('Agreed the scope')
})

test('discarding what was typed opens the search result', async () => {
  const { user } = await typeThenOpenAnother()
  await user.click(await screen.findByRole('button', { name: 'Discard changes' }))
  expect(await screen.findByRole('heading', { name: 'Omar Haddad' })).toBeVisible()
})

test('signing out from the menu asks before losing what was typed on the page (R19)', async () => {
  const user = setupUser()
  const signedOut = vi.spyOn(currentSession(), 'signOut')
  mockApi({ 'GET /contacts': [makeContact({ id: 7 })], 'GET /deals': [], 'GET /contacts/7/timeline': [] })
  renderRoutes(routes, '/contacts/7')
  await user.click(await screen.findByLabelText('Description'))
  await user.paste('Agreed the scope')
  const signOut = async () => {
    await user.click(userMenu())
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
  }

  await signOut()
  await user.click(await screen.findByRole('button', { name: 'Keep editing' }))
  expect(signedOut).not.toHaveBeenCalled()
  expect(screen.getByLabelText('Description')).toHaveValue('Agreed the scope')

  await signOut()
  await user.click(await screen.findByRole('button', { name: 'Discard changes' }))
  expect(signedOut).toHaveBeenCalledOnce()
})
