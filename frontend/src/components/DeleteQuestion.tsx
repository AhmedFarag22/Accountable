import type { ReactNode } from 'react'
import { errorMessage } from '../api/client'
import { useDelete, useDeleteImpact } from '../api/records'
import { Button } from './Button'
import { Question } from './Dialogs'
import { FormError, Loading } from './messages'

export function DeleteQuestion<Impact>({
  kind,
  noun,
  impactText,
  record,
  onClose,
  onDeleted = onClose,
}: {
  kind: string
  noun: string
  /** What happens to the linked records, with real counts. */
  impactText: (impact: Impact) => string
  record: { id: number; name: string }
  onClose: () => void
  onDeleted?: () => void
}) {
  const path = `${kind}/${record.id}`
  const impact = useDeleteImpact<Impact>(path)
  const remove = useDelete(path, onDeleted)

  let details: ReactNode = <Loading what="what this would delete" />
  if (impact.data) details = <p>{impactText(impact.data)} This can't be undone.</p>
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
            {remove.isPending ? 'Deleting' : `Delete ${noun}`}
          </Button>
        </>
      }
    >
      {details}
    </Question>
  )
}
