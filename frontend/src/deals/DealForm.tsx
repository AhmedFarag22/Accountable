import { useRef } from 'react'
import { Controller, useForm, type UseFormReturn, useWatch } from 'react-hook-form'
import { useContacts, useOrganizations, useSave } from '../api/records'
import type { Contact, Deal, Organization } from '../api/types'
import { DateField, NameField, registerDate, SelectField, TextField } from '../components/fields'
import { FormPanel, NAME_RULES, saveOrShowErrors } from '../components/FormPanel'
import { checkLink, linkTo, type LinkValue, NO_LINK, SearchCreateField } from '../components/SearchCreateField'
import { today } from '../lib/dates'
import { moneyInput, parseMoney } from '../lib/money'
import { applyStage, futureCloseMessage, isOpen, type Stage, STAGES, USUAL_PROBABILITY } from '../lib/stages'

type Values = {
  name: string
  organization: LinkValue
  contact: LinkValue
  stage: Stage
  value: string
  probability: string
  close_date: string
}

const savedValues = (deal: Deal): Values => ({
  name: deal.name,
  organization: linkTo(deal.organization_id, deal.organization_name),
  contact: linkTo(deal.contact_id, deal.contact_name),
  stage: deal.stage,
  value: moneyInput(deal.value_cents),
  probability: String(deal.probability),
  close_date: deal.close_date,
})

type Start = {
  /** Where a new deal starts, when it's added from a column or an organization's page. */
  stage?: Stage
  organization?: Pick<Organization, 'id' | 'name'>
  contact?: Pick<Contact, 'id' | 'name'>
}

const newValues = ({ stage = 'New', organization, contact }: Start): Values => ({
  name: '',
  organization: organization ? linkTo(organization.id, organization.name) : NO_LINK,
  contact: contact ? linkTo(contact.id, contact.name) : NO_LINK,
  stage,
  value: '',
  probability: String(USUAL_PROBABILITY[stage]),
  close_date: isOpen(stage) ? '' : today(),
})

export function DealForm({ deal, onClose, ...start }: Start & { deal?: Deal; onClose: () => void }) {
  const save = useSave('deals', deal?.id)
  const form = useForm({ defaultValues: deal ? savedValues(deal) : newValues(start) })

  const submit = form.handleSubmit(async (values) => {
    const input = {
      name: values.name,
      organization_id: values.organization.id,
      new_organization_name: values.organization.isNew ? values.organization.name : null,
      contact_id: values.contact.id,
      new_contact_name: values.contact.isNew ? values.contact.name : null,
      stage: values.stage,
      value_cents: parseMoney(values.value)!,
      probability: Number(values.probability),
      close_date: values.close_date,
    }
    const saved = await saveOrShowErrors(form, () => save.mutateAsync(input), {
      organization_id: 'organization',
      new_organization_name: 'organization',
      contact_id: 'contact',
      new_contact_name: 'contact',
      value_cents: 'value',
    })
    if (saved) onClose()
  })

  return (
    <FormPanel
      title={deal ? 'Edit deal' : 'Add deal'}
      submitLabel={deal ? 'Save changes' : 'Add deal'}
      form={form}
      onSubmit={submit}
      onClose={onClose}
    >
      <NameField error={form.formState.errors.name?.message} {...form.register('name', NAME_RULES)} />
      <LinkFields form={form} deal={deal} />
      <SaleFields form={form} deal={deal} />
    </FormPanel>
  )
}

type FieldsProps = { form: UseFormReturn<Values>; deal?: Deal }

/** After their organization is deleted, a contact joins the one chosen for their deal. */
const isFree = (contacts: Contact[], id?: number | null) =>
  contacts.some((person) => person.id === id && person.organization_id === null)

/** A contact who has since moved stays on the deals they were saved with. */
const isSavedPair = (deal: Deal, organizationId: number | null) =>
  organizationId !== null && deal.organization_id === organizationId && deal.contact_id !== null

/** Who can be the main contact of a deal with this organization. */
function contactChoices(
  contacts: Contact[],
  organizationId: number | null,
  deal?: Deal,
): Pick<Contact, 'id' | 'name'>[] {
  const colleagues =
    organizationId === null ? [] : contacts.filter((person) => person.organization_id === organizationId)
  if (!deal || deal.contact_id === null) return colleagues
  const saved = { id: deal.contact_id, name: deal.contact_name ?? '' }
  const canStay = isSavedPair(deal, organizationId) || isFree(contacts, saved.id)
  return canStay && !colleagues.some((person) => person.id === saved.id) ? [saved, ...colleagues] : colleagues
}

