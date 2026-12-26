import { useMutation, useQuery } from '@tanstack/react-query'
import { request } from './client'
import { useReloadAll } from './records'
import type { Activity, ActivityInput } from './types'

/** The contact or deal an activity belongs to. */
export type Parent = { kind: 'contacts' | 'deals'; id: number }

export const useTimeline = ({ kind, id }: Parent) =>
  useQuery({ queryKey: ['timeline', kind, id], queryFn: () => request<Activity[]>('GET', `/${kind}/${id}/timeline`) })

export const useLogActivity = ({ kind, id }: Parent) =>
  useMutation({
    mutationFn: (input: ActivityInput) =>
      request<Activity>('POST', '/activities', { ...input, [kind === 'contacts' ? 'contact_id' : 'deal_id']: id }),
    onSuccess: useReloadAll(),
  })

export const useUpdateActivity = (id: number) =>
  useMutation({
    mutationFn: (changes: Partial<ActivityInput & Pick<Activity, 'done'>>) =>
      request<Activity>('PATCH', `/activities/${id}`, changes),
    onSuccess: useReloadAll(),
  })

export const useMarkDone = () =>
  useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      request<Activity>('PATCH', `/activities/${id}`, { done }),
    onSuccess: useReloadAll(),
  })
