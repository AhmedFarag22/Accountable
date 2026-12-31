import { act, render, screen, waitFor } from '@testing-library/react'
import { createBrowserRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { request } from '../api/client'
import { setupUser } from '../testing'
import { Entrance } from './entrance'
import { currentSession } from './session'
import { SignInGate } from './SignInGate'

const SUPABASE = 'https://made-up.supabase.co'
const EMAIL = 'jane.smith@example.com'

/** A stand-in for the backend and for Supabase, which the real library talks to. */
let refusal: { status: number; error_code: string } | 'unreachable' | null
let accepted: string
let calls: string[]

const newSession = () => ({
  access_token: accepted,
  refresh_token: 'made-up-refresh',
  token_type: 'bearer',
  expires_in: 3600,
  user: { id: 'jane', email: EMAIL },
})

async function answer(url: string, options: RequestInit): Promise<Response> {
  if (url === '/api/sign-in-settings')
    return Response.json({ practice: false, supabase_url: SUPABASE, publishable_key: 'sb_publishable_example' })
  if (url.startsWith('/api')) {
    if (new Headers(options.headers).get('Authorization') !== `Bearer ${accepted}`)
      return Response.json({ message: 'Sign in.' }, { status: 401 })
    return Response.json({ name: 'Jane Smith', email: EMAIL, initials: 'JS', time_zone: '' })
  }
  calls.push(url.replace(`${SUPABASE}/auth/v1`, ''))
  if (refusal === 'unreachable') throw new TypeError('Failed to fetch')
  if (refusal) return Response.json(refusal, { status: refusal.status })
  return url.includes('/logout') ? new Response(null, { status: 204 }) : Response.json(newSession())
}

const channels: BroadcastChannel[] = []
const RealChannel = globalThis.BroadcastChannel
let user: ReturnType<typeof setupUser>

beforeEach(() => {
  user = setupUser()
  refusal = null
  accepted = 'first-token'
  calls = []
  vi.stubGlobal('fetch', async (url: string, options: RequestInit = {}) => answer(url, options))
  vi.stubGlobal(
    'BroadcastChannel',
    class extends RealChannel {
      constructor(name: string) {
        super(name)
        channels.push(this)
      }
    },
  )
  // Two tabs in one page is what these tests are for, and the library warns about it.
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  channels.splice(0).forEach((channel) => channel.close())
  localStorage.clear()
})

const createRouter = () => createBrowserRouter([{ path: '*', element: <h1>The app</h1> }])

async function openTab() {
  const entrance = new Entrance(createRouter)
  const { container } = render(<SignInGate entrance={entrance} />)
  await act(entrance.start)
  return container
}

async function signIn() {
  await user.type(screen.getByLabelText('Email'), EMAIL)
  await user.type(screen.getByLabelText('Password'), 'made-up')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
}

test('an email and password open the app, and it stays open after a refresh', async () => {
  await openTab()
  expect(screen.queryByText(/Practice data/)).toBeNull()
  expect(screen.getByText('Need an account or a new password? Ask the person who set up Accountable.')).toBeVisible()
  await signIn()
  expect(await screen.findByRole('heading', { name: 'The app' })).toBeVisible()
  expect(await openTab()).toHaveTextContent('The app')
})

test('both fields are needed', async () => {
  await openTab()
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findAllByText('This is required.')).toHaveLength(2)
  expect(calls).toEqual([])
})

test.each([
  [
    'a wrong email or password',
    { status: 400, error_code: 'invalid_credentials' },
    "That email and password don't match. Check both and try again.",
  ],
  [
    'too many tries',
    { status: 429, error_code: 'over_request_rate_limit' },
    'Too many tries. Wait a minute, then try again.',
  ],
  [
    'Supabase out of reach',
    'unreachable',
    "Accountable couldn't reach the sign-in service. Check your internet connection and try again.",
  ],
  [
    'any other refusal',
    { status: 403, error_code: 'user_banned' },
    "You couldn't be signed in. Ask the person who set up Accountable.",
  ],
] as const)('%s is explained, and what was typed stays', async (_, problem, message) => {
  await openTab()
  refusal = problem
  await signIn()
  expect((await screen.findByRole('alert')).textContent).toBe(message)
  expect(screen.getByLabelText('Email')).toHaveValue(EMAIL)
})

test('a sign-in that the backend refuses says so', async () => {
  await openTab()
  const signedInElsewhere = globalThis.fetch
  vi.stubGlobal('fetch', async (url: string, options: RequestInit) =>
    url === '/api/me' ? Response.json({ message: 'Sign in.' }, { status: 401 }) : signedInElsewhere(url, options),
  )
  await signIn()
  expect(await screen.findByRole('alert')).toHaveTextContent("Accountable couldn't accept that sign-in.")
})

test("signing out ends only this browser's session, in every tab", async () => {
  await openTab()
  await signIn()
  await screen.findByRole('heading', { name: 'The app' })
  await openTab()
  expect(screen.getAllByRole('heading', { name: 'The app' })).toHaveLength(2)

  await act(() => currentSession().signOut())
  await waitFor(() => expect(screen.getAllByRole('region', { name: 'Sign in' })).toHaveLength(2))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(calls.at(-1)).toBe('/logout?scope=local')
})

test('a refused token is renewed without a word', async () => {
  await openTab()
  await signIn()
  await screen.findByRole('heading', { name: 'The app' })
  accepted = 'second-token'
  await expect(request('GET', '/deals')).resolves.toBeTruthy()
  expect(calls.at(-1)).toBe('/token?grant_type=refresh_token')
})

test('a refused renewal asks for the password again, over the page', async () => {
  await openTab()
  await signIn()
  await screen.findByRole('heading', { name: 'The app' })
  accepted = 'second-token'
  refusal = { status: 400, error_code: 'refresh_token_not_found' }
  await act(() => request('GET', '/deals').catch(() => {}))
  expect(await screen.findByRole('dialog', { name: 'Sign in again' })).toBeVisible()
  expect(screen.getByLabelText('Email')).toHaveValue(EMAIL)
  await waitFor(() => expect(screen.getByLabelText('Password')).toHaveFocus())
  expect(screen.getByRole('heading', { name: 'The app', hidden: true })).toBeInTheDocument()

  refusal = null
  await user.type(screen.getByLabelText('Password'), 'made-up{Enter}')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.getByRole('heading', { name: 'The app' })).toBeVisible()
})

test("a renewal that can't reach Supabase keeps the session", async () => {
  await openTab()
  await signIn()
  await screen.findByRole('heading', { name: 'The app' })
  accepted = 'second-token'
  refusal = 'unreachable'
  // The library keeps trying for half a minute.
  vi.useFakeTimers()
  const failure = expect(request('GET', '/deals')).rejects.toThrow('then try again in a minute.')
  await vi.advanceTimersByTimeAsync(30_000)
  await failure
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(await currentSession().token()).toBe('first-token')
})
