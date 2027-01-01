// Money is kept in whole cents. Totals can hold part of a cent, because
// expected revenue is value times probability, and are rounded once, here.

const MAX_CENTS = 100_000_000_000_00

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const dollarsAndCents = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

/** One deal's value: $48,000, or $48,000.50 when it has cents of its own. */
export function formatValue(cents: number): string {
  return (cents % 100 === 0 ? dollars : dollarsAndCents).format(cents / 100)
}

/** A product's price, which always shows its cents: $49.50, $1,200.00 or $0.00 (R57). */
export const formatPrice = (cents: number) => dollarsAndCents.format(cents / 100)

/** A total, rounded to the dollar. Pass the unrounded sum. */
export function formatTotal(cents: number): string {
  return dollars.format(Math.round(cents / 100))
}

/** A chart's axis: $0, $25k, $1.5m. */
export function formatAxis(cents: number): string {
  const value = cents / 100
  if (value >= 1_000_000) return `$${Number((value / 1_000_000).toFixed(1))}m`
  if (value >= 1_000) return `$${Number((value / 1_000).toFixed(1))}k`
  return `$${Math.round(value)}`
}

/** Reads what someone typed, such as "$48,000.50". Null when it isn't an amount of $0 or more. */
export function parseMoney(text: string): number | null {
  const typed = text.trim().replace(/^\$\s*/, '')
  if (!/^(\d+|\d{1,3}(,\d{3})+)?(\.\d{0,2})?$/.test(typed) || !/\d/.test(typed)) return null
  const [whole = '', part = ''] = typed.replaceAll(',', '').split('.')
  const cents = Number(whole) * 100 + Number(part.padEnd(2, '0'))
  return cents <= MAX_CENTS ? cents : null
}

/** An amount as it appears in a form field. */
export function moneyInput(cents: number): string {
  return formatValue(cents).slice(1)
}

/** A product's price as it appears in a form field. */
export const priceInput = (cents: number) => formatPrice(cents).slice(1)

export function expectedCents(deal: { value_cents: number; probability: number }): number {
  return (deal.value_cents * deal.probability) / 100
}
