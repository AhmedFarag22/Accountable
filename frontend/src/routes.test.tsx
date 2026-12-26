import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { routes } from './routes'
import { renderRoutes } from './testing'

test('an unknown address says so and links to the dashboard', async () => {
  renderRoutes(routes, '/nothing-here')
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  await userEvent.click(screen.getByRole('link', { name: 'Go to the dashboard' }))
  expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
})
