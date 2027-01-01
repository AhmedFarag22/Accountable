import { screen, waitFor, within } from '@testing-library/react'
import { useRef, useState } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { currentTheme, setTheme } from '../lib/mode'
import { currentSession } from '../sign-in/session'
import { renderAt, setupUser } from '../testing'
import { useUnsavedChanges } from './UnsavedChanges'
import { UserMenu } from './UserMenu'

let user: ReturnType<typeof setupUser>

beforeEach(() => {
  user = setupUser()
  setTheme('light')
})

const button = () => screen.getByRole('button', { name: /^Your menu/, hidden: true })
const theme = (name: string) => screen.getByRole('menuitemradio', { name })
const settings = () => screen.getByRole('menuitem', { name: 'Settings' })
const signOut = () => user.click(screen.getByRole('menuitem', { name: 'Sign out' }))
const watchSignOut = () => vi.spyOn(currentSession(), 'signOut')

async function openMenu() {
  await user.click(button())
  return screen.findByRole('menu')
}

test("the button has the person's initials, and the menu their name and email (R48)", async () => {
  renderAt(<UserMenu />)
  expect(button()).toHaveTextContent(/^AR$/)
  expect(button()).toHaveAccessibleName('Your menu, Alex Rivera')
  const menu = await openMenu()
  expect(screen.getByText('Alex Rivera')).toBeVisible()
  expect(screen.getByText('alex.rivera@example.com')).toBeVisible()
  expect(menu).toHaveAccessibleDescription('Alex Rivera alex.rivera@example.com')
})

test('the current theme is ticked, and choosing another leaves the menu open (R48)', async () => {
  setTheme('dark')
  renderAt(<UserMenu />)
  await openMenu()
  const group = within(screen.getByRole('group', { name: 'Theme' }))
  expect(group.getAllByRole('menuitemradio').map((item) => item.textContent)).toEqual(['Light', 'Dark', 'System'])
  const expectTicked = (name: string) => {
    for (const other of ['Light', 'Dark', 'System']) {
      if (other === name) expect(theme(other)).toBeChecked()
      else expect(theme(other)).not.toBeChecked()
      expect(theme(other).querySelectorAll('svg')).toHaveLength(other === name ? 2 : 1)
    }
  }
  expectTicked('Dark')
  await user.click(theme('Light'))
  expectTicked('Light')
  expect(currentTheme()).toBe('light')
  await user.click(theme('Light'))
  expectTicked('Light')
  expect(currentTheme()).toBe('light')
})

test('"Settings" comes first, and opens the page (R48)', async () => {
  const { router } = renderAt(<UserMenu />)
  const menu = await openMenu()
  expect([...menu.querySelectorAll('[role^=menuitem]')].map((item) => item.textContent)).toEqual([
    'Settings',
    'Light',
    'Dark',
    'System',
    'Sign out',
  ])
  await user.click(settings())
  expect(router.state.location.pathname).toBe('/settings')
  expect(screen.queryByRole('menu')).toBeNull()
})

test('everything in the menu works by keyboard, and Escape goes back to the button (R6)', async () => {
  const signedOut = watchSignOut()
  renderAt(<UserMenu />)
  await user.tab()
  expect(button()).toHaveFocus()
  await user.keyboard('{Enter}')
  await waitFor(() => expect(settings()).toHaveFocus())
  await user.keyboard('{ArrowDown}')
  expect(theme('Light')).toHaveFocus()
  await user.keyboard('{ArrowDown}{Enter}')
  expect(currentTheme()).toBe('dark')
  expect(theme('Dark')).toBeChecked()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('menu')).toBeNull()
  await waitFor(() => expect(button()).toHaveFocus())

  await user.keyboard('{Enter}')
  await screen.findByRole('menu')
  await user.keyboard('{End}{Enter}')
  expect(signedOut).toHaveBeenCalledOnce()
})

test('with nothing unsaved, signing out asks nothing', async () => {
  const signedOut = watchSignOut()
  renderAt(<UserMenu />)
  await openMenu()
  await signOut()
  expect(signedOut).toHaveBeenCalledOnce()
  expect(screen.queryByRole('alertdialog')).toBeNull()
})

function Form({ label }: { label: string }) {
  const [text, setText] = useState('')
  const form = useRef<HTMLFormElement>(null)
  useUnsavedChanges(text !== '', form)
  return (
    <form ref={form}>
      <input aria-label={label} value={text} onChange={(event) => setText(event.target.value)} />
    </form>
  )
}

const renderWithForms = () =>
  renderAt(
    <>
      <UserMenu />
      <Form label="First" />
      <Form label="Second" />
    </>,
  )

test.each(['First', 'Second'])('signing out asks before losing what was typed in the %s form (R19)', async (label) => {
  const signedOut = watchSignOut()
  renderWithForms()
  await user.type(screen.getByLabelText(label), 'a')
  await openMenu()
  await signOut()
  expect(await screen.findByRole('alertdialog', { name: 'Leave without saving?' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Keep editing' }))
  expect(signedOut).not.toHaveBeenCalled()
  expect(screen.getByLabelText(label)).toHaveValue('a')
})

test('opening the settings asks before losing what was typed (R19)', async () => {
  const { router } = renderWithForms()
  await user.type(screen.getByLabelText('First'), 'a')
  await openMenu()
  await user.click(settings())
  await user.click(await screen.findByRole('button', { name: 'Keep editing' }))
  expect(router.state.location.pathname).toBe('/')
  expect(screen.getByLabelText('First')).toHaveValue('a')

  await openMenu()
  await user.click(settings())
  await user.click(await screen.findByRole('button', { name: 'Discard changes' }))
  expect(router.state.location.pathname).toBe('/settings')
})

test('signing out asks about an earlier form when a later one has been cleared (R19)', async () => {
  const signedOut = watchSignOut()
  renderWithForms()
  await user.type(screen.getByLabelText('First'), 'a')
  await user.type(screen.getByLabelText('Second'), 'b')
  await user.clear(screen.getByLabelText('Second'))
  await openMenu()
  await signOut()
  expect(await screen.findByRole('alertdialog', { name: 'Leave without saving?' })).toBeVisible()
  expect(signedOut).not.toHaveBeenCalled()
})

test('discarding the changes signs out', async () => {
  const signedOut = watchSignOut()
  renderWithForms()
  await user.type(screen.getByLabelText('First'), 'a')
  await openMenu()
  await signOut()
  await user.click(await screen.findByRole('button', { name: 'Discard changes' }))
  expect(signedOut).toHaveBeenCalledOnce()
})

test('a sign-out that fails says so', async () => {
  watchSignOut().mockRejectedValue(new DOMException('Storage is blocked', 'SecurityError'))
  renderAt(<UserMenu />)
  await openMenu()
  await signOut()
  expect(await screen.findByRole('alert')).toHaveTextContent("You couldn't be signed out.")
})
