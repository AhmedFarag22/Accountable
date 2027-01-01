import { useParams } from 'react-router'
import { Timeline } from '../activities/Timeline'
import { useDeals } from '../api/crm'
import { AddedBy } from '../components/AddedBy'
import { LateLabel, StageLabel } from '../components/labels'
import { RecordLink } from '../components/RecordLink'
import { Detail, Details, Panel, RecordPage } from '../components/RecordPage'
import { formatDate } from '../lib/dates'
import { dealImpact } from '../lib/impact'
import { expectedCents, formatTotal, formatValue } from '../lib/money'
import { isOpen } from '../lib/stages'
import { DealForm } from './DealForm'

export function DealPage() {
  return (
    <RecordPage
      kind="deals"
      noun="deal"
      id={useParams().id}
      query={useDeals()}
      labels={(deal) => (
        <>
          <StageLabel stage={deal.stage} />
          {deal.is_late && <LateLabel closeDate={deal.close_date} />}
        </>
      )}
      form={(deal, close) => <DealForm deal={deal} onClose={close} />}
      impactText={dealImpact}
    >
      {(deal) => (
        <div className="grid grid-cols-[360px_1fr] items-start gap-[18px]">
          <Panel title="Details">
            <Details>
              <Detail name="Value" numeric>
                {formatValue(deal.value_cents)}
              </Detail>
              <Detail name="Probability of close" numeric>
                {deal.probability}%
              </Detail>
              {isOpen(deal.stage) && (
                <Detail name="Expected revenue" numeric>
                  {formatTotal(expectedCents(deal))}
                </Detail>
              )}
              <Detail name={isOpen(deal.stage) ? 'Expected close date' : 'Closed on'} numeric>
                {formatDate(deal.close_date)}
              </Detail>
              <Detail name="Organization">
                <RecordLink kind="organizations" id={deal.organization_id} name={deal.organization_name} />
              </Detail>
              <Detail name="Main contact">
                <RecordLink kind="contacts" id={deal.contact_id} name={deal.contact_name} />
              </Detail>
            </Details>
            <AddedBy record={deal} />
          </Panel>
          <div>
            <Timeline parent={{ kind: 'deals', id: deal.id }} />
          </div>
        </div>
      )}
    </RecordPage>
  )
}
