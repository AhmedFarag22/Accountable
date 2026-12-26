import type { Deal } from '../api/types'
import { LateLabel, StageLabel } from '../components/labels'
import { RecordLink } from '../components/RecordLink'
import { formatDate } from '../lib/dates'
import { formatValue } from '../lib/money'
import { isOpen } from '../lib/stages'

/** The deals linked to an organization or contact: open ones first, by close date. */
export function DealList({ deals }: { deals: Deal[] }) {
  const ordered = [...deals].sort((a, b) =>
    isOpen(a.stage) !== isOpen(b.stage)
      ? Number(isOpen(b.stage)) - Number(isOpen(a.stage))
      : (isOpen(a.stage) ? 1 : -1) * a.close_date.localeCompare(b.close_date),
  )
  return (
    <ul className="-mx-3 flex flex-col">
      {ordered.map((deal) => (
        <li
          key={deal.id}
          className="grid grid-cols-[1fr_auto_100px_128px] items-center gap-3 rounded-control px-3 py-2 odd:bg-page/70"
        >
          <span className="truncate">
            <RecordLink kind="deals" id={deal.id} name={deal.name} strong />
          </span>
          <StageLabel stage={deal.stage} />
          <span className="text-right font-mono text-sm">{formatValue(deal.value_cents)}</span>
          <span className="flex flex-col items-end text-[13px] leading-tight text-slate">
            <span className="font-mono">{formatDate(deal.close_date)}</span>
            {deal.is_late && <LateLabel closeDate={deal.close_date} />}
          </span>
        </li>
      ))}
    </ul>
  )
}
