import { act, screen, waitFor, within } from '@testing-library/react'
import { type ReactNode, useRef } from 'react'
import { expect, onTestFinished, test } from 'vitest'
import type { SearchResults } from '../api/search'
import { useUnsavedChanges } from '../components/UnsavedChanges'
import { type Call, mockApi, Refused, renderAt, setupUser } from '../testing'
import { SearchBox } from './SearchBox'

const NOTHING: SearchResults = {
  organizations: { total: 0, shown: [] },
  contacts: { total: 0, shown: [] },
  deals: { total: 0, shown: [] },
  products: { total: 0, shown: [] },
}
const HARBOR: SearchResults = {
  organizations: { total: 1, shown: [{ id: 1, name: 'Harbor Foods', industry: 'Food' }] },
  contacts: { total: 1, shown: [{ id: 2, name: 'Dana Harbor', organization_name: 'Harbor Foods' }] },
  deals: {
    total: 1,
    shown: [{ id: 3, name: 'Harbor refit', organization_name: 'Harbor Foods', stage: 'Proposal' }],
  },
  products: { total: 0, shown: [] },
}
const only = (name: string): SearchResults => ({
  ...NOTHING,
  organizations: { total: 1, shown: [{ id: 9, name, industry: null }] },
})

type Answer = SearchResults | Refused | Promise<SearchResults | Refused>

/** Shows the box, with an answer for each text. Any other text finds nothing. */
function show(answers: Record<string, Answer | (() => Answer)>, below?: ReactNode) {
  const textOf = (call: Call) => new URLSearchParams(call.path.split('?')[1]).get('q')!
  const reply = (call: Call) => {
    const answer = answers[textOf(call)] ?? NOTHING
    return typeof answer === 'function' ? answer() : answer
  }
  const calls = mockApi(new Proxy({}, { has: () => true, get: () => reply }))
  const view = renderAt(
    <>
      <SearchBox />
      {below}
    </>,
  )
  return { ...view, asked: () => calls.map(textOf), user: setupUser() }
}

const box = () => screen.getByRole('combobox', { name: 'Search organizations, contacts, deals and products' })
const option = (name: string) => screen.findByRole('option', { name })
const highlighted = () => document.getElementById(box().getAttribute('aria-activedescendant') ?? '')?.textContent

/** An answer that arrives when the test says so. */
function later() {
  let arrive: (results: SearchResults | Refused) => void
  const answer = new Promise<SearchResults | Refused>((resolve) => (arrive = resolve))
  return {
    answer,
    /** Ends once the screen shows it, which TanStack Query does in a timer. */
    arrive: (results: SearchResults | Refused) =>
      act(async () => {
        arrive(results)
        await new Promise((shown) => setTimeout(shown, 10))
      }),
  }
}

/** Everything a screen reader is told from now on, in order. */
function listen() {
  const heard: string[] = []
  const observer = new MutationObserver((changes) => {
    for (const { target, addedNodes } of changes)
      if (target instanceof Element && target.closest('[aria-live]'))
        heard.push(...[...addedNodes].map((added) => added.textContent ?? ''))
  })
  observer.observe(document.body, { childList: true, subtree: true })
  onTestFinished(() => observer.disconnect())
  return heard
}

test('results come in groups, each with its second line', async () => {
  const { user } = show({ harb: HARBOR })
  await user.type(box(), 'harb')
  await option('Harbor Foods')
  const lines = (group: string) =>
    within(screen.getByRole('group', { name: group }))
      .getAllByRole('option')
      .map((found) => [...found.children].map((line) => line.textContent))
  expect(lines('Organizations')).toEqual([['Harbor Foods', 'Food']])
  expect(lines('Contacts')).toEqual([['Dana Harbor', 'Harbor Foods']])
  expect(lines('Deals')).toEqual([['Harbor refit', 'Harbor Foods, Proposal']])
  expect(screen.queryByText(/more\. Keep typing/)).toBeNull()
})

