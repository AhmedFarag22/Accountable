import { type ReactNode, type SubmitEventHandler, useRef } from 'react'
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { ApiError, errorMessage } from '../api/client'
import { parseMoney } from '../lib/money'
import { Button } from './Button'
import { SidePanel } from './Dialogs'
import { FormError } from './messages'
import { useUnsavedChanges } from './UnsavedChanges'

type Props = {
  title: string
  submitLabel: string
  form: { formState: { isDirty: boolean; isSubmitting: boolean; errors: { root?: { message?: string } } } }
  onSubmit: SubmitEventHandler<HTMLFormElement>
  onClose: () => void
  children: ReactNode
}

/** The panel every add and edit form opens in. Closing it asks first when there are unsaved changes. */
export function FormPanel({ title, submitLabel, form, onSubmit, onClose, children }: Props) {
  const { isDirty, isSubmitting, errors } = form.formState
  const element = useRef<HTMLFormElement>(null)
  const leave = useUnsavedChanges(isDirty, element, isSubmitting)
  const close = () => !isSubmitting && leave(onClose)

  return (
    <SidePanel title={title} onClose={close}>
      <form ref={element} noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <div className="grid flex-1 content-start gap-4 overflow-auto px-6 py-2">
          {children}
          {errors.root?.message && <FormError>{errors.root.message}</FormError>}
        </div>
        <div className="flex justify-end gap-3 px-6 pt-4 pb-6">
          <Button look="secondary" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving' : submitLabel}
          </Button>
        </div>
      </form>
    </SidePanel>
  )
}

/** Runs a save. If it's refused, the problems appear beside their fields and everything typed stays. */
export async function saveOrShowErrors<Values extends FieldValues>(
  form: UseFormReturn<Values>,
  save: () => Promise<unknown>,
  fieldNames: Record<string, Path<Values>> = {},
): Promise<boolean> {
  try {
    await save()
    return true
  } catch (error) {
    let elsewhere = ''
    for (const [name, message] of Object.entries(error instanceof ApiError ? error.fields : {})) {
      const field = fieldNames[name] ?? (name as Path<Values>)
      if (field in form.getValues()) form.setError(field, { message }, { shouldFocus: true })
      else elsewhere += ` ${message}`
    }
    form.setError('root', { message: errorMessage(error) + elsewhere })
    return false
  }
}

export const NAME_RULES = {
  validate: (value: string) => value.trim() !== '' || 'This is required.',
  maxLength: { value: 200, message: 'Use 200 characters or fewer.' },
}
export const SHORT_RULES = { maxLength: NAME_RULES.maxLength }
export const LONG_RULES = { maxLength: { value: 10_000, message: 'Use 10,000 characters or fewer.' } }
export const EMAIL_RULES = {
  validate: (value: string) =>
    !value.trim() ||
    /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(value.trim()) ||
    'Enter an email address like name@company.com.',
}
export const MONEY_RULES = {
  validate: (value: string) =>
    value.trim()
      ? parseMoney(value) !== null || 'Enter an amount of $0 or more, with up to two decimals.'
      : 'This is required.',
}

export const orNull = (text: string) => text.trim() || null
