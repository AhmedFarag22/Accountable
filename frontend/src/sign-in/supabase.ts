import { type AuthError, createClient, isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js'
import { ApiError } from '../api/client'
import { type Renewal, Session } from './session'

const UNREACHABLE = "Accountable couldn't reach the sign-in service. Check your internet connection and try again."
const NO_MATCH = "That email and password don't match. Check both and try again."
const TOO_MANY = 'Too many tries. Wait a minute, then try again.'
const REFUSED = "You couldn't be signed in. Ask the person who set up Accountable."

function problemWith(error: AuthError): string {
  if (isAuthRetryableFetchError(error)) return UNREACHABLE
  if (error.status === 429) return TOO_MANY
  return error.code === 'invalid_credentials' || error.code === 'validation_failed' ? NO_MATCH : REFUSED
}

/** The team's real sign-in. Supabase's library saves the session and renews it before it runs out. */
export class SupabaseSession extends Session {
  private readonly auth: SupabaseClient['auth']
  /** Supabase tells the other tabs that a session is over, but not that the person chose to sign out. */
  private readonly otherTabs = new BroadcastChannel('accountable-signed-out')
  private signingOut = false
  /** Undefined until Supabase has said who is signed in, then null for nobody. */
  private userId: string | null | undefined

  constructor(url: string, publishableKey: string) {
    super()
    // There are no sign-in links, so a session in the address didn't come from Accountable.
    this.auth = createClient(url, publishableKey, { auth: { detectSessionInUrl: false } }).auth
    this.otherTabs.onmessage = () => this.announce('signed-out')
    this.auth.onAuthStateChange((event, session) => {
      const before = this.userId
      this.userId = session?.user.id ?? null
      if (event === 'SIGNED_OUT') this.announce(this.signingOut ? 'signed-out' : 'ended')
      // Supabase repeats this each time the window is looked at, so only a new person counts.
      else if (before !== undefined && this.userId && this.userId !== before) this.announce('signed-in')
    })
  }

  async token() {
    const { data } = await this.auth.getSession()
    return data.session?.access_token ?? null
  }

  async renew(): Promise<Renewal> {
    const { error } = await this.auth.refreshSession()
    if (!error) return 'renewed'
    return isAuthRetryableFetchError(error) ? 'unreachable' : 'refused'
  }

  async signIn(email: string, password = '') {
    const { error } = await this.auth.signInWithPassword({ email, password })
    if (error) throw new ApiError(problemWith(error), error.status)
  }

  async signOut() {
    this.signingOut = true
    this.otherTabs.postMessage('signed-out')
    try {
      // Unless it's told "local", Supabase signs out the person's other devices too.
      await this.auth.signOut({ scope: 'local' })
    } finally {
      this.signingOut = false
    }
  }
}