test('blank links say so, a missing industry leaves no line, and empty groups are left out', async () => {
  const { user } = show({
    d: {
      ...NOTHING,
      organizations: { total: 1, shown: [{ id: 1, name: 'Dale Farm', industry: null }] },
      deals: { total: 1, shown: [{ id: 3, name: 'Dock repair', organization_name: null, stage: 'New' }] },
    },
  })
  await user.type(box(), 'd')
  expect((await option('Dale Farm')).children).toHaveLength(1)
  expect(await option('Dock repair')).toHaveTextContent('No organization, New')
  expect(screen.getAllByRole('group')).toHaveLength(2)
})

test('products are found with their prices, which always show cents (R57)', async () => {
  const shown = [
    { id: 4, name: 'Crew app license', unit_price_cents: 12_400 },
    { id: 5, name: 'Crew onboarding', unit_price_cents: 0 },
  ]
  const { user, router } = show({ crew: { ...NOTHING, products: { total: 2, shown } } })
  await user.type(box(), 'crew')
  const license = await option('Crew app license')
  const group = screen.getByRole('group', { name: 'Products' })
  const lines = within(group)
    .getAllByRole('option')
    .map((found) => [...found.children].map((line) => line.textContent))
  expect(lines).toEqual([
    ['Crew app license', '$124.00'],
    ['Crew onboarding', '$0.00'],
  ])
  await user.click(license)
  expect(router.state.location.pathname).toBe('/products/4')
})

test('the last results stay up while more is typed, even when they are all products', async () => {
  const products = { total: 1, shown: [{ id: 4, name: 'Crew app license', unit_price_cents: 12_400 }] }
  const { user } = show({ c: { ...NOTHING, products }, cr: later().answer })
  await user.type(box(), 'c')
  await option('Crew app license')
  await user.type(box(), 'r')
  expect(screen.getByText('Searching...')).toBeVisible()
  expect(await option('Crew app license')).toBeVisible()
})

test('a group with more than it shows says how many', async () => {
  const shown = [1, 2, 3, 4, 5].map((id) => ({ id, name: `Harbor ${id}`, industry: null }))
  const { user } = show({ h: { ...HARBOR, organizations: { total: 12, shown } } })
  await user.type(box(), 'h')
  await option('Harbor 1')
  expect(screen.getByRole('group', { name: /Organizations/ })).toHaveTextContent(
    '7 more. Keep typing to narrow it down.',
  )
  expect(screen.getAllByText(/Keep typing/)).toHaveLength(1)
})

test('spaces at the ends are not searched for, and blank text asks nothing', async () => {
  const { user, asked } = show({ 'a&b': only('A&B Tools') })
  await user.type(box(), '   ')
  expect(screen.queryByText('Searching...')).toBeNull()
  await user.paste('a&b  ')
  await option('A&B Tools')
  expect(asked()).toEqual(['a&b'])
})

test('nothing found repeats the text', async () => {
  const { user } = show({})
  await user.type(box(), ' harb ')
  expect(await screen.findByText('No matches for "harb".')).toBeVisible()
})

test('it says when it is searching, and keeps the last results until the new ones arrive', async () => {
  const [first, second] = [later(), later()]
  const { user } = show({ h: first.answer, ha: second.answer })
  await user.type(box(), 'h')
  expect(screen.getByText('Searching...')).toBeVisible()
  expect(screen.queryByText(/No matches/)).toBeNull()
  await first.arrive(only('Hill Farm'))
  expect(await option('Hill Farm')).toBeVisible()
  expect(screen.queryByText('Searching...')).toBeNull()

  await user.type(box(), 'a')
  expect(screen.getByText('Searching...')).toBeVisible()
  expect(await option('Hill Farm')).toBeVisible()
  expect(highlighted()).toBeUndefined()
  await second.arrive(only('Harbor Foods'))
  expect(await option('Harbor Foods')).toBeVisible()
  expect(screen.queryByRole('option', { name: 'Hill Farm' })).toBeNull()
})

test('an answer to earlier text is never taken for the answer to the current text', async () => {
  const [early, latest] = [later(), later()]
  const { user, router } = show({ h: early.answer, ha: latest.answer })
  await user.type(box(), 'ha')
  await early.arrive(only('Hill Farm'))
  expect(screen.getByText('Searching...')).toBeVisible()
  expect(highlighted()).toBeUndefined()
  await user.keyboard('{Enter}')
  expect(router.state.location.pathname).toBe('/')
  await latest.arrive(only('Harbor Foods'))
  await waitFor(() => expect(router.state.location.pathname).toBe('/organizations/9'))
})

