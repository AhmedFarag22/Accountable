import { afterEach, describe, expect, test } from 'vitest'
import {
  closesText,
  daysBetween,
  dueText,
  formatDate,
  formatDateAndTime,
  formatMoment,
  formatMonth,
  formatShortDate,
  lateText,
  nowForInput,
  plural,
  setTimeZone,
  today,
} from './dates'

const zone = process.env.TZ
afterEach(() => {
  if (zone === undefined) delete process.env.TZ
  else process.env.TZ = zone
})

describe.each(['America/Los_Angeles', 'UTC', 'Pacific/Auckland'])('in %s', (name) => {
  test('dates stay on the same day', () => {
    process.env.TZ = name
    expect(formatDate('2026-12-25')).toBe('Dec 25, 2026')
    expect(formatDate('2027-01-01')).toBe('Jan 1, 2027')
    expect(daysBetween('2026-12-25', '2027-01-01')).toBe(7)
    // Across the days the clocks change.
    expect(daysBetween('2026-03-01', '2026-04-10')).toBe(40)
    expect(daysBetween('2026-09-20', '2026-11-05')).toBe(46)
  })

  test('today is the local date', () => {
    process.env.TZ = name
    expect(today(new Date(2026, 11, 25, 0, 5))).toBe('2026-12-25')
    expect(today(new Date(2026, 11, 25, 23, 55))).toBe('2026-12-25')
    expect(nowForInput(new Date(2026, 0, 5, 9, 7))).toBe('2026-01-05T09:07')
  })
})

test('the time zones in these tests really are different', () => {
  const moment = new Date('2026-12-25T02:00:00Z')
  process.env.TZ = 'America/Los_Angeles'
  expect(today(moment)).toBe('2026-12-24')
  process.env.TZ = 'Pacific/Auckland'
  expect(today(moment)).toBe('2026-12-25')
})

describe("in the team's time zone (R4)", () => {
  test("today and now are the team's, wherever the browser is", () => {
    process.env.TZ = 'America/Los_Angeles'
    const moment = new Date('2026-12-31T13:05:00Z')
    expect(nowForInput(moment)).toBe('2026-12-31T05:05')
    setTimeZone('Pacific/Auckland')
    expect(today(moment)).toBe('2027-01-01')
    expect(nowForInput(moment)).toBe('2027-01-01T02:05')
  })

  test('midnight is the start of the day, not hour 24', () => {
    setTimeZone('America/New_York')
    expect(nowForInput(new Date('2026-12-25T05:00:00Z'))).toBe('2026-12-25T00:00')
  })

  test("a blank zone is the computer's own", () => {
    process.env.TZ = 'America/Los_Angeles'
    setTimeZone('Pacific/Auckland')
    setTimeZone('')
    expect(today(new Date('2026-12-25T02:00:00Z'))).toBe('2026-12-24')
  })
})

test('late, closing and due are worded for the number of days', () => {
  const now = '2026-12-25'
  expect(lateText('2026-12-24', now)).toBe('Late 1 day')
  expect(lateText('2026-12-20', now)).toBe('Late 5 days')
  expect(closesText('2026-12-25', now)).toBe('Closes today')
  expect(closesText('2026-12-26', now)).toBe('Closes tomorrow')
  expect(closesText('2026-12-29', now)).toBe('Closes Dec 29')
  expect(dueText('2026-12-24', now)).toBe('Overdue 1 day')
  expect(dueText('2026-12-25', now)).toBe('Due today')
  expect(dueText('2026-12-26', now)).toBe('Due tomorrow')
  expect(dueText('2027-01-05', now)).toBe('Due Jan 5')
})

test('short dates add the year when it could be unclear', () => {
  expect(formatShortDate('2027-02-12', '2026-12-25')).toBe('Feb 12')
  expect(formatShortDate('2026-02-12', '2026-12-25')).toBe('Feb 12, 2026')
})

test('moments are given relative to today', () => {
  const now = '2027-01-01'
  expect(formatMoment('2027-01-01T09:40:00', now)).toBe('Today, 9:40 AM')
  expect(formatMoment('2026-12-31T16:20:00', now)).toBe('Yesterday, 4:20 PM')
  expect(formatMoment('2026-12-23T00:05:00', now)).toBe('Dec 23, 12:05 AM')
  expect(formatMoment('2026-12-23T12:00:00', now)).toBe('Dec 23, 12:00 PM')
})

test('a date with its time has both in full', () => {
  expect(formatDateAndTime('2027-01-04T09:40:00')).toBe('Jan 4, 2027 at 9:40 AM')
  expect(formatDateAndTime('2026-12-25T12:00:00')).toBe('Dec 25, 2026 at 12:00 PM')
  expect(formatDateAndTime('2026-12-25T00:05:00')).toBe('Dec 25, 2026 at 12:05 AM')
  expect(formatDateAndTime('2026-12-25T23:59:00')).toBe('Dec 25, 2026 at 11:59 PM')
})

test('months and counts', () => {
  expect(formatMonth('2026-12')).toBe('Dec')
  expect(formatMonth('2026-01', true)).toBe('Jan 2026')
  expect(plural(1, 'deal')).toBe('1 deal')
  expect(plural(1200, 'activity', 'activities')).toBe('1,200 activities')
})
