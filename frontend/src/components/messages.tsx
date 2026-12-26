import { CircleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { errorMessage } from '../api/client'
import { Button } from './Button'

export function Loading({ what }: { what: string }) {
  return (
    <div role="status" className="flex flex-col gap-3 py-2">
      <span className="sr-only">Loading {what}</span>
      {[90, 70, 80].map((width) => (
        <div key={width} className="h-5 animate-pulse rounded-lg bg-page" style={{ width: `${width}%` }} />
      ))}
    </div>
  )
}

export function LoadError({ what, error, onRetry }: { what: string; error: unknown; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 py-4">
      <p className="flex items-center gap-2 font-semibold">
        <CircleAlert size={18} className="text-raspberry-ink" aria-hidden="true" />
        Your {what} couldn't be loaded
      </p>
      <p className="text-slate">{errorMessage(error)}</p>
      <Button look="secondary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  )
}

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <p className="text-[17px] font-semibold">{title}</p>
      <p className="max-w-md text-slate">{children}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

/** A failed save, shown in the form with everything typed still there. */
export function FormError({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-control bg-raspberry-tint px-4 py-3 font-medium text-raspberry-ink"
    >
      <CircleAlert size={18} className="mt-px shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}
