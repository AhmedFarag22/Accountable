import { Link } from 'react-router'
import type { Kind } from '../api/records'
import { MissingLink } from './labels'

/** A record's name, linked to its page. A link left blank by a delete says so. */
export function RecordLink({
  kind,
  id,
  name,
  strong = false,
}: {
  kind: Kind
  id: number | null
  name: string | null
  strong?: boolean
}) {
  if (id === null) return <MissingLink kind={kind === 'contacts' ? 'contact' : 'organization'} />
  return (
    <Link
      to={`/${kind}/${id}`}
      title={name ?? undefined}
      className={`rounded underline-offset-2 hover:underline ${strong ? 'font-semibold' : ''}`}
    >
      {name}
    </Link>
  )
}
