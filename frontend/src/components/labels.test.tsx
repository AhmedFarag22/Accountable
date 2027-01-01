import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { STATUSES } from '../api/types'
import { daysBetween, today } from '../lib/dates'
import { STAGES } from '../lib/stages'
import { AlertLabel, ArchivedLabel, LateLabel, MissingLink, StageLabel, StatusLabel } from './labels'

test('every stage and status label has its word, not only a color', () => {
  for (const stage of STAGES) {
    const { unmount } = render(<StageLabel stage={stage} />)
    expect(screen.getByText(stage)).toBeVisible()
    unmount()
  }
  for (const status of STATUSES) {
    const { unmount } = render(<StatusLabel status={status} />)
    expect(screen.getByText(status)).toBeVisible()
    unmount()
  }
})

test('the archived label has its word', () => {
  render(<ArchivedLabel />)
  expect(screen.getByText('Archived')).toBeVisible()
})

test('late and overdue labels say so in words', () => {
  render(
    <>
      <LateLabel closeDate="2020-01-01" />
      <AlertLabel>Overdue 2 days</AlertLabel>
    </>,
  )
  expect(screen.getByText(`Late ${daysBetween('2020-01-01', today()).toLocaleString('en-US')} days`)).toBeVisible()
  expect(screen.getByText('Overdue 2 days')).toBeVisible()
})

test('a blank link says what is missing', () => {
  render(
    <>
      <MissingLink kind="organization" />
      <MissingLink kind="contact" />
    </>,
  )
  expect(screen.getByText('No organization')).toBeVisible()
  expect(screen.getByText('No contact')).toBeVisible()
})
