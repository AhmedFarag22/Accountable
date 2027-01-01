import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, expect, vi } from 'vitest'
import { setTimeZone } from './lib/dates'
import { Session, setSession } from './sign-in/session'

// jsdom has no scrolling and no layout.
vi.stubGlobal('scrollTo', () => {})
Element.prototype.scrollIntoView = () => {}
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
)

// jsdom loads its CSS engine the first time it's asked for a style. Here, no test has to wait for it.
void getComputedStyle(document.body).overflow

/** Someone is signed in, unless a test says otherwise. */
class AlreadySignedIn extends Session {
  token = async () => 'made-up-token'
  renew = async () => 'refused' as const
  signIn = async () => {}
  signOut = async () => {}
}
beforeEach(() => setSession(new AlreadySignedIn()))

afterEach(cleanup)
afterEach(() => setTimeZone(''))

// React reports mistakes such as a missing key as console errors, and only here:
// the end-to-end tests use a build, which leaves those checks out.
beforeEach(() => {
  const errors = vi.spyOn(console, 'error')
  return () => expect(errors.mock.calls, 'console errors').toEqual([])
})
