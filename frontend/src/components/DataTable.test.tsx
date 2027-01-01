import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { STAGES } from '../lib/stages'
import { renderAt, setupUser } from '../testing'
import { type Column, DataTable } from './DataTable'

type Row = { id: number; name: string; city: string | null; stage: (typeof STAGES)[number]; size: number }

const COLUMNS: Column<Row>[] = [
  { id: 'name', header: 'Name', value: (row) => row.name },
  { id: 'city', header: 'City', value: (row) => row.city },
  { id: 'stage', header: 'Stage', value: (row) => STAGES.indexOf(row.stage), cell: (row) => row.stage },
  { id: 'size', header: 'Size', value: (row) => row.size, numeric: true },
]
const ROWS: Row[] = [
  { id: 1, name: 'beta', city: 'Oslo', stage: 'Won', size: 10 },
  { id: 2, name: 'Alpha', city: null, stage: 'New', size: 9 },
  { id: 3, name: 'Gamma', city: 'Bergen', stage: 'Qualified', size: 100 },
]
const searchIn = (row: Row) => [row.name, row.city]
const FILTER = { name: 'stage', label: 'Stage', options: STAGES, value: (row: Row) => row.stage }

const show = (rows = ROWS, path = '/things') =>
  renderAt(
    <DataTable
      noun="thing"
      rows={rows}
      columns={COLUMNS}
      searchIn={searchIn}
      defaultSort="name"
      filter={FILTER}
      actions={() => null}
    />,
    path,
  )

let user: ReturnType<typeof setupUser>
beforeEach(() => void (user = setupUser()))

/** Reads the table's own rows. Searching each of 50 rows by role is slow. */
const column = (index: number) => {
  const [body] = screen.getByRole<HTMLTableElement>('table').tBodies
  return [...body.rows].map((row) => row.cells[index].textContent)
}
const sortBy = (name: string) => user.click(screen.getByRole('button', { name }))

test('sorts by the default column, ignoring case', () => {
  show()
  expect(column(0)).toEqual(['Alpha', 'beta', 'Gamma'])
  expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'ascending')
})

test('a heading sorts ascending, then descending, then ascending again', async () => {
  show()
  await sortBy('Size')
  expect(column(3)).toEqual(['9', '10', '100'])
  await sortBy('Size')
  expect(column(3)).toEqual(['100', '10', '9'])
  expect(screen.getByRole('columnheader', { name: 'Size' })).toHaveAttribute('aria-sort', 'descending')
  await sortBy('Size')
  expect(column(3)).toEqual(['9', '10', '100'])
})

test('blanks come last in both directions', async () => {
  show()
  await sortBy('City')
  expect(column(1)).toEqual(['Bergen', 'Oslo', ''])
  await sortBy('City')
  expect(column(1)).toEqual(['Oslo', 'Bergen', ''])
})

test('stages sort in pipeline order', async () => {
  show()
  await sortBy('Stage')
  expect(column(2)).toEqual(['New', 'Qualified', 'Won'])
})

test('search filters as you type, ignoring case, and the counts follow it', async () => {
  const { router } = show()
  await user.type(screen.getByRole('searchbox', { name: 'Search things' }), 'BE')
  expect(column(0)).toEqual(['beta', 'Gamma'])
  expect(screen.getByRole('status')).toHaveTextContent('2 of 3 things')
  expect(screen.getByRole('button', { name: 'All 2' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'New 0' })).toBeVisible()
  expect(router.state.location.search).toBe('?q=BE')
})

test('a search with no matches says so and can be cleared', async () => {
  show()
  await user.type(screen.getByRole('searchbox'), 'zzz')
  expect(screen.getByText('No things match')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Show every thing' }))
  expect(column(0)).toHaveLength(3)
  expect(screen.getByRole('searchbox')).toHaveValue('')
})

test('the filter shows one group', async () => {
  show()
  await user.click(screen.getByRole('button', { name: 'Won 1' }))
  expect(column(0)).toEqual(['beta'])
  expect(screen.getByRole('button', { name: 'Won 1' })).toHaveAttribute('aria-pressed', 'true')
})

const MANY = Array.from({ length: 120 }, (_, i): Row => ({
  id: i + 1,
  name: `Row ${i + 1}`,
  city: i < 60 ? 'Oslo' : 'Bergen',
  stage: 'New',
  size: i,
}))

test('shows 50 rows a page, and a new search starts at page 1', async () => {
  const { router } = show(MANY)
  expect(column(0)).toHaveLength(50)
  await user.click(screen.getByRole('button', { name: 'Next' }))
  await user.click(screen.getByRole('button', { name: 'Next' }))
  expect(column(0)).toHaveLength(20)
  expect(column(0)[0]).toBe('Row 101')
  expect(screen.getByText('101 to 120 of 120')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  expect(router.state.location.search).toBe('?page=3')

  await user.type(screen.getByRole('searchbox'), 'oslo')
  expect(column(0)[0]).toBe('Row 1')
  expect(router.state.location.search).toBe('?q=oslo')
})

test('the view comes from the address, and nonsense in it is ignored', () => {
  const { unmount } = show(MANY, '/things?q=oslo&sort=size&dir=desc&page=2')
  expect(screen.getByRole('searchbox')).toHaveValue('oslo')
  expect(column(0)[0]).toBe('Row 10')
  unmount()
  show(MANY, '/things?sort=nothing&page=99&stage=Odd')
  expect(column(0)[0]).toBe('Row 101')
})

test('changing the view replaces the address, so Back leaves in one step', async () => {
  const { router } = show()
  await router.navigate('/things')
  await router.navigate('/other')
  await user.type(screen.getByRole('searchbox'), 'al')
  await sortBy('City')
  expect(router.state.location.search).toBe('?q=al&sort=city')
  await router.navigate(-1)
  expect(router.state.location.pathname).toBe('/things')
})

test('two changes made before the page catches up are both kept', async () => {
  show()
  // One update for React, as when the computer is busy.
  act(() => {
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'a' } })
    screen.getByRole('button', { name: 'Name' }).click()
  })
  expect(await screen.findByRole('searchbox')).toHaveValue('a')
  await waitFor(() =>
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'descending'),
  )
  expect(screen.getByRole('searchbox')).toHaveValue('a')
})
