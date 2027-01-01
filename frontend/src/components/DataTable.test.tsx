import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { ComponentProps } from 'react'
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

const show = (rows = ROWS, path = '/things', filter: ComponentProps<typeof DataTable<Row>>['filter'] = FILTER) =>
  renderAt(
    <DataTable
      noun="thing"
      rows={rows}
      columns={COLUMNS}
      searchIn={searchIn}
      defaultSort="name"
      filter={filter}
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

test.each(['CAF\u00c9', 'CAFE\u0301'])('search finds an accented letter however it is stored: %j', (text) => {
  // É can be one character, or an E and then an accent. Both look the same.
  const names = ['Caf\u00e9 Alba', 'Cafe\u0301 Bruno', 'Cafe Plain']
  show(names.map((name, index) => ({ ...ROWS[0], id: index, name })))
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: text } })
  expect(column(0)).toEqual(names.slice(0, 2))
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'cafe' } })
  expect(column(0)).toEqual(['Cafe Plain'])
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

const STARTS_ON_WON = { ...FILTER, options: ['Won', 'New'], startOn: 'Won' }
const choices = () => within(screen.getByRole('group', { name: 'Stage' })).getAllByRole('button')
const pressed = () =>
  choices()
    .filter((choice) => choice.getAttribute('aria-pressed') === 'true')
    .map((choice) => choice.textContent)

test('a filter can start on an option, with All last and kept in the address', async () => {
  const { router } = show(ROWS, '/things', STARTS_ON_WON)
  expect(choices().map((choice) => choice.textContent)).toEqual(['Won 1', 'New 1', 'All 3'])
  expect(pressed()).toEqual(['Won 1'])
  expect(column(0)).toEqual(['beta'])
  expect(screen.getByRole('status')).toHaveTextContent('1 of 3 things')

  await user.click(screen.getByRole('button', { name: 'All 3' }))
  expect(column(0)).toHaveLength(3)
  expect(router.state.location.search).toBe('?stage=All')
  await user.click(screen.getByRole('button', { name: 'Won 1' }))
  expect(column(0)).toEqual(['beta'])
  expect(router.state.location.search).toBe('')
})

test('a filter that starts on an option takes another from the address, and ignores nonsense', () => {
  const { unmount } = show(ROWS, '/things?stage=All', STARTS_ON_WON)
  expect(pressed()).toEqual(['All 3'])
  unmount()
  show(ROWS, '/things?stage=Odd', STARTS_ON_WON)
  expect(pressed()).toEqual(['Won 1'])
})

test('when the view a filter starts on has no match, the counts show where there is one, and every row can be shown', async () => {
  const { router } = show(ROWS, '/things', STARTS_ON_WON)
  await user.type(screen.getByRole('searchbox'), 'alpha')
  expect(screen.getByText('No things match')).toBeVisible()
  expect(choices().map((choice) => choice.textContent)).toEqual(['Won 0', 'New 1', 'All 1'])
  await user.click(screen.getByRole('button', { name: 'Show every thing' }))
  expect(column(0)).toHaveLength(3)
  expect(router.state.location.search).toBe('?stage=All')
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
