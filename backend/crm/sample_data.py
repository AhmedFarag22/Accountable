"""Realistic, invented records, dated around the day they're created."""

import calendar
from collections import defaultdict
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, insert

from backend.auth.people import SAMPLE
from backend.crm.stages import STAGES, StageFields, apply_stage
from backend.db.tables import activities, contacts, deals, organizations

# Name, industry, notes
ORGANIZATIONS = [
    ("Harbor Foods", "Food and drink", "Runs three kitchens. Orders go through the operations team."),
    ("Juniper Hotels", "Hospitality", "Eleven small hotels. Budgets are set in October."),
    ("Lakeside Dental", "Healthcare", "Two clinics, with a third opening next year."),
    ("Tidewater Freight", "Transport", "Four depots. Wants one supplier for all of them."),
    ("Fern & Finch", "Retail", "Home and garden shop with a growing online store."),
    ("Northgate Energy", "Energy", "Long buying process. Legal reviews every contract."),
    ("Ridgeline Tools", "Manufacturing", None),
    ("Marlow Legal", "Professional services", "Prefers email to calls."),
    ("Cobalt Supply", "Manufacturing", "Two warehouses. Buys in the first quarter."),
    ("Summit Gyms", "Leisure", "Franchise with 14 sites."),
    ("Orchard Schools", "Education", "Purchases need approval from the board."),
    ("Beacon Builders", "Construction", None),
    ("Prairie Couriers", "Transport", "Met at the spring logistics fair."),
    ("Alder Biotech", "Healthcare", "Moving to a new lab in the summer."),
    ("Copperfield Print", "Manufacturing", None),
    ("Willow Vets", "Healthcare", "Happy to give a reference."),
    ("Quarry Stone", "Construction", "Seasonal. Busiest from April to September."),
    ("Lantern Books", "Retail", None),
    ("Meadow Dairy", "Food and drink", "Family business, second generation."),
    ("Cedar Accounting", "Professional services", "Could refer us to their own clients."),
    ("Bluebird Travel", "Hospitality", None),
    ("Ironwood Furniture", "Manufacturing", "Asked us to call back after their stock count."),
    ("Pebble Learning", "Education", None),
    ("Gull Island Ferries", "Transport", "Timetable changes twice a year."),
    ("Sunny Solar", "Energy", "Started trading last year."),
]

PEOPLE = [
    "Dana Reyes", "Tomas Lind", "Amara Osei", "Marcus Bell", "Nina Kowalski", "Victor Salas", "Hugo Brandt",
    "Grace Okafor", "Priya Nair", "Ivy Chen", "Samuel Hart", "Lena Fischer", "Joel Whitaker", "Owen Castellano",
    "Ruth Delgado", "Anika Shah", "Peter Novak", "Clara Jensen", "Walter Price", "Mei Tanaka", "Isaac Romero",
    "Freya Lindqvist", "Noah Abrams", "Sofia Marino", "Derek Owusu", "Hannah Moss", "Luis Ortega", "Yara Haddad",
    "Colin Frost", "Beatriz Lopes", "Ethan Cole", "Zoe Papadakis", "Martin Keller", "Leila Farouk", "Oscar Dunn",
    "Tara Whelan", "Kenji Mori", "Paula Vance", "Ravi Menon", "Elsa Holm", "Aaron Pike", "Nadia Petrov",
    "Felix Grant", "Joanna Reed", "Omar Siddiqui", "Carmen Vega", "Theo Laurent", "Alice Byrne", "Daniel Mbeki",
    "Greta Olsen", "Simon Yates", "Rosa Iglesias", "Ben Carver", "Mina Park", "Patrick Doyle", "Esther Klein",
    "Jonas Weber", "Laila Aziz", "Craig Muir", "Vera Santos",
]  # fmt: skip

JOB_TITLES = [
    "Operations manager", "Finance director", "Owner", "Head of purchasing", "Office manager", "IT manager",
    "Managing director", "Project manager", "Marketing manager", "Facilities manager",
]  # fmt: skip

