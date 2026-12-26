import { Plus } from 'lucide-react'
import { Fragment } from 'react'
import type { Deal } from '../api/types'
import { STAGE_COLORS } from '../components/labels'
import { plural } from '../lib/dates'
import { formatTotal } from '../lib/money'
import type { Stage } from '../lib/stages'
import type { Figures } from './board'
import { Card } from './Card'

/** The space held open where a card would land. */
export type Gap = { index: number; height: number }

type Props = {
  stage: Stage
  deals: Deal[]
  figures: Figures
  draggedId: number | null
  gap: Gap | null
  onAdd: () => void
}

export function Column({ stage, deals, figures, draggedId, gap, onAdd }: Props) {
  const space = gap && (
    <div key="gap" data-gap className="flex-none rounded-control bg-midnight-tint" style={{ height: gap.height }} />
  )
  // The card being dragged floats above the board, so it takes no place in its column.
  const resting = deals.filter((deal) => deal.id !== draggedId)
  const below = gap && resting[gap.index]
  const colors = STAGE_COLORS[stage]
  return (
    <section
      aria-label={stage}
      data-column={stage}
      className="flex min-h-0 min-w-0 flex-col rounded-panel bg-white px-2.5 pt-3.5 pb-2.5"
    >
      <header className="px-1 pb-3">
        <h2 className="mb-2 flex items-center gap-2 text-[15px]">
          <i className="h-2.5 w-[18px] rounded-[5px]" style={{ background: colors.fill }} />
          {stage}
          <span className="ml-auto font-mono text-[13px] font-medium" aria-label={plural(figures.count, 'deal')}>
            {figures.count}
          </span>
        </h2>
        <dl className="text-xs text-slate">
          <Sum name="Total" cents={figures.total} />
          <Sum name="Expected" cents={figures.expected} />
        </dl>
      </header>
      {/* The 3px around the cards leaves room for the focus ring. */}
      <div
        data-cards
        className="-mx-[3px] -mt-[3px] flex min-h-24 flex-1 flex-col gap-2 overflow-y-auto p-[3px] [scrollbar-width:none]"
      >
        {deals.map((deal) => (
          <Fragment key={deal.id}>
            {deal === below && space}
            <Card deal={deal} />
          </Fragment>
        ))}
        {!below && space}
      </div>
      <button
        type="button"
        aria-label={`Add deal in ${stage}`}
        onClick={onAdd}
        className="mt-2 flex items-center justify-center gap-1.5 rounded-control p-2.5 text-sm font-semibold hover:brightness-95"
        style={{ background: colors.tint }}
      >
        <Plus size={16} aria-hidden="true" />
        Add deal
      </button>
    </section>
  )
}

const Sum = ({ name, cents }: { name: string; cents: number }) => (
  <div className="flex items-baseline justify-between gap-1">
    <dt>{name}</dt>
    <dd className="font-mono text-[13px] font-medium text-midnight">{formatTotal(cents)}</dd>
  </div>
)