/** Types a text that has an answer already, and types on while it's being asked for again. */
async function typePastAnEarlierSearch(earlier: SearchResults) {
  let isAgain = false
  const latest = later()
  const view = show({ h: () => (isAgain ? later().answer : earlier), ha: latest.answer })
  await view.user.type(box(), 'h')
  await waitFor(() => expect(screen.queryByText('Searching...')).toBeNull())
  await view.user.clear(box())
  isAgain = true
  await view.user.type(box(), 'ha')
  expect(view.asked()).toEqual(['h', 'h'])
  expect(screen.getByText('Searching...')).toBeVisible()
  return view
}

test('typing past a text searched before keeps its results up, but Enter does not open them', async () => {
  const { user, router } = await typePastAnEarlierSearch(only('Hill Farm'))
  expect(await option('Hill Farm')).toBeVisible()
  expect(highlighted()).toBeUndefined()
  await user.keyboard('{Enter}')
  expect(router.state.location.pathname).toBe('/')
})

test('typing past a text that found nothing before does not say so of the new text', async () => {
  await typePastAnEarlierSearch(NOTHING)
  expect(screen.queryByText(/No matches/)).toBeNull()
})

test('finding nothing for earlier text says nothing about the current text', async () => {
  const [early, latest] = [later(), later()]
  const { user } = show({ hx: early.answer, h: latest.answer })
  await user.click(box())
  await user.paste('hx')
  await user.keyboard('{Backspace}')
  await early.arrive(NOTHING)
  expect(screen.queryByText(/No matches/)).toBeNull()
  await latest.arrive(only('Harbor Foods'))
  expect(await option('Harbor Foods')).toBeVisible()
})

test.each([
  ['answered', NOTHING],
  ['refused', new Refused(500, 'Something went wrong.')],
])('one search runs at a time, and once it is %s only the latest text is asked for', async (_, answer) => {
  const [first, last] = [later(), later()]
  const { user, asked } = show({ h: first.answer, harb: last.answer })
  await user.type(box(), 'harb')
  expect(asked()).toEqual(['h'])
  await first.arrive(answer)
  await waitFor(() => expect(asked()).toEqual(['h', 'harb']))
  expect(screen.queryByRole('alert')).toBeNull()
  await last.arrive(HARBOR)
  expect(await option('Harbor Foods')).toBeVisible()
  expect(asked()).toEqual(['h', 'harb'])
})

test('clearing the box while a search runs asks for nothing more', async () => {
  const first = later()
  const { user, asked } = show({ h: first.answer })
  await user.type(box(), 'ha')
  await user.clear(box())
  await first.arrive(only('Hill Farm'))
  expect(screen.queryByRole('option')).toBeNull()
  expect(screen.queryByText('Searching...')).toBeNull()
  expect(asked()).toEqual(['h'])
})

test('a new search does not start with the results of the last one', async () => {
  const { user } = show({ h: only('Harbor Foods'), m: later().answer })
  await user.type(box(), 'h')
  await option('Harbor Foods')
  await user.clear(box())
  await user.type(box(), 'm')
  expect(screen.getByText('Searching...')).toBeVisible()
  expect(screen.queryByRole('option')).toBeNull()
})

test.each(['the button', 'Enter'])('a failed search says so, and %s tries again', async (how) => {
  let isWorking = false
  const { user } = show({ h: () => (isWorking ? HARBOR : new Refused(500, 'Something went wrong.')) })
  await user.type(box(), 'h')
  expect(await screen.findByRole('alert')).toHaveTextContent("Your search results couldn't be loaded")
  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong.')
  isWorking = true
  if (how === 'Enter') await user.keyboard('{Enter}')
  else await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await option('Harbor Foods')).toBeVisible()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(box()).toHaveFocus()
})

