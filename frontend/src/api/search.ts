import { skipToken, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { Stage } from '../lib/stages'
import { request } from './client'

type Match = { id: number; name: string }
/** Up to five to show, and how many there are in all. */
type Found<M extends Match> = { total: number; shown: M[] }

export type SearchResults = {
  organizations: Found<Match & { industry: string | null }>
  contacts: Found<Match & { organization_name: string | null }>
  deals: Found<Match & { organization_name: string | null; stage: Stage }>
  /** Active ones only (R50). */
  products: Found<Match & { unit_price_cents: number }>
}

/** The last results stay up while someone types on or deletes, unless they found nothing. */
const canStayUp = (last: SearchResults, foundFor: string, text: string) =>
  text !== '' &&
  (text.startsWith(foundFor) || foundFor.startsWith(text)) &&
  Object.values(last).some((found) => found.total > 0)

/**
 * Finds records by name. One request runs at a time, and the next is for the latest text, skipping any typed in
 * between. The team database answers only a few at once, and everyone shares them.
 */
export function useSearch(text: string) {
  const [asked, setAsked] = useState(text)
  const { data, error, isFetching, isPlaceholderData, refetch } = useQuery({
    queryKey: ['search', asked],
    queryFn: asked ? () => request<SearchResults>('GET', `/search?q=${encodeURIComponent(asked)}`) : skipToken,
    placeholderData: (last, lastQuery) =>
      last && lastQuery && canStayUp(last, lastQuery.queryKey[1], text) ? last : undefined,
  })
  if (asked !== text && !isFetching) setAsked(text)

  // Records may have changed since the same text was last searched, so that answer is only a last result too.
  const canShow = !isFetching || isPlaceholderData || (data && canStayUp(data, asked, text))
  return {
    results: canShow ? data : undefined,
    error: isFetching ? null : error,
    isWaiting: text !== '' && isFetching,
    tryAgain: refetch,
  }
}
