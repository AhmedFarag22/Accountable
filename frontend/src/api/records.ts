import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { request } from './client'
import type {
  Contact,
  ContactInput,
  Deal,
  DealInput,
  DeleteImpact,
  Organization,
  OrganizationInput,
} from './types'

export type Kind = 'organizations' | 'contacts' | 'deals'
type Records = { organizations: Organization; contacts: Contact; deals: Deal }
type Inputs = { organizations: OrganizationInput; contacts: ContactInput; deals: DealInput }

const listOptions = <K extends Kind>(kind: K) =>
  queryOptions({ queryKey: [kind], queryFn: () => request<Records[K][]>('GET', `/${kind}`) })

export const useOrganizations = () => useQuery(listOptions('organizations'))
export const useContacts = () => useQuery(listOptions('contacts'))
export const useDeals = () => useQuery(listOptions('deals'))

/** Saving waits until the affected data has loaded again, so what's behind the form is up to date. */
export function useReloadAll() {
  const client = useQueryClient()
  return () => client.invalidateQueries()
}

/** Adds a record, or saves changes to the one with this id. */
export function useSave<K extends Kind>(kind: K, id?: number) {
  return useMutation({
    mutationFn: (input: Inputs[K]) =>
      id === undefined
        ? request<Records[K]>('POST', `/${kind}`, input)
        : request<Records[K]>('PATCH', `/${kind}/${id}`, input),
    onSuccess: useReloadAll(),
  })
}

export const useDeleteImpact = (path: string) =>
  useQuery({
    queryKey: ['delete-impact', path],
    queryFn: () => request<DeleteImpact>('GET', `/${path}/delete-impact`),
    gcTime: 0,
  })

/** Loads everything again except what belongs to the deleted record, which may still be on screen for a moment. */
export function useDelete(path: string, onDeleted: () => void) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => request<void>('DELETE', `/${path}`),
    onSuccess: () => {
      onDeleted()
      return client.invalidateQueries({
        predicate: ({ queryKey: [name, ...rest] }) => name !== 'delete-impact' && !(name === 'timeline' && rest.join('/') === path),
      })
    },
  })
}