# Name, organization, stage, dollars, probability set by hand, days until it closes, stage it was added at
OPEN_DEALS = [
    ("Cold storage monitoring", "Harbor Foods", "New", 18_500, None, 49, "New"),
    ("Staff scheduling pilot", "Juniper Hotels", "New", 9_800, None, 35, "New"),
    ("Clinic intake forms", "Lakeside Dental", "New", 12_400, 15, 63, "New"),
    ("Route planning", "Tidewater Freight", "New", 31_000, None, 75, "New"),
    ("Spring catalog site", "Fern & Finch", "New", 14_200, None, 24, "New"),
    ("Meter data service", "Northgate Energy", "New", 42_000, None, 89, "New"),
    ("Parts ordering portal", "Ridgeline Tools", "New", 22_500, None, 42, "New"),
    ("Annual support plan", "Marlow Legal", "Qualified", 16_800, None, 14, "New"),
    ("Warehouse scanners", "Cobalt Supply", "Qualified", 38_400, None, -6, "New"),
    ("Member app refresh", "Summit Gyms", "Qualified", 27_500, 30, 28, "New"),
    ("Payroll move", "Orchard Schools", "Qualified", 33_600, None, 56, "Qualified"),
    ("Site safety training", "Beacon Builders", "Qualified", 11_900, None, 6, "New"),
    ("Fleet tracking", "Prairie Couriers", "Qualified", 29_000, None, 39, "New"),
    ("Kitchen refit, phase 2", "Harbor Foods", "Proposal", 46_500, None, -12, "Qualified"),
    ("Booking system", "Juniper Hotels", "Proposal", 52_000, 60, 20, "New"),
    ("Records archive", "Marlow Legal", "Proposal", 19_700, None, 4, "Qualified"),
    ("Solar survey", "Northgate Energy", "Proposal", 36_000, None, 33, "Qualified"),
    ("Lab equipment lease", "Alder Biotech", "Proposal", 58_500, 40, 46, "Qualified"),
    ("Regional rollout", "Tidewater Freight", "Negotiation", 74_000, None, -3, "Qualified"),
    ("Three-year contract", "Cobalt Supply", "Negotiation", 61_500, 80, 5, "Proposal"),
    ("Crew app licenses", "Beacon Builders", "Negotiation", 24_800, None, 12, "Proposal"),
    ("Data room setup", "Alder Biotech", "Negotiation", 33_200, None, -9, "Qualified"),
    ("Franchise package", "Summit Gyms", "Negotiation", 47_000, 70, 26, "Proposal"),
]

# Won in each of the last 12 months, oldest first
WON_VALUES = [
    (14_200, 9_600), (18_400, 12_500, 7_300), (22_100, 15_800), (19_500, 14_600, 11_200), (26_400, 17_900, 8_800),
    (31_200, 16_500, 12_900, 9_400), (24_300, 13_700), (28_800, 21_400, 10_600), (36_500, 18_200, 14_900, 12_300),
    (29_700, 24_100, 15_300), (41_200, 26_800, 27_500), (38_500, 27_400),
]  # fmt: skip
WON_NAMES = [
    "Website rebuild", "Support contract", "Stock system", "Staff training", "Online ordering", "Network upgrade",
    "Reporting setup",
]  # fmt: skip
CUSTOMERS = [
    "Copperfield Print", "Harbor Foods", "Willow Vets", "Beacon Builders", "Quarry Stone", "Juniper Hotels",
    "Marlow Legal", "Prairie Couriers", "Summit Gyms", "Lantern Books", "Cobalt Supply", "Orchard Schools",
    "Alder Biotech",
]  # fmt: skip

# Name, organization, dollars, stage it was lost from, one for each of the last 12 months and an extra one
LOST_DEALS = [
    ("Print portal", "Cedar Accounting", 13_200, "Qualified"),
    ("Timetable screens", "Gull Island Ferries", 21_900, "Proposal"),
    ("Library system", "Orchard Schools", 28_300, "Negotiation"),
    ("Delivery boxes", "Meadow Dairy", 7_800, "New"),
    ("Patient reminders", "Willow Vets", 9_400, "New"),
    ("Drainage survey", "Quarry Stone", 17_600, "Qualified"),
    ("Showroom lighting", "Ironwood Furniture", 15_100, "Proposal"),
    ("Class booking", "Summit Gyms", 12_700, "Qualified"),
    ("Packaging line", "Copperfield Print", 36_800, "Proposal"),
    ("Security review", "Marlow Legal", 23_500, "Negotiation"),
    ("Call center move", "Prairie Couriers", 41_000, "Proposal"),
    ("Loyalty cards", "Lantern Books", 8_900, "New"),
    ("Course videos", "Pebble Learning", 10_400, "New"),
]

