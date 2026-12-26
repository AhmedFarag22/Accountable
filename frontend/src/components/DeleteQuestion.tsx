import type { ReactNode } from 'react'
import { errorMessage } from '../api/client'
import { type Kind, useDelete, useDeleteImpact } from '../api/records'
import type { DeleteImpact } from '../api/types'
import { plural } from '../lib/dates'
import { Button } from './Button'
import { Question } from './Dialogs'
import { FormError, Loading } from './messages'

const ONE: Record<Kind, string> = { organizations: 'organization', contacts: 'contact', deals: 'deal' }

const joined = (parts: string[]) =>
  parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts.join('')

/** What happens to the linked records, with real counts. */
export function impactText(kind: Kind, impact: DeleteImpact): string {
  if (kind === 'organizations') {
    const kept = [
      ...(impact.contacts ? [plural(impact.contacts, 'contact')] : []),
      ...(impact.deals ? [plural(impact.deals, 'deal')] : []),
    ]
    return kept.length ? `Its ${joined(kept)} will be kept, with no organization.` : 'It has no contacts or deals.'
  }

  const activities = impact.activities
    ? plural(impact.activities, 'activity', 'activities') +
      (impact.follow_ups ? ` (${plural(impact.follow_ups, 'follow-up')} still to do)` : '')
    : ''
  if (kind === 'contacts') {
    const removed = activities ? `Their ${activities} will be deleted.` : 'They have no activities of their own.'
    const kept = impact.deals
      ? ` The ${plural(impact.deals, 'deal')} they're the main contact for will be kept, with no contact.`
      : ''
    return removed + kept
  }

  const stageEntries = impact.stage_entries ? [plural(impact.stage_entries, 'stage entry', 'stage entries')] : []
  const removed = [...stageEntries, ...(activities ? [activities] : [])]
  return removed.length ? `Its ${joined(removed)} will be deleted too.` : 'It has no activities.'
}

export function DeleteQuestion({
  kind,
  record,
  onClose,
  onDeleted = onClose,
}: {
  kind: Kind
  record: { id: number; name: string }
  onClose: () => void
  onDeleted?: () => void
}) {
  const path = `${kind}/${record.id}`
  const impact = useDeleteImpact(path)
  const remove = useDelete(path, onDeleted)

  let details: ReactNode = <Loading what="what this would delete" />
  if (impact.data) details = <p>{impactText(kind, impact.data)} This can't be undone.</p>
  if (impact.isError) details = <FormError>{errorMessage(impact.error)}</FormError>
  if (remove.isError) details = <FormError>{errorMessage(remove.error)}</FormError>

  return (
    <Question
      title={`Delete ${record.name}?`}
      onClose={onClose}
      actions={
        <>
          <Button look="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button look="danger" disabled={!impact.data || remove.isPending} onClick={() => remove.mutate()}>
            {remove.isPending ? 'Deleting' : `Delete ${ONE[kind]}`}
          </Button>
        </>
      }
    >
      {details}
    </Question>
  )
}
