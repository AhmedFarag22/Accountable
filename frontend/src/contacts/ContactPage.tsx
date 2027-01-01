import { useParams } from 'react-router'
import { Timeline } from '../activities/Timeline'
import { useContacts, useDeals } from '../api/crm'
import { AddedBy } from '../components/AddedBy'
import { StatusLabel } from '../components/labels'
import { LoadError, Loading } from '../components/messages'
import { RecordLink } from '../components/RecordLink'
import { Detail, Details, Panel, RecordPage } from '../components/RecordPage'
import { DealList } from '../deals/DealList'
import { contactImpact } from '../lib/impact'
import { ContactForm } from './ContactForm'

export function ContactPage() {
  const deals = useDeals()
  return (
    <RecordPage
      kind="contacts"
      noun="contact"
      id={useParams().id}
      query={useContacts()}
      labels={(contact) => <StatusLabel status={contact.status} />}
      form={(contact, close) => <ContactForm contact={contact} onClose={close} />}
      impactText={contactImpact}
    >
      {(contact) => {
        const theirs = deals.data?.filter((deal) => deal.contact_id === contact.id)
        return (
          <div className="grid grid-cols-2 items-start gap-[18px]">
            <div className="flex flex-col gap-[18px]">
              <Panel title="Details">
                <Details>
                  <Detail name="Organization">
                    <RecordLink kind="organizations" id={contact.organization_id} name={contact.organization_name} />
                  </Detail>
                  <Detail name="Job title">{contact.job_title}</Detail>
                  <Detail name="Email">
                    {contact.email && (
                      <a
                        href={`mailto:${contact.email}`}
                        className="rounded text-cerulean-ink underline-offset-2 hover:underline"
                      >
                        {contact.email}
                      </a>
                    )}
                  </Detail>
                  <Detail name="Phone" numeric>
                    {contact.phone}
                  </Detail>
                </Details>
                <AddedBy record={contact} />
              </Panel>
              <Panel title="Deals">
                {theirs ? (
                  theirs.length ? (
                    <DealList deals={theirs} />
                  ) : (
                    <p className="text-slate">No deals with {contact.name} yet.</p>
                  )
                ) : deals.isError ? (
                  <LoadError what="deals" error={deals.error} onRetry={() => deals.refetch()} />
                ) : (
                  <Loading what="deals" />
                )}
              </Panel>
            </div>
            <div>
              <Timeline parent={{ kind: 'contacts', id: contact.id }} />
            </div>
          </div>
        )
      }}
    </RecordPage>
  )
}
