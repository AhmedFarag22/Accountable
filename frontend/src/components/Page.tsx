import type { ReactNode } from 'react'

/** A screen's heading, its main buttons and its content. */
export function Page({ title, actions, children }: { title: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <>
      <header className="flex min-h-[43px] items-center justify-between gap-6">
        {typeof title === 'string' ? <h1>{title}</h1> : title}
        <div className="flex gap-3">{actions}</div>
      </header>
      {children}
    </>
  )
}

export function PageTitle({ children }: { children: string }) {
  return <title>{`${children} | Accountable`}</title>
}
