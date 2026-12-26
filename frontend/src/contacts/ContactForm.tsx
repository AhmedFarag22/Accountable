import { Controller, useForm } from 'react-hook-form'
import { useOrganizations, useSave } from '../api/records'
import { type Contact, type Organization, STATUSES } from '../api/types'
import { NameField, SelectField, TextField } from '../components/fields'
import { FormPanel, NAME_RULES, orNull, saveOrShowErrors, SHORT_RULES } from '../components/FormPanel'
import { checkLink, linkTo, NO_LINK, SearchCreateField } from '../components/SearchCreateField'

type Props = { contact?: Contact; organization?: Pick<Organization, 'id' | 'name'>; onClose: () => void }

const startingValues = ({ contact, organization }: Pick<Props, 'contact' | 'organization'>) => ({
  name: contact?.name ?? '',
  organization: contact
    ? linkTo(contact.organization_id, contact.organization_name)
    : organization
      ? linkTo(organization.id, organization.name)
      : NO_LINK,
  status: contact?.status ?? STATUSES[0],
  email: contact?.email ?? '',
  phone: contact?.phone ?? '',
  job_title: contact?.job_title ?? '',
})

export function ContactForm({ contact, organization, onClose }: Props) {
  const organizations = useOrganizations().data ?? []
  const save = useSave('contacts', contact?.id)
  const form = useForm({ defaultValues: startingValues({ contact, organization }) })
  const { register, control, formState } = form

  const submit = form.handleSubmit(async ({ organization, ...values }) => {
    const input = {
      name: values.name,
      status: values.status,
      email: orNull(values.email),
      phone: orNull(values.phone),
      job_title: orNull(values.job_title),
      organization_id: organization.id,
      new_organization_name: organization.isNew ? organization.name : null,
    }
    const saved = await saveOrShowErrors(form, () => save.mutateAsync(input), {
      organization_id: 'organization',
      new_organization_name: 'organization',
    })
    if (saved) onClose()
  })

  return (
    <FormPanel
      title={contact ? 'Edit contact' : 'Add contact'}
      submitLabel={contact ? 'Save changes' : 'Add contact'}
      form={form}
      onSubmit={submit}
      onClose={onClose}
    >
      <NameField error={formState.errors.name?.message} {...register('name', NAME_RULES)} />
      <Controller
        name="organization"
        control={control}
        rules={{ validate: (value) => checkLink(value, 'an organization') }}
        render={({ field, fieldState }) => (
          <SearchCreateField
            label="Organization"
            kind="organization"
            options={organizations}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
          />
        )}
      />
      <SelectField label="Status" options={STATUSES} {...register('status')} />
      <TextField
        label="Email"
        optional
        inputMode="email"
        error={formState.errors.email?.message}
        {...register('email', {
          validate: (value) =>
            !value.trim() ||
            /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(value.trim()) ||
            'Enter an email address like name@company.com.',
        })}
      />
      <TextField label="Phone" optional error={formState.errors.phone?.message} {...register('phone', SHORT_RULES)} />
      <TextField
        label="Job title"
        optional
        error={formState.errors.job_title?.message}
        {...register('job_title', SHORT_RULES)}
      />
    </FormPanel>
  )
}
