import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { request } from './client'

/** Every record of one kind, which is named as in its address: "contacts". */
export const useRecords = <Row>(kind: string) =>
  useQuery({ queryKey: [kind], queryFn: () => request<Row[]>('GET', `/${kind}`) })

/** Saving waits until the affected data has loaded again, so what's behind the form is up to date. */
export function useReloadAll() {
  const client = useQueryClient()
  return () => client.invalidateQueries()
}

/** Adds a record, or saves changes to the one with this id. */
export function useSaveRecord<Row, Input>(kind: string, id?: number) {
  return useMutation({
    mutationFn: (input: Input) =>
      id === undefined ? request<Row>('POST', `/${kind}`, input) : request<Row>('PATCH', `/${kind}/${id}`, input),
    onSuccess: useReloadAll(),
  })
}

export const useDeleteImpact = <Impact>(path: string) =>
  useQuery({
    queryKey: ['delete-impact', path],
    queryFn: () => request<Impact>('GET', `/${path}/delete-impact`),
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
        predicate: ({ queryKey: [name, ...rest] }) =>
          name !== 'delete-impact' && !(name === 'timeline' && rest.join('/') === path),
      })
    },
  })
}