# Type, what to do, organization, days until it's due, days since it was logged
FOLLOW_UPS = [
    ("call", "Call about the revised quote", "Harbor Foods", -7, 14),
    ("email", "Send the signed terms", "Alder Biotech", -4, 9),
    ("call", "Check who approves the budget", "Cobalt Supply", -2, 8),
    ("email", "Reply with rollout dates", "Tidewater Freight", 0, 5),
    ("call", "Confirm the site visit", "Beacon Builders", 3, 4),
    ("note", "Prepare the archive proposal", "Marlow Legal", 4, 6),
    ("call", "Talk through room types", "Juniper Hotels", 11, 3),
    ("email", "Share the member survey", "Summit Gyms", 17, 7),
]

LOGGED = [
    ("call", "Agreed the scope and the next steps"),
    ("email", "Sent the updated price list"),
    ("note", "Prefers to start at the beginning of a month"),
    ("call", "Left a message and will try again"),
    ("email", "Asked for two references"),
    ("note", "Budget is confirmed for this year"),
    ("call", "Talked through the training dates"),
    ("email", "Shared the case study they asked for"),
    ("note", "Comparing us with one other supplier"),
    ("call", "Went over the open questions on the contract"),
    ("email", "Confirmed the meeting and who will join"),
    ("note", "Wants a single invoice for all sites"),
]

ACTIVITY_COUNT = 200
CLOCK_TIMES = [
    time(9, 5),
    time(9, 40),
    time(10, 25),
    time(11, 30),
    time(13, 50),
    time(14, 15),
    time(15, 45),
    time(16, 20),
]


def _months_ago(today: date, months: int) -> tuple[int, int]:
    index = today.year * 12 + today.month - 1 - months
    return index // 12, index % 12 + 1


