// Helpers for tests that show a whole screen, with the backend's replies made up.
import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { createMemoryRouter, type RouteObject, RouterProvider } from 'react-router'
import { vi } from 'vitest'
import { createQueryClient } from './api/client'
import { PersonContext } from './api/me'
import type { Contact, Deal, Organization, Product } from './api/types'
import { Notices } from './components/Notices'
import { UnsavedChangesGuard } from './components/UnsavedChanges'
import { today } from './lib/dates'

export type Call = { method: string; path: string; body?: Record<string, unknown> }
type Reply = unknown | ((call: Call) => unknown)

export class Refused {
  readonly status: number
  readonly body: unknown
  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    this.status = status
    this.body = { message, fields }
  }
}

/** Answers requests from a list such as { 'GET /deals': [...] }. Returns every call made. */
export function mockApi(replies: Record<string, Reply>): Call[] {
  const calls: Call[] = []
  vi.stubGlobal('fetch', async (url: string, options: RequestInit = {}) => {
    const call: Call = { method: options.method ?? 'GET', path: url.replace(/^\/api/, '') }
    if (options.body) call.body = JSON.parse(String(options.body))
    calls.push(call)
    const key = `${call.method} ${call.path}`
    if (!(key in replies)) throw new Error(`No reply was set for ${key}`)
    const reply = replies[key]
    const answer = await (typeof reply === 'function' ? reply(call) : reply)
    if (answer instanceof Refused) return Response.json(answer.body, { status: answer.status })
    return answer === undefined ? new Response(null, { status: 204 }) : Response.json(answer)
  })
  return calls
}

const ALEX = { name: 'Alex Rivera', email: 'alex.rivera@example.com', initials: 'AR' }

/** Shows the app's screens as Alex Rivera sees them. */
export function renderRoutes(routes: RouteObject[], path = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const view = render(
    <PersonContext value={ALEX}>
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </PersonContext>,
  )
  return { ...view, router }
}

/** Shows one element at `path`, with a second page to leave for. */
export const renderAt = (element: ReactNode, path = '/') =>
  renderRoutes(
    [
      { path: '/elsewhere', element: <p>Another page</p> },
      {
        path: '*',
        element: (
          <Notices>
            <UnsavedChangesGuard>{element}</UnsavedChangesGuard>
          </Notices>
        ),
      },
    ],
    path,
  )

/** Types and clicks without a pause after each key, which on Windows takes 15 ms. */
export const setupUser = () => userEvent.setup({ delay: null })

let nextId = 1000
const base = () => ({
  id: nextId++,
  created_at: '2026-01-01T09:00:00',
  created_by_name: 'Jane Smith',
  updated_by_name: null,
})

export const makeOrganization = (values: Partial<Organization> = {}): Organization => ({
  ...base(),
  name: 'Harbor Foods',
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value_cents: 0,
  won_value_cents: 0,
  ...values,
})

export const makeContact = (values: Partial<Contact> = {}): Contact => ({
  ...base(),
  name: 'Dana Reyes',
  email: null,
  phone: null,
  job_title: null,
  status: 'Lead',
  organization_id: 1,
  organization_name: 'Harbor Foods',
  ...values,
})

export const makeDeal = (values: Partial<Deal> = {}): Deal => ({
  ...base(),
  name: 'Kitchen refit',
  organization_id: 1,
  organization_name: 'Harbor Foods',
  contact_id: 1,
  contact_name: 'Dana Reyes',
  stage: 'New',
  position: 0,
  value_cents: 4_650_000,
  probability: 10,
  close_date: today(),
  prior_close_date: null,
  lost_from_stage: null,
  is_late: false,
  ...values,
})

export const makeProduct = (values: Partial<Product> = {}): Product => ({
  ...base(),
  name: 'Crew app license',
  description: null,
  unit_price_cents: 12_400,
  archived: false,
  ...values,
})
