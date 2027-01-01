import {
  createContext,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useEffect,
  useEffectEvent,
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
  /** Notes that a save has started. Returns how to note that it has ended. */
  startSave: () => () => void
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
  const [leave, setLeave] = useState<{ go: () => void; oneForm?: boolean } | null>(null)
  const [saves, setSaves] = useState(0)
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
    const askIf = (hasChanges: boolean, go: () => void, oneForm = false) =>
      hasChanges ? setLeave({ go, oneForm }) : go()
    return {
      watch: (id, hasChanges) => {
        forms.current.set(id, hasChanges)
        return () => void forms.current.delete(id)
      },
      ask: (id, go) => askIf(!!forms.current.get(id)?.(), go, true),
      askAboutEvery: (go) => askIf(anyChanges(forms.current), go),
      startSave: () => {
        setSaves((count) => count + 1)
        return () => setSaves((count) => count - 1)
      },
      forget: () => forms.current.clear(),
    }
  }, [])

  const stay = () => {
    setLeave(null)
    if (blocker.state === 'blocked') blocker.reset()
  }
  const go = () => {
    leave?.go()
    setLeave(null)
    if (blocker.state === 'blocked') blocker.proceed()
  }
  const isAsking = leave !== null || blocker.state === 'blocked'
  // A panel can't be closed during its own save, so any save running then is another form's.
  const isSaving = saves > 0 && !leave?.oneForm

  // A save that works while the question is open leaves nothing to ask about.
  const goIfSaved = useEffectEvent(() => {
    if (isAsking && saves === 0 && !anyChanges(forms.current)) go()
  })
  useEffect(() => goIfSaved(), [saves])

  return (
    <GuardContext value={guard}>
      {children}
      {isAsking && <LeaveQuestion isSaving={isSaving} onStay={stay} onLeave={go} />}
    </GuardContext>
  )
}

/** During a save it can't offer to discard the changes, because they've already been sent. */
function LeaveQuestion({ isSaving, onStay, onLeave }: { isSaving: boolean; onStay: () => void; onLeave: () => void }) {
  return (
    <Question
      title={isSaving ? 'Leave before the save finishes?' : 'Leave without saving?'}
      onClose={onStay}
      actions={
        <>
          <Button look="secondary" onClick={onStay}>
            Keep editing
          </Button>
          <Button look="danger" onClick={onLeave}>
            {isSaving ? 'Leave' : 'Discard changes'}
          </Button>
        </>
      }
    >
      {isSaving
        ? "Your changes are being saved, and leaving won't stop that. They'll be lost if the save fails, and anything else you've typed will be lost either way."
        : "What you typed hasn't been saved and will be lost."}
    </Question>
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
export function useUnsavedChanges(changed: boolean, form: RefObject<HTMLFormElement | null>, isSaving = false) {
  const guard = useGuard()
  const id = useId()
  useEffect(() => guard.watch(id, () => changed || hasHalfTypedDate(form.current)), [guard, id, changed, form])
  useEffect(() => (isSaving ? guard.startSave() : undefined), [guard, isSaving])
  return useCallback((leave: () => void) => guard.ask(id, leave), [guard, id])
}
