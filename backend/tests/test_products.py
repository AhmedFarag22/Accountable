"""The price list (R55 to R58)."""

import time
from concurrent.futures import ThreadPoolExecutor

import pytest

from backend.products import routes

ACCENT_IN_ONE, ACCENT_APART = "Caf\u00e9 kit", "Cafe\u0301 kit"


@pytest.fixture
def send(empty):
    """Sends a request and gives back its status and reply. The API takes only JSON, so a blank body is {}."""

    def send(method: str, path: str, body: dict | None = None):
        response = empty.client.request(method, f"/api/{path}", json=body or {})
        return response.status_code, response.json()

    return send


def form(**changes) -> dict:
    return {"name": "Crew app license", "description": None, "unit_price_cents": 124_00} | changes


def taken(name: str) -> dict:
    return {"name": f"There's already a product called {name}. Use another name."}


def taken_by_archived(name: str) -> dict:
    return {"name": f"There's an archived product called {name}. Restore it, or use another name."}


def test_a_product_is_added_listed_read_and_edited(empty):
    added = empty.product(description="One person for one year.")
    assert added == {
        "id": added["id"],
        "created_at": "2026-12-25T10:00:00",
        "created_by_name": "Alex Rivera",
        "updated_by_name": None,
        "name": "Crew app license",
        "description": "One person for one year.",
        "unit_price_cents": 124_00,
        "archived": False,
    }
    assert empty.get("products") == [added]
    assert empty.get(f"products/{added['id']}") == added

    edited = empty.edit("products", added, name="Crew license", description=" ", unit_price_cents=49_50).json()
    changes = {"name": "Crew license", "description": None, "unit_price_cents": 49_50, "updated_by_name": "Alex Rivera"}
    assert edited == empty.get(f"products/{added['id']}") == added | changes


def test_the_list_includes_archived_products(empty, send):
    first, second = empty.product("First"), empty.product("Second")
    send("POST", f"products/{first['id']}/archive")
    assert [(row["id"], row["archived"]) for row in empty.get("products")] == [
        (first["id"], True),
        (second["id"], False),
    ]


@pytest.mark.parametrize(
    ("body", "field"),
    [
        ({"unit_price_cents": 1}, "name"),
        (form(name=None), "name"),
        (form(name="  "), "name"),
        ({"name": "Crew app license"}, "unit_price_cents"),
        (form(unit_price_cents=None), "unit_price_cents"),
    ],
)
def test_a_name_and_a_price_are_required(empty, send, body, field):
    status, reply = send("POST", "products", body)
    assert (status, reply["fields"]) == (422, {field: "This is required."})
    assert empty.get("products") == []


def test_the_longest_name_and_description(empty, send):
    longest = form(name="n" * 200, description="d" * 10_000)
    assert send("POST", "products", longest)[1].items() >= longest.items()
    status, reply = send("POST", "products", form(name="n" * 201, description="d" * 10_001))
    assert (status, reply["fields"]) == (
        422,
        {"name": "Use 200 characters or fewer.", "description": "Use 10,000 characters or fewer."},
    )


SAME_NAMES = [
    ("Crew app license", "Crew app license"),
    ("Crew app license", "CREW APP License"),
    ("Crew app license", "  crew app license "),
    ("Caf\u00e9 kit", "CAF\u00c9 KIT"),
    (ACCENT_IN_ONE, ACCENT_APART),
    (ACCENT_APART, ACCENT_IN_ONE.upper()),
]


@pytest.mark.parametrize(("name", "again"), SAME_NAMES)
def test_a_name_in_use_is_refused_on_adding_and_editing(empty, send, name, again):
    empty.product(name)
    other = empty.product("Other")
    before = empty.get("products")
    for method, path in (("POST", "products"), ("PATCH", f"products/{other['id']}")):
        status, reply = send(method, path, form(name=again))
        assert (status, reply) == (422, {"message": "Check the highlighted fields.", "fields": taken(name)}), method
    assert empty.get("products") == before


def test_an_archived_product_keeps_its_name_and_says_so(empty, send):
    archived, other = empty.product(), empty.product("Other")
    send("POST", f"products/{archived['id']}/archive")
    for method, path in (("POST", "products"), ("PATCH", f"products/{other['id']}")):
        status, reply = send(method, path, form(name="CREW app license"))
        assert (status, reply["fields"]) == (422, taken_by_archived("Crew app license")), method