function canKeepContact(contacts: Contact[], contactId: number | null, organizationId: number | null, deal?: Deal) {
  if (contactId === null) return true
  if (contacts.find((person) => person.id === contactId)?.organization_id === organizationId) return true
  return deal?.contact_id === contactId && (deal.organization_id === organizationId || isFree(contacts, contactId))
}

/** The organization, and the main contact there. */
function LinkFields({ form: { control, getValues, setValue }, deal }: FieldsProps) {
  const organizations = useOrganizations().data ?? []
  const contacts = useContacts().data ?? []
  const [organization, contact] = useWatch({ control, name: ['organization', 'contact'] })

  const changeOrganization = (next: LinkValue, onChange: (value: LinkValue) => void) => {
    const current = getValues('contact')
    onChange(next)
    if (next.id !== organization.id && !canKeepContact(contacts, current.id, next.id, deal)) {
      setValue('contact', NO_LINK, { shouldDirty: true })
    }
  }

  const noOrganization = organization.id === null && !organization.isNew
  const contactJoins =
    deal?.contact_id === contact.id && isFree(contacts, contact.id) && !isSavedPair(deal, organization.id)
  let contactHint: string | undefined
  if (noOrganization) contactHint = 'Choose the organization first.'
  else if (contactJoins) contactHint = `${contact.name} has no organization, so they will join this one.`

  return (
    <>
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
            onChange={(value) => changeOrganization(value, field.onChange)}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        name="contact"
        control={control}
        rules={{ validate: (value) => checkLink(value, 'a contact') }}
        render={({ field, fieldState }) => (
          <SearchCreateField
            label="Main contact"
            kind="contact"
            options={contactChoices(contacts, organization.id, deal)}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            disabled={noOrganization}
            hint={contactHint}
            error={fieldState.error?.message}
          />
        )}
      />
    </>
  )
}

/** Shows what a new stage will do to the probability and close date (R22). */
function useStageChange({ formState, getValues, setValue }: UseFormReturn<Values>, deal?: Deal) {
  // The date typed while the deal was open, for when it's reopened before saving.
  const openDate = useRef<string | null>(null)
  const previousStage = useRef<Stage>(getValues('stage'))

  return (next: Stage) => {
    const previous = previousStage.current
    previousStage.current = next
    if (isOpen(previous)) openDate.current = getValues('close_date')

    let probability = USUAL_PROBABILITY[next]
    let closeDate = getValues('close_date')
    if (deal?.stage === next) {
      probability = deal.probability
      closeDate = deal.close_date
    } else if (!isOpen(next)) {
      closeDate = today()
    } else if (!isOpen(previous)) {
      const result = deal ? applyStage(deal, next, today()) : null
      const saved = result && 'fields' in result ? result.fields.close_date : ''
      closeDate = openDate.current ?? saved
    }
    const options = { shouldDirty: true, shouldValidate: formState.isSubmitted }
    setValue('probability', String(probability), options)
    setValue('close_date', closeDate, options)
  }
}

/** The stage, and the figures and date that follow from it. */
function SaleFields({ form, deal }: FieldsProps) {
  const { register, control, formState } = form
  const stage = useWatch({ control, name: 'stage' })
  const changeStage = useStageChange(form, deal)
  const closed = !isOpen(stage)

  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <SelectField
          label="Stage"
          options={STAGES}
          {...register('stage', { onChange: (event) => changeStage(event.target.value) })}
        />
        <TextField
          label="Value in US dollars"
          inputMode="decimal"
          className="font-mono text-sm"
          placeholder="48,000"
          error={formState.errors.value?.message}
          {...register('value', {
            validate: (value) =>
              value.trim()
                ? parseMoney(value) !== null || 'Enter an amount of $0 or more, with up to two decimals.'
                : 'This is required.',
          })}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <TextField
          label="Probability (%)"
          inputMode="numeric"
          className="font-mono text-sm"
          readOnly={closed}
          hint={
            closed
              ? `Always ${USUAL_PROBABILITY[stage]}% for ${stage}.`
              : `Usually ${USUAL_PROBABILITY[stage]}% for ${stage}.`
          }
          error={formState.errors.probability?.message}
          {...register('probability', {
            validate: (value) =>
              (/^\d{1,3}$/.test(value.trim()) && Number(value) <= 100) || 'Enter a whole number from 0 to 100.',
          })}
        />
        <DateField
          label={closed ? 'Closed on' : 'Expected close date'}
          max={closed ? today() : undefined}
          error={formState.errors.close_date?.message}
          {...registerDate(register, 'close_date', (value, values) =>
            !value ? 'This is required.' : isOpen(values.stage) || value <= today() || futureCloseMessage(values.stage),
          )}
        />
      </div>
    </>
  )
}
