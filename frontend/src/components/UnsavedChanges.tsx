import { createContext, type ReactNode, use, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useBlocker } from 'react-router'
import { Button } from './Button'
import { Question } from './Dialogs'

type Guard = {
  report: (id: string, changed: boolean) => void
  /** Runs `leave` straight away, or after asking if this form has unsaved changes. */
  ask: (id: string, leave: () => void) => void
}

const GuardContext = createContext<Guard | null>(null)

/**
 * Asks before unsaved changes are lost by closing a form, leaving the page or
 * closing the tab. One guard covers every form, as a page can have two open.
 */
export function UnsavedChangesGuard({ children }: { children: ReactNode }) {
  const changed = useRef(new Set<string>())
  const [leave, setLeave] = useState<{ go: () => void } | null>(null)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      changed.current.size > 0 && currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    const beforeClosing = (event: BeforeUnloadEvent) => {
      if (changed.current.size > 0) event.preventDefault()
    }
    window.addEventListener('beforeunload', beforeClosing)
    return () => window.removeEventListener('beforeunload', beforeClosing)
  }, [])

  const guard = useMemo<Guard>(
    () => ({
      report: (id, isChanged) => void (isChanged ? changed.current.add(id) : changed.current.delete(id)),
      ask: (id, go) => (changed.current.has(id) ? setLeave({ go }) : go()),
    }),
    [],
  )

  const stay = () => {
    setLeave(null)
    if (blocker.state === 'blocked') blocker.reset()
  }
  const discard = () => {
    leave?.go()
    setLeave(null)
    if (blocker.state === 'blocked') blocker.proceed()
  }

  return (
    <GuardContext value={guard}>
      {children}
      {(leave || blocker.state === 'blocked') && (
        <Question
          title="Leave without saving?"
          onClose={stay}
          actions={
            <>
              <Button look="secondary" onClick={stay}>
                Keep editing
              </Button>
              <Button look="danger" onClick={discard}>
                Discard changes
              </Button>
            </>
          }
        >
          What you typed hasn't been saved and will be lost.
        </Question>
      )}
    </GuardContext>
  )
}

/** Tells the guard whether this form has changes, and returns how to leave it safely. */
export function useUnsavedChanges(changed: boolean) {
  const guard = use(GuardContext)
  if (!guard) throw new Error('This form is outside UnsavedChangesGuard.')
  const id = useId()
  useEffect(() => {
    guard.report(id, changed)
    return () => guard.report(id, false)
  }, [guard, id, changed])
  return useCallback((leave: () => void) => guard.ask(id, leave), [guard, id])
}
