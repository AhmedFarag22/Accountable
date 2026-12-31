import { readFileSync } from 'node:fs'
import path from 'node:path'
import { beforeEach, expect, test, vi } from 'vitest'
import { currentTheme, followDevice, setTheme } from './mode'

const page = document.documentElement
const mode = () => page.dataset.mode ?? 'light'
let device: EventTarget & { matches: boolean }

const changeDevice = (to: 'light' | 'dark') => {
  device.matches = to === 'dark'
  device.dispatchEvent(new Event('change'))
}

const html = readFileSync(path.join(import.meta.dirname, '../../index.html'), 'utf8')
const [, firstScript] = /<script>(.*?)<\/script>/s.exec(html)!

/** Opens the page afresh, as far as index.html's own script, which sets the theme before the app's code loads. */
function reload() {
  delete page.dataset.mode
  delete page.dataset.theme
  new Function(firstScript)()
}

const refuseStorage = () => {
  const refuse = () => {
    throw new DOMException('Storage is blocked', 'SecurityError')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)
}

beforeEach(() => {
  localStorage.clear()
  device = Object.assign(new EventTarget(), { matches: false })
  vi.stubGlobal('matchMedia', () => device)
  reload()
})

test('the app starts in Light, even on a dark device (R42)', () => {
  changeDevice('dark')
  reload()
  expect(currentTheme()).toBe('light')
  expect(mode()).toBe('light')
})

test.each(['light', 'dark'] as const)('%s is remembered after a reload (R43)', (theme) => {
  setTheme(theme)
  expect(currentTheme()).toBe(theme)
  expect(mode()).toBe(theme)
  reload()
  expect(currentTheme()).toBe(theme)
  expect(mode()).toBe(theme)
})

test.each(['light', 'dark'])('%s chosen before there was a System theme still counts', (saved) => {
  localStorage.setItem('accountable-mode', saved)
  reload()
  expect(currentTheme()).toBe(saved)
  expect(mode()).toBe(saved)
})

test('a saved theme the app has never heard of means Light', () => {
  localStorage.setItem('accountable-mode', 'sepia')
  changeDevice('dark')
  reload()
  expect(currentTheme()).toBe('light')
  expect(mode()).toBe('light')
})

test('System follows the device, and changes with it (R42)', () => {
  followDevice()
  changeDevice('dark')
  setTheme('system')
  expect(mode()).toBe('dark')
  reload()
  expect(currentTheme()).toBe('system')
  expect(mode()).toBe('dark')
  changeDevice('light')
  expect(mode()).toBe('light')
  changeDevice('dark')
  expect(mode()).toBe('dark')
})

test('Light and Dark take no notice of the device', () => {
  followDevice()
  setTheme('dark')
  changeDevice('light')
  expect(mode()).toBe('dark')
  setTheme('light')
  changeDevice('dark')
  expect(mode()).toBe('light')
})

test('every theme works until a reload when the browser refuses storage', () => {
  followDevice()
  refuseStorage()
  reload()
  expect(currentTheme()).toBe('light')
  setTheme('dark')
  expect(currentTheme()).toBe('dark')
  expect(mode()).toBe('dark')
  setTheme('system')
  expect(currentTheme()).toBe('system')
  expect(mode()).toBe('light')
  changeDevice('dark')
  expect(mode()).toBe('dark')
})
