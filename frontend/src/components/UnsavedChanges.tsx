import {
  createContext,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useBlocker } from 'react-router'
import { Button } from './Button'
import { Question } from './Dialogs'

type Guard = {
  /** Adds a form, with how to tell whether it has unsaved changes. Returns how to remove it. */
  watch: (id: string, hasChanges: () => boolean) => () => void
  /** Runs `leave` straight away, or after asking if this form has unsaved changes. */
  ask: (id: string, leave: () => void) => void
  /** The same, if any open form has unsaved changes. */
  askAboutEvery: (leave: () => void) => void
  /** Leaves without asking, because what the changes were for has been deleted. */
  forget: () => void
}

const GuardContext = createContext<Guard | null>(null)

const anyChanges = (forms: Map<string, () => boolean>) => [...forms.values()].some((hasChanges) => hasChanges())

/** The browser says nothing while a date is half-typed, so this looks when it matters. */
const hasHalfTypedDate = (form: HTMLFormElement | null) =>
  [...(form?.querySelectorAll('input') ?? [])].some((input) => input.validity.badInput)

/**
 * Asks before unsaved changes are lost by closing a form, leaving the page or
 * closing the tab. One guard covers every form, as a page can have two open.
 */
export function UnsavedChangesGuard({ children }: { children: ReactNode }) {
  const forms = useRef(new Map<string, () => boolean>())
  const [leave, setLeave] = useState<{ go: () => void } | null>(null)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      anyChanges(forms.current) && currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    const beforeClosing = (event: BeforeUnloadEvent) => {
      if (anyChanges(forms.current)) event.preventDefault()
    }
    window.addEventListener('beforeunload', beforeClosing)
    return () => window.removeEventListener('beforeunload', beforeClosing)
  }, [])

  const guard = useMemo<Guard>(() => {
    const askIf = (hasChanges: boolean, go: () => void) => (hasChanges ? setLeave({ go }) : go())
    return {
      watch: (id, hasChanges) => {
        forms.current.set(id, hasChanges)
        return () => void forms.current.delete(id)
      },
      ask: (id, go) => askIf(!!forms.current.get(id)?.(), go),
      askAboutEvery: (go) => askIf(anyChanges(forms.current), go),
      forget: () => forms.current.clear(),
    }
  }, [])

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

function useGuard(): Guard {
  const guard = use(GuardContext)
  if (!guard) throw new Error('This component is outside UnsavedChangesGuard.')
  return guard
}

export const useForgetChanges = () => useGuard().forget

/** Returns how to leave everything on the page safely, as signing out does. */
export const useAskBeforeLeaving = () => useGuard().askAboutEvery

/** Tells the guard whether this form has changes, and returns how to leave it safely. */
export function useUnsavedChanges(changed: boolean, form: RefObject<HTMLFormElement | null>) {
  const guard = useGuard()
  const id = useId()
  useEffect(() => guard.watch(id, () => changed || hasHalfTypedDate(form.current)), [guard, id, changed, form])
  return useCallback((leave: () => void) => guard.ask(id, leave), [guard, id])
}
