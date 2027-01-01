import {
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { createContext, type ReactNode, type RefObject, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { plural } from '../lib/dates'
import { comparable } from '../lib/names'
import { Button } from './Button'
import { Empty } from './messages'

export const PAGE_SIZE = 50
const ALL = 'All'

const features = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
})

const collator = new Intl.Collator('en-US', { sensitivity: 'base', numeric: true })

type Value = string | number | null | undefined

export type Column<Row> = {
  id: string
  header: string
  /** What the column sorts by. Blank values come last in both directions. */
  value: (row: Row) => Value
  cell?: (row: Row) => ReactNode
  numeric?: boolean
  /** A share of the table, such as "20%". The rest is shared equally. */
  width?: string
}

type Filter<Row> = {
  name: string
  label: string
  options: readonly string[]
  value: (row: Row) => string
  /** The option to start on, if not All, which then comes last. */
  startOn?: string
}

type Props<Row> = {
  /** The kind of record, for the counts: "contact". */
  noun: string
  rows: Row[]
  columns: Column<Row>[]
  searchIn: (row: Row) => (string | null)[]
  defaultSort: string
  filter?: Filter<Row>
  actions: (row: Row) => ReactNode
}

/** The filter's choices in order, the one it starts on, the one the address asks for, and the rows that one shows. */
function useFilter<Row>(filter: Filter<Row> | undefined, params: URLSearchParams, rows: Row[]) {
  const start = filter?.startOn ?? ALL
  const groups = filter?.options ?? []
  const options = start === ALL ? [ALL, ...groups] : [...groups, ALL]
  const asked = filter && params.get(filter.name)
  const chosen = options.find((option) => option === asked) ?? start
  const shown = useMemo(
    () => (filter && chosen !== ALL ? rows.filter((row) => filter.value(row) === chosen) : rows),
    [rows, filter, chosen],
  )
  return { start, options, chosen, shown }
}

/** The table's search box, where a button that takes its own row away can leave the focus. */
export const TableSearchContext = createContext<RefObject<HTMLInputElement | null> | null>(null)

