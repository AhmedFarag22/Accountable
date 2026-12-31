import { type QueryClient, useMutation, useQuery } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import { createBrowserRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { errorMessage, request } from '../api/client'
import { usePerson } from '../api/me'
import { SidePanel } from '../components/Dialogs'
import { today } from '../lib/dates'
import { setupUser } from '../testing'
import { Entrance } from './entrance'
import { currentSession } from './session'
import { SignInGate } from './SignInGate'

const SAVED_AS = 'accountable-practice-token'
const ALEX = { name: 'Alex Rivera', email: 'alex.rivera@example.com', initials: 'AR' }
const JORDAN = { name: 'Jordan Lee', email: 'jordan.lee@example.com', initials: 'JL' }

/** A stand-in backend. A token is "for" and the email, until `ended` has it. */
let ended: Set<string>
let failing: string | null
let time_zone: string
let calls: string[]
/** Saves wait for this before they're answered. */
let saving: Promise<void>

function answer(path: string, options: RequestInit): Response {
  if (path === failing) return Response.json({ message: 'Try again in a minute.' }, { status: 503 })
  if (path === '/api/sign-in-settings') return Response.json({ practice: true, teammates: [ALEX, JORDAN] })
  if (path === '/api/practice/sign-in')
    return Response.json({ token: `for ${JSON.parse(String(options.body)).email}`, storage_key: SAVED_AS })
  const token = new Headers(options.headers).get('Authorization')?.replace('Bearer ', '') ?? ''
  const person = [ALEX, JORDAN].find(({ email }) => token === `for ${email}`)
  if (!person || ended.has(token)) return Response.json({ message: 'Sign in.' }, { status: 401 })
  return Response.json(path === '/api/me' ? { ...person, time_zone } : `${person.name}'s deals`)
}

function Dashboard() {
  return (
    <h1>
      Dashboard for {usePerson().name} on {today()}
    </h1>
  )
}

function EditDeal() {
  const deals = useQuery({ queryKey: ['deals'], queryFn: () => request<string>('GET', '/deals') })
  const save = useMutation({ mutationFn: (name: string) => request('PATCH', '/deals/5', { name }) })
  return (
    <>
      <p>{deals.data}</p>
      <SidePanel title="Edit deal" onClose={() => {}}>
        <input aria-label="Name" />
        <button onClick={() => save.mutate('Kitchen refit')}>Save changes</button>
        {save.isError && <p>{errorMessage(save.error)}</p>}
      </SidePanel>
    </>
  )
}

const createRouter = () =>
  createBrowserRouter([
    { path: '/', element: <Dashboard /> },
    { path: '/deals/:id', element: <EditDeal /> },
  ])

async function open(path: string) {
  window.history.replaceState(null, '', path)
  const entrance = new Entrance(createRouter)
  render(<SignInGate entrance={entrance} />)
  await act(entrance.start)
  return entrance
}

/** What the browser does here when another tab changes what's saved. */
function changeInAnotherTab(token: string | null) {
  if (token) localStorage.setItem(SAVED_AS, token)
  else localStorage.removeItem(SAVED_AS)
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key: SAVED_AS })))
}

const choose = (name: string) => user.click(screen.getByRole('button', { name }))
const signInScreen = () => screen.findByRole('region', { name: 'Sign in' })

let user: ReturnType<typeof setupUser>
beforeEach(() => {
  user = setupUser()
  ended = new Set()
  failing = null
  time_zone = ''
  calls = []
  saving = Promise.resolve()
  vi.stubGlobal('fetch', async (path: string, options: RequestInit = {}) => {
    calls.push(`${options.method} ${path}`)
    if (options.method === 'PATCH') await saving
    return answer(path, options)
  })
})
// Every tab opened by a test hears about this, so it can't affect the next one.
afterEach(() => changeInAnotherTab(null))

/** Types in the panel, then saves after the session has ended. */
async function endSessionWhileEditing() {
  localStorage.setItem(SAVED_AS, `for ${ALEX.email}`)
  await open('/deals/5')
  await user.type(await screen.findByLabelText('Name'), 'Kitchen refit')
  ended.add(`for ${ALEX.email}`)
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  return screen.findByRole('dialog', { name: 'Sign in again' })
}

test('signed out, an address shows only the sign-in screen, then the page asked for opens', async () => {
  await open('/deals/5')
  expect(await signInScreen()).toHaveTextContent('Practice data. Choose who to sign in as.')
  expect(screen.queryByLabelText('Email')).toBeNull()
  expect(screen.queryByRole('dialog', { name: 'Edit deal' })).toBeNull()
  await choose('Alex Rivera')
  expect(await screen.findByRole('dialog', { name: 'Edit deal' })).toBeVisible()
  expect(window.location.pathname).toBe('/deals/5')
  expect(screen.queryByRole('region', { name: 'Sign in' })).toBeNull()
})

