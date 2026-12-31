import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import { useMarkDone } from '../api/activities'
import { errorMessage } from '../api/client'
import type { Activity, Deal } from '../api/types'
import { ActivityIcon } from '../activities/icons'
import { Tick } from '../activities/Timeline'
import { useNotice } from '../components/Notices'
import { closesText, daysBetween, dueText, formatMoment, lateText, plural, today } from '../lib/dates'
import { formatValue } from '../lib/money'

/** A panel whose list scrolls inside it, with the total count beside its name. */
function ListPanel({
  title,
  count,
  empty,
  children,
}: {
  title: string
  count?: string
  empty: string | null
  children: ReactNode
}) {
  return (
    <section aria-label={title} className="min-w-0 rounded-panel bg-panel px-6 py-[22px]">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2>{title}</h2>
        {count && <span className="text-[13px] text-slate">{count}</span>}
      </div>
      {empty ? (
        <p className="h-[270px] py-2 text-slate">{empty}</p>
      ) : (
        <ul
          aria-label={title}
          className="-mx-1 h-[270px] overflow-y-auto px-1 [scrollbar-color:var(--color-track)_transparent] [scrollbar-width:thin]"
        >
          {children}
        </ul>
      )}
    </section>
  )
}

const ROW = 'flex items-center gap-3 rounded-lg py-2'

function Words({ main, detail }: { main: string; detail: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[14.5px] font-semibold group-hover:underline" title={main}>
        {main}
      </span>
      <span className="block truncate text-[13px] text-slate" title={detail}>
        {detail}
      </span>
    </span>
  )
}

const together = (...parts: (string | null)[]) => parts.filter(Boolean).join(', ')

export function DealsNeedingAttention({ deals }: { deals: Deal[] }) {
  return (
    <ListPanel
      title="Deals needing attention"
      count={plural(deals.length, 'deal')}
      empty={deals.length ? null : 'No open deals are late or close in the next 7 days.'}
    >
      {deals.map((deal) => (
        <li key={deal.id}>
          <Link to={`/deals/${deal.id}`} className={`group ${ROW}`}>
            <Words main={deal.name} detail={together(deal.organization_name ?? 'No organization', deal.stage)} />
            <span className="text-right">
              <span className="block font-mono text-sm font-medium">{formatValue(deal.value_cents)}</span>
              <span
                className={`block text-[13px] whitespace-nowrap ${deal.is_late ? 'font-semibold text-raspberry-ink' : 'text-slate'}`}
              >
                {deal.is_late ? lateText(deal.close_date) : closesText(deal.close_date)}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ListPanel>
  )
}

/** The page of the contact or deal an activity is on, opened at that activity. */
const activityLink = (activity: Activity) =>
  `${activity.deal_id === null ? `/contacts/${activity.contact_id}` : `/deals/${activity.deal_id}`}#activity-${activity.id}`

export function FollowUps({ activities }: { activities: Activity[] }) {
  const markDone = useMarkDone()
  const notice = useNotice()
  const [saving, setSaving] = useState<number[]>([])

  // Here and not in the row, because the row is gone once its follow-up is done.
  const mark = async ({ id, description }: Pick<Activity, 'id' | 'description'>, done: boolean) => {
    setSaving((ids) => [...ids, id])
    try {
      await markDone.mutateAsync({ id, done })
      if (done)
        notice({
          text: `Done: ${shorten(description)}`,
          action: { label: 'Undo', run: () => mark({ id, description }, false) },
        })
    } catch (error) {
      notice({ text: errorMessage(error), isError: true })
    } finally {
      setSaving((ids) => ids.filter((other) => other !== id))
    }
  }

  return (
    <ListPanel
      title="Follow-ups"
      count={`${activities.length.toLocaleString('en-US')} to do`}
      empty={
        activities.length ? null : 'Nothing to follow up. Add a follow-up date when you log a call, email or note.'
      }
    >
      {activities.map((activity) => {
        const days = daysBetween(today(), activity.follow_up_date!)
        const isSaving = saving.includes(activity.id)
        return (
          <li key={activity.id} className={ROW}>
            <Tick
              done={isSaving}
              label={activity.description}
              disabled={isSaving}
              onToggle={() => mark(activity, true)}
            />
            <Link to={activityLink(activity)} className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg">
              <Words
                main={activity.description}
                detail={together(activity.contact_name ?? activity.deal_name, activity.organization_name)}
              />
              <span
                className={`text-[13px] whitespace-nowrap ${days < 0 ? 'font-semibold text-raspberry-ink' : days === 0 ? 'font-semibold' : 'text-slate'}`}
              >
                {dueText(activity.follow_up_date!)}
              </span>
            </Link>
          </li>
        )
      })}
    </ListPanel>
  )
}

const shorten = (text: string) => (text.length > 60 ? `${text.slice(0, 60).trimEnd()}...` : text)

export function RecentActivity({ activities }: { activities: Activity[] }) {
  return (
    <ListPanel
      title="Recent activity"
      empty={activities.length ? null : 'Nothing yet. Log a call, email or note on a contact or deal.'}
    >
      {activities.map((activity) => (
        <li key={activity.id}>
          <Link to={activityLink(activity)} className={`group ${ROW}`}>
            <ActivityIcon type={activity.type} />
            <Words main={activity.description} detail={activity.contact_name ?? activity.deal_name ?? ''} />
            <span className="max-w-[130px] text-right text-[13px] text-slate">
              <span className="block whitespace-nowrap">{formatMoment(activity.occurred_at)}</span>
              <span className="block truncate">by {activity.created_by_name}</span>
            </span>
          </Link>
        </li>
      ))}
    </ListPanel>
  )
}
