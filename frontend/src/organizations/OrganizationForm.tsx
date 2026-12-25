import { useForm } from 'react-hook-form'
import { useSave } from '../api/records'
import type { Organization } from '../api/types'
import { TextArea, TextField } from '../components/fields'
import { FormPanel, LONG_RULES, NAME_RULES, orNull, saveOrShowErrors, SHORT_RULES } from '../components/FormPanel'

export function OrganizationForm({ organization, onClose }: { organization?: Organization; onClose: () => void }) {
  const save = useSave('organizations', organization?.id)
  const form = useForm({
    defaultValues: {
      name: organization?.name ?? '',
      website: organization?.website ?? '',
      industry: organization?.industry ?? '',
      notes: organization?.notes ?? '',
    },
  })
  const { register, formState } = form

  const submit = form.handleSubmit(async (values) => {
    const input = { name: values.name, website: orNull(values.website), industry: orNull(values.industry), notes: orNull(values.notes) }
    if (await saveOrShowErrors(form, () => save.mutateAsync(input))) onClose()
  })

  return (
    <FormPanel title={organization ? 'Edit organization' : 'Add organization'} submitLabel={organization ? 'Save changes' : 'Add organization'} form={form} onSubmit={submit} onClose={onClose}>
      <TextField label="Name" autoFocus error={formState.errors.name?.message} {...register('name', NAME_RULES)} />
      <TextField label="Website" optional placeholder="company.com" error={formState.errors.website?.message} {...register('website')} />
      <TextField label="Industry" optional error={formState.errors.industry?.message} {...register('industry', SHORT_RULES)} />
      <TextArea label="Notes" optional error={formState.errors.notes?.message} {...register('notes', LONG_RULES)} />
    </FormPanel>
  )
}
