import { useState } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { type Parent, useLogActivity, useUpdateActivity } from '../api/activities'
import { type Activity, ACTIVITY_TYPES, type ActivityInput, type LoggedType } from '../api/types'
import { Button } from '../components/Button'
import { DateField, TextArea } from '../components/fields'
import { FormPanel, LONG_RULES, NAME_RULES, saveOrShowErrors } from '../components/FormPanel'
import { FormError } from '../components/messages'
import { useUnsavedChanges } from '../components/UnsavedChanges'
import { nowForInput } from '../lib/dates'
import { TYPE_NAMES } from './icons'

type Values = { type: LoggedType; description: string; occurred_at: string; follow_up_date: string }

const EMPTY: Values = { type: 'call', description: '', occurred_at: '', follow_up_date: '' }

const toInput = (values: Values): ActivityInput => ({
  type: values.type,
  description: values.description,
  occurred_at: values.occurred_at || null,
  follow_up_date: values.follow_up_date || null,
})

function ActivityFields({ form, whenIsOpen }: { form: UseFormReturn<Values>; whenIsOpen: boolean }) {
  const { register, formState, setValue } = form
  // "Now" stays "Now" until it's changed, however long the page has been open.
  const [picking, setPicking] = useState(whenIsOpen)
  const problem = formState.errors.occurred_at?.message

  return (
    <>
      <fieldset className="flex w-fit gap-1 rounded-control bg-page p-1">
        <legend className="sr-only">Type</legend>
        {ACTIVITY_TYPES.map((type) => (
          <label key={type} className="cursor-pointer rounded-[9px] px-4 py-1.5 text-sm font-medium has-checked:bg-white has-checked:font-semibold has-checked:shadow-sm has-focus-visible:outline-3 has-focus-visible:outline-cerulean">
            <input type="radio" value={type} className="sr-only" {...register('type')} />
            {TYPE_NAMES[type]}
          </label>
        ))}
      </fieldset>
      <TextArea label="Description" rows={3} error={formState.errors.description?.message} {...register('description', { ...LONG_RULES, validate: NAME_RULES.validate })} />
      <div className="grid grid-cols-2 gap-4">
        {picking || problem ? (
          <DateField label="When it happened" type="datetime-local" max={nowForInput()} error={problem} {...register('occurred_at', { validate: (value) => !value || value.slice(0, 16) <= nowForInput() || "This can't be in the future. Use the follow-up date for what's next." })} />
        ) : (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">When it happened</span>
            <button
              type="button"
              aria-label="When it happened: Now. Change"
              className="flex justify-between rounded-control bg-page px-3.5 py-2.5 text-left hover:bg-midnight-tint"
              onClick={() => {
                setValue('occurred_at', nowForInput(), { shouldDirty: true })
                setPicking(true)
              }}
            >
              Now <span className="text-sm font-semibold text-cerulean-ink">Change</span>
            </button>
          </div>
        )}
        <DateField label="Follow-up date" optional error={formState.errors.follow_up_date?.message} {...register('follow_up_date')} />
      </div>
      {formState.errors.root?.message && <FormError>{formState.errors.root.message}</FormError>}
    </>
  )
}

const LOG_LABEL = { note: 'Add note', call: 'Log call', email: 'Log email' }

/** Always open above a timeline, so logging a call is a type, a description and Save. */
export function LogActivity({ parent }: { parent: Parent }) {
  const save = useLogActivity(parent)
  const form = useForm({ defaultValues: EMPTY })
  const [saved, setSaved] = useState(0)
  const { isDirty, isSubmitting, dirtyFields } = form.formState
  // Choosing a type isn't something to lose, so only the rest counts as a change.
  useUnsavedChanges(isDirty && Object.keys(dirtyFields).some((name) => name !== 'type'))

  const submit = form.handleSubmit(async (values) => {
    if (await saveOrShowErrors(form, () => save.mutateAsync(toInput(values)))) {
      form.reset({ ...EMPTY, type: values.type })
      setSaved((count) => count + 1)
    }
  })

  return (
    <form noValidate onSubmit={submit} aria-label="Log an activity" className="grid gap-4">
      <ActivityFields key={saved} form={form} whenIsOpen={false} />
      <Button type="submit" className="justify-self-start" disabled={isSubmitting}>
        {isSubmitting ? 'Saving' : LOG_LABEL[form.watch('type')]}
      </Button>
    </form>
  )
}

export function EditActivity({ activity, onClose }: { activity: Activity & { type: LoggedType }; onClose: () => void }) {
  const save = useUpdateActivity(activity.id)
  const form = useForm<Values>({
    defaultValues: {
      type: activity.type,
      description: activity.description,
      occurred_at: activity.occurred_at.slice(0, 16),
      follow_up_date: activity.follow_up_date ?? '',
    },
  })
  const submit = form.handleSubmit(async ({ occurred_at, ...values }) => {
    // Left alone, the time keeps its seconds.
    const when = form.getFieldState('occurred_at').isDirty ? { occurred_at: occurred_at || null } : {}
    const { type, description, follow_up_date } = toInput({ ...values, occurred_at })
    if (await saveOrShowErrors(form, () => save.mutateAsync({ type, description, follow_up_date, ...when }))) onClose()
  })

  // The fields show the message themselves, so the panel is given the form without it.
  const panelForm = { formState: { isDirty: form.formState.isDirty, isSubmitting: form.formState.isSubmitting, errors: {} } }
  return (
    <FormPanel title={`Edit ${TYPE_NAMES[activity.type].toLowerCase()}`} submitLabel="Save changes" form={panelForm} onSubmit={submit} onClose={onClose}>
      <ActivityFields form={form} whenIsOpen />
    </FormPanel>
  )
}
