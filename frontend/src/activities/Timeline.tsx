import { Check, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { type Parent, useTimeline, useUpdateActivity } from '../api/activities'
import { errorMessage } from '../api/client'
import { useDelete } from '../api/records'
import type { Activity, LoggedType } from '../api/types'
import { Button, IconButton } from '../components/Button'
import { Question } from '../components/Dialogs'
import { AlertLabel } from '../components/labels'
import { FormError, Loading, LoadError } from '../components/messages'
import { useNotice } from '../components/Notices'
import { daysBetween, dueText, formatMoment, formatShortDate, today } from '../lib/dates'
import { EditActivity, LogActivity } from './ActivityForm'
import { ActivityIcon, TYPE_NAMES } from './icons'

type Logged = Activity & { type: LoggedType }
const isLogged = (activity: Activity): activity is Logged => activity.type !== 'stage_change'

/** The activity form, with everything that has happened below it, newest first. */
export function Timeline({ parent }: { parent: Parent }) {
  const timeline = useTimeline(parent)
  const [editing, setEditing] = useState<Logged | null>(null)
  const [deleting, setDeleting] = useState<Logged | null>(null)

  return (
    <>
      <section aria-label="Log an activity" className="rounded-panel bg-panel px-6 py-[22px]">
        <h2 className="mb-3">Log an activity</h2>
        <LogActivity key={`${parent.kind}/${parent.id}`} parent={parent} />
      </section>
      <section aria-label="Timeline" className="mt-[18px] rounded-panel bg-panel px-6 py-[22px]">
        <h2 className="mb-3">Timeline</h2>
        {timeline.data ? (
          timeline.data.length === 0 ? (
            <p className="py-4 text-slate">Nothing yet. Log your first note, call or email above.</p>
          ) : (
            <ol className="flex flex-col gap-1">
              {timeline.data.map((activity) => (
                <Entry
                  key={activity.id}
                  activity={activity}
                  showDeal={parent.kind === 'contacts'}
                  onEdit={setEditing}
                  onDelete={setDeleting}
                />
              ))}
            </ol>
          )
        ) : timeline.isError ? (
          <LoadError what="timeline" error={timeline.error} onRetry={() => timeline.refetch()} />
        ) : (
          <Loading what="the timeline" />
        )}
      </section>
      {editing && <EditActivity activity={editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteActivity activity={deleting} onClose={() => setDeleting(null)} />}
    </>
  )
}

type EntryProps = {
  activity: Activity
  showDeal: boolean
  onEdit: (activity: Logged) => void
  onDelete: (activity: Logged) => void
}

function Entry({ activity, showDeal, onEdit, onDelete }: EntryProps) {
  // A link from the dashboard names one entry, which may load after the page opens.
  const wanted = useLocation().hash === `#activity-${activity.id}`
  const item = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (wanted) item.current?.scrollIntoView({ block: 'center' })
  }, [wanted])
  return (
    <li
      ref={item}
      aria-current={wanted || undefined}
      className={`flex gap-3 rounded-control p-2 ${wanted ? 'bg-green-tint' : ''}`}
    >
      <ActivityIcon type={activity.type} />
      <div className="min-w-0 flex-1 pt-1">
        <p className="break-words whitespace-pre-wrap">{activity.description}</p>
        <p className="mt-0.5 text-[13px] text-slate">
          {formatMoment(activity.occurred_at)}
          {showDeal && activity.deal_id !== null && (
            <>
              {' on '}
              <Link
                to={`/deals/${activity.deal_id}`}
                className="rounded font-semibold underline-offset-2 hover:underline"
              >
                {activity.deal_name}
              </Link>
            </>
          )}
          , added by {activity.created_by_name}
          {activity.updated_by_name && `. Last changed by ${activity.updated_by_name}`}
        </p>
        {activity.follow_up_date && <FollowUp activity={activity} date={activity.follow_up_date} />}
      </div>
      {isLogged(activity) && (
        <div className="flex gap-1">
          <IconButton
            label={`Edit ${TYPE_NAMES[activity.type].toLowerCase()}: ${activity.description.slice(0, 60)}`}
            onClick={() => onEdit(activity)}
          >
            <Pencil size={16} aria-hidden="true" />
          </IconButton>
          <IconButton
            label={`Delete ${TYPE_NAMES[activity.type].toLowerCase()}: ${activity.description.slice(0, 60)}`}
            onClick={() => onDelete(activity)}
          >
            <Trash2 size={16} aria-hidden="true" />
          </IconButton>
        </div>
      )}
    </li>
  )
}

function FollowUp({ activity, date }: { activity: Activity; date: string }) {
  const update = useUpdateActivity(activity.id)
  const notice = useNotice()
  const toggle = () =>
    update.mutate(
      { done: !activity.done },
      { onError: (error) => notice({ text: errorMessage(error), isError: true }) },
    )

  return (
    <div className="mt-2 flex items-center gap-2 text-[13px]">
      <Tick done={activity.done} label={activity.description} onToggle={toggle} disabled={update.isPending} />
      {activity.done ? (
        <span className="text-slate">Follow-up done, was due {formatShortDate(date)}</span>
      ) : daysBetween(today(), date) < 0 ? (
        <AlertLabel>{`Follow-up: ${dueText(date)}`}</AlertLabel>
      ) : (
        <span className="font-semibold">Follow-up: {dueText(date)}</span>
      )}
    </div>
  )
}

export function Tick({
  done,
  label,
  onToggle,
  disabled,
}: {
  done: boolean
  label: string
  onToggle: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={`Follow-up done: ${label}`}
      title={done ? 'Mark not done' : 'Mark done'}
      disabled={disabled}
      onClick={onToggle}
      className="grid size-[22px] shrink-0 place-items-center rounded-[7px] bg-midnight-tint text-transparent transition hover:bg-green hover:text-midnight aria-checked:bg-green aria-checked:text-midnight"
    >
      <Check size={15} strokeWidth={3} aria-hidden="true" />
    </button>
  )
}

function DeleteActivity({ activity, onClose }: { activity: Logged; onClose: () => void }) {
  const remove = useDelete(`activities/${activity.id}`, onClose)
  const name = TYPE_NAMES[activity.type].toLowerCase()
  return (
    <Question
      title={`Delete this ${name}?`}
      onClose={onClose}
      actions={
        <>
          <Button look="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button look="danger" disabled={remove.isPending} onClick={() => remove.mutate()}>
            {remove.isPending ? 'Deleting' : `Delete ${name}`}
          </Button>
        </>
      }
    >
      {remove.isError ? (
        <FormError>{errorMessage(remove.error)}</FormError>
      ) : (
        <>
          <p className="line-clamp-3 break-words">"{activity.description}"</p>
          <p className="mt-2">
            {activity.follow_up_date
              ? "Its follow-up will be deleted too. This can't be undone."
              : "This can't be undone."}
          </p>
        </>
      )}
    </Question>
  )
}
