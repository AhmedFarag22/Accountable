// Dates are plain text such as "2026-12-25". They never go through
// new Date(text), which reads them as midnight UTC and can slip a day.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const two = (value: number) => String(value).padStart(2, '0')

function split(date: string) {
  const [year, month, day] = date.slice(0, 10).split('-').map(Number)
  return { year, month, day }
}

/** Tells the time in the team's zone. Null uses the computer's own. */
let teamClock: Intl.DateTimeFormat | null = null

/** Sets the zone for every date and time (R4). A blank zone means the computer's own. */
export function setTimeZone(timeZone: string) {
  teamClock = timeZone
    ? new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
    : null
}

/** The team's date. */
export const today = (now = new Date()): string => nowForInput(now).slice(0, 10)

/** The team's date and time, as a datetime field wants it. */
export function nowForInput(now = new Date()): string {
  if (!teamClock) {
    const date = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
    return `${date}T${two(now.getHours())}:${two(now.getMinutes())}`
  }
  const part = Object.fromEntries(teamClock.formatToParts(now).map(({ type, value }) => [type, value]))
  return `${part.year}-${part.month}-${part.day}T${part.hour}:${part.minute}`
}

/** Whole days from one date to another; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  const number = (date: string) => {
    const { year, month, day } = split(date)
    return Date.UTC(year, month - 1, day) / 86_400_000
  }
  return Math.round(number(to) - number(from))
}

/** Dec 25, 2026 */
export function formatDate(date: string): string {
  const { year } = split(date)
  return `${monthAndDay(date)}, ${year}`
}

/** Dec 25, with the year only when it isn't within about six months. */
export function formatShortDate(date: string, from = today()): string {
  return Math.abs(daysBetween(from, date)) > 183 ? formatDate(date) : monthAndDay(date)
}

function monthAndDay(date: string): string {
  const { month, day } = split(date)
  return `${MONTHS[month - 1]} ${day}`
}

/** "2026-12" as Dec, or as December 2026 when `long`. */
export function formatMonth(month: string, long = false): string {
  const { year, month: number } = split(`${month}-01`)
  return long ? `${MONTHS[number - 1]} ${year}` : MONTHS[number - 1]
}

/** 9:40 AM */
function formatTime(moment: string): string {
  const [hours, minutes] = moment.slice(11, 16).split(':').map(Number)
  return `${hours % 12 || 12}:${two(minutes)} ${hours < 12 ? 'AM' : 'PM'}`
}

/** Jan 4, 2027 at 9:40 AM */
export const formatDateAndTime = (moment: string): string => `${formatDate(moment)} at ${formatTime(moment)}`

/** Today, 9:40 AM. Yesterday, 4:20 PM. Dec 23, 3:45 PM. */
export function formatMoment(moment: string, from = today()): string {
  const days = daysBetween(from, moment)
  const day = days === 0 ? 'Today' : days === -1 ? 'Yesterday' : formatShortDate(moment, from)
  return `${day}, ${formatTime(moment)}`
}

export const plural = (count: number, word: string, many = `${word}s`) =>
  `${count.toLocaleString('en-US')} ${count === 1 ? word : many}`

/** Late 1 day, Late 5 days */
export function lateText(closeDate: string, from = today()): string {
  return `Late ${plural(daysBetween(closeDate, from), 'day')}`
}

export function closesText(closeDate: string, from = today()): string {
  const days = daysBetween(from, closeDate)
  if (days === 0) return 'Closes today'
  if (days === 1) return 'Closes tomorrow'
  return `Closes ${formatShortDate(closeDate, from)}`
}

export function dueText(followUpDate: string, from = today()): string {
  const days = daysBetween(from, followUpDate)
  if (days < 0) return `Overdue ${plural(-days, 'day')}`
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  return `Due ${formatShortDate(followUpDate, from)}`
}
