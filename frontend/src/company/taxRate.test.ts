import { expect, test } from 'vitest'
import { parseTaxRate, taxRateInput } from './taxRate'

test.each([
  ['8.875', 8875],
  ['0', 0],
  ['100', 100_000],
  ['100.000', 100_000],
  ['8.500', 8500],
  // As decimal numbers, neither of these times 1,000 is a whole number.
  ['8.1', 8100],
  ['1.005', 1005],
  ['0.001', 1],
  ['.5', 500],
  ['7.', 7000],
  [' 8.875 ', 8875],
])('"%s" is read exactly', (text, thousandths) => {
  expect(parseTaxRate(text)).toBe(thousandths)
})

test.each(['', '  '])('"%s" is blank, which is not 0', (text) => {
  expect(parseTaxRate(text)).toBeNull()
})

test.each(['8.8755', '100.001', '150', '-1', '-0.001', '.', 'eight', '8,5', '1e1', '8 5', '8.875%'])(
  '"%s" is not a tax rate',
  (text) => {
    expect(parseTaxRate(text)).toBeUndefined()
  },
)

test('a rate is shown without zeros at the end', () => {
  expect([8875, 8500, 8100, 100_000, 10_000, 1, 50, 0].map(taxRateInput)).toEqual([
    '8.875',
    '8.5',
    '8.1',
    '100',
    '10',
    '0.001',
    '0.05',
    '0',
  ])
  expect(taxRateInput(null)).toBe('')
})

test('every rate reads back as it was saved', () => {
  const wrong = Array.from({ length: 100_001 }, (_, rate) => rate).filter(
    (rate) => parseTaxRate(taxRateInput(rate)) !== rate,
  )
  expect(wrong).toEqual([])
})
