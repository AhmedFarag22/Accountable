import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { request } from './client'
import { useReloadAll } from './records'

/** What can be typed. Null is blank, which is kept apart from 0. */
export type CompanySettingsInput = {
  name: string | null
  address: string | null
  email: string | null
  phone: string | null
  tax_label: string | null
  /** 8.875% is 8875. */
  tax_rate_thousandths: number | null
  payment_terms_days: number | null
  quote_prefix: string | null
  invoice_prefix: string | null
}

/** One set for the whole team (R55). Everything is null until someone fills them in. */
export type CompanySettings = CompanySettingsInput & {
  updated_at: string | null
  updated_by_name: string | null
  is_sample: boolean
}

const KEY = ['company-settings']
const PATH = '/company-settings'

/** Each visit to the page loads its own copy, so settings from an earlier visit never look current. */
export function useCompanySettings() {
  const [visit] = useState(() => crypto.randomUUID())
  return useQuery({
    queryKey: [...KEY, visit],
    queryFn: () => request<CompanySettings>('GET', PATH),
    gcTime: 0,
  })
}

export function useSaveCompanySettings() {
  const client = useQueryClient()
  const reloadAll = useReloadAll()
  return useMutation({
    mutationFn: (input: CompanySettingsInput) => request<CompanySettings>('PATCH', PATH, input),
    onSuccess: (saved) => {
      // Shown even if loading again fails.
      client.setQueriesData({ queryKey: KEY }, saved)
      return reloadAll()
    },
  })
}
