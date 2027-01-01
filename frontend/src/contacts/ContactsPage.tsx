import { useContacts } from '../api/crm'
import { type Contact, STATUSES } from '../api/types'
import type { Column } from '../components/DataTable'
import { StatusLabel } from '../components/labels'
import { RecordLink } from '../components/RecordLink'
import { RecordsPage } from '../components/RecordsPage'
import { contactImpact } from '../lib/impact'
import { ContactForm } from './ContactForm'

const COLUMNS: Column<Contact>[] = [
  {
    id: 'name',
    header: 'Name',
    width: '15%',
    value: (row) => row.name,
    cell: (row) => <RecordLink kind="contacts" id={row.id} name={row.name} strong />,
  },
  {
    id: 'organization',
    header: 'Organization',
    value: (row) => row.organization_name,
    cell: (row) => <RecordLink kind="organizations" id={row.organization_id} name={row.organization_name} />,
  },
  { id: 'job', header: 'Job title', value: (row) => row.job_title },
  {
    id: 'email',
    header: 'Email',
    width: '22%',
    value: (row) => row.email,
    cell: (row) =>
      row.email && (
        <a
          href={`mailto:${row.email}`}
          title={row.email}
          className="rounded text-cerulean-ink underline-offset-2 hover:underline"
        >
          {row.email}
        </a>
      ),
  },
  {
    id: 'phone',
    header: 'Phone',
    width: '14%',
    value: (row) => row.phone,
    cell: (row) => <span className="font-mono text-sm">{row.phone}</span>,
  },
  {
    id: 'status',
    header: 'Status',
    width: '12%',
    value: (row) => STATUSES.indexOf(row.status),
    cell: (row) => <StatusLabel status={row.status} />,
  },
]
const searchIn = (row: Contact) => [row.name, row.organization_name, row.job_title, row.email, row.phone]
const FILTER = { name: 'status', label: 'Status', options: STATUSES, value: (row: Contact) => row.status }

export function ContactsPage() {
  return (
    <RecordsPage
      kind="contacts"
      title="Contacts"
      noun="contact"
      query={useContacts()}
      columns={COLUMNS}
      searchIn={searchIn}
      defaultSort="name"
      filter={FILTER}
      whyAdd="Add the first person you deal with. You can create their organization at the same time."
      form={(contact, close) => <ContactForm contact={contact} onClose={close} />}
      impactText={contactImpact}
    />
  )
}
