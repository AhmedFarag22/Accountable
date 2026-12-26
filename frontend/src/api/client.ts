import { QueryClient } from '@tanstack/react-query'

const NOT_ANSWERING =
  "Accountable isn't answering. Check that it's still running in its terminal window, then try again."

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

export async function request<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(NOT_ANSWERING)
  }
  if (response.status === 204) return undefined as T
  const reply = await response.json().catch(() => null)
  if (response.ok && reply !== null) return reply as T
  // Without the backend's own message, the reply came from something in between.
  if (!reply?.message) throw new ApiError(NOT_ANSWERING, response.status)
  throw new ApiError(reply.message, response.status, reply.fields)
}

export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Something went wrong. Refresh the page and try again.'

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      // The backend is on this computer, so being offline must not pause anything.
      queries: { networkMode: 'always', retry: false, refetchOnWindowFocus: 'always' },
      mutations: { networkMode: 'always', retry: false },
    },
  })
}
