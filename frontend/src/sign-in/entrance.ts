import type { QueryClient } from '@tanstack/react-query'
import type { ComponentProps } from 'react'
import type { RouterProvider } from 'react-router/dom'
import { ApiError, createQueryClient, openRequest } from '../api/client'
import { loadMe, type Person } from '../api/me'
import { setTimeZone } from '../lib/dates'
import { PracticeSession } from './practice'
import { type Change, type Session, setSession } from './session'
import { SupabaseSession } from './supabase'

export type SignInSettings =
  { practice: true; teammates: Person[] } | { practice: false; supabase_url: string; publishable_key: string }

type Router = ComponentProps<typeof RouterProvider>['router']

/** What one person has open and loaded. The next person gets a new one, so nothing is left over. */
type Visit = { person: Person; client: QueryClient; router: Router }

export type EntranceState =
  | { at: 'starting' }
  | { at: 'failed'; error: unknown }
  | { at: 'signed-out'; settings: SignInSettings }
  | { at: 'signed-in'; settings: SignInSettings; visit: Visit; asking: boolean }

const NOT_ACCEPTED = "Accountable couldn't accept that sign-in. Tell the person who set it up."

const createSession = (settings: SignInSettings) =>
  settings.practice ? new PracticeSession() : new SupabaseSession(settings.supabase_url, settings.publishable_key)

/** Decides who is let in: nobody yet, someone, or someone who has to sign in again (R44, R46). */
export class Entrance {
  state: EntranceState = { at: 'starting' }
  private readonly createRouter: () => Router
  private readonly listeners = new Set<() => void>()
  private way: { settings: SignInSettings; session: Session } | null = null
  private latest = 0

  constructor(createRouter: () => Router) {
    this.createRouter = createRouter
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  start = async () => {
    this.show({ at: 'starting' })
    try {
      this.way ??= await this.findWay()
      await this.enter()
    } catch (error) {
      this.failToStart(error)
    }
  }

  signIn = async (email: string, password?: string) => {
    await this.way?.session.signIn(email, password)
    try {
      await this.enter()
    } catch (error) {
      throw error instanceof ApiError && error.status === 401 ? new ApiError(NOT_ACCEPTED, 401) : error
    }
  }

  private async findWay() {
    const settings = await openRequest<SignInSettings>('GET', '/sign-in-settings')
    const session = createSession(settings)
    setSession(session)
    session.onChange((change) => this.hear(change, settings))
    return { settings, session }
  }

  private hear(change: Change, settings: SignInSettings) {
    if (change === 'signed-in') this.enter().catch((error) => this.failToStart(error))
    else if (change === 'ended' && this.state.at === 'signed-in') this.show({ ...this.state, asking: true })
    else this.leave(settings)
  }

  /** Lets in whoever the token belongs to. Only the latest answer counts, as the person can change meanwhile. */
  private async enter() {
    const turn = ++this.latest
    const { time_zone, ...person } = await loadMe()
    if (turn !== this.latest || !this.way) return
    const { state } = this
    if (state.at === 'signed-in' && state.visit.person.email === person.email) {
      if (state.asking) this.goOn(state)
      return
    }
    this.closeVisit()
    setTimeZone(time_zone)
    const visit = { person, client: createQueryClient(), router: this.createRouter() }
    this.show({ at: 'signed-in', settings: this.way.settings, visit, asking: false })
  }

  /** The same person is back, so what they typed is still there, and what failed to load is loaded again. */
  private goOn(state: EntranceState & { at: 'signed-in' }) {
    this.show({ ...state, asking: false })
    void state.visit.client.invalidateQueries()
  }

  private leave(settings: SignInSettings) {
    this.latest++
    this.closeVisit()
    this.show({ at: 'signed-out', settings })
  }

  /** Whoever is next starts on the dashboard, and the last person's records don't stay in memory (R48). */
  private closeVisit() {
    if (this.state.at !== 'signed-in') return
    const { router, client } = this.state.visit
    router.dispose()
    client.clear()
    window.history.replaceState(null, '', '/')
  }

  private failToStart(error: unknown) {
    if (this.state.at === 'starting') this.show({ at: 'failed', error })
  }

  private show(state: EntranceState) {
    this.state = state
    this.listeners.forEach((listener) => listener())
  }
}
