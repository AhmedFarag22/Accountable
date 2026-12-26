import type { Activity } from '../api/types'
import { CallIcon, EmailIcon, NoteIcon, StageChangeIcon } from '../components/icons'

const ICONS = { note: NoteIcon, call: CallIcon, email: EmailIcon, stage_change: StageChangeIcon }
export const TYPE_NAMES = { note: 'Note', call: 'Call', email: 'Email', stage_change: 'Stage change' }

export function ActivityIcon({ type }: { type: Activity['type'] }) {
  const Icon = ICONS[type]
  return (
    <span
      role="img"
      aria-label={TYPE_NAMES[type]}
      title={TYPE_NAMES[type]}
      className={`grid size-[30px] shrink-0 place-items-center rounded-[9px] ${type === 'stage_change' ? 'bg-midnight text-white' : 'bg-page'}`}
    >
      <Icon size={16} />
    </span>
  )
}
