import { Plus } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useDashboard } from '../api/dashboard'
import type { Dashboard } from '../api/types'
import { Button } from '../components/Button'
import { Empty, LoadError, Loading } from '../components/messages'
import { Page, PageTitle } from '../components/Page'
import { DealForm } from '../deals/DealForm'
import { formatTotal } from '../lib/money'
import { DealsWonChart, monthRange, RevenueChart, StageChart } from './Charts'
import { DealsNeedingAttention, FollowUps, RecentActivity } from './Lists'
import { River } from './River'

const PANEL = 'min-w-0 rounded-panel bg-white px-6 py-[22px]'

export function DashboardPage() {
  const dashboard = useDashboard()
  const [adding, setAdding] = useState(false)
  const add = (
    <Button onClick={() => setAdding(true)}>
      <Plus size={18} aria-hidden="true" />
      Add deal
    </Button>
  )
  const title = (
    <div className="flex items-baseline gap-3.5">
      <h1>Accountable</h1>
      <p className="font-serif text-[21px] leading-[normal] text-slate italic">Your customers and sales in one place</p>
    </div>
  )
  return (
    <Page title={title} actions={add}>
      <PageTitle>Dashboard</PageTitle>
      {dashboard.data ? (
        <Figures data={dashboard.data} add={add} />
      ) : (
        <section className={`mt-[18px] ${PANEL}`}>
          {dashboard.isError ? (
            <LoadError what="dashboard" error={dashboard.error} onRetry={() => dashboard.refetch()} />
          ) : (
            <Loading what="the dashboard" />
          )}
        </section>
      )}
      {adding && <DealForm onClose={() => setAdding(false)} />}
    </Page>
  )
}

function Figures({ data, add }: { data: Dashboard; add: ReactNode }) {
  const thisMonth = data.months[data.months.length - 1]
  const years = <span className="text-[13px] text-slate">{monthRange(data.months)}</span>
  return (
    <>
      <section aria-label="Key figures" className="mt-[18px] rounded-panel bg-white px-[26px] pt-[22px] pb-5">
        <dl className="mb-[18px] flex justify-between gap-6">
          <KeyFigure name="Open pipeline">{formatTotal(data.open.value_cents)}</KeyFigure>
          <KeyFigure name="Expected revenue">{formatTotal(data.open.expected_cents)}</KeyFigure>
          <KeyFigure name="Revenue won this month">{formatTotal(thisMonth.won_cents)}</KeyFigure>
          <KeyFigure name="Deals won this month">{thisMonth.won_count.toLocaleString('en-US')}</KeyFigure>
        </dl>
        {data.funnel[0].value_cents > 0 ? (
          <River funnel={data.funnel} />
        ) : (
          <Empty title="No deals yet" action={add}>
            Add your first deal to start your pipeline.
          </Empty>
        )}
      </section>
      <div className="mt-[18px] grid grid-cols-[1fr_1.08fr_1.08fr] gap-[18px]">
        <DealsNeedingAttention deals={data.attention} />
        <FollowUps activities={data.follow_ups} />
        <RecentActivity activities={data.recent} />
      </div>
      <div className="mt-[18px] grid grid-cols-[1.45fr_1.1fr_0.95fr] gap-[18px] max-[1400px]:grid-cols-[1.3fr_1fr_1.05fr]">
        <ChartPanel title="Revenue won each month" note={years}>
          <RevenueChart months={data.months} />
        </ChartPanel>
        <ChartPanel title="Deals won each month" note={years}>
          <DealsWonChart months={data.months} />
        </ChartPanel>
        <ChartPanel title="Open pipeline by stage">
          <StageChart stages={data.stages} />
        </ChartPanel>
      </div>
    </>
  )
}

const KeyFigure = ({ name, children }: { name: string; children: string }) => (
  <div>
    <dt className="text-sm font-medium">{name}</dt>
    <dd className="font-mono text-[30px] leading-[1.3] font-semibold tracking-[-0.045em]">{children}</dd>
  </div>
)

const ChartPanel = ({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) => (
  <section aria-label={title} className={PANEL}>
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2>{title}</h2>
      {note}
    </div>
    {children}
  </section>
)
