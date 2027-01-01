import { expect, test } from 'vitest'
import { contactImpact, dealImpact, organizationImpact } from './impact'

test('the delete question is worded for what is linked', () => {
  const none = { contacts: 0, deals: 0, activities: 0, follow_ups: 0, stage_entries: 0 }
  expect(organizationImpact({ ...none, deals: 1 })).toBe('Its 1 deal will be kept, with no organization.')
  expect(organizationImpact(none)).toBe('It has no contacts or deals.')
  expect(contactImpact({ ...none, activities: 4, follow_ups: 1, deals: 2 })).toBe(
    "Their 4 activities (1 follow-up still to do) will be deleted. The 2 deals they're the main contact for will be kept, with no contact.",
  )
  expect(contactImpact(none)).toBe('They have no activities of their own.')
  expect(dealImpact({ ...none, activities: 1, stage_entries: 2 })).toBe(
    'Its 2 stage entries and 1 activity will be deleted too.',
  )
  expect(dealImpact(none)).toBe('It has no activities.')
})
