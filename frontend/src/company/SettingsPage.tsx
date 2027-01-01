import { type ReactNode, useEffect, useEffectEvent, useRef } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import {
  type CompanySettings,
  type CompanySettingsInput,
  useCompanySettings,
  useSaveCompanySettings,
} from '../api/company'
import { Button } from '../components/Button'
import { TextArea, TextField } from '../components/fields'
import { EMAIL_RULES, NAME_RULES, orNull, saveOrShowErrors, SHORT_RULES } from '../components/FormPanel'
import { FormError, LoadError, Loading } from '../components/messages'
import { useNotice } from '../components/Notices'
import { Page, PageTitle } from '../components/Page'
import { Panel } from '../components/RecordPage'
import { useUnsavedChanges } from '../components/UnsavedChanges'
import { formatDateAndTime } from '../lib/dates'
import { parseTaxRate, taxRateInput } from './taxRate'

/** The company's details for its documents (R59 to R63). */
export function SettingsPage() {
  const { data, isError, error, refetch, dataUpdatedAt } = useCompanySettings()
  return (
    <Page title="Settings">
      <PageTitle>Settings</PageTitle>
      <p className="text-slate">Your company's details, ready for quotes and invoices.</p>
      <div className="mt-[18px] max-w-2xl">
        {data ? (
          <SettingsForm settings={data} arrivedAt={dataUpdatedAt} />
        ) : (
          <section className="rounded-panel bg-panel px-6 py-[22px]">
            {isError ? <LoadError what="settings" error={error} onRetry={refetch} /> : <Loading what="the settings" />}
          </section>
        )}
      </div>
    </Page>
  )
}

const toValues = (settings: CompanySettingsInput) => ({
  name: settings.name ?? '',
  address: settings.address ?? '',
  email: settings.email ?? '',
  phone: settings.phone ?? '',
  tax_label: settings.tax_label ?? '',
  tax_rate: taxRateInput(settings.tax_rate_thousandths),
  payment_terms: settings.payment_terms_days?.toString() ?? '',
  quote_prefix: settings.quote_prefix ?? '',
  invoice_prefix: settings.invoice_prefix ?? '',
})

type Values = ReturnType<typeof toValues>

const toInput = (values: Values): CompanySettingsInput => ({
  name: orNull(values.name),
  address: orNull(values.address),
  email: orNull(values.email),
  phone: orNull(values.phone),
  tax_label: orNull(values.tax_label),
  tax_rate_thousandths: parseTaxRate(values.tax_rate) ?? null,
  payment_terms_days: values.payment_terms.trim() ? Number(values.payment_terms) : null,
  quote_prefix: orNull(values.quote_prefix),
  invoice_prefix: orNull(values.invoice_prefix),
})

const upTo = (length: number) => ({ maxLength: { value: length, message: `Use ${length} characters or fewer.` } })

const prefixRules = (example: string) => ({
  validate: (value: string) =>
    /^[A-Za-z0-9-]{0,10}$/.test(value.trim()) || `Use up to 10 letters, digits and hyphens, such as ${example}.`,
})

/** The limits in R60. The backend checks them too. */
const RULES = {
  name: NAME_RULES,
  address: upTo(500),
  email: EMAIL_RULES,
  phone: SHORT_RULES,
  tax_label: upTo(50),
  tax_rate: {
    validate: (value: string) =>
      parseTaxRate(value) !== undefined || 'Enter a tax rate from 0 to 100, with up to three decimals.',
  },
  payment_terms: {
    validate: (value: string) =>
      (/^\d{0,3}$/.test(value.trim()) && Number(value) <= 365) || 'Enter a whole number of days from 0 to 365.',
  },
  quote_prefix: prefixRules('QT-'),
  invoice_prefix: prefixRules('INV-'),
}

const FIELDS = Object.keys(RULES) as (keyof Values)[]

