import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { useContacts, useDeals, useOrganizations } from '../api/crm'
import type { Contact, Organization } from '../api/types'
import { AddedBy } from '../components/AddedBy'
import { Button } from '../components/Button'
import { StatusLabel } from '../components/labels'
import { LoadError, Loading } from '../components/messages'
import { RecordLink } from '../components/RecordLink'
import { Detail, Details, Panel, RecordPage } from '../components/RecordPage'
import { ContactForm } from '../contacts/ContactForm'
import { DealForm } from '../deals/DealForm'
import { DealList } from '../deals/DealList'
import { organizationImpact } from '../lib/impact'
import { formatTotal } from '../lib/money'
import { OrganizationForm } from './OrganizationForm'
import { WebsiteLink } from './WebsiteLink'

export function OrganizationPage() {
  return (
    <RecordPage
      kind="organizations"
      noun="organization"
      id={useParams().id}
      query={useOrganizations()}
      form={(organization, close) => <OrganizationForm organization={organization} onClose={close} />}
      impactText={organizationImpact}
    >
      {(organization) => (
        <div className="grid grid-cols-[360px_1fr] items-start gap-[18px]">
          <Panel title="Details">
            <Details>
              <Detail name="Open value" numeric>
                {formatTotal(organization.open_value_cents)}
              </Detail>
              <Detail name="Won revenue" numeric>
                {formatTotal(organization.won_value_cents)}
              </Detail>
              <Detail name="Industry">{organization.industry}</Detail>
              <Detail name="Website">
                <WebsiteLink address={organization.website} />
              </Detail>
              <Detail name="Notes">{organization.notes}</Detail>
            </Details>
            <AddedBy record={organization} />
          </Panel>
          <div className="flex min-w-0 flex-col gap-[18px]">
            <Contacts organization={organization} />
            <Deals organization={organization} />
          </div>
        </div>
      )}
    </RecordPage>
  )
}

const byName = (a: Contact, b: Contact) => a.name.localeCompare(b.name)

function Contacts({ organization }: { organization: Organization }) {
  const contacts = useContacts()
  const [adding, setAdding] = useState(false)
  const people = contacts.data?.filter((contact) => contact.organization_id === organization.id).sort(byName)
  return (
    <Panel title="Contacts" action={<AddButton label="Add contact" onClick={() => setAdding(true)} />}>
      {people ? (
        people.length ? (
          <ul className="-mx-3 flex flex-col">
            {people.map((contact) => (
              <li
                key={contact.id}
                className="grid grid-cols-[1fr_1fr_1.4fr_110px] items-center gap-3 rounded-control px-3 py-2 odd:bg-page/70"
              >
                <span className="truncate">
                  <RecordLink kind="contacts" id={contact.id} name={contact.name} strong />
                </span>
                <span className="truncate text-slate">{contact.job_title}</span>
                <span className="truncate text-slate">{contact.email}</span>
                <span>
                  <StatusLabel status={contact.status} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-slate">No contacts at {organization.name} yet.</p>
        )
      ) : contacts.isError ? (
        <LoadError what="contacts" error={contacts.error} onRetry={() => contacts.refetch()} />
      ) : (
        <Loading what="contacts" />
      )}
      {adding && <ContactForm organization={organization} onClose={() => setAdding(false)} />}
    </Panel>
  )
}

function Deals({ organization }: { organization: Organization }) {
  const deals = useDeals()
  const [adding, setAdding] = useState(false)
  const linked = deals.data?.filter((deal) => deal.organization_id === organization.id)
  return (
    <Panel title="Deals" action={<AddButton label="Add deal" onClick={() => setAdding(true)} />}>
      {linked ? (
        linked.length ? (
          <DealList deals={linked} />
        ) : (
          <p className="text-slate">No deals with {organization.name} yet.</p>
        )
      ) : deals.isError ? (
        <LoadError what="deals" error={deals.error} onRetry={() => deals.refetch()} />
      ) : (
        <Loading what="deals" />
      )}
      {adding && <DealForm organization={organization} onClose={() => setAdding(false)} />}
    </Panel>
  )
}

const AddButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <Button look="secondary" className="px-3.5 py-2 text-sm" onClick={onClick}>
    <Plus size={16} aria-hidden="true" />
    {label}
  </Button>
)
