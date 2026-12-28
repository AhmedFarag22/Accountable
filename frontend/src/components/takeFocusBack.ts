/** React Aria's own name for this event, which its documents leave out. */
const FOCUS_IS_BACK = 'react-aria-focus-scope-restore'

/**
 * The ref for a combo box's input. When a dialog closes, React Aria asks what had the focus to take it back.
 * Its own answer for a combo box does nothing.
 */
export function takeFocusBack(input: HTMLInputElement | null) {
  const takeFocus = () => input?.focus()
  input?.addEventListener(FOCUS_IS_BACK, takeFocus)
  return () => input?.removeEventListener(FOCUS_IS_BACK, takeFocus)
}
