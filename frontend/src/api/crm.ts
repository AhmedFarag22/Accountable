import { useRecords, useSaveRecord } from './records'
import type { Contact, ContactInput, Deal, DealInput, Organization, OrganizationInput } from './types'

type Records = { organizations: Organization; contacts: Contact; deals: Deal }
type Inputs = { organizations: OrganizationInput; contacts: ContactInput; deals: DealInput }

export const useOrganizations = () => useRecords<Organization>('organizations')
export const useContacts = () => useRecords<Contact>('contacts')
export const useDeals = () => useRecords<Deal>('deals')

export const useSave = <K extends keyof Records>(kind: K, id?: number) => useSaveRecord<Records[K], Inputs[K]>(kind, id)
