import { QueryClientProvider } from '@tanstack/react-query'
import { type ReactNode, useSyncExternalStore } from 'react'
import { RouterProvider } from 'react-router/dom'
import { errorMessage } from '../api/client'
import { PersonContext } from '../api/me'
import { Button } from '../components/Button'
import { Logo } from '../components/Logo'
import { FormError } from '../components/messages'
import type { Entrance } from './entrance'
import { SignInAgain } from './SignInAgain'
import { SignInScreen } from './SignInScreen'

/** Shows the app to whoever is signed in, and the sign-in screen to everyone else (R44). */
export function SignInGate({ entrance }: { entrance: Entrance }) {
  const state = useSyncExternalStore(entrance.subscribe, () => entrance.state)
  if (state.at === 'starting') return <Starting />
  if (state.at === 'failed') return <NotStarted error={state.error} onRetry={entrance.start} />
  if (state.at === 'signed-out') return <SignInScreen settings={state.settings} signIn={entrance.signIn} />

  const { person, client, router } = state.visit
  return (
    <PersonContext value={person}>
      <QueryClientProvider client={client}>
        {/* Another person's app is a new one, not this one with its contents changed. */}
        <RouterProvider key={person.email} router={router} />
        {state.asking && <SignInAgain settings={state.settings} person={person} signIn={entrance.signIn} />}
      </QueryClientProvider>
    </PersonContext>
  )
}

const Middle = ({ children }: { children: ReactNode }) => (
  <main className="grid min-h-screen place-items-center">{children}</main>
)

const Starting = () => (
  <Middle>
    <div role="status" className="animate-pulse">
      <span className="sr-only">Opening Accountable</span>
      <Logo />
    </div>
  </Middle>
)

const NotStarted = ({ error, onRetry }: { error: unknown; onRetry: () => void }) => (
  <Middle>
    <div className="flex w-[420px] flex-col items-center gap-5 rounded-panel bg-panel p-8 shadow-panel">
      <Logo />
      <h1>Accountable couldn't open</h1>
      <FormError>{errorMessage(error)}</FormError>
      <Button onClick={onRetry}>Try again</Button>
    </div>
  </Middle>
)
