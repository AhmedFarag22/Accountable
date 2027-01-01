import { useDeals } from '../api/crm'
import type { Deal } from '../api/types'
import type { Column } from '../components/DataTable'
import { LateLabel, StageLabel } from '../components/labels'
import { RecordLink } from '../components/RecordLink'
import { RecordsPage } from '../components/RecordsPage'
import { formatDate } from '../lib/dates'
import { dealImpact } from '../lib/impact'
import { formatValue } from '../lib/money'
import { STAGES } from '../lib/stages'
import { DealForm } from './DealForm'

const COLUMNS: Column<Deal>[] = [
  {
    id: 'name',
    header: 'Name',
    width: '17%',
    value: (row) => row.name,
    cell: (row) => <RecordLink kind="deals" id={row.id} name={row.name} strong />,
  },
  {
    id: 'organization',
    header: 'Organization',
    value: (row) => row.organization_name,
    cell: (row) => <RecordLink kind="organizations" id={row.organization_id} name={row.organization_name} />,
  },
  {
    id: 'contact',
    header: 'Main contact',
    value: (row) => row.contact_name,
    cell: (row) => <RecordLink kind="contacts" id={row.contact_id} name={row.contact_name} />,
  },
  {
    id: 'stage',
    header: 'Stage',
    width: '13.5%',
    value: (row) => STAGES.indexOf(row.stage),
    cell: (row) => <StageLabel stage={row.stage} />,
  },
  {
    id: 'value',
    header: 'Value',
    width: '11%',
    value: (row) => row.value_cents,
    cell: (row) => formatValue(row.value_cents),
    numeric: true,
  },
  {
    id: 'probability',
    header: 'Probability',
    width: '11.5%',
    value: (row) => row.probability,
    cell: (row) => `${row.probability}%`,
    numeric: true,
  },
  {
    id: 'close-date',
    header: 'Close date',
    width: '12%',
    value: (row) => row.close_date,
    numeric: true,
    cell: (row) => (
      <span className="flex flex-col items-end leading-tight">
        {formatDate(row.close_date)}
        {row.is_late && (
          <span className="font-sans">
            <LateLabel closeDate={row.close_date} />
          </span>
        )}
      </span>
    ),
  },
]
const searchIn = (row: Deal) => [row.name, row.organization_name, row.contact_name, row.stage]

export function DealsPage() {
  return (
    <RecordsPage
      kind="deals"
      title="Deals"
      noun="deal"
      query={useDeals()}
      columns={COLUMNS}
      searchIn={searchIn}
      defaultSort="close-date"
      whyAdd="Add your first deal to start your pipeline. You can create its organization and contact at the same time."
      form={(deal, close) => <DealForm deal={deal} onClose={close} />}
      impactText={dealImpact}
    />
  )
}
