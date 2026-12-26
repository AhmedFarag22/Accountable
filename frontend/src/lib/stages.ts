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

/** The close date to use when none is sent, and the one to go back to if the deal is reopened. */
function closeDates(current: StageFields | null, stage: Stage, today: string) {
  const saved = current?.close_date ?? null
  const prior = current?.prior_close_date ?? null
  if (current?.stage === stage) return { usual: saved, prior }
  if (isOpen(stage)) return { usual: prior ?? saved, prior: null }
  return { usual: today, prior: current && isOpen(current.stage) ? current.close_date : prior }
}

/** The open stage a lost deal was last in. */
function lostFrom(current: StageFields | null, stage: Stage): Stage | null {
  if (stage !== 'Lost') return null
  if (!current) return 'New'
  if (current.stage === 'Lost') return current.lost_from_stage
  return isOpen(current.stage) ? current.stage : 'Negotiation'
}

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

  const { usual, prior } = closeDates(current, stage, today)
  const closeDate = sent.close_date || usual
  if (!closeDate) return { error: { close_date: 'This is required.' } }
  if (!isOpen(stage) && closeDate > today) return { error: { close_date: futureCloseMessage(stage) } }

  return {
    fields: {
      stage,
      probability,
      close_date: closeDate,
      prior_close_date: prior,
      lost_from_stage: lostFrom(current, stage),
    },
    timelineEntry: changed && current ? `Moved from ${current.stage} to ${stage}` : null,
    contactBecomesCustomer: changed && stage === 'Won',
  }
}

export const futureCloseMessage = (stage: Stage) => `A ${stage.toLowerCase()} deal can't close in the future.`
