import type { Stage, StageFields } from '../lib/stages'

export const STATUSES = ['Lead', 'Qualified', 'Customer'] as const
export type Status = (typeof STATUSES)[number]

/** Who added it, and who last changed it, which is null until someone has (R51). */
export type WhoAdded = { created_by_name: string; updated_by_name: string | null }

export type Organization = WhoAdded & {
  id: number
  created_at: string
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  contact_count: number
  open_deal_count: number
  open_value_cents: number
  won_value_cents: number
}

export type Contact = WhoAdded & {
  id: number
  created_at: string
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  status: Status
  organization_id: number | null
  organization_name: string | null
}

export type Deal = StageFields &
  WhoAdded & {
    id: number
    created_at: string
    name: string
    organization_id: number | null
    organization_name: string | null
    contact_id: number | null
    contact_name: string | null
    position: number
    value_cents: number
    is_late: boolean
  }

export type Product = WhoAdded & {
  id: number
  created_at: string
  name: string
  description: string | null
  unit_price_cents: number
  archived: boolean
}

export type OrganizationInput = Pick<Organization, 'name' | 'website' | 'industry' | 'notes'>

export type ContactInput = Pick<Contact, 'name' | 'email' | 'phone' | 'job_title' | 'status' | 'organization_id'> & {
  new_organization_name: string | null
}

export type DealInput = {
  name: string
  organization_id: number | null
  new_organization_name: string | null
  contact_id: number | null
  new_contact_name: string | null
  stage: Stage
  value_cents: number
  probability: number
  close_date: string
}

/** Leaves out `archived`, so saving a form never archives or restores (R58). */
export type ProductInput = Pick<Product, 'name' | 'description' | 'unit_price_cents'>

export const ACTIVITY_TYPES = ['note', 'call', 'email'] as const
export type LoggedType = (typeof ACTIVITY_TYPES)[number]

export type Activity = WhoAdded & {
  id: number
  type: LoggedType | 'stage_change'
  description: string
  occurred_at: string
  follow_up_date: string | null
  done: boolean
  contact_id: number | null
  contact_name: string | null
  deal_id: number | null
  deal_name: string | null
  organization_name: string | null
}

export type Totals = { count: number; value_cents: number; expected_cents: number }

export type Dashboard = {
  /** Every deal, open or closed. */
  deal_count: number
  open: Totals
  stages: (Totals & { stage: Stage })[]
  /** The last 12, oldest first; `month` is such as 2026-12. */
  months: { month: string; won_count: number; won_cents: number }[]
  funnel: { stage: Stage; value_cents: number }[]
  attention: Deal[]
  follow_ups: Activity[]
  recent: Activity[]
}

export type ActivityInput = Pick<Activity, 'description' | 'follow_up_date'> & {
  type: LoggedType
  /** Null means now, filled in by the backend when it saves. */
  occurred_at: string | null
}

/** What a delete would remove or unlink. Which counts are present depends on the kind of record. */
export type DeleteImpact = {
  contacts: number
  deals: number
  activities: number
  follow_ups: number
  stage_entries: number
}
