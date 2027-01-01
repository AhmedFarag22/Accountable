import type { Status } from '../api/types'
import { lateText } from '../lib/dates'
import type { Stage } from '../lib/stages'

/** Fill, pale fill, and the text color that reads on the full fill. */
export const STAGE_COLORS: Record<Stage, { fill: string; tint: string; ink: string }> = {
  New: { fill: 'var(--color-green)', tint: 'var(--color-green-tint)', ink: 'var(--color-midnight)' },
  Qualified: { fill: 'var(--color-marigold)', tint: 'var(--color-marigold-tint)', ink: 'var(--color-midnight)' },
  Proposal: { fill: 'var(--color-coral)', tint: 'var(--color-coral-tint)', ink: 'var(--color-midnight)' },
  Negotiation: { fill: 'var(--color-cerulean)', tint: 'var(--color-cerulean-tint)', ink: 'var(--color-on-fill)' },
  Won: { fill: 'var(--color-solid)', tint: 'var(--color-midnight-tint)', ink: 'var(--color-on-solid)' },
  Lost: { fill: 'var(--color-lost)', tint: 'var(--color-slate-tint)', ink: 'var(--color-on-fill)' },
}

const STATUS_COLORS: Record<Status, { fill: string; tint: string }> = {
  Lead: STAGE_COLORS.Qualified,
  Qualified: STAGE_COLORS.Negotiation,
  Customer: STAGE_COLORS.New,
}

function Pill({ word, colors }: { word: string; colors: { fill: string; tint: string } }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] leading-none font-medium whitespace-nowrap"
      style={{ background: colors.tint }}
    >
      <i className="h-2 w-3 rounded-full" style={{ background: colors.fill }} />
      {word}
    </span>
  )
}

export const StageLabel = ({ stage }: { stage: Stage }) => <Pill word={stage} colors={STAGE_COLORS[stage]} />
export const StatusLabel = ({ status }: { status: Status }) => <Pill word={status} colors={STATUS_COLORS[status]} />

/** On an archived product. Active ones have no label (R55). */
export const ArchivedLabel = () => <Pill word="Archived" colors={STAGE_COLORS.Lost} />

/** Late 5 days, or an overdue follow-up. */
export function AlertLabel({ children }: { children: string }) {
  return <span className="text-[13px] font-semibold whitespace-nowrap text-raspberry-ink">{children}</span>
}

export const LateLabel = ({ closeDate }: { closeDate: string }) => <AlertLabel>{lateText(closeDate)}</AlertLabel>

/** A link left blank by a delete. */
export const MissingLink = ({ kind }: { kind: string }) => <span className="text-slate italic">No {kind}</span>
