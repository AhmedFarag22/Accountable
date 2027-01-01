import { ChevronLeft, Pencil, Trash2 } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from './Button'
import { DeleteQuestion, type Removal } from './DeleteQuestion'
import { LoadError, Loading } from './messages'
import { Page, PageTitle } from './Page'
import { useForgetChanges } from './UnsavedChanges'

type Props<Row, Impact> = {
  kind: string
  noun: string
  id: string | undefined
  query: { data?: Row[]; isError: boolean; error: unknown; refetch: () => unknown }
  labels?: (record: Row) => ReactNode
  form: (record: Row, close: () => void) => ReactNode
  children: (record: Row) => ReactNode
} & Removal<Row, Impact>

/** One record's page: its name, with edit and delete or archive, and what it's linked to. */
export function RecordPage<Row extends { id: number; name: string }, Impact>({
  kind,
  noun,
  id,
  query,
  labels,
  form,
  impactText,
  archiveButton,
  children,
}: Props<Row, Impact>) {
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null)
  const navigate = useNavigate()
  const forgetChanges = useForgetChanges()
  const leaveDeleted = () => {
    forgetChanges()
    navigate(`/${kind}`, { replace: true })
  }
  const title = kind[0].toUpperCase() + kind.slice(1)
  const record = query.data?.find((candidate) => String(candidate.id) === id)
  const back = (
    <Link
      to={`/${kind}`}
      className="mb-1 inline-flex items-center gap-1 rounded text-sm font-medium text-slate hover:text-ink"
    >
      <ChevronLeft size={16} aria-hidden="true" />
      {title}
    </Link>
  )

  if (!record) {
    const missing = !!query.data
    return (
      <>
        {back}
        <Page title={missing ? `This ${noun} no longer exists` : title}>
          <PageTitle>{missing ? 'Not found' : title}</PageTitle>
          {missing ? (
            <p className="mt-4">
              It may have been deleted.{' '}
              <Link to={`/${kind}`} className="font-semibold underline">
                See your {noun}s
              </Link>
            </p>
          ) : (
            <section className="mt-[18px] rounded-panel bg-panel px-6 py-[22px]">
              {query.isError ? (
                <LoadError what={`${noun}s`} error={query.error} onRetry={query.refetch} />
              ) : (
                <Loading what={`the ${noun}`} />
              )}
            </section>
          )}
        </Page>
      </>
    )
  }

  return (
    <>
      {back}
      <Page
        title={
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
            <h1 className="min-w-0 break-words">{record.name}</h1>
            {labels?.(record)}
          </div>
        }
        actions={
          <>
            <Button look="secondary" onClick={() => setOpen('edit')}>
              <Pencil size={16} aria-hidden="true" />
              Edit
            </Button>
            {archiveButton ? (
              archiveButton(record)
            ) : (
              <Button look="secondary" onClick={() => setOpen('delete')}>
                <Trash2 size={16} aria-hidden="true" />
                Delete
              </Button>
            )}
          </>
        }
      >
        <PageTitle>{record.name}</PageTitle>
        <div className="mt-[18px]">{children(record)}</div>
      </Page>
      {open === 'edit' && form(record, () => setOpen(null))}
      {open === 'delete' && impactText && (
        <DeleteQuestion
          {...{ kind, noun, impactText, record }}
          onClose={() => setOpen(null)}
          onDeleted={leaveDeleted}
        />
      )}
    </>
  )
}

export function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="rounded-panel bg-panel px-6 py-[22px]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function Details({ children }: { children: ReactNode }) {
  return <dl className="flex flex-col gap-3.5">{children}</dl>
}

export function Detail({ name, children, numeric = false }: { name: string; children: ReactNode; numeric?: boolean }) {
  return (
    <div>
      <dt className="text-[13px] text-slate">{name}</dt>
      <dd className={`mt-0.5 break-words whitespace-pre-wrap ${numeric ? 'font-mono text-sm font-medium' : ''}`}>
        {children || <span className="text-slate">Not set</span>}
      </dd>
    </div>
  )
}
