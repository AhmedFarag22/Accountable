import { useOrganizations } from '../api/crm'
import type { Organization } from '../api/types'
import type { Column } from '../components/DataTable'
import { RecordLink } from '../components/RecordLink'
import { RecordsPage } from '../components/RecordsPage'
import { organizationImpact } from '../lib/impact'
import { formatTotal } from '../lib/money'
import { OrganizationForm } from './OrganizationForm'
import { WebsiteLink } from './WebsiteLink'

const COLUMNS: Column<Organization>[] = [
  {
    id: 'name',
    header: 'Name',
    value: (row) => row.name,
    cell: (row) => <RecordLink kind="organizations" id={row.id} name={row.name} strong />,
  },
  { id: 'industry', header: 'Industry', value: (row) => row.industry },
  {
    id: 'website',
    header: 'Website',
    value: (row) => row.website,
    cell: (row) => <WebsiteLink address={row.website} />,
  },
  { id: 'contacts', header: 'Contacts', width: '10%', value: (row) => row.contact_count, numeric: true },
  { id: 'open-deals', header: 'Open deals', width: '11%', value: (row) => row.open_deal_count, numeric: true },
  {
    id: 'open-value',
    header: 'Open value',
    width: '13%',
    value: (row) => row.open_value_cents,
    cell: (row) => formatTotal(row.open_value_cents),
    numeric: true,
  },
]
const searchIn = (row: Organization) => [row.name, row.industry, row.website]

export function OrganizationsPage() {
  return (
    <RecordsPage
      kind="organizations"
      title="Organizations"
      noun="organization"
      query={useOrganizations()}
      columns={COLUMNS}
      searchIn={searchIn}
      defaultSort="name"
      whyAdd="Add the first company you do business with. Its contacts and deals will show here too."
      form={(organization, close) => <OrganizationForm organization={organization} onClose={close} />}
      impactText={organizationImpact}
    />
  )
}
