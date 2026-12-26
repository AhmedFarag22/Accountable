import { describe, expect, test } from 'vitest'
import { makeDeal } from '../testing'
import { buildBoard, type Columns, figures, type Move, moveTo, openFigures, placeOf, step } from './board'

const TODAY = '2026-12-25'
const deal = (
  id: number,
  stage: Move['stage'],
  position: number,
  dollars: number,
  probability: number,
  close_date = '2027-02-01',
) => makeDeal({ id, name: `Deal ${id}`, stage, position, value_cents: dollars * 100, probability, close_date })
const DEALS = [
  deal(3, 'New', 2, 300, 10),
  deal(1, 'New', 0, 100, 10),
  deal(2, 'New', 1, 200, 15),
  deal(4, 'Proposal', 0, 1000, 60),
  { ...deal(5, 'Won', 0, 5000, 100, '2026-11-01'), prior_close_date: '2026-12-01' },
]
const board = (...moves: Move[]) => buildBoard(DEALS, moves, TODAY)
const ids = (columns: Columns) =>
  Object.fromEntries(
    Object.entries(columns).flatMap(([stage, deals]) => (deals.length ? [[stage, deals.map((deal) => deal.id)]] : [])),
  )
const move = (id: number, stage: Move['stage'], before_deal_id: number | null = null): Move => ({
  id,
  stage,
  before_deal_id,
})

test('the saved deals in order, with their figures', () => {
  const columns = board()
  expect(ids(columns)).toEqual({ New: [1, 2, 3], Proposal: [4], Won: [5] })
  expect(figures(columns.New)).toEqual({ count: 3, total: 60_000, expected: 7_000 })
  expect(openFigures(columns)).toEqual({ count: 4, total: 160_000, expected: 67_000 })
})

describe('one move', () => {
  test.each([
    ['to the top of a column', move(2, 'Proposal', 4), { New: [1, 3], Proposal: [2, 4], Won: [5] }],
    ['to the end of a column', move(2, 'Proposal'), { New: [1, 3], Proposal: [4, 2], Won: [5] }],
    ['to an empty column', move(2, 'Negotiation'), { New: [1, 3], Proposal: [4], Negotiation: [2], Won: [5] }],
    ['down its own column', move(1, 'New', 3), { New: [2, 1, 3], Proposal: [4], Won: [5] }],
    ['up its own column', move(3, 'New', 2), { New: [1, 3, 2], Proposal: [4], Won: [5] }],
    ['to where it already is', move(2, 'New', 3), { New: [1, 2, 3], Proposal: [4], Won: [5] }],
    ['above a card that has gone', move(2, 'Proposal', 99), { New: [1, 3], Proposal: [4, 2], Won: [5] }],
    ['of a deal that has gone', move(99, 'Won'), { New: [1, 2, 3], Proposal: [4], Won: [5] }],
  ])('%s', (_, change, expected) => expect(ids(board(change))).toEqual(expected))

  test('changes the figures of both columns and the board', () => {
    const columns = board(move(2, 'Proposal'))
    expect(figures(columns.New)).toEqual({ count: 2, total: 40_000, expected: 4_000 })
    expect(figures(columns.Proposal)).toEqual({ count: 2, total: 120_000, expected: 70_000 })
    expect(openFigures(columns)).toEqual({ count: 4, total: 160_000, expected: 74_000 })
  })

  test('to Won leaves the open totals, and back again brings the deal back', () => {
    expect(openFigures(board(move(4, 'Won')))).toEqual({ count: 3, total: 60_000, expected: 7_000 })
    const [reopened] = board(move(5, 'Negotiation')).Negotiation
    expect(reopened).toMatchObject({ probability: 75, close_date: '2026-12-01', is_late: true })
  })

  test('within a column changes nothing but the place', () => {
    expect(board(move(1, 'New')).New.at(-1)).toBe(DEALS[1])
  })
})

test('several moves waiting apply in turn, and one that fails drops out', () => {
  const [first, second, third] = [move(1, 'Proposal', 4), move(2, 'Proposal', 1), move(1, 'Won')]
  expect(ids(board(first, second, third))).toEqual({ New: [3], Proposal: [2, 4], Won: [5, 1] })
  // The first fails: the second goes to the end, as the backend will also decide.
  expect(ids(board(second, third))).toEqual({ New: [3], Proposal: [4, 2], Won: [5, 1] })
  expect(ids(board(second))).toEqual({ New: [1, 3], Proposal: [4, 2], Won: [5] })
  expect(ids(board(first, third))).toEqual({ New: [2, 3], Proposal: [4], Won: [5, 1] })
  expect(ids(board())).toEqual({ New: [1, 2, 3], Proposal: [4], Won: [5] })
})

test('a move that is saved but still listed as waiting changes nothing more', () => {
  const saved = Object.values(board(move(2, 'Won'))).flatMap((list) =>
    list.map((item, position) => ({ ...item, position })),
  )
  expect(buildBoard(saved, [move(2, 'Won')], TODAY)).toEqual(buildBoard(saved, [], TODAY))
})

test('expected revenue keeps part of a cent until it is shown', () => {
  const small = [1, 2, 3].map((id) => ({ ...deal(id, 'New', id, 0, 50), value_cents: 1 }))
  expect(figures(small).expected).toBe(1.5)
})

test('a drop is described by the card below it, and a drop in the same place is no move', () => {
  const columns = board()
  expect(placeOf(columns, 2)).toEqual({ stage: 'New', index: 1 })
  expect(moveTo(columns, 2, { stage: 'Proposal', index: 0 })).toEqual(move(2, 'Proposal', 4))
  expect(moveTo(columns, 2, { stage: 'Proposal', index: 1 })).toEqual(move(2, 'Proposal'))
  expect(moveTo(columns, 2, { stage: 'New', index: 0 })).toEqual(move(2, 'New', 1))
  expect(moveTo(columns, 1, { stage: 'New', index: 1 })).toEqual(move(1, 'New', 3))
  expect(moveTo(columns, 2, { stage: 'New', index: 1 })).toBeNull()
  expect(moveTo(columns, 99, { stage: 'New', index: 1 })).toBeNull()
})

test.each([
  ['Down goes one place down', { stage: 'New', index: 0 }, { x: 0, y: 10 }, { stage: 'New', index: 1 }],
  ['Down stops at the end', { stage: 'New', index: 2 }, { x: 0, y: 10 }, { stage: 'New', index: 2 }],
  ['Up stops at the top', { stage: 'New', index: 0 }, { x: 0, y: -10 }, { stage: 'New', index: 0 }],
  ['Right keeps the height if it can', { stage: 'New', index: 2 }, { x: 10, y: 0 }, { stage: 'Qualified', index: 0 }],
  [
    'Right never skips an empty column',
    { stage: 'Proposal', index: 1 },
    { x: 10, y: 0 },
    { stage: 'Negotiation', index: 0 },
  ],
  ['Left stops at the first column', { stage: 'New', index: 1 }, { x: -10, y: 0 }, { stage: 'New', index: 1 }],
  ['Right stops at the last column', { stage: 'Lost', index: 0 }, { x: 10, y: 0 }, { stage: 'Lost', index: 0 }],
] as const)('%s', (_, from, by, expected) => expect(step(board(), 1, from, by)).toEqual(expected))
