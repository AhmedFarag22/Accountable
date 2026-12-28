import { createContext, use } from 'react'
import { request } from './client'

export type Person = { name: string; email: string; initials: string }

/** Who is signed in, and the team's time zone, which is blank for the computer's own (R4). */
export const loadMe = () => request<Person & { time_zone: string }>('GET', '/me')

export const PersonContext = createContext<Person | null>(null)

/** The person who is signed in (R47). */
export function usePerson(): Person {
  const person = use(PersonContext)
  if (!person) throw new Error('This component is outside SignInGate.')
  return person
}
