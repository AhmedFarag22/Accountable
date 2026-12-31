import { openRequest } from '../api/client'
import { type Renewal, Session } from './session'

/** The backend gives this name too, as storage_key, for the end-to-end tests. */
const SAVED_AS = 'accountable-practice-token'

/** Signs in as a made-up teammate, with no password (R52). */
export class PracticeSession extends Session {
  constructor() {
    super()
    // The browser sends this only to the other tabs. A blank key means everything was cleared.
    window.addEventListener('storage', ({ key }) => {
      if (key === SAVED_AS || key === null) this.announce(localStorage.getItem(SAVED_AS) ? 'signed-in' : 'signed-out')
    })
  }

  async token() {
    return localStorage.getItem(SAVED_AS)
  }

  /** The refused token stays, because removing it would sign out the other tabs. */
  async renew(): Promise<Renewal> {
    return 'refused'
  }

  async signIn(email: string) {
    const { token } = await openRequest<{ token: string }>('POST', '/practice/sign-in', { email })
    localStorage.setItem(SAVED_AS, token)
  }

  async signOut() {
    localStorage.removeItem(SAVED_AS)
    this.announce('signed-out')
  }
}
