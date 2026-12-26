import { beforeEach, expect, test, vi } from 'vitest'
import { currentMode, setMode } from './mode'

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.mode
})

test('the app starts in light mode', () => {
  expect(currentMode()).toBe('light')
})

test('a change of mode is saved', () => {
  setMode('dark')
  expect(currentMode()).toBe('dark')
  expect(localStorage.getItem('accountable-mode')).toBe('dark')
  setMode('light')
  expect(currentMode()).toBe('light')
  expect(localStorage.getItem('accountable-mode')).toBe('light')
})

test('the mode still changes when the browser refuses storage', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Storage is blocked', 'SecurityError')
  })
  setMode('dark')
  expect(currentMode()).toBe('dark')
})
