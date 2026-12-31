import { Accessibility, Feedback, PointerActivationConstraints } from '@dnd-kit/dom'
import { DragDropProvider, KeyboardSensor, PointerSensor } from '@dnd-kit/react'
import { Plus } from 'lucide-react'
import { type ComponentProps, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useDeals } from '../api/records'
import { Button } from '../components/Button'
import { STAGE_COLORS } from '../components/labels'
import { Empty, LoadError, Loading } from '../components/messages'
import { Page, PageTitle } from '../components/Page'
import { useTip } from '../components/Tip'
import { DealForm } from '../deals/DealForm'
import { today } from '../lib/dates'
import { formatTotal } from '../lib/money'
import { OPEN_STAGES, type Stage, STAGES } from '../lib/stages'
import { buildBoard, type Columns, figures, moveTo, openFigures, type Place, placeOf, step } from './board'
import { HOW_TO_MOVE } from './Card'
import { Column } from './Column'
import { useMoveDeal, useWaitingMoves } from './moves'

export function PipelinePage() {
  const deals = useDeals()
  const [adding, setAdding] = useState<Stage | null>(null)
  const add = (
    <Button onClick={() => setAdding('New')}>
      <Plus size={18} aria-hidden="true" />
      Add deal
    </Button>
  )
  return (
    <div className="flex h-[calc(100vh-var(--spacing-bar)-36px)] min-h-[560px] flex-col">
      <PageTitle>Pipeline</PageTitle>
      <Page title="Pipeline" actions={add}>
        {deals.data?.length ? (
          <Board onAdd={setAdding} />
        ) : (
          <section className="mt-[18px] rounded-panel bg-panel px-6 py-[22px]">
            {deals.data ? (
              <Empty title="No deals yet" action={add}>
                Add your first deal, then drag its card from stage to stage as the sale moves on.
              </Empty>
            ) : deals.isError ? (
              <LoadError what="pipeline" error={deals.error} onRetry={() => deals.refetch()} />
            ) : (
              <Loading what="the pipeline" />
            )}
          </section>
        )}
      </Page>
      {adding && <DealForm stage={adding} onClose={() => setAdding(null)} />}
    </div>
  )
}

const SENSORS = [
  // Moving a few pixels first lets a plain click open the deal.
  PointerSensor.configure({
    activationConstraints: (event) =>
      event.pointerType === 'touch'
        ? [new PointerActivationConstraints.Delay({ value: 250, tolerance: 5 })]
        : [new PointerActivationConstraints.Distance({ value: 6 })],
  }),
  // Enter is left alone, so it opens the deal.
  KeyboardSensor.configure({
    keyboardCodes: {
      start: ['Space'],
      end: ['Space'],
      cancel: ['Escape'],
      up: ['ArrowUp'],
      down: ['ArrowDown'],
      left: ['ArrowLeft'],
      right: ['ArrowRight'],
    },
  }),
]

type Point = { x: number; y: number }

/** The place under the pointer, read from the page. Null when it's outside the board. */
function placeAt(board: HTMLElement, { x, y }: Point, draggedId: number): Place | null {
  const column = [...board.querySelectorAll<HTMLElement>('[data-column]')].find((element) => {
    const { left, right } = element.getBoundingClientRect()
    return x >= left - 6 && x <= right + 6
  })
  if (!column) return null
  const cards = [...column.querySelectorAll<HTMLElement>('[data-deal]')].filter(
    (card) => Number(card.dataset.deal) !== draggedId,
  )
  const below = cards.findIndex((card) => {
    const { top, height } = card.getBoundingClientRect()
    return y < top + height / 2
  })
  return { stage: column.dataset.column as Stage, index: below < 0 ? cards.length : below }
}

type Drag = { id: number; name: string; height: number; from: Place; place: Place }
type DragEvents = ComponentProps<typeof DragDropProvider>

/**
 * The library lifts the card and follows the pointer and keys. Where the card
 * lands is worked out here, from the pointer's position, and shown as a gap.
 * The library treats what its events change as not urgent, which on a busy
 * computer leaves the board behind the pointer, so flushSync draws it at once.
 */
