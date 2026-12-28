import { Search } from 'lucide-react'
import { use, useEffect, useRef, useState } from 'react'
import {
  ComboBox,
  ComboBoxStateContext,
  Header,
  Input,
  ListBox,
  ListBoxItem,
  ListBoxSection,
  Popover,
  RouterProvider,
  Text,
} from 'react-aria-components'
import { useNavigate } from 'react-router'
import { type SearchResults, useSearch } from '../api/search'
import { LoadError } from '../components/messages'
import { takeFocusBack } from '../components/takeFocusBack'

const LABEL = 'Search organizations, contacts and deals'
/** No name is longer, and the backend refuses text that is. */
const LONGEST_NAME = 200

type Result = { path: string; name: string; secondLine: string | null }
type Group = { title: string; total: number; results: Result[] }

const organizationOf = (record: { organization_name: string | null }) => record.organization_name ?? 'No organization'

function groupsOf({ organizations, contacts, deals }: SearchResults): Group[] {
  return [
    {
      title: 'Organizations',
      total: organizations.total,
      results: organizations.shown.map(({ id, name, industry }) => ({
        path: `/organizations/${id}`,
        name,
        secondLine: industry,
      })),
    },
    {
      title: 'Contacts',
      total: contacts.total,
      results: contacts.shown.map((contact) => ({
        path: `/contacts/${contact.id}`,
        name: contact.name,
        secondLine: organizationOf(contact),
      })),
    },
    {
      title: 'Deals',
      total: deals.total,
      results: deals.shown.map((deal) => ({
        path: `/deals/${deal.id}`,
        name: deal.name,
        secondLine: `${organizationOf(deal)}, ${deal.stage}`,
      })),
    },
  ].filter((group) => group.total > 0)
}

/** The search in the top bar (R49). Each result is a link, so it can also be opened in a new tab. */
export function SearchBox() {
  const [text, setText] = useState('')
  const wanted = text.trim()
  const { results, error, isWaiting, tryAgain } = useSearch(wanted)
  const groups = results ? groupsOf(results) : []
  const firstResult = isWaiting ? undefined : groups[0]?.results[0].path

  const navigate = useNavigate()
  const open = (path: string) => {
    setText('')
    navigate(path)
  }
  const early = useOpenWhenFound(isWaiting, firstResult, open)

  return (
    <RouterProvider navigate={open}>
      <ComboBox
        aria-label={LABEL}
        className="relative w-full"
        value={null}
        inputValue={text}
        onInputChange={(typed) => {
          early.forget()
          setText(typed)
        }}
        onBlur={early.forget}
        // The backend has already chosen what matches.
        defaultFilter={() => true}
        allowsEmptyCollection={wanted !== ''}
        allowsCustomValue
        menuTrigger="focus"
      >
        <Search size={18} aria-hidden="true" className="absolute top-1/2 left-3.5 -translate-y-1/2 text-slate" />
        <Box
          onEnterWithoutResult={isWaiting ? early.openWhenFound : error ? tryAgain : undefined}
          onEscape={early.forget}
        />
        {isWaiting && (
          <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-[13px] text-slate">
            Searching...
          </span>
        )}
        {(results || error) && (
          <Popover
            className="flex w-(--trigger-width) overflow-hidden rounded-panel bg-popover shadow-panel"
            // Keeps the focus in the box, or "Try again" would close the list as it goes.
            onMouseDown={(event) => event.preventDefault()}
          >
            {error ? (
              <div className="flex-1 overflow-auto px-5 py-2">
                <LoadError what="search results" error={error} onRetry={tryAgain} />
              </div>
            ) : (
              <Results groups={groups} wanted={wanted} firstResult={firstResult} />
            )}
          </Popover>
        )}
      </ComboBox>
    </RouterProvider>
  )
}

/** Opens the first result as soon as it arrives, for someone who types a name and presses Enter before then. */
function useOpenWhenFound(isWaiting: boolean, firstResult: string | undefined, open: (path: string) => void) {
  const isEntered = useRef(false)
  useEffect(() => {
    if (isWaiting || !isEntered.current) return
    isEntered.current = false
    if (firstResult) open(firstResult)
  })
  return {
    openWhenFound: () => {
      isEntered.current = true
    },
    forget: () => {
      isEntered.current = false
    },
  }
}

type BoxProps = { onEnterWithoutResult: (() => unknown) | undefined; onEscape: () => void }

function Box({ onEnterWithoutResult, onEscape }: BoxProps) {
  const isHighlighted = use(ComboBoxStateContext)?.selectionManager.focusedKey != null

  return (
    <Input
      ref={takeFocusBack}
      maxLength={LONGEST_NAME}
      placeholder={LABEL}
      className="w-full rounded-control bg-panel py-2.5 pr-26 pl-11 placeholder:text-slate"
      onKeyDownCapture={(event) => {
        if (event.key === 'Escape') onEscape()
        if (event.key !== 'Enter' || isHighlighted || !onEnterWithoutResult) return
        // Otherwise React Aria closes the list.
        event.preventDefault()
        event.stopPropagation()
        onEnterWithoutResult()
      }}
    />
  )
}

/**
 * React Aria highlights nothing until an arrow key is pressed, and clears the highlight as its list appears.
 * So this has to be called by the component around the list, whose effects run after the list's own.
 */
function useHighlight(result: string | undefined) {
  // Null while React Aria reads the list's items, which it does by rendering this a second time out of sight.
  const list = use(ComboBoxStateContext)
  useEffect(() => {
    if (list?.isOpen && list.selectionManager.focusedKey === null && result && list.collection.getItem(result))
      list.selectionManager.setFocusedKey(result)
  })
}

function Results({ groups, wanted, firstResult }: { groups: Group[]; wanted: string; firstResult?: string }) {
  useHighlight(firstResult)
  return (
    <ListBox
      // This scrolls, not the panel around it, or React Aria moves the page to reach a result, which closes the list.
      className="flex flex-1 scroll-py-10 flex-col gap-2 overflow-auto p-2 outline-none"
      renderEmptyState={() => <p className="px-3 py-2 text-slate">No matches for "{wanted}".</p>}
    >
      {groups.map(({ title, total, results }) => (
        <ListBoxSection key={title} id={title}>
          <Header className="flex items-baseline justify-between gap-3 px-3 pt-1.5 pb-1 text-[13px] text-slate">
            <span className="font-semibold">{title}</span>
            {total > results.length && (
              <span>{(total - results.length).toLocaleString('en-US')} more. Keep typing to narrow it down.</span>
            )}
          </Header>
          {results.map(({ path, name, secondLine }) => (
            <ListBoxItem
              key={path}
              id={path}
              href={path}
              textValue={name}
              className="block cursor-pointer rounded-lg px-3 py-1.5 outline-none data-focused:bg-page"
            >
              <Text slot="label" className="block truncate font-semibold" title={name}>
                {name}
              </Text>
              {secondLine && (
                <Text slot="description" className="block truncate text-[13px] text-slate">
                  {secondLine}
                </Text>
              )}
            </ListBoxItem>
          ))}
        </ListBoxSection>
      ))}
    </ListBox>
  )
}
