import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components'
import { IconButton } from './Button'

const OVERLAY = 'fixed inset-0 z-20 bg-midnight/25 transition-opacity data-entering:opacity-0 data-exiting:opacity-0'

/** A panel at the side, so the page behind stays in view. */
export function SidePanel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <ModalOverlay isOpen isDismissable onOpenChange={(open) => !open && onClose()} className={OVERLAY}>
      <Modal className="fixed inset-y-3 right-3 w-[460px] rounded-panel bg-white shadow-panel transition-transform duration-200 data-entering:translate-x-10">
        <Dialog className="flex h-full flex-col outline-none">
          <div className="flex items-center justify-between px-6 pt-5 pb-3">
            <Heading slot="title" className="text-xl font-semibold tracking-[-0.01em]">
              {title}
            </Heading>
            <IconButton label="Close" onClick={onClose}>
              <X size={20} aria-hidden="true" />
            </IconButton>
          </div>
          {children}
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}

/** A question that needs an answer before anything else happens. */
export function Question({
  title,
  onClose,
  children,
  actions,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  actions: ReactNode
}) {
  return (
    <ModalOverlay
      isOpen
      onOpenChange={(open) => !open && onClose()}
      className={`${OVERLAY} z-30 grid place-items-center`}
    >
      <Modal className="w-[440px] rounded-panel bg-white p-6 shadow-panel">
        <Dialog role="alertdialog" className="outline-none">
          <Heading slot="title" className="text-lg font-semibold tracking-[-0.01em] break-words">
            {title}
          </Heading>
          <div className="mt-2">{children}</div>
          <div className="mt-6 flex justify-end gap-3">{actions}</div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
