import { QueryClient } from '@tanstack/react-query'
import { currentSession, type Renewal, type Session } from '../sign-in/session'

const NOT_ANSWERING = "Accountable isn't answering. Check your internet connection, then try again in a minute."
// After a failed renewal, Supabase's library repeats the failure for a minute without trying again.
const NOT_RENEWED =
  "Accountable couldn't reach the sign-in service. Check your internet connection, then try again in a minute."
const SESSION_ENDED = 'Your session has ended. Sign in, then try again.'

/** A problem in words that can be shown as they are, with any that belong to one field. */
export class ApiError extends Error {
  readonly status: number
  readonly fields: Record<string, string>

  constructor(message: string, status = 0, fields: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

async function send(method: Method, path: string, body: unknown, token?: string): Promise<Response> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  try {
    return await fetch(`/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new ApiError(NOT_ANSWERING)
  }
}

async function read<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T
  const reply = await response.json().catch(() => null)
  if (response.ok && reply !== null) return reply as T
  // Without the backend's own message, the reply came from something in between.
  if (!reply?.message) throw new ApiError(NOT_ANSWERING, response.status)
  throw new ApiError(reply.message, response.status, reply.fields)
}

/** For the few addresses that are open before signing in. */
export const openRequest = async <T>(method: Method, path: string, body?: unknown) =>
  read<T>(await send(method, path, body))

/** Sends the person's token. If it's refused, renews it and tries once more, then asks them to sign in (R46). */
export async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const session = currentSession()
  const token = await session.token()
  if (token) {
    const response = await send(method, path, body, token)
    if (response.status !== 401) return read<T>(response)
  }
  const response = await send(method, path, body, await newToken(session, token))
  if (response.status === 401) throw end(session)
  return read<T>(response)
}

let renewing: Promise<Renewal> | null = null

/** Requests refused at the same moment share one renewal. */
async function newToken(session: Session, refused: string | null): Promise<string> {
  const latest = await session.token()
  if (latest && latest !== refused) return latest
  renewing ??= session.renew().finally(() => (renewing = null))
  const renewal = await renewing
  if (renewal === 'unreachable') throw new ApiError(NOT_RENEWED)
  const token = renewal === 'renewed' ? await session.token() : null
  if (!token) throw end(session)
  return token
}

function end(session: Session): ApiError {
  session.announce('ended')
  return new ApiError(SESSION_ENDED, 401)
}

export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Something went wrong. Refresh the page and try again.'

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      // Being offline must show an error, not pause a save without a word. Practice works offline too.
      queries: { networkMode: 'always', retry: false, refetchOnWindowFocus: 'always' },
      mutations: { networkMode: 'always', retry: false },
    },
  })
}
