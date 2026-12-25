// The stage rules (R21), the same as backend/crm/stages.py. The backend decides
// what's saved; this shows the result first, in the form and on the board. Both
// are tested with backend/tests/stage_cases.json.

export const STAGES = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'] as const
export type Stage = (typeof STAGES)[number]
export const OPEN_STAGES: readonly Stage[] = STAGES.slice(0, 4)

export const USUAL_PROBABILITY: Record<Stage, number> = {
  New: 10,
  Qualified: 25,
  Proposal: 50,
  Negotiation: 75,
  Won: 100,
  Lost: 0,
}

export const isOpen = (stage: Stage) => OPEN_STAGES.includes(stage)

export type StageFields = {
  stage: Stage
  probability: number
  close_date: string
  prior_close_date: string | null
  lost_from_stage: Stage | null
}

export type StageResult =
  | { error: { close_date: string } }
  | { fields: StageFields; timelineEntry: string | null; contactBecomesCustomer: boolean }

/** The deal after it's saved at `stage`. `current` is null for a new deal. */
export function applyStage(
  current: StageFields | null,
  stage: Stage,
  today: string,
  sent: { probability?: number | null; close_date?: string | null } = {},
): StageResult {
  const changed = current?.stage !== stage
  let probability = USUAL_PROBABILITY[stage]
  if (isOpen(stage)) probability = sent.probability ?? (current && !changed ? current.probability : probability)

  let prior = current?.prior_close_date ?? null
  let defaultDate: string | null = current?.close_date ?? null
  if (changed && !isOpen(stage)) {
    defaultDate = today
    if (current && isOpen(current.stage)) prior = current.close_date
  } else if (changed) {
    defaultDate = prior ?? defaultDate
    prior = null
  }

  const closeDate = sent.close_date || defaultDate
  if (!closeDate) return { error: { close_date: 'This is required.' } }
  if (!isOpen(stage) && closeDate > today) return { error: { close_date: futureCloseMessage(stage) } }

  let lostFrom: Stage | null = null
  if (stage === 'Lost') {
    if (!current) lostFrom = 'New'
    else if (!changed) lostFrom = current.lost_from_stage
    else lostFrom = isOpen(current.stage) ? current.stage : 'Negotiation'
  }

  return {
    fields: { stage, probability, close_date: closeDate, prior_close_date: prior, lost_from_stage: lostFrom },
    timelineEntry: changed && current ? `Moved from ${current.stage} to ${stage}` : null,
    contactBecomesCustomer: changed && stage === 'Won',
  }
}

export const futureCloseMessage = (stage: Stage) => `A ${stage.toLowerCase()} deal can't close in the future.`
