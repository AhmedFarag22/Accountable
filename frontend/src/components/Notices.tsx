import { X } from 'lucide-react'
import { createContext, type ReactNode, use, useCallback, useRef, useState } from 'react'
import { IconButton } from './Button'

type Notice = { id: number; text: string; isError: boolean; action?: { label: string; run: () => void } }
type Show = (notice: Omit<Notice, 'id' | 'isError'> & { isError?: boolean }) => void

const NoticeContext = createContext<Show | null>(null)
const SECONDS = 8

/** Short messages at the bottom of the screen, such as a failed move or an Undo. */
export function Notices({ children }: { children: ReactNode }) {
  const [notices, setNotices] = useState<Notice[]>([])
  const nextId = useRef(1)
  const remove = useCallback((id: number) => setNotices((all) => all.filter((notice) => notice.id !== id)), [])
  const show = useCallback<Show>(
    (notice) => {
      const id = nextId.current++
      setNotices((all) => [...all.slice(-2), { isError: false, ...notice, id }])
      // A problem stays until it's closed, so it can't be missed.
      if (!notice.isError) setTimeout(() => remove(id), SECONDS * 1000)
    },
    [remove],
  )

  return (
    <NoticeContext value={show}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 flex-col items-center gap-2"
      >
        {notices.map(({ id, text, isError, action }) => (
          <div
            key={id}
            role={isError ? 'alert' : 'status'}
            className={`flex max-w-xl items-center gap-3 rounded-control py-2 pr-2 pl-4 font-medium shadow-panel ${isError ? 'bg-danger text-on-fill' : 'bg-solid text-on-solid'}`}
          >
            <span className="min-w-0 break-words">{text}</span>
            {action && (
              <button
                type="button"
                className="rounded-lg bg-current/15 px-3 py-1.5 font-semibold hover:bg-current/25"
                onClick={() => {
                  remove(id)
                  action.run()
                }}
              >
                {action.label}
              </button>
            )}
            <IconButton
              label="Dismiss"
              onClick={() => remove(id)}
              className="grid size-8 place-items-center rounded-lg text-inherit hover:bg-current/15"
            >
              <X size={16} aria-hidden="true" />
            </IconButton>
          </div>
        ))}
      </div>
    </NoticeContext>
  )
}

export function useNotice(): Show {
  const show = use(NoticeContext)
  if (!show) throw new Error('This component is outside Notices.')
  return show
}