test("someone is still signed in when the app opens again, with the date in the team's zone", async () => {
  localStorage.setItem(SAVED_AS, `for ${ALEX.email}`)
  // Always a day apart from each other, so one of them differs from this computer's date.
  for (const zone of ['Pacific/Kiritimati', 'Pacific/Niue']) {
    time_zone = zone
    await open('/')
    const date = new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(new Date())
    expect(await screen.findByRole('heading', { name: `Dashboard for Alex Rivera on ${date}` })).toBeVisible()
  }
})

test("a teammate who can't be signed in is told why", async () => {
  await open('/')
  await signInScreen()
  failing = '/api/practice/sign-in'
  await choose('Alex Rivera')
  expect(await screen.findByRole('alert')).toHaveTextContent('Try again in a minute.')
  expect(screen.getByRole('button', { name: 'Alex Rivera' })).toBeEnabled()
})

test.each(['/api/sign-in-settings', '/api/me'])('when %s fails, the app says so and tries again', async (path) => {
  localStorage.setItem(SAVED_AS, `for ${ALEX.email}`)
  failing = path
  await open('/')
  expect(await screen.findByRole('alert')).toHaveTextContent('Try again in a minute.')
  failing = null
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('heading', { name: /Dashboard for Alex Rivera/ })).toBeVisible()
})

test('signing in again keeps the page and what was typed, and loads records again but never resends a save', async () => {
  const dialog = await endSessionWhileEditing()
  calls = []
  await user.keyboard('{Escape}')
  expect(dialog).toBeVisible()
  ended.clear()
  await user.click(within(dialog).getByRole('button', { name: 'Alex Rivera' }))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Sign in again' })).toBeNull())
  expect(screen.getByLabelText('Name')).toHaveValue('Kitchen refit')
  await waitFor(() => expect(calls).toContain('GET /api/deals'))
  expect(calls).not.toContain('PATCH /api/deals/5')
  expect(window.location.pathname).toBe('/deals/5')
})

test('someone else who signs in there starts on the dashboard, with nothing left over', async () => {
  const dialog = await endSessionWhileEditing()
  expect(screen.getByText("Alex Rivera's deals")).toBeInTheDocument()
  await user.click(within(dialog).getByRole('button', { name: 'Jordan Lee' }))
  expect(await screen.findByRole('heading', { name: /Dashboard for Jordan Lee/ })).toBeVisible()
  expect(window.location.pathname).toBe('/')
  expect(screen.queryByLabelText('Name')).toBeNull()

  // Nothing Alex loaded shows, even before Jordan's own has arrived.
  failing = '/api/deals'
  act(() => {
    window.history.pushState(null, '', '/deals/5')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  expect(await screen.findByLabelText('Name')).toHaveValue('')
  expect(screen.queryByText("Alex Rivera's deals")).toBeNull()
})

test('signing out closes the page, and the next person starts on the dashboard', async () => {
  localStorage.setItem(SAVED_AS, `for ${ALEX.email}`)
  await open('/deals/5')
  await screen.findByRole('dialog', { name: 'Edit deal' })
  await act(() => currentSession().signOut())
  await signInScreen()
  expect(localStorage.getItem(SAVED_AS)).toBeNull()
  await choose('Jordan Lee')
  expect(await screen.findByRole('heading', { name: /Dashboard for Jordan Lee/ })).toBeVisible()
})

test('this tab follows another one that signs out, then in as someone else', async () => {
  localStorage.setItem(SAVED_AS, `for ${ALEX.email}`)
  await open('/deals/5')
  await screen.findByRole('dialog', { name: 'Edit deal' })
  changeInAnotherTab(null)
  await signInScreen()
  changeInAnotherTab(`for ${JORDAN.email}`)
  expect(await screen.findByRole('heading', { name: /Dashboard for Jordan Lee/ })).toBeVisible()
})

/** Every record that's loaded, and everything that was sent to be saved. */
const keptBy = (client: QueryClient) => [
  ...client
    .getQueryCache()
    .getAll()
    .map(({ state }) => state.data),
  ...client
    .getMutationCache()
    .getAll()
    .map(({ state }) => state.variables),
]

test.each([
  { how: 'signing out', next: null },
  { how: 'someone else signing in', next: `for ${JORDAN.email}` },
])("$how removes the last person's records from memory, even during a save (R48)", async ({ next }) => {
  localStorage.setItem(SAVED_AS, `for ${ALEX.email}`)
  const { state } = await open('/deals/5')
  if (state.at !== 'signed-in') throw new Error('Alex is not signed in.')
  await screen.findByText("Alex Rivera's deals")
  let answerSave = () => {}
  saving = new Promise((resolve) => (answerSave = resolve))
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  const { client } = state.visit
  expect(keptBy(client)).toEqual(["Alex Rivera's deals", 'Kitchen refit'])

  calls = []
  changeInAnotherTab(next)
  if (next) await screen.findByRole('heading', { name: /Dashboard for Jordan Lee/ })
  else await signInScreen()
  expect(keptBy(client)).toEqual([])

  await act(async () => answerSave())
  expect(keptBy(client)).toEqual([])
  // Every app opened by a test asks who is signed in now.
  expect(calls.filter((call) => call !== 'GET /api/me')).toEqual([])
})
