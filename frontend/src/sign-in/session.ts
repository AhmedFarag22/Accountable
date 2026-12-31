/** A renewal that couldn't reach the service leaves the session as it was. Only a refused one ends it. */
export type Renewal = 'renewed' | 'refused' | 'unreachable'

/**
 * "ended" is a session that ran out or was refused, so the page behind stays.
 * "signed-out" is a person's own choice, in this tab or another.
 */
export type Change = 'signed-in' | 'signed-out' | 'ended'

/** What the app needs from any kind of sign-in. */
export abstract class Session {
  private readonly listeners = new Set<(change: Change) => void>()

  /** The saved token, or null when nobody is signed in. */
  abstract token(): Promise<string | null>
  abstract renew(): Promise<Renewal>
  /** Fails with a message that can be shown as it is. */
  abstract signIn(email: string, password?: string): Promise<void>
  /** Signs out every tab in this browser, but not the person's other devices (R48). */
  abstract signOut(): Promise<void>

  onChange(listener: (change: Change) => void): () => void {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  announce(change: Change) {
    this.listeners.forEach((listener) => listener(change))
  }
}

let current: Session | null = null

export const setSession = (session: Session) => void (current = session)

export function currentSession(): Session {
  if (!current) throw new Error('Nothing has asked how to sign in yet.')
  return current
}
