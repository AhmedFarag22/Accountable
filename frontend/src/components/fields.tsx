import { type ComponentProps, type ReactNode, useId } from 'react'
import type { FieldValues, Path, UseFormRegister } from 'react-hook-form'

export const INPUT =
  'w-full rounded-control bg-page px-3.5 py-2.5 outline-offset-0 placeholder:text-slate aria-invalid:bg-raspberry-tint'

type FieldText = { label: string; error?: string; hint?: string; optional?: boolean }

/** A label, a control, and its hint or problem, tied together for screen readers. */
function Field({
  label,
  error,
  hint,
  optional,
  children,
}: FieldText & { children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true }) => ReactNode }) {
  const id = useId()
  const note = error ?? hint
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
        {optional && <span className="font-normal text-slate"> (optional)</span>}
      </label>
      {children({ id, 'aria-describedby': note ? `${id}-note` : undefined, 'aria-invalid': error ? true : undefined })}
      <FieldNote id={`${id}-note`} error={error} hint={hint} />
    </div>
  )
}

export function FieldNote({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (error) {
    return (
      <p id={id} className="text-[13px] font-medium text-raspberry-ink">
        {error}
      </p>
    )
  }
  return hint ? (
    <p id={id} className="text-[13px] text-slate">
      {hint}
    </p>
  ) : null
}

export function TextField({
  label,
  error,
  hint,
  optional,
  className = '',
  ...props
}: FieldText & ComponentProps<'input'>) {
  return (
    <Field {...{ label, error, hint, optional }}>
      {(field) => (
        <input
          type="text"
          autoComplete="off"
          {...props}
          {...field}
          className={`${INPUT} read-only:text-slate ${className}`}
        />
      )}
    </Field>
  )
}

/** The first field in a record's form. */
export const NameField = (props: Omit<FieldText, 'label'> & ComponentProps<'input'>) => (
  // The form opens in a dialog, and focus should move into a dialog when it opens.
  // eslint-disable-next-line jsx-a11y-x/no-autofocus
  <TextField label="Name" autoFocus {...props} />
)

export const DateField = (props: FieldText & ComponentProps<'input'>) => (
  <TextField type="date" className="font-mono text-sm" {...props} />
)

/**
 * Registers a date field. The browser reports a half-typed date as blank, so
 * without this it would be saved as if nothing had been typed.
 */
export function registerDate<Values extends FieldValues>(
  register: UseFormRegister<Values>,
  name: Path<Values>,
  check: (value: string, values: Values) => true | string = () => true,
) {
  let input: HTMLInputElement | null = null
  const field = register(name, {
    validate: (value: string, values) => {
      if (input?.validity.badInput) return 'Enter a full, valid date.'
      // A year typed as 27 means the year 27.
      if (value && !/^(19|[2-9]\d)\d\d-/.test(value)) return 'Enter the year in full, such as 2027.'
      return check(value, values)
    },
  })
  return {
    ...field,
    ref: (element: HTMLInputElement | null) => {
      input = element
      field.ref(element)
    },
  }
}

export function TextArea({ label, error, hint, optional, ...props }: FieldText & ComponentProps<'textarea'>) {
  return (
    <Field {...{ label, error, hint, optional }}>
      {(field) => <textarea rows={4} {...props} {...field} className={`${INPUT} resize-y`} />}
    </Field>
  )
}

export function SelectField({
  label,
  error,
  hint,
  options,
  ...props
}: FieldText & ComponentProps<'select'> & { options: readonly string[] }) {
  return (
    <Field {...{ label, error, hint }}>
      {(field) => (
        <select {...props} {...field} className={INPUT}>
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      )}
    </Field>
  )
}