class _Builder:
    def __init__(self, now: datetime):
        self.now, self.today = now, now.date()
        self.organizations: list[dict] = []
        self.contacts: list[dict] = []
        self.deals: list[dict] = []
        self.activities: list[dict] = []
        self.contacts_of: dict[str, list[dict]] = defaultdict(list)
        self.turn: dict[str, int] = defaultdict(int)

    def moment(self, day: date) -> datetime:
        """A time in working hours on that day, and never later than now."""
        turn = len(self.activities)
        planned = datetime.combine(day, CLOCK_TIMES[turn % len(CLOCK_TIMES)])
        if planned <= self.now:
            return planned
        earlier = self.now - timedelta(minutes=20 + turn % 4 * 35)
        return max(earlier, datetime.combine(day, time.min))

    def days_ago(self, days: int) -> date:
        return self.today - timedelta(days=days)

    def add_people(self) -> None:
        for i, (name, industry, notes) in enumerate(ORGANIZATIONS):
            site = "".join(c for c in name.lower() if c.isalnum())
            self.organizations.append(
                {
                    "id": i + 1,
                    "created_at": self.moment(self.days_ago(560 - i)),
                    "name": name,
                    "industry": industry,
                    "website": f"https://{site}.example.com",
                    "notes": notes,
                }
            )
        for i, name in enumerate(PEOPLE):
            organization = self.organizations[i % len(self.organizations)]
            first, last = name.lower().split()
            contact = {
                "id": i + 1,
                "created_at": self.moment(self.days_ago(530 - i)),
                "name": name,
                "email": f"{first}.{last}@example.com",
                "phone": f"(555) 555-01{i:02}",
                "job_title": JOB_TITLES[(i * 3 + i // 25) % len(JOB_TITLES)],
                "status": "Qualified" if i % 5 in (1, 3) else "Lead",
                "organization_id": organization["id"],
            }
            self.contacts.append(contact)
            self.contacts_of[organization["name"]].append(contact)

    def next_contact(self, organization: str) -> dict:
        people = self.contacts_of[organization]
        self.turn[organization] += 1
        return people[(self.turn[organization] - 1) % len(people)]

    def add_activity(self, day: date, **values) -> None:
        moment = self.moment(day)
        blank = {
            "created_at": moment,
            "occurred_at": moment,
            "follow_up_date": None,
            "done": False,
            "contact_id": None,
            "deal_id": None,
            "from_stage": None,
            "to_stage": None,
        }
        self.activities.append(blank | values)

    def add_deal(self, name: str, organization: str, dollars: int, contact: dict, added_at: str,
                 moves: list[tuple[str, date]], added_on: date, close_date: date, probability: int | None = None) -> None:  # fmt: skip
        """Adds a deal and moves it through its stages with the app's own rules."""
        result = apply_stage(None, added_at, added_on, close_date=close_date)
        deal_id = len(self.deals) + 1
        for stage, day in moves:
            before = result.fields
            result = apply_stage(before, stage, day)
            self.add_activity(day, type="stage_change", deal_id=deal_id, description=result.timeline_entry,
                              from_stage=before.stage, to_stage=stage)  # fmt: skip
            if result.contact_becomes_customer:
                contact["status"] = "Customer"
        fields: StageFields = result.fields
        if probability is not None:
            fields = apply_stage(fields, fields.stage, self.today, probability=probability).fields
        self.deals.append(
            dict(id=deal_id, created_at=self.moment(added_on), name=name, organization_id=contact["organization_id"],
                 contact_id=contact["id"], value_cents=dollars * 100, position=0, **vars(fields))
        )  # fmt: skip

    def add_deals(self) -> None:
        for i, (name, organization, stage, dollars, probability, days, added_at) in enumerate(OPEN_DEALS):
            path = STAGES[STAGES.index(added_at) + 1 : STAGES.index(stage) + 1]
            moves = [(step, self.days_ago((len(path) - n) * 8 - 7 + i % 6)) for n, step in enumerate(path)]
            self.add_deal(name, organization, dollars, self.next_contact(organization), added_at, moves,
                          self.days_ago(38 + i), self.today + timedelta(days=days), probability)  # fmt: skip

        number = 0
        for index, values in enumerate(WON_VALUES):
            for i, dollars in enumerate(values):
                closed = self.closing_day(11 - index, 21 - i * 6)
                organization = CUSTOMERS[(number * 5) % len(CUSTOMERS)]
                moves = [("Won", closed)]
                if number % 3 == 0:
                    moves.insert(0, ("Negotiation", closed - timedelta(days=11)))
                self.add_deal(WON_NAMES[number % len(WON_NAMES)], organization, dollars,
                              self.contacts_of[organization][0], "Proposal" if len(moves) == 2 else "Negotiation",
                              moves, closed - timedelta(days=45), closed + timedelta(days=9))  # fmt: skip
                number += 1

        for index, (name, organization, dollars, lost_from) in enumerate(LOST_DEALS):
            closed = self.closing_day(max(11 - index, 0), 17 if index < 12 else 8)
            self.add_deal(name, organization, dollars, self.contacts_of[organization][-1], lost_from,
                          [("Lost", closed)], closed - timedelta(days=40), closed + timedelta(days=14))  # fmt: skip

        for stage in STAGES:
            column = [deal for deal in self.deals if deal["stage"] == stage]
            if stage in ("Won", "Lost"):
                column.sort(key=lambda deal: deal["close_date"], reverse=True)
            for position, deal in enumerate(column):
                deal["position"] = position

    def closing_day(self, months_ago: int, day: int) -> date:
        year, month = _months_ago(self.today, months_ago)
        day = min(day, calendar.monthrange(year, month)[1])
        return min(date(year, month, day), self.today)

    def add_activities(self) -> None:
        for kind, text, organization, due, logged in FOLLOW_UPS:
            self.add_activity(self.days_ago(logged), type=kind, description=text,
                              contact_id=self.contacts_of[organization][0]["id"],
                              follow_up_date=self.today + timedelta(days=due))  # fmt: skip

        # The rest are spread over the year, more often recently, on contacts and open deals in turn.
        open_deals = [deal for deal in self.deals if deal["stage"] in STAGES[:4]]
        remaining = ACTIVITY_COUNT - len(self.activities)
        for i in range(remaining):
            kind, text = LOGGED[i % len(LOGGED)]
            deal = open_deals[(i * 7) % len(open_deals)] if i % 3 == 0 else None
            days = i // 3 if deal is None else i // 3 % 30
            day = self.days_ago(days if deal else days * 6)
            follow_up = {"follow_up_date": min(day + timedelta(days=5), self.today), "done": True} if i % 6 == 4 else {}
            parent = {"deal_id": deal["id"]} if deal else {"contact_id": self.contacts[(i * 11) % 60]["id"]}
            self.add_activity(day, type=kind, description=text, **parent, **follow_up)


def build(now: datetime) -> dict[str, list[dict]]:
    builder = _Builder(now)
    builder.add_people()
    builder.add_deals()
    builder.add_activities()
    # Saved in the order things happened, so ids follow the dates.
    builder.activities.sort(key=lambda activity: activity["occurred_at"])
    rows = {
        "organizations": builder.organizations,
        "contacts": builder.contacts,
        "deals": builder.deals,
        "activities": builder.activities,
    }
    return {name: [row | {"created_by": SAMPLE} for row in records] for name, records in rows.items()}


def fill(connection: Connection, now: datetime) -> None:
    rows = build(now)
    for table in (organizations, contacts, deals, activities):
        connection.execute(insert(table), rows[table.name])
