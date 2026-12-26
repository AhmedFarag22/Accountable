import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { makeDeal, mockApi, Refused, renderAt } from '../testing'
import { PipelinePage } from './PipelinePage'

test('says when it is loading, and when that fails', async () => {
  mockApi({ 'GET /deals': new Refused(500, 'Something went wrong.') })
  renderAt(<PipelinePage />)
  expect(screen.getByText('Loading the pipeline')).toBeInTheDocument()
  expect(await screen.findByRole('alert')).toHaveTextContent("Your pipeline couldn't be loaded")
})

test('an empty board says how to add the first deal', async () => {
  mockApi({ 'GET /deals': [], 'GET /organizations': [], 'GET /contacts': [] })
  renderAt(<PipelinePage />)
  expect(await screen.findByText('No deals yet')).toBeVisible()
  await userEvent.click(screen.getAllByRole('button', { name: 'Add deal' })[1])
  expect(await screen.findByRole('dialog', { name: 'Add deal' })).toBeVisible()
})

test('every stage has a column with its figures, even with no deals', async () => {
  mockApi({
    'GET /deals': [makeDeal({ value_cents: 1_000_050, probability: 10, close_date: '2020-01-01', is_late: true })],
  })
  renderAt(<PipelinePage />)
  const column = await screen.findByRole('region', { name: 'New' })
  expect(within(column).getByLabelText('1 deal')).toBeVisible()
  expect(within(column).getByText('$1,000')).toBeVisible()
  const card = within(column).getByRole('link')
  expect(card).toHaveTextContent('$10,000.50')
  expect(card).toHaveAccessibleDescription(/Press Space to pick up this card/)
  expect(card).toHaveTextContent(/Late [\d,]+ days/)
  for (const stage of ['Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'])
    expect(within(screen.getByRole('region', { name: stage })).getByLabelText('0 deals')).toBeVisible()
})