test('trying again puts away the error, even over an older answer', async () => {
  const { user, again } = await searchAgain(only('Zed Co'))
  await again.arrive(new Refused(500, 'Something went wrong.'))
  expect(screen.getByRole('alert')).toBeVisible()
  await user.keyboard('{Enter}')
  expect(screen.getByText('Searching...')).toBeVisible()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('Enter opens the first result, and clears the box', async () => {
  const { user, router } = show({ harb: HARBOR })
  await user.type(box(), 'harb')
  await waitFor(() => expect(highlighted()).toContain('Harbor Foods'))
  await user.keyboard('{Enter}')
  expect(router.state.location.pathname).toBe('/organizations/1')
  expect(box()).toHaveValue('')
  expect(screen.queryByRole('option')).toBeNull()
})

test('the arrows move through every group', async () => {
  const { user, router } = show({ harb: HARBOR })
  await user.type(box(), 'harb')
  await waitFor(() => expect(highlighted()).toContain('Harbor Foods'))
  await user.keyboard('{ArrowDown}{ArrowDown}')
  expect(highlighted()).toContain('Harbor refit')
  await user.keyboard('{ArrowUp}')
  expect(highlighted()).toContain('Dana Harbor')
  await user.keyboard('{Enter}')
  expect(router.state.location.pathname).toBe('/contacts/2')
})

test('Enter pressed before the answer arrives still opens the first result', async () => {
  const slow = later()
  const { user, router } = show({ harb: slow.answer })
  await user.type(box(), 'harb{Enter}')
  expect(router.state.location.pathname).toBe('/')
  await slow.arrive(HARBOR)
  await waitFor(() => expect(router.state.location.pathname).toBe('/organizations/1'))
  expect(box()).toHaveValue('')
})

test('typing on after an early Enter opens nothing', async () => {
  const [slow, latest] = [later(), later()]
  const { user, router } = show({ harb: slow.answer, harbo: latest.answer })
  await user.click(box())
  await user.paste('harb')
  await user.keyboard('{Enter}o')
  await slow.arrive(only('Another'))
  await latest.arrive(HARBOR)
  await option('Harbor Foods')
  expect(router.state.location.pathname).toBe('/')
})

test('Escape after an early Enter opens nothing, and keeps the list closed', async () => {
  const slow = later()
  const { user, router } = show({ harb: slow.answer })
  await user.click(box())
  await user.paste('harb')
  await user.keyboard('{Enter}{Escape}')
  await slow.arrive(HARBOR)
  expect(router.state.location.pathname).toBe('/')
  expect(screen.queryByRole('option')).toBeNull()
  expect(box()).toHaveValue('harb')
})

/** Searches for "zed" twice, and stops while the second answer is on its way. */
async function searchAgain(before: SearchResults | Refused) {
  const again = later()
  const answers = [before, again.answer]
  const view = show({ zed: () => answers.shift() ?? later().answer })
  await view.user.click(box())
  await view.user.paste('zed')
  await waitFor(() => expect(screen.queryByText('Searching...')).toBeNull())
  await view.user.clear(box())
  await view.user.paste('zed')
  expect(screen.getByText('Searching...')).toBeVisible()
  return { ...view, again }
}

test('a record added since the last search is found, and an early Enter waits for it', async () => {
  const { user, router, again } = await searchAgain(NOTHING)
  expect(screen.queryByText(/No matches/)).toBeNull()
  await user.keyboard('{Enter}')
  await again.arrive(only('Zed Co'))
  await waitFor(() => expect(router.state.location.pathname).toBe('/organizations/9'))
})

test('a record deleted since the last search is not highlighted or opened', async () => {
  const { user, router, again } = await searchAgain(only('Zed Co'))
  expect(await option('Zed Co')).toBeVisible()
  expect(highlighted()).toBeUndefined()
  await user.keyboard('{Enter}')
  await again.arrive(NOTHING)
  expect(await screen.findByText('No matches for "zed".')).toBeVisible()
  expect(router.state.location.pathname).toBe('/')
})

test('coming back to the window checks the results again, without closing them or moving the highlight', async () => {
  const again = later()
  const answers = [HARBOR]
  const { user, asked } = show({ harb: () => answers.shift() ?? again.answer })
  await user.click(box())
  await user.paste('harb')
  await waitFor(() => expect(highlighted()).toContain('Harbor Foods'))
  await user.keyboard('{ArrowDown}')
  act(() => void window.dispatchEvent(new Event('visibilitychange')))
  await waitFor(() => expect(asked()).toEqual(['harb', 'harb']))
  expect(highlighted()).toContain('Dana Harbor')
  await again.arrive(HARBOR)
  expect(screen.getAllByRole('option')).toHaveLength(3)
  expect(highlighted()).toContain('Dana Harbor')
})

test('Escape closes the list and keeps the text, and so does leaving the box', async () => {
  const { user, router } = show({ harb: HARBOR })
  await user.type(box(), 'harb')
  await option('Harbor Foods')
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('option')).toBeNull()
  expect(box()).toHaveValue('harb')

  await user.keyboard('{ArrowDown}')
  await option('Harbor Foods')
  await user.tab()
  expect(screen.queryByRole('option')).toBeNull()
  expect(box()).toHaveValue('harb')
  expect(router.state.location.pathname).toBe('/')
})

test('clicking a result opens it', async () => {
  const { user, router } = show({ harb: HARBOR })
  await user.type(box(), 'harb')
  await user.click(await option('Harbor refit'))
  expect(router.state.location.pathname).toBe('/deals/3')
  expect(box()).toHaveValue('')
  expect(screen.queryByRole('option')).toBeNull()
})

function ChangedForm() {
  useUnsavedChanges(true, useRef(null))
  return <p>A form</p>
}

test('opening a result asks first when something is unsaved (R19)', async () => {
  const { user, router } = show({ harb: HARBOR }, <ChangedForm />)
  await user.type(box(), 'harb')
  await user.click(await option('Harbor Foods'))
  expect(await screen.findByRole('alertdialog', { name: 'Leave without saving?' })).toBeVisible()
  expect(router.state.location.pathname).toBe('/')
  await user.click(screen.getByRole('button', { name: 'Keep editing' }))
  await waitFor(() => expect(box()).toHaveFocus())

  await user.keyboard('harb')
  await user.click(await option('Harbor Foods'))
  await user.click(await screen.findByRole('button', { name: 'Discard changes' }))
  expect(router.state.location.pathname).toBe('/organizations/1')
})

test('a screen reader hears how many results there are, and never that there are none while it waits', async () => {
  const [first, second] = [later(), later()]
  const { user } = show({ h: first.answer, m: second.answer })
  const heard = listen()
  await user.type(box(), 'h')
  await first.arrive(HARBOR)
  await option('Harbor Foods')
  expect(heard).toEqual(['3 options available.'])

  await user.tripleClick(box())
  await user.keyboard('m')
  expect(screen.queryByRole('option')).toBeNull()
  await second.arrive(only('Marlow Legal'))
  await option('Marlow Legal')
  expect(heard).toEqual(['3 options available.', '1 option available.'])
})

test('a screen reader hears when nothing is found', async () => {
  const { user } = show({})
  const heard = listen()
  await user.type(box(), 'z')
  await screen.findByText('No matches for "z".')
  expect(heard).toEqual(['0 options available.'])
})

test.each([
  ['clearing the box', '{Backspace}'],
  ['opening a result', '{Enter}'],
])('%s does not tell a screen reader that nothing was found', async (_, key) => {
  const { user } = show({ h: HARBOR })
  await user.type(box(), 'h')
  await waitFor(() => expect(highlighted()).toContain('Harbor Foods'))
  const heard = listen()
  await user.keyboard(key)
  expect(box()).toHaveValue('')
  await waitFor(() => expect(screen.queryByRole('option')).toBeNull())
  expect(heard).toEqual([])
})

test('coming back to the box shows its results again', async () => {
  const { user } = show({ harb: HARBOR })
  await user.type(box(), 'harb')
  await option('Harbor Foods')
  await user.tab()
  expect(screen.queryByRole('option')).toBeNull()
  await user.click(box())
  expect(await option('Harbor Foods')).toBeVisible()
})
