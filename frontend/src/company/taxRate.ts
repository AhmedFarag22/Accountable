// A tax rate is kept in whole thousandths of a percent, so 8.875% is 8875. It's read
// from the typed digits, because a decimal number can't hold a rate such as 8.1 exactly.

const MAX_THOUSANDTHS = 100_000

/** Reads what someone typed. Null when it's blank, and undefined when it isn't a rate from 0 to 100. */
export function parseTaxRate(text: string): number | null | undefined {
  const typed = text.trim()
  if (!typed) return null
  if (!/^\d*(\.\d{0,3})?$/.test(typed) || !/\d/.test(typed)) return undefined
  const [whole, part = ''] = typed.split('.')
  const thousandths = Number(whole) * 1000 + Number(part.padEnd(3, '0'))
  return thousandths <= MAX_THOUSANDTHS ? thousandths : undefined
}

/** A rate as it appears in its field, without zeros at the end. */
export function taxRateInput(thousandths: number | null): string {
  if (thousandths === null) return ''
  const digits = String(thousandths).padStart(4, '0')
  const part = digits.slice(-3).replace(/0+$/, '')
  return digits.slice(0, -3) + (part && `.${part}`)
}
