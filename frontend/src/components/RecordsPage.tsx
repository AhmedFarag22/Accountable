import type { UseQueryResult } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { type ComponentProps, type ReactNode, useState } from 'react'
import { Button, IconButton } from './Button'
import { DataTable } from './DataTable'
import { DeleteQuestion, type Removal } from './DeleteQuestion'
import { Empty, Loading, LoadError } from './messages'
import { Page, PageTitle } from './Page'

type Props<Row extends { id: number; name: string }, Impact> = Omit<
  ComponentProps<typeof DataTable<Row>>,
  'rows' | 'actions'
> & {
  kind: string
  title: string
  query: UseQueryResult<Row[]>
  /** What an empty screen says about adding the first record. */
  whyAdd: string
  form: (record: Row | undefined, close: () => void) => ReactNode
} & Removal<Row, Impact>

/** The screen for one kind of record: its table, with adding, editing and deleting or archiving. */
export function RecordsPage<Row extends { id: number; name: string }, Impact>({
  kind,
  title,
  query,
  whyAdd,
  form,
  impactText,
  archiveButton,
  ...table
}: Props<Row, Impact>) {
  const [open, setOpen] = useState<{ form: 'add' | 'edit' | 'delete'; record?: Row } | null>(null)
  const close = () => setOpen(null)
  const add = (
    <Button onClick={() => setOpen({ form: 'add' })}>
      <Plus size={18} aria-hidden="true" />
      Add {table.noun}
    </Button>
  )

  return (
    <Page title={title} actions={add}>
      <PageTitle>{title}</PageTitle>
      <section className="mt-[18px] rounded-panel bg-panel px-6 py-[22px]">
        {query.data ? (
          query.data.length === 0 ? (
            <Empty title={`No ${table.noun}s yet`} action={add}>
              {whyAdd}
            </Empty>
          ) : (
            <DataTable
              {...table}
              rows={query.data}
              actions={(record) => (
                <>
                  <IconButton label={`Edit ${record.name}`} onClick={() => setOpen({ form: 'edit', record })}>
                    <Pencil size={16} aria-hidden="true" />
                  </IconButton>
                  {archiveButton ? (
                    archiveButton(record)
                  ) : (
                    <IconButton label={`Delete ${record.name}`} onClick={() => setOpen({ form: 'delete', record })}>
                      <Trash2 size={16} aria-hidden="true" />
                    </IconButton>
                  )}
                </>
              )}
            />
          )
        ) : query.isError ? (
          <LoadError what={`${table.noun}s`} error={query.error} onRetry={() => query.refetch()} />
        ) : (
          <Loading what={`${table.noun}s`} />
        )}
      </section>
      {(open?.form === 'add' || open?.form === 'edit') && form(open.record, close)}
      {open?.form === 'delete' && open.record && impactText && (
        <DeleteQuestion {...{ kind, impactText }} noun={table.noun} record={open.record} onClose={close} />
      )}
    </Page>
  )
}
