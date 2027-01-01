import { Link } from 'react-router'
import { MissingLink } from './labels'

/** A record's name, linked to its page. A link left blank by a delete says so. */
export function RecordLink({
  kind,
  id,
  name,
  strong = false,
}: {
  kind: string
  id: number | null
  name: string | null
  strong?: boolean
}) {
  // A kind is plural, as in its address.
  if (id === null) return <MissingLink kind={kind.slice(0, -1)} />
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
