// What deleting a CRM record does to the records linked to it, in words with real counts (R20).
import type { DeleteImpact } from '../api/types'
import { plural } from './dates'

const joined = (parts: string[]) =>
  parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts.join('')

const activitiesText = ({ activities, follow_ups }: DeleteImpact) =>
  activities
    ? plural(activities, 'activity', 'activities') +
      (follow_ups ? ` (${plural(follow_ups, 'follow-up')} still to do)` : '')
    : ''

export function organizationImpact({ contacts, deals }: DeleteImpact): string {
  const kept = [...(contacts ? [plural(contacts, 'contact')] : []), ...(deals ? [plural(deals, 'deal')] : [])]
  return kept.length ? `Its ${joined(kept)} will be kept, with no organization.` : 'It has no contacts or deals.'
}

export function contactImpact(impact: DeleteImpact): string {
  const activities = activitiesText(impact)
  const removed = activities ? `Their ${activities} will be deleted.` : 'They have no activities of their own.'
  const kept = impact.deals
    ? ` The ${plural(impact.deals, 'deal')} they're the main contact for will be kept, with no contact.`
    : ''
  return removed + kept
}

export function dealImpact(impact: DeleteImpact): string {
  const activities = activitiesText(impact)
  const stageEntries = impact.stage_entries ? [plural(impact.stage_entries, 'stage entry', 'stage entries')] : []
  const removed = [...stageEntries, ...(activities ? [activities] : [])]
  return removed.length ? `Its ${joined(removed)} will be deleted too.` : 'It has no activities.'
}