/** Shows what was saved. Anything typed since the save was sent stays, and is unsaved. */
function showSaved({ getValues, reset, setValue }: UseFormReturn<Values>, sent: Values, saved: Values) {
  const unchanged = FIELDS.filter((name) => getValues(name) === sent[name])
  reset(saved, { keepValues: true })
  for (const name of unchanged) setValue(name, saved[name], { shouldDirty: true })
}

/** New values reach the fields only when nothing in them is unsaved (R61). */
function useNewValues(
  { formState, getValues, reset }: UseFormReturn<Values>,
  settings: CompanySettings,
  arrivedAt: number,
) {
  const { isDirty, isSubmitting } = formState
  const showLatest = useEffectEvent(() => {
    if (isDirty || isSubmitting) return
    const latest = toValues(settings)
    if (FIELDS.some((name) => getValues(name) !== latest[name])) reset(latest)
  })
  useEffect(() => showLatest(), [settings, arrivedAt])
}

function SettingsForm({ settings, arrivedAt }: { settings: CompanySettings; arrivedAt: number }) {
  const save = useSaveCompanySettings()
  const show = useNotice()
  const element = useRef<HTMLFormElement>(null)
  const form = useForm({ defaultValues: toValues(settings) })
  const { errors, isDirty, isSubmitting } = form.formState
  useUnsavedChanges(isDirty, element, isSubmitting)
  useNewValues(form, settings, arrivedAt)

  const submit = form.handleSubmit(async (values) => {
    const saveValues = async () => showSaved(form, values, toValues(await save.mutateAsync(toInput(values))))
    const names = { tax_rate_thousandths: 'tax_rate', payment_terms_days: 'payment_terms' } as const
    if (await saveOrShowErrors(form, saveValues, names)) show({ text: 'Settings saved.' })
  })

  const field = (name: keyof Values) => ({ error: errors[name]?.message, ...form.register(name, RULES[name]) })

  return (
    <form ref={element} noValidate onSubmit={submit} className="flex flex-col gap-[18px]">
      <Panel title="Company">
        <div className="grid gap-4">
          <TextField label="Company name" {...field('name')} />
          <TextArea label="Address" optional {...field('address')} />
          <Pair>
            <TextField label="Email" optional {...field('email')} />
            <TextField label="Phone" optional {...field('phone')} />
          </Pair>
        </div>
      </Panel>
      <Panel title="Tax and payment">
        <Pair>
          <TextField label="Tax label" optional {...field('tax_label')} />
          <TextField label="Tax rate (%)" optional inputMode="decimal" className={MONO} {...field('tax_rate')} />
          <TextField
            label="Payment terms (days)"
            optional
            inputMode="numeric"
            className={MONO}
            {...field('payment_terms')}
          />
        </Pair>
      </Panel>
      <Panel title="Document numbers">
        <Pair>
          <TextField label="Quote prefix" optional className={MONO} {...field('quote_prefix')} />
          <TextField label="Invoice prefix" optional className={MONO} {...field('invoice_prefix')} />
        </Pair>
      </Panel>
      {errors.root?.message && <FormError>{errors.root.message}</FormError>}
      {/* One above the other, so that "Settings saved." doesn't cover who saved them. */}
      <div className="flex flex-col items-start gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving' : 'Save changes'}
        </Button>
        <p className="text-[13px] wrap-anywhere text-slate">{lastChange(settings)}</p>
      </div>
    </form>
  )
}

const MONO = 'font-mono text-sm'

const Pair = ({ children }: { children: ReactNode }) => (
  <div className="grid grid-cols-2 items-start gap-4">{children}</div>
)

/** Who last changed the settings, and when (R62, R63). */
function lastChange({ updated_at, updated_by_name, is_sample }: CompanySettings): string {
  if (!updated_at) return 'Nobody has filled in these details yet.'
  const when = formatDateAndTime(updated_at)
  return is_sample ? `Sample data, added on ${when}.` : `Last changed by ${updated_by_name} on ${when}.`
}