function Board({ onAdd }: { onAdd: (stage: Stage) => void }) {
  // Both are read here, so a move and the saved deals it changed are never out of step.
  const deals = useDeals().data
  const moves = useWaitingMoves()
  const moveDeal = useMoveDeal()
  const date = today()
  const columns = useMemo(() => buildBoard(deals ?? [], moves, date), [deals, moves, date])
  const board = useRef<HTMLDivElement>(null)

  // The ref is what's true now; the state redraws the gap.
  const drag = useRef<Drag | null>(null)
  const [shown, setShown] = useState<Drag | null>(null)
  const pointer = useRef<Point | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const show = (place: Place) => {
    const current = drag.current
    if (!current || (current.place.stage === place.stage && current.place.index === place.index)) return
    drag.current = { ...current, place }
    flushSync(() => {
      setShown(drag.current)
      setAnnouncement(`${place.stage}, place ${place.index + 1}.`)
    })
  }
  const followPointer = () => {
    if (drag.current && pointer.current)
      show(placeAt(board.current!, pointer.current, drag.current.id) ?? drag.current.from)
  }

  // A card that changes column is a new element, so the keyboard's place has to be put back.
  const [refocus, setRefocus] = useState<{ id: number } | null>(null)
  useEffect(() => {
    if (refocus) board.current?.querySelector<HTMLElement>(`[data-deal="${refocus.id}"]`)?.focus()
  }, [refocus])

  const start: DragEvents['onDragStart'] = ({ operation: { source } }) => {
    const id = Number(source?.id)
    const place = placeOf(columns, id)
    const card = board.current?.querySelector(`[data-deal="${id}"]`)
    if (!place || !card) return
    pointer.current = null
    drag.current = {
      id,
      name: String(source?.data.name),
      height: card.getBoundingClientRect().height,
      from: place,
      place,
    }
    setShown(drag.current)
    setAnnouncement(`Picked up ${drag.current.name}. ${place.stage}, place ${place.index + 1}.`)
  }

  const follow: DragEvents['onDragMove'] = (event, manager) => {
    const { nativeEvent, by, operation } = event
    if (!(nativeEvent instanceof KeyboardEvent)) {
      // Without an event, it's this function putting the card over its gap.
      if (nativeEvent) {
        pointer.current = event.to ?? operation.position.current
        followPointer()
      }
      return
    }
    event.preventDefault()
    if (!drag.current || !by) return
    show(step(columns, drag.current.id, drag.current.place, by))
    const gap = board.current?.querySelector('[data-gap]')
    const card = operation.shape?.current.boundingRectangle
    if (!gap || !card) return
    gap.scrollIntoView({ block: 'nearest' })
    const { left, top } = gap.getBoundingClientRect()
    manager.actions.move({ by: { x: left - card.left, y: top - card.top } })
  }

  const drop: DragEvents['onDragEnd'] = ({ canceled, nativeEvent }) => {
    // The pointer can have moved since the last update, so look once more.
    if (nativeEvent instanceof PointerEvent && !canceled) {
      pointer.current = { x: nativeEvent.clientX, y: nativeEvent.clientY }
      followPointer()
    }
    const dropped = drag.current
    drag.current = null
    if (!dropped) return
    const move = canceled ? null : moveTo(columns, dropped.id, dropped.place)
    if (move) moveDeal.mutate({ move, name: dropped.name })
    flushSync(() => {
      setShown(null)
      setAnnouncement(
        move
          ? `Dropped ${dropped.name} in ${move.stage}, place ${dropped.place.index + 1}.`
          : `${dropped.name} is back where it was.`,
      )
      if (nativeEvent instanceof KeyboardEvent) setRefocus({ id: dropped.id })
    })
  }

  return (
    <>
      <Band columns={columns} />
      <DragDropProvider sensors={SENSORS} plugins={plugins} onDragStart={start} onDragMove={follow} onDragEnd={drop}>
        <div ref={board} onScrollCapture={followPointer} className="grid min-h-0 flex-1 grid-cols-6 gap-3">
          {STAGES.map((stage) => (
            <Column
              key={stage}
              stage={stage}
              deals={columns[stage]}
              figures={figures(columns[stage])}
              draggedId={shown?.id ?? null}
              gap={shown?.place.stage === stage ? { index: shown.place.index, height: shown.height } : null}
              onAdd={() => onAdd(stage)}
            />
          ))}
        </div>
      </DragDropProvider>
      <p id={HOW_TO_MOVE} hidden>
        Press Space to pick up this card, the arrow keys to move it, Space to drop it and Escape to cancel. Press Enter
        to open the deal.
      </p>
      <p aria-live="assertive" className="sr-only">
        {announcement}
      </p>
    </>
  )
}

// Accessibility is left out because it checks every card again for each one added, which takes over a second
// with 500. The cards have its attributes, and the board says where a card is.
const plugins: DragEvents['plugins'] = (defaults) => [
  ...defaults.filter((plugin) => plugin !== Accessibility && plugin !== Feedback),
  // "move" leaves no space behind; the board shows the gap. The card lands at once, ready to be moved again.
  Feedback.configure({ feedback: 'move', dropAnimation: null }),
]

/** River's band: each open stage's value as a level, with the expected part filled in, and the open totals. */
function Band({ columns }: { columns: Columns }) {
  const stages = OPEN_STAGES.map((stage) => ({ stage, ...figures(columns[stage]) }))
  const most = Math.max(1, ...stages.map(({ total }) => total))
  const open = openFigures(columns)
  const { tipFor, tip } = useTip()
  return (
    <div className="mt-1 mb-3 grid h-[104px] flex-none grid-cols-6 items-end gap-3">
      {stages.map(({ stage, total, expected }) => (
        <div
          key={stage}
          aria-hidden="true"
          {...tipFor(`${stage}: ${formatTotal(total)} total, ${formatTotal(expected)} expected`)}
          className="flex items-end rounded-[14px] transition-[height] duration-300"
          style={{ height: `${(total / most) * 100}%`, background: STAGE_COLORS[stage].tint }}
        >
          <div
            className="w-full rounded-[14px]"
            style={{ height: `${total ? (expected / total) * 100 : 0}%`, background: STAGE_COLORS[stage].fill }}
          />
        </div>
      ))}
      <dl aria-label="Open deals" className="col-span-2 flex justify-between gap-4 self-center px-3.5">
        <Total name="Open value" cents={open.total} />
        <Total name="Expected revenue" cents={open.expected} />
      </dl>
      {tip}
    </div>
  )
}

const Total = ({ name, cents }: { name: string; cents: number }) => (
  <div>
    <dt className="text-[13px] text-slate">{name}</dt>
    <dd className="font-mono text-2xl font-semibold tracking-[-0.02em]">{formatTotal(cents)}</dd>
  </div>
)
