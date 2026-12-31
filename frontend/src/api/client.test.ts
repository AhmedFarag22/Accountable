import { beforeEach, expect, test, vi } from 'vitest'
import { type Change, type Renewal, Session, setSession } from '../sign-in/session'
import { ApiError, openRequest, request } from './client'

/** The first token has run out. A renewal gives the next one. */
class RunOut extends Session {
  saved: string | null = 'old'
  renewals = 0
  changes: Change[] = []
  readonly answer: Renewal

  constructor(answer: Renewal = 'renewed') {
    super()
    this.answer = answer
    this.onChange((change) => this.changes.push(change))
    setSession(this)
  }
  token = async () => this.saved
  renew = async () => {
    this.renewals++
    // Long enough for other requests to be refused too.
    await new Promise((resolve) => setTimeout(resolve, 5))
    if (this.answer === 'renewed') this.saved = 'new'
    return this.answer
  }
  signIn = async () => {}
  signOut = async () => {}
}

let accepted: string[]
let sent: { path: string; token: string | null; body: unknown }[]

beforeEach(() => {
  accepted = ['new']
  sent = []
  vi.stubGlobal('fetch', async (path: string, options: RequestInit) => {
    const token = new Headers(options.headers).get('Authorization')
    sent.push({ path, token, body: options.body })
    if (accepted.some((good) => token === `Bearer ${good}`)) return Response.json('the deals')
    return Response.json({ message: 'Sign in to use Accountable.', fields: {} }, { status: 401 })
  })
})

const tokens = () => sent.map(({ token }) => token)

test("every request carries the person's token", async () => {
  accepted = ['old']
  const session = new RunOut()
  expect(await request('GET', '/deals')).toBe('the deals')
  expect(tokens()).toEqual(['Bearer old'])
  expect(session.renewals).toBe(0)
})

test('an open address is asked without a token', async () => {
  new RunOut()
  await openRequest('GET', '/sign-in-settings').catch(() => {})
  expect(tokens()).toEqual([null])
})

test('a refused token is renewed and the request sent once more, with what it carried', async () => {
  const session = new RunOut()
  expect(await request('POST', '/deals', { name: 'Kitchen refit' })).toBe('the deals')
  expect(tokens()).toEqual(['Bearer old', 'Bearer new'])
  expect(sent[1].body).toBe(sent[0].body)
  expect(session.changes).toEqual([])
})

test('requests refused together share one renewal', async () => {
  const session = new RunOut()
  await Promise.all(['/deals', '/contacts', '/dashboard'].map((path) => request('GET', path)))
  expect(session.renewals).toBe(1)
})

test('a request refused after another has renewed the token uses the new one', async () => {
  const session = new RunOut()
  const refuse = globalThis.fetch
  vi.stubGlobal('fetch', async (path: string, options: RequestInit) => {
    const response = await refuse(path, options)
    session.saved = 'new'
    return response
  })
  expect(await request('GET', '/deals')).toBe('the deals')
  expect(session.renewals).toBe(0)
})

test.each([
  ['a refused renewal', 'refused', 1],
  ['a second refusal', 'renewed', 2],
] as const)('%s asks for sign-in', async (_, answer, requests) => {
  accepted = []
  const session = new RunOut(answer)
  await expect(request('GET', '/deals')).rejects.toMatchObject({ status: 401 })
  expect(session.changes).toEqual(['ended'])
  expect(sent).toHaveLength(requests)
})

test('without a saved token, nothing is sent', async () => {
  const session = new RunOut('refused')
  session.saved = null
  await expect(request('GET', '/deals')).rejects.toBeInstanceOf(ApiError)
  expect(session.changes).toEqual(['ended'])
  expect(sent).toEqual([])
})

test("a renewal that can't reach the service keeps the session", async () => {
  const session = new RunOut('unreachable')
  await expect(request('GET', '/deals')).rejects.toThrow(
    "Accountable couldn't reach the sign-in service. Check your internet connection, then try again in a minute.",
  )
  expect(session.changes).toEqual([])
})

test.each([
  ['a network problem', () => Promise.reject(new TypeError('Failed to fetch')), "Accountable isn't answering"],
  ['a 503', async () => Response.json({ message: 'Try again in a minute.' }, { status: 503 }), 'Try again in a minute'],
])('%s shows its error and keeps the session', async (_, reply, message) => {
  const session = new RunOut()
  vi.stubGlobal('fetch', reply)
  await expect(request('GET', '/deals')).rejects.toThrow(message)
  expect(session.renewals).toBe(0)
  expect(session.changes).toEqual([])
})
