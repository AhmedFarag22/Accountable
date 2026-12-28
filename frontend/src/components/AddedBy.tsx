import type { WhoAdded } from '../api/types'
import { formatDate } from '../lib/dates'

/** Below a record's details: who added it, and who last changed it once someone has (R51). */
export const AddedBy = ({ record }: { record: WhoAdded & { created_at: string } }) => (
  <p className="mt-5 text-[13px] break-words text-slate">
    Added by {record.created_by_name} on {formatDate(record.created_at)}.
    {record.updated_by_name && ` Last changed by ${record.updated_by_name}.`}
  </p>
)
