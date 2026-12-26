"""Everything the dashboard shows, in one reply, so every figure describes the same moment."""

from datetime import date, timedelta

from fastapi import APIRouter

from backend import clock
from backend.crm import schemas
from backend.crm.activities import activities_query
from backend.crm.deals import deals_query
from backend.crm.stages import OPEN_STAGES, STAGES, is_open
from backend.db.database import Db
from backend.db.tables import activities

router = APIRouter(prefix="/api/dashboard")

FUNNEL_STAGES = STAGES[: STAGES.index("Won") + 1]
RECENT = 10
CLOSING_SOON_DAYS = 7


@router.get("", response_model=schemas.Dashboard)
def get_dashboard(db: Db):
    today = clock.today()
    with db.read() as connection:
        every_deal = connection.execute(deals_query()).mappings().all()
        return {
            "deal_count": len(every_deal),
            "open": _totals([deal for deal in every_deal if is_open(deal["stage"])]),
            "stages": [
                {"stage": stage, **_totals([deal for deal in every_deal if deal["stage"] == stage])}
                for stage in OPEN_STAGES
            ],
            "months": _won_each_month(every_deal, today),
            "funnel": _funnel(every_deal, today),
            "attention": _needing_attention(every_deal, today),
            "follow_ups": connection.execute(_follow_ups_query()).mappings().all(),
            "recent": connection.execute(activities_query().limit(RECENT)).mappings().all(),
        }


def _totals(rows) -> dict:
    return {
        "count": len(rows),
        "value_cents": sum(deal["value_cents"] for deal in rows),
        # Not rounded. The frontend does that once, when it's shown.
        "expected_cents": sum(deal["value_cents"] * deal["probability"] for deal in rows) / 100,
    }


def _won_each_month(rows, today: date) -> list[dict]:
    """The last 12 months, including this one and any with no wins."""
    this_month = today.year * 12 + today.month - 1
    months = {
        f"{number // 12}-{number % 12 + 1:02}": {"won_count": 0, "won_cents": 0}
        for number in range(this_month - 11, this_month + 1)
    }
    for deal in rows:
        month = months.get(f"{deal['close_date']:%Y-%m}")
        if deal["stage"] == "Won" and month is not None:
            month["won_count"] += 1
            month["won_cents"] += deal["value_cents"]
    return [{"month": month, **figures} for month, figures in months.items()]


def _a_year_before(day: date) -> date:
    try:
        return day.replace(year=day.year - 1)
    except ValueError:  # February 29
        return day.replace(year=day.year - 1, day=28)


def _funnel(rows, today: date) -> list[dict]:
    """The value that reached each stage, leaving out deals closed over a year ago."""
    since = _a_year_before(today)
    counted = [deal for deal in rows if is_open(deal["stage"]) or deal["close_date"] >= since]

    def reached(deal) -> int:
        return FUNNEL_STAGES.index(deal["lost_from_stage"] if deal["stage"] == "Lost" else deal["stage"])

    return [
        {"stage": stage, "value_cents": sum(deal["value_cents"] for deal in counted if reached(deal) >= place)}
        for place, stage in enumerate(FUNNEL_STAGES)
    ]


def _needing_attention(rows, today: date) -> list:
    """Open deals that are late or close within a week. By date, so late ones come first."""
    until = today + timedelta(days=CLOSING_SOON_DAYS)
    found = [deal for deal in rows if is_open(deal["stage"]) and deal["close_date"] <= until]
    return sorted(found, key=lambda deal: (deal["close_date"], deal["id"]))


def _follow_ups_query():
    """What's still to do, by date."""
    return (
        activities_query()
        .where(activities.c.follow_up_date.is_not(None), activities.c.done.is_(False))
        .order_by(None)
        .order_by(activities.c.follow_up_date, activities.c.id)
    )
