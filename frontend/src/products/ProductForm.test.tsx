import { screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { Product } from '../api/types'
import { makeProduct, mockApi, Refused, renderAt, setupUser } from '../testing'
import { ProductForm } from './ProductForm'

const TAKEN = "There's already a product called Crew app license. Use another name."

function show(product?: Product, reply: unknown = makeProduct()) {
  const calls = mockApi({ 'POST /products': reply, 'PATCH /products/7': reply })
  const onClose = vi.fn()
  renderAt(<ProductForm product={product} onClose={onClose} />)
  return { calls, onClose, user: setupUser() }
}

const name = () => screen.getByLabelText('Name')
const price = () => screen.getByLabelText('Unit price in US dollars')
const save = () => screen.getByRole('button', { name: /^(Add product|Save changes)$/ })

test('the price starts empty, and a name and a price are required (R57)', async () => {
  const { calls, user } = show()
  expect(price()).toHaveValue('')
  await user.click(save())
  expect(await screen.findAllByText('This is required.')).toHaveLength(2)
  expect(name()).toBeInvalid()
  expect(price()).toBeInvalid()
  expect(calls).toEqual([])
})

test.each([
  ['1200', 120_000],
  ['$1,200', 120_000],
  ['49.5', 4_950],
  ['0', 0],
])('a price typed as %s is sent in whole cents', async (typed, cents) => {
  const { calls, onClose, user } = show()
  await user.type(name(), 'Crew app license')
  await user.type(price(), typed)
  await user.click(save())
  await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(calls).toEqual([
    {
      method: 'POST',
      path: '/products',
      body: { name: 'Crew app license', description: null, unit_price_cents: cents },
    },
  ])
})

test('a third decimal is refused, not rounded', async () => {
  const { calls, user } = show()
  await user.type(name(), 'Crew app license')
  await user.type(price(), '49.505')
  await user.click(save())
  expect(await screen.findByText('Enter an amount of $0 or more, with up to two decimals.')).toBeVisible()
  expect(price()).toHaveValue('49.505')
  expect(calls).toEqual([])
})

test('a name already in use says so beside the name, and keeps what was typed (R56)', async () => {
  const { onClose, user } = show(undefined, new Refused(422, 'Check the highlighted fields.', { name: TAKEN }))
  await user.type(name(), 'crew app license')
  await user.type(price(), '124')
  await user.type(screen.getByLabelText(/^Description/), 'One person for one year.')
  await user.click(save())
  expect(await screen.findByText(TAKEN)).toBeVisible()
  expect(name()).toHaveAccessibleDescription(TAKEN)
  expect(name()).toHaveFocus()
  expect(name()).toHaveValue('crew app license')
  expect(price()).toHaveValue('124')
  expect(screen.getByLabelText(/^Description/)).toHaveValue('One person for one year.')
  expect(onClose).not.toHaveBeenCalled()
})

test('editing starts from what was saved, and never sends whether it is archived (R58)', async () => {
  const product = makeProduct({ id: 7, description: 'One year.', unit_price_cents: 120_000, archived: true })
  const { calls, onClose, user } = show(product)
  expect(name()).toHaveValue('Crew app license')
  expect(price()).toHaveValue('1,200.00')
  await user.clear(screen.getByLabelText(/^Description/))
  await user.click(save())
  await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
  const [{ method, body }] = calls
  expect({ method, body }).toEqual({
    method: 'PATCH',
    body: { name: 'Crew app license', description: null, unit_price_cents: 120_000 },
  })
})
