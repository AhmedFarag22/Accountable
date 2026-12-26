import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { currentMode, setMode } from '../lib/mode'
import { ModeToggle } from './ModeToggle'

beforeEach(() => setMode('light'))

test('the toggle is named after the mode it switches to', () => {
  render(<ModeToggle className="" />)
  fireEvent.click(screen.getByRole('button', { name: 'Dark mode' }))
  expect(currentMode()).toBe('dark')
  fireEvent.click(screen.getByRole('button', { name: 'Light mode' }))
  expect(currentMode()).toBe('light')
  expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument()
})

test('the toggle knows when the page opened in dark mode', () => {
  setMode('dark')
  render(<ModeToggle className="" />)
  expect(screen.getByRole('button', { name: 'Light mode' })).toBeInTheDocument()
})
