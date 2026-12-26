import { useDraggable } from '@dnd-kit/react'
import { memo } from 'react'
import { Link } from 'react-router'
import type { Deal } from '../api/types'
import { LateLabel, MissingLink } from '../components/labels'
import { formatShortDate } from '../lib/dates'
import { formatValue } from '../lib/money'

/** The id of the instructions read out with each card. */
export const HOW_TO_MOVE = 'how-to-move'

/** A deal on the board. Memoized, so a drag only redraws the gap. */
export const Card = memo(function Card({ deal }: { deal: Deal }) {
  const { ref, isDragging } = useDraggable({ id: deal.id, data: { name: deal.name } })
  const plain = isDragging ? 'bg-lifted' : 'bg-page'
  return (
    <Link
      ref={ref}
      to={`/deals/${deal.id}`}
      draggable={false}
      aria-roledescription="movable card"
      aria-describedby={HOW_TO_MOVE}
      data-deal={deal.id}
      className={`block flex-none cursor-grab rounded-control px-3 py-[11px] leading-[1.3] outline-offset-0 select-none ${deal.is_late ? 'bg-raspberry-tint' : plain} ${isDragging ? 'shadow-panel' : 'motion-safe:transition-[transform] motion-safe:hover:[transform:translateY(-2px)]'}`}
    >
      <span className="block text-sm font-semibold break-words">{deal.name}</span>
      <span className="block truncate text-[13px] text-slate">
        {deal.organization_name ?? <MissingLink kind="organization" />}
      </span>
      <span className="mt-2 flex items-baseline justify-between font-mono">
        <span className="text-sm font-semibold">{formatValue(deal.value_cents)}</span>
        <span className="text-xs text-slate">{deal.probability}%</span>
      </span>
      <span className="mt-[3px] flex flex-wrap justify-between gap-x-1.5 text-slate">
        {deal.is_late && <LateLabel closeDate={deal.close_date} />}
        <span className="font-mono text-xs">{formatShortDate(deal.close_date)}</span>
      </span>
    </Link>
  )
})
