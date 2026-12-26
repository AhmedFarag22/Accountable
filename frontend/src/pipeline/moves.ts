import { useMutation, useMutationState } from '@tanstack/react-query'
import { errorMessage, request } from '../api/client'
import { useReloadAll } from '../api/records'
import type { Deal } from '../api/types'
import { useNotice } from '../components/Notices'
import type { Move } from './board'

const MOVES = ['move-deal']

/** Saves moves one at a time, in the order they were made. */
export function useMoveDeal() {
  const notice = useNotice()
  const reloadAll = useReloadAll()
  return useMutation({
    mutationKey: MOVES,
    scope: { id: 'move-deal' },
    mutationFn: ({ move: { id, ...place } }: { move: Move; name: string }) =>
      request<Deal>('POST', `/deals/${id}/move`, place),
    onError: (error, { name }) => notice({ text: `${name} wasn't moved. ${errorMessage(error)}`, isError: true }),
    // The move counts as waiting until the saved deals have loaded, so the card never jumps back.
    onSettled: reloadAll,
  })
}

export const useWaitingMoves = () =>
  useMutationState({
    filters: { mutationKey: MOVES, status: 'pending' },
    select: (mutation) => (mutation.state.variables as { move: Move }).move,
  })
