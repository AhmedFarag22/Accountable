import { expect, test } from 'vitest'
import {
  expectedCents,
  formatAxis,
  formatPrice,
  formatTotal,
  formatValue,
  moneyInput,
  parseMoney,
  priceInput,
} from './money'

test('a value shows cents only when it has some', () => {
  expect(formatValue(4_800_000)).toBe('$48,000')
  expect(formatValue(4_800_050)).toBe('$48,000.50')
  expect(formatValue(5)).toBe('$0.05')
  expect(formatValue(0)).toBe('$0')
})

test('a price always shows its cents (R57)', () => {
  expect([0, 4_950, 120_000, 1, 10_000_000_000_000].map(formatPrice)).toEqual([
    '$0.00',
    '$49.50',
    '$1,200.00',
    '$0.01',
    '$100,000,000,000.00',
  ])
})

test('totals are rounded once, after adding', () => {
  // Each is $0.40 of expected revenue. Rounded first, they would add up to $0.
  const deals = Array.from({ length: 5 }, () => ({ value_cents: 400, probability: 10 }))
  const total = deals.reduce((sum, deal) => sum + expectedCents(deal), 0)
  expect(formatTotal(total)).toBe('$2')
  expect(formatTotal(expectedCents({ value_cents: 333, probability: 50 }) * 2)).toBe('$3')
})

test('typed amounts are read in full', () => {
  expect(parseMoney('48000')).toBe(4_800_000)
  expect(parseMoney(' $48,000.50 ')).toBe(4_800_050)
  expect(parseMoney('0')).toBe(0)
  expect(parseMoney('.5')).toBe(50)
  expect(parseMoney('19.99')).toBe(1999)
  expect(parseMoney('1,234,567.89')).toBe(123_456_789)
})

test.each(['', '$', '.', '-5', '12.345', 'abc', '1,00', '1e5', '48 000', '9'.repeat(20)])(
  '"%s" is not an amount',
  (text) => {
    expect(parseMoney(text)).toBeNull()
  },
)

test('a form field reads back what it shows', () => {
  for (const cents of [0, 5, 1999, 4_800_000, 123_456_789]) expect(parseMoney(moneyInput(cents))).toBe(cents)
})

test('a price in a form shows its cents, and reads back as the same amount', () => {
  expect([0, 4_950, 120_000].map(priceInput)).toEqual(['0.00', '49.50', '1,200.00'])
  for (const cents of [0, 5, 1999, 120_000, 10_000_000_000_000]) expect(parseMoney(priceInput(cents))).toBe(cents)
})

test('axis labels are short', () => {
  expect([0, 2_500_000, 10_000_000, 125_000_000, 50_000].map(formatAxis)).toEqual([
    '$0',
    '$25k',
    '$100k',
    '$1.3m',
    '$500',
  ])
})
