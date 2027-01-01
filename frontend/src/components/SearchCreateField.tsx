import { ChevronDown, Plus } from 'lucide-react'
import { useId } from 'react'
import { Button, ComboBox, Input, Label, ListBox, ListBoxItem, Popover } from 'react-aria-components'
import { comparable } from '../lib/names'
import { FieldNote, INPUT } from './fields'
import { takeFocusBack } from './takeFocusBack'

/** The record chosen in a form: an existing one, a new name to save with the
 * form, or text that hasn't been matched to either yet. */
export type LinkValue = { id: number | null; name: string; isNew: boolean }

export const NO_LINK: LinkValue = { id: null, name: '', isNew: false }

export const linkTo = (id: number | null, name: string | null): LinkValue =>
  id === null ? NO_LINK : { id, name: name ?? '', isNew: false }

export function checkLink(value: LinkValue, kind: string): true | string {
  if (value.id !== null || value.isNew) return true
  if (!value.name.trim()) return `Choose ${kind}, or type a new name.`
  return `Choose from the list, or pick Create to add "${value.name.trim()}".`
}

type Item = { id: number | 'create'; name: string }

const SHOWN = 50
const same = (a: string, b: string) => comparable(a.trim()) === comparable(b.trim())

type Props = {
  label: string
  kind: string
  value: LinkValue
  onChange: (value: LinkValue) => void
  onBlur?: () => void
  options: { id: number; name: string }[]
  error?: string
  hint?: string
  disabled?: boolean
}

/** Finds a record as you type, or offers to create one with that name. */
export function SearchCreateField({ label, kind, value, onChange, onBlur, options, error, hint, disabled }: Props) {
  const noteId = useId()
  const typed = value.name.trim()
  const chosen = value.id !== null
  const matches =
    chosen || !typed ? options : options.filter((option) => comparable(option.name).includes(comparable(typed)))
  const canCreate = !chosen && typed !== '' && !options.some((option) => same(option.name, typed))
  const items: Item[] = [...matches.slice(0, SHOWN), ...(canCreate ? [{ id: 'create' as const, name: typed }] : [])]
  const note = error ?? (value.isNew ? `A new ${kind}, saved together with this form.` : hint)

  const type = (text: string) => {
    if (text === value.name) return
    const existing = options.find((option) => same(option.name, text))
    onChange(existing ? { ...existing, name: text, isNew: false } : { id: null, name: text, isNew: false })
  }

  return (
    <ComboBox<Item>
      items={items}
      allowsEmptyCollection
      className="flex min-w-0 flex-col gap-1.5"
      value={value.id ?? (value.isNew ? 'create' : null)}
      onChange={(key) => {
        if (key === 'create') onChange({ id: null, name: typed, isNew: true })
        const option = options.find((candidate) => candidate.id === key)
        if (option) onChange({ id: option.id, name: option.name, isNew: false })
      }}
      inputValue={value.name}
      onInputChange={type}
      onBlur={onBlur}
      allowsCustomValue
      menuTrigger="focus"
      isDisabled={disabled}
      isInvalid={!!error}
    >
      <Label className="text-sm font-semibold">{label}</Label>
      <div className="relative">
        <Input
          ref={takeFocusBack}
          className={`${INPUT} pr-10 disabled:opacity-60`}
          aria-describedby={note ? noteId : undefined}
          autoComplete="off"
        />
        <Button
          aria-label={`Show every ${kind}`}
          className="absolute inset-y-1 right-1 grid w-8 place-items-center rounded-lg text-slate"
        >
          <ChevronDown size={18} aria-hidden="true" />
        </Button>
      </div>
      <FieldNote id={noteId} error={error} hint={error ? undefined : note} />
      <Popover className="w-(--trigger-width) overflow-auto rounded-control bg-popover p-1.5 shadow-panel">
        <ListBox<Item>
          className="outline-none"
          renderEmptyState={() => <p className="px-3 py-2 text-sm text-slate">None yet. Type a name to create one.</p>}
        >
          {(item) => (
            <ListBoxItem
              textValue={item.name}
              className={`${ITEM} ${item.id === 'create' ? 'flex items-center gap-2 font-semibold text-green-ink' : ''}`}
            >
              {item.id === 'create' ? (
                <>
                  <Plus size={16} aria-hidden="true" />
                  Create "{item.name}"
                </>
              ) : (
                item.name
              )}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </ComboBox>
  )
}

const ITEM = 'cursor-pointer rounded-lg px-3 py-2 outline-none data-focused:bg-page data-selected:font-semibold'
