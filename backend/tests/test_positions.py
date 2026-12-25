import pytest


@pytest.fixture
def board(empty):
    contact = empty.contact(empty.organization())
    return Board(empty, contact)


class Board:
    def __init__(self, records, contact):
        self.records, self.contact = records, contact

    def add(self, name, stage="New"):
        return self.records.deal(self.contact, name, stage)

    def column(self, stage):
        found = [deal for deal in self.records.get("deals") if deal["stage"] == stage]
        assert len({deal["position"] for deal in found}) == len(found)
        return [deal["name"] for deal in sorted(found, key=lambda deal: deal["position"])]


def test_new_deals_go_to_the_top(board):
    for name in "ABC":
        board.add(name)
    assert board.column("New") == ["C", "B", "A"]


def test_a_stage_change_in_the_form_goes_to_the_top_of_the_new_column(board):
    a, b, _ = board.add("A"), board.add("B"), board.add("C", "Proposal")
    board.records.edit("deals", a, stage="Proposal", probability=None)
    assert board.column("Proposal") == ["A", "C"]
    assert board.column("New") == ["B"]
    board.records.edit("deals", b, stage="Won", probability=None, close_date=None)
    assert board.column("Won") == ["B"]


def test_other_edits_keep_the_place(board):
    a, _ = board.add("A"), board.add("B")
    board.records.edit("deals", a, name="A2")
    assert board.column("New") == ["B", "A2"]


@pytest.fixture
def filled(board):
    """New: A, B, C from the top. Proposal: X, Y."""
    ids = {name: board.add(name)["id"] for name in "CBA"}
    ids |= {name: board.add(name, "Proposal")["id"] for name in "YX"}

    def move(name, stage, before=None):
        response = board.records.client.post(
            f"/api/deals/{ids[name]}/move", json={"stage": stage, "before_deal_id": ids.get(before)}
        )
        assert response.status_code == 200, response.text
        return response.json()

    board.move, board.ids = move, ids
    return board


@pytest.mark.parametrize(
    ("name", "stage", "before", "new", "proposal"),
    [
        ("B", "Proposal", "X", "AC", "BXY"),
        ("B", "Proposal", "Y", "AC", "XBY"),
        ("B", "Proposal", None, "AC", "XYB"),
        ("A", "New", "C", "BAC", "XY"),
        ("A", "New", None, "BCA", "XY"),
        ("C", "New", "A", "CAB", "XY"),
        ("B", "New", "C", "ABC", "XY"),
        # The card below has left the column since, so it goes to the end.
        ("B", "Proposal", "A", "AC", "XYB"),
    ],
)
def test_moves(filled, name, stage, before, new, proposal):
    filled.move(name, stage, before)
    assert filled.column("New") == list(new)
    assert filled.column("Proposal") == list(proposal)


def test_a_move_to_an_empty_column(filled):
    assert filled.move("B", "Negotiation")["probability"] == 75
    assert filled.column("Negotiation") == ["B"]


def test_a_move_applies_the_stage_rules(filled):
    before = filled.records.get(f"deals/{filled.ids['B']}")
    won = filled.move("B", "Won")
    assert (won["probability"], won["close_date"], won["prior_close_date"]) == (100, "2026-12-25", before["close_date"])
    assert filled.records.get(f"contacts/{filled.contact['id']}")["status"] == "Customer"
    assert filled.move("B", "New")["close_date"] == before["close_date"]
    timeline = [entry["description"] for entry in filled.records.get(f"deals/{filled.ids['B']}/timeline")]
    assert timeline == ["Moved from Won to New", "Moved from New to Won"]


def test_a_move_within_a_column_changes_only_its_place(filled):
    deal = filled.records.edit("deals", filled.records.get(f"deals/{filled.ids['B']}"), probability=33).json()
    moved = filled.move("B", "New", "A")
    assert moved | {"position": 0} == deal | {"position": 0}
    assert filled.records.get(f"deals/{deal['id']}/timeline") == []


def test_a_deal_with_blank_links_can_be_moved(filled):
    for path in (f"organizations/{filled.contact['organization_id']}", f"contacts/{filled.contact['id']}"):
        assert filled.records.client.delete(f"/api/{path}").status_code == 204
    moved = filled.move("B", "Won")
    assert (moved["stage"], moved["organization_id"], moved["contact_id"]) == ("Won", None, None)


def test_refused_moves(filled):
    post = filled.records.client.post
    assert post("/api/deals/999/move", json={"stage": "New"}).status_code == 404
    assert post(f"/api/deals/{filled.ids['A']}/move", json={"stage": "Closed"}).status_code == 422
