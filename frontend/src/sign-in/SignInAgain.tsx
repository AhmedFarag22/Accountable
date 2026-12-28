import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components'
import type { Person } from '../api/me'
import { SignInForm, type SignInProps } from './SignInForm'

/** Over the page and anything open on it, so what was typed is still there afterwards (R46). */
export function SignInAgain({ person, ...props }: SignInProps & { person: Person }) {
  return (
    <ModalOverlay isOpen className="fixed inset-0 z-50 grid place-items-center bg-wash">
      <Modal className="w-[440px] rounded-panel bg-panel p-6 shadow-panel">
        <Dialog className="outline-none">
          <Heading slot="title" className="text-lg font-semibold tracking-[-0.01em]">
            Sign in again
          </Heading>
          <p className="mt-2 mb-5">Your session has ended. Anything you typed is still here.</p>
          <SignInForm {...props} email={person.email} />
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
