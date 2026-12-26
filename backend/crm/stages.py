"""The stage rules (R21), as one function that doesn't touch the database.

Creating, editing and moving a deal all use apply_stage, and so does the sample
data. frontend/src/lib/stages.ts has the same rules, to show the result before
it's saved. Both are tested with backend/tests/stage_cases.json.
"""

from dataclasses import dataclass
from datetime import date

from backend.errors import field_error

USUAL_PROBABILITY = {"New": 10, "Qualified": 25, "Proposal": 50, "Negotiation": 75, "Won": 100, "Lost": 0}
STAGES = tuple(USUAL_PROBABILITY)
OPEN_STAGES = STAGES[:4]


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


@dataclass(frozen=True)
class StageFields:
    """The parts of a deal that depend on its stage."""

    stage: str
    probability: int
    close_date: date
    prior_close_date: date | None = None  # the open deal's date, while it's closed
    lost_from_stage: str | None = None


@dataclass(frozen=True)
class StageResult:
    fields: StageFields
    timeline_entry: str | None
    contact_becomes_customer: bool


def apply_stage(
    current: StageFields | None,
    stage: str,
    today: date,
    probability: int | None = None,
    close_date: date | None = None,
) -> StageResult:
    """The deal after it's saved at `stage`. `current` is None for a new deal.

    A probability or close date that was sent replaces the usual one.
    """
    changed = current is None or current.stage != stage

    if not is_open(stage):
        new_probability = USUAL_PROBABILITY[stage]
    elif probability is not None:
        new_probability = probability
    else:
        new_probability = USUAL_PROBABILITY[stage] if changed else current.probability

    prior = current.prior_close_date if current else None
    if not changed:
        default_date = current.close_date
    elif not is_open(stage):
        default_date = today
        if current and is_open(current.stage):
            prior = current.close_date
    else:
        default_date = (prior or current.close_date) if current else None
        prior = None
    new_date = close_date or default_date
    if new_date is None:
        raise field_error("close_date", "This is required.")
    if not is_open(stage) and new_date > today:
        raise field_error("close_date", f"A {stage.lower()} deal can't close in the future.")

    lost_from = None
    if stage == "Lost":
        if not changed:
            lost_from = current.lost_from_stage
        elif current is None:
            lost_from = "New"
        else:
            lost_from = current.stage if is_open(current.stage) else "Negotiation"

    return StageResult(
        fields=StageFields(stage, new_probability, new_date, prior, lost_from),
        timeline_entry=f"Moved from {current.stage} to {stage}" if changed and current else None,
        contact_becomes_customer=changed and stage == "Won",
    )
