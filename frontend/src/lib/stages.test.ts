import { expect, test } from 'vitest'
import shared from '../../../backend/tests/stage_cases.json'
import { applyStage, type Stage, type StageFields, STAGES, USUAL_PROBABILITY } from './stages'

test('usual probabilities match the backend', () => {
  expect(USUAL_PROBABILITY).toEqual(shared.usual_probability)
  expect(Object.keys(shared.usual_probability)).toEqual([...STAGES])
})

test.each(shared.cases.map((item) => [item.name, item] as const))('%s', (_, item) => {
  const sent = { probability: item.probability, close_date: item.close_date }
  const result = applyStage(item.current as StageFields | null, item.stage as Stage, shared.today, sent)
  if (item.error) expect(result).toEqual({ error: item.error })
  else {
    expect(result).toEqual({
      fields: item.expected,
      timelineEntry: item.timeline_entry,
      contactBecomesCustomer: item.contact_becomes_customer,
    })
  }
})
