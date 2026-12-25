import json
from datetime import date
from pathlib import Path

import pytest

from backend.crm.stages import USUAL_PROBABILITY, StageFields, apply_stage
from backend.errors import AppError

SHARED = json.loads((Path(__file__).parent / "stage_cases.json").read_text(encoding="utf-8"))


def read_date(value):
    return date.fromisoformat(value) if value else None


def read_fields(values):
    if values is None:
        return None
    dates = {key: read_date(values[key]) for key in ("close_date", "prior_close_date")}
    return StageFields(**values | dates)


def test_usual_probabilities():
    assert USUAL_PROBABILITY == SHARED["usual_probability"]


@pytest.mark.parametrize("case", SHARED["cases"], ids=lambda case: case["name"])
def test_stage_case(case):
    def run():
        return apply_stage(
            read_fields(case["current"]),
            case["stage"],
            read_date(SHARED["today"]),
            probability=case.get("probability"),
            close_date=read_date(case.get("close_date")),
        )

    if "error" in case:
        with pytest.raises(AppError) as raised:
            run()
        assert raised.value.fields == case["error"]
        return
    result = run()
    assert result.fields == read_fields(case["expected"])
    assert result.timeline_entry == case["timeline_entry"]
    assert result.contact_becomes_customer == case["contact_becomes_customer"]
