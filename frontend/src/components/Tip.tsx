import { type MouseEvent, type ReactNode, useState } from 'react'
import { createPortal } from 'react-dom'

/** The solid label shown when pointing at a chart. */
export const Tip = ({ children }: { children: ReactNode }) => (
  <div className="rounded-[9px] bg-solid px-[11px] py-[7px] text-[13px] whitespace-nowrap text-on-solid">
    {children}
  </div>
)

/** A label that follows the pointer: spread tipFor(text) on each part, and render tip once. */
export function useTip() {
  const [shown, setShown] = useState<{ text: string; x: number; y: number } | null>(null)
  const tipFor = (text: string) => ({
    onMouseMove: (event: MouseEvent) => setShown({ text, x: event.clientX, y: event.clientY }),
    onMouseLeave: () => setShown(null),
  })
  const tip =
    shown &&
    createPortal(
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-50"
        style={{ transform: `translate(min(${shown.x + 14}px, calc(100vw - 100% - 8px)), ${shown.y + 16}px)` }}
      >
        <Tip>{shown.text}</Tip>
      </div>,
      document.body,
    )
  return { tipFor, tip }
}