def test_a_different_accent_is_a_different_name(empty):
    empty.product(ACCENT_IN_ONE)
    empty.product("Cafe kit")
    assert len(empty.get("products")) == 2


def test_a_product_can_keep_its_own_name_or_change_only_its_capitals(empty):
    product = empty.product()
    assert empty.edit("products", product, unit_price_cents=1).status_code == 200
    renamed = empty.edit("products", product, name="CREW APP LICENSE")
    assert (renamed.status_code, renamed.json()["name"]) == (200, "CREW APP LICENSE")


def test_renaming_an_archived_product_frees_its_name(empty, send):
    product = empty.product()
    send("POST", f"products/{product['id']}/archive")
    renamed = empty.edit("products", product, name="Crew app license, 2025").json()
    assert renamed["archived"] is True
    empty.product("Crew app license")


def test_two_people_adding_the_same_name_at_once_save_one_product(empty, jordan, monkeypatch):
    """The first save is slow, so a check made before the second one's turn would find the name free."""
    add_row = routes.add_row

    def add_slowly(*arguments):
        time.sleep(0.1)
        return add_row(*arguments)

    monkeypatch.setattr(routes, "add_row", add_slowly)
    with ThreadPoolExecutor() as pool:
        replies = list(pool.map(lambda browser: browser.post("/api/products", json=form()), (empty.client, jordan)))
    assert sorted(reply.status_code for reply in replies) == [201, 422]
    assert len(empty.get("products")) == 1


@pytest.mark.parametrize("cents", [0, 1, 49_50, 100_000_000_000_00])
def test_a_price_is_kept_exactly(empty, cents):
    product = empty.product(unit_price_cents=cents)
    assert empty.get(f"products/{product['id']}")["unit_price_cents"] == cents


@pytest.mark.parametrize("cents", [-1, 49.5, 1.0, "4950", "free", True, 100_000_000_000_01])
def test_any_other_price_is_refused(empty, send, cents):
    product = empty.product()
    problem = {"unit_price_cents": "Enter an amount of $0 or more, with up to two decimals."}
    for method, path in (("POST", "products"), ("PATCH", f"products/{product['id']}")):
        status, reply = send(method, path, form(unit_price_cents=cents))
        assert (status, reply["fields"]) == (422, problem), method
    assert empty.get("products") == [product]


def test_archiving_and_restoring_change_nothing_else(empty, send):
    product = empty.product(description="One person for one year.")
    changed = product | {"updated_by_name": "Alex Rivera"}
    for action, archived in (("archive", True), ("archive", True), ("restore", False), ("restore", False)):
        assert send("POST", f"products/{product['id']}/{action}") == (200, changed | {"archived": archived})
        assert empty.get("products") == [changed | {"archived": archived}]


def test_an_unknown_product_is_not_found(send):
    gone = (404, {"message": "This product no longer exists. It may have been deleted.", "fields": {}})
    assert send("GET", "products/99") == gone
    assert send("PATCH", "products/99", form()) == gone
    assert send("POST", "products/99/archive") == gone
    assert send("POST", "products/99/restore") == gone


def test_saving_checks_the_fields_then_the_product_then_the_name(empty, send):
    empty.product()
    assert send("PATCH", "products/99", form(unit_price_cents=-1))[0] == 422
    assert send("PATCH", "products/99", form())[0] == 404


@pytest.mark.parametrize("archived", [True, False])
def test_saving_a_form_cannot_archive_or_restore(empty, send, archived):
    product = empty.product()
    for method, path in (("POST", "products"), ("PATCH", f"products/{product['id']}")):
        status, reply = send(method, path, form(name="Other", archived=archived))
        assert (status, list(reply["fields"])) == (422, ["archived"]), method
    assert empty.get("products") == [product]


def test_an_edit_leaves_an_archived_product_archived(empty, send):
    product = empty.product()
    send("POST", f"products/{product['id']}/archive")
    assert empty.edit("products", product, unit_price_cents=1).json()["archived"] is True


def test_there_is_no_way_to_delete_a_product(empty, send):
    product = empty.product()
    assert send("DELETE", f"products/{product['id']}")[0] == 405
    assert empty.get("products") == [product]
