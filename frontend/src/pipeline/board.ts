// The board as it should look now: the saved deals, with any unsaved moves
// applied on top. When a save fails, its move is left out and everything it
// changed goes back.
import type { Deal } from '../api/types'
import { applyStage, isOpen, OPEN_STAGES, type Stage, STAGES } from '../lib/stages'

/** `before_deal_id` is the card right below the new place, or null for the end. */
export type Move = { id: number; stage: Stage; before_deal_id: number | null }

export type Columns = Record<Stage, Deal[]>

const eachStage = <T>(make: (stage: Stage) => T) =>
  Object.fromEntries(STAGES.map((stage) => [stage, make(stage)])) as Record<Stage, T>

export function buildBoard(deals: Deal[], moves: Move[], today: string): Columns {
  const columns = eachStage<Deal[]>(() => [])
  for (const deal of [...deals].sort((a, b) => a.position - b.position || a.id - b.id)) columns[deal.stage].push(deal)
  for (const move of moves) applyMove(columns, move, today)
  return columns
}

function applyMove(columns: Columns, { id, stage, before_deal_id }: Move, today: string) {
  const deal = STAGES.flatMap((from) => columns[from]).find((candidate) => candidate.id === id)
  if (!deal) return
  columns[deal.stage] = columns[deal.stage].filter((other) => other !== deal)
  const place = columns[stage].findIndex((other) => other.id === before_deal_id)
  columns[stage] = columns[stage].toSpliced(place < 0 ? columns[stage].length : place, 0, afterMove(deal, stage, today))
}

function afterMove(deal: Deal, stage: Stage, today: string): Deal {
  if (deal.stage === stage) return deal
  const result = applyStage(deal, stage, today)
  if ('error' in result) return deal
  return { ...deal, ...result.fields, is_late: isOpen(stage) && result.fields.close_date < today }
}

export type Figures = { count: number; total: number; expected: number }

/** Expected revenue isn't rounded here; formatTotal does that once. */
export function figures(deals: Deal[]): Figures {
  return {
    count: deals.length,
    total: deals.reduce((sum, deal) => sum + deal.value_cents, 0),
    // Divided once at the end, as the dashboard does, so both always show the same dollar.
    expected: deals.reduce((sum, deal) => sum + deal.value_cents * deal.probability, 0) / 100,
  }
}

export const openFigures = (columns: Columns) => figures(OPEN_STAGES.flatMap((stage) => columns[stage]))

/** A place on the board: how many other cards are above it in that column. */
export type Place = { stage: Stage; index: number }

export function placeOf(columns: Columns, id: number): Place | null {
  for (const stage of STAGES) {
    const index = columns[stage].findIndex((deal) => deal.id === id)
    if (index >= 0) return { stage, index }
  }
  return null
}

const others = (columns: Columns, stage: Stage, id: number) => columns[stage].filter((deal) => deal.id !== id)

/** The move that puts a card at this place, or null if it's already there. */
export function moveTo(columns: Columns, id: number, place: Place): Move | null {
  const was = placeOf(columns, id)
  if (!was || (was.stage === place.stage && was.index === place.index)) return null
  return { id, stage: place.stage, before_deal_id: others(columns, place.stage, id)[place.index]?.id ?? null }
}

/** Where an arrow key takes a card: one place up or down, or the same height in the next column. */
export function step(columns: Columns, id: number, from: Place, by: { x: number; y: number }): Place {
  const stage = STAGES[STAGES.indexOf(from.stage) + Math.sign(by.x)] ?? from.stage
  const last = others(columns, stage, id).length
  return { stage, index: Math.min(Math.max(from.index + Math.sign(by.y), 0), last) }
}
