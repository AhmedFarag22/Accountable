import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, expect, vi } from 'vitest'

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

afterEach(cleanup)

// React reports mistakes such as a missing key as console errors, and only here:
// the end-to-end tests use a build, which leaves those checks out.
beforeEach(() => {
  const errors = vi.spyOn(console, 'error')
  return () => expect(errors.mock.calls, 'console errors').toEqual([])
})