/** A table with search, sorting, an optional filter and pages, all kept in the page's address. */
export function DataTable<Row extends { id: number }>({
  noun,
  rows,
  columns,
  searchIn,
  defaultSort,
  filter,
  actions,
}: Props<Row>) {
  const [params, setParams] = useSearchParams()
  const search = params.get('q') ?? ''
  const searchInput = useRef<HTMLInputElement>(null)
  const sortId = columns.find((column) => column.id === params.get('sort'))?.id ?? defaultSort
  const descending = params.get('dir') === 'desc'

  // Replaces the address instead of adding to the history, so Back leaves the table in one step.
  // Two quick changes can both happen before the address is updated, so each builds on the last one asked for.
  const latest = useRef(params)
  useEffect(() => {
    latest.current = params
  }, [params])
  const change = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(latest.current)
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value)
      else next.delete(name)
    }
    latest.current = next
    setParams(next, { replace: true })
  }

  const found = useMemo(() => {
    const wanted = comparable(search.trim())
    if (!wanted) return rows
    return rows.filter((row) => searchIn(row).some((text) => text && comparable(text).includes(wanted)))
  }, [rows, search, searchIn])
  const { start, options, chosen, shown } = useFilter(filter, params, found)
  const choice = (option: string) => (filter ? { [filter.name]: option === start ? null : option } : {})

  const definitions = useMemo(
    () =>
      columns.map((column): ColumnDef<typeof features, Row> => ({
        id: column.id,
        header: column.header,
        accessorFn: (row) => column.value(row) ?? undefined,
        sortFn: (a, b, id) => {
          const [first, second] = [a.getValue(id), b.getValue(id)]
          return typeof first === 'number' && typeof second === 'number'
            ? first - second
            : collator.compare(String(first), String(second))
        },
        sortUndefined: 'last',
      })),
    [columns],
  )

  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE))
  const page = Math.min(Math.max(1, Math.trunc(Number(params.get('page'))) || 1), pageCount)
  const table = useTable({
    features,
    columns: definitions,
    data: shown,
    getRowId: (row) => String(row.id),
    state: {
      sorting: [{ id: sortId, desc: descending }],
      pagination: { pageIndex: page - 1, pageSize: PAGE_SIZE },
    },
    onSortingChange: (update) => {
      const [next] = typeof update === 'function' ? update([{ id: sortId, desc: descending }]) : update
      change({ sort: next.id === defaultSort ? null : next.id, dir: next.desc ? 'desc' : null, page: null })
    },
    sortDescFirst: false,
    enableSortingRemoval: false,
    autoResetPageIndex: false,
  })
  const byId = new Map(columns.map((column) => [column.id, column]))
  const first = (page - 1) * PAGE_SIZE

  return (
    <TableSearchContext value={searchInput}>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <SearchBox
          input={searchInput}
          noun={noun}
          value={search}
          onChange={(text) => change({ q: text, page: null })}
        />
        {filter && (
          <div role="group" aria-label={filter.label} className="flex gap-1 rounded-control bg-page p-1">
            {options.map((option) => {
              const count = option === ALL ? found.length : found.filter((row) => filter.value(row) === option).length
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={option === chosen}
                  onClick={() => change({ ...choice(option), page: null })}
                  className="rounded-[9px] px-3 py-1.5 text-sm font-medium hover:bg-midnight-tint aria-pressed:bg-panel aria-pressed:font-semibold aria-pressed:shadow-sm"
                >
                  {option} <span className="ml-1 font-mono text-[13px] text-slate">{count}</span>
                </button>
              )
            })}
          </div>
        )}
        <p role="status" className="ml-auto text-sm text-slate">
          {shown.length === rows.length ? plural(rows.length, noun) : `${shown.length} of ${plural(rows.length, noun)}`}
        </p>
      </div>

      {shown.length === 0 ? (
        <Empty
          title={`No ${noun}s match`}
          action={
            <Button look="secondary" onClick={() => change({ q: null, page: null, ...choice(ALL) })}>
              Show every {noun}
            </Button>
          }
        >
          {search.trim() ? `Nothing here contains "${search.trim()}".` : `None of your ${noun}s are ${chosen}.`}
        </Empty>
      ) : (
        <table className="w-full table-fixed border-separate border-spacing-0">
          <thead>
            <tr>
              {table.getHeaderGroups()[0].headers.map((header) => {
                const sorted = header.column.getIsSorted()
                const column = byId.get(header.id)!
                const Arrow = sorted === 'desc' ? ArrowDown : ArrowUp
                return (
                  <th
                    key={header.id}
                    scope="col"
                    style={{ width: column.width }}
                    aria-sort={sorted ? (sorted === 'desc' ? 'descending' : 'ascending') : 'none'}
                    className={`px-3 pb-2 ${column.numeric ? 'text-right' : 'text-left'}`}
                  >
                    <button
                      type="button"
                      onClick={header.column.getToggleSortingHandler()}
                      className={`group inline-flex max-w-full items-center gap-1 rounded text-[13px] font-semibold ${sorted ? 'text-ink' : 'text-slate hover:text-ink'}`}
                    >
                      <span className="truncate">{column.header}</span>
                      <Arrow
                        size={14}
                        aria-hidden="true"
                        className={`shrink-0 ${sorted ? '' : 'opacity-0 group-hover:opacity-60'}`}
                      />
                    </button>
                  </th>
                )
              })}
              <th scope="col" className="w-[88px]">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="group odd:bg-page/70 hover:bg-midnight-tint/70">
                {row.getAllCells().map((cell) => {
                  const column = byId.get(cell.column.id)!
                  const value = column.value(row.original)
                  return (
                    <td
                      key={cell.id}
                      title={typeof value === 'string' && !column.numeric ? value : undefined}
                      className={`h-12 truncate px-3 py-1.5 first:rounded-l-control ${column.numeric ? 'text-right font-mono text-sm' : ''}`}
                    >
                      {column.cell ? column.cell(row.original) : value}
                    </td>
                  )
                })}
                <td className="rounded-r-control px-2">
                  <div className="flex justify-end gap-1">{actions(row.original)}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {pageCount > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-end gap-3 text-sm">
          <span className="text-slate">
            {first + 1} to {Math.min(first + PAGE_SIZE, shown.length)} of {shown.length}
          </span>
          <Button
            look="secondary"
            className="px-3 py-2"
            disabled={page === 1}
            onClick={() => change({ page: page === 2 ? null : String(page - 1) })}
          >
            <ChevronLeft size={16} aria-hidden="true" /> Previous
          </Button>
          <Button
            look="secondary"
            className="px-3 py-2"
            disabled={page === pageCount}
            onClick={() => change({ page: String(page + 1) })}
          >
            Next <ChevronRight size={16} aria-hidden="true" />
          </Button>
        </nav>
      )}
    </TableSearchContext>
  )
}

function SearchBox({
  input,
  noun,
  value,
  onChange,
}: {
  input: RefObject<HTMLInputElement | null>
  noun: string
  value: string
  onChange: (text: string) => void
}) {
  // The address updates a moment after each key, so the box keeps its own text
  // and takes the address's only when that changes from somewhere else.
  const [text, setText] = useState(value)
  useEffect(() => {
    if (document.activeElement !== input.current) setText(value)
  }, [value, input])

  return (
    <div className="relative w-[320px]">
      <Search size={18} aria-hidden="true" className="absolute top-1/2 left-3.5 -translate-y-1/2 text-slate" />
      <input
        ref={input}
        type="search"
        aria-label={`Search ${noun}s`}
        placeholder={`Search ${noun}s`}
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          onChange(event.target.value)
        }}
        className="w-full rounded-control bg-page py-2.5 pr-3 pl-11 placeholder:text-slate"
      />
    </div>
  )
}
