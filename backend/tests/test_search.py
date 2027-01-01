"""The search in the top bar (R49, R50)."""

import pytest
from sqlalchemy import event
from sqlalchemy.dialects.postgresql import psycopg
from sqlalchemy.types import NullType


@pytest.fixture
def search(empty):
    def search(text: str) -> dict:
        response = empty.client.get("/api/search", params={"q": text})
        assert response.status_code == 200, response.text
        return response.json()

    return search


@pytest.fixture
def names(search):
    """The names of the organizations found."""
    return lambda text: [found["name"] for found in search(text)["organizations"]["shown"]]


@pytest.fixture
def add(empty):
    def add(*names: str) -> None:
        for name in names:
            empty.organization(name)

    return add


NOTHING = {kind: {"total": 0, "shown": []} for kind in ("organizations", "contacts", "deals", "products")}


def test_each_kind_comes_with_what_its_second_line_needs(empty, search):
    org = empty.organization("Harbor Foods", industry="Food")
    dana = empty.contact(org, "Dana Harbor", email="dana@example.com")
    deal = empty.deal(dana, "Harbor refit", stage="Proposal")
    product = empty.product("Harbor survey", unit_price_cents=49_50, description="Not shown.")
    empty.organization("Marlow Legal")
    assert search("harbor") == {
        "organizations": {"total": 1, "shown": [{"id": org["id"], "name": "Harbor Foods", "industry": "Food"}]},
        "contacts": {
            "total": 1,
            "shown": [{"id": dana["id"], "name": "Dana Harbor", "organization_name": "Harbor Foods"}],
        },
        "deals": {
            "total": 1,
            "shown": [
                {
                    "id": deal["id"],
                    "name": "Harbor refit",
                    "organization_name": "Harbor Foods",
                    "stage": "Proposal",
                }
            ],
        },
        "products": {
            "total": 1,
            "shown": [{"id": product["id"], "name": "Harbor survey", "unit_price_cents": 49_50}],
        },
    }


def test_only_names_are_searched(empty, search):
    org = empty.organization("Marlow Legal", industry="Harbor law", website="harbor.com", notes="harbor")
    dana = empty.contact(org, email="harbor@example.com", phone="harbor", job_title="Harbor master")
    empty.deal(dana, "Kitchen refit")
    empty.product(description="harbor")
    assert search("harbor") == NOTHING


def test_an_archived_product_is_not_found_until_it_is_restored(empty, search):
    product = empty.product()
    found = search("crew")["products"]
    assert found["total"] == 1
    empty.client.post(f"/api/products/{product['id']}/archive", json={})
    assert search("crew") == NOTHING
    empty.client.post(f"/api/products/{product['id']}/restore", json={})
    assert search("crew")["products"] == found


@pytest.mark.parametrize("text", ["harbor", "HARBOR", "bor fo", "  Harbor Foods "])
def test_part_of_a_name_in_any_case_with_spaces_trimmed(add, names, text):
    add("Harbor Foods", "Marlow Legal")
    assert names(text) == ["Harbor Foods"]


def test_accented_letters_match_in_any_case(add, names):
    add("ÉCLAIR Bakery", "Café Olé", "Straße Tours")
    assert names("é") == ["ÉCLAIR Bakery", "Café Olé"]
    assert names("CAFÉ") == ["Café Olé"]
    assert names("STRASSE") == ["Straße Tours"]


@pytest.mark.parametrize("text", ["CAF\u00c9", "CAFE\u0301"])
def test_an_accented_letter_matches_however_it_is_stored(add, names, text):
    """É can be one character, or an E and then an accent. Both look the same."""
    in_one, apart = "Caf\u00e9 Alba", "Cafe\u0301 Bruno"
    add("New Caf\u00e9", "Cafe Plain", apart, in_one)
    assert names(text) == [in_one, apart, "New Caf\u00e9"]
    assert names("cafe") == ["Cafe Plain"]


@pytest.mark.parametrize(("text", "found"), [("%", "100% Cotton"), ("_", "Under_score"), ("\\", "Back\\slash")])
def test_no_character_is_special(add, names, text, found):
    add("100% Cotton", "Under_score", "Back\\slash", "Harbor Foods")
    assert names(text) == [found]


@pytest.mark.parametrize("text", ["", "   "])
def test_blank_text_finds_nothing(add, search, text):
    add("Harbor Foods")
    assert search(text) == NOTHING


def test_names_that_start_with_the_text_come_first_then_by_alphabet(add, names):
    add("New Market", "Mark Two", "Émile Mark", "market Hall", "Eden Mark")
    assert names("mark") == ["Mark Two", "market Hall", "Eden Mark", "Émile Mark", "New Market"]


def test_the_same_name_twice_keeps_one_order(empty, add, search):
    """Postgres moves a row when it's edited. SQLite doesn't, unless it's told to read backwards."""
    add(*["Twin Peaks"] * 7)
    in_order = search("twin")
    engine = empty.client.app.state.database.engine
    event.listen(engine, "begin", lambda sent: sent.exec_driver_sql("PRAGMA reverse_unordered_selects = ON"))
    assert search("twin") == in_order
    ids = [found["id"] for found in in_order["organizations"]["shown"]]
    assert ids == sorted(ids)


def test_five_are_shown_with_the_full_total(add, search):
    add(*(f"Large {number}" for number in range(7, 0, -1)))
    found = search("large")["organizations"]
    assert found["total"] == 7
    assert [shown["name"] for shown in found["shown"]] == [f"Large {number}" for number in range(1, 6)]


def test_records_left_with_no_organization_are_still_found(empty, search):
    org = empty.organization()
    empty.deal(empty.contact(org, "Dana Reyes"), "Dana's kitchen")
    empty.client.delete(f"/api/organizations/{org['id']}")
    found = search("dana")
    assert found["contacts"]["shown"][0]["organization_name"] is None
    assert found["deals"]["shown"][0]["organization_name"] is None


def test_text_longer_than_any_name_is_refused(empty):
    assert empty.client.get("/api/search", params={"q": "a" * 200}).status_code == 200
    response = empty.client.get("/api/search", params={"q": "a" * 201})
    assert response.status_code == 422
    assert set(response.json()) == {"message", "fields"}


def test_a_search_is_one_trip_to_the_database(empty, search):
    """Each one takes about 65 ms to reach the team's database."""
    trips = []
    event.listen(empty.client.app.state.database.engine, "before_cursor_execute", lambda *sent: trips.append(sent[2]))
    search("harbor")
    assert len(trips) == 1


def test_postgres_is_told_the_type_of_every_column(empty, search):
    """SQLite doesn't need to know, so only this would show one left out. Postgres takes a bare NULL for text, and
    then refuses a price in the same column."""
    queries = []
    event.listen(empty.client.app.state.database.engine, "before_execute", lambda *sent: queries.append(sent[1]))
    search("harbor")
    [query] = queries
    untyped = [column.name for each in query.selects for column in each.selected_columns if is_untyped(column)]
    assert untyped == []
    sql = str(query.compile(dialect=psycopg.dialect(), compile_kwargs={"literal_binds": True}))
    assert "'organizations' AS kind" in sql
    assert " NULL AS " not in sql
    assert sql.count("CAST(NULL AS BIGINT) AS unit_price_cents") == 3
    types = [[type(column.type)._type_affinity for column in each.selected_columns] for each in query.selects]
    assert all(columns == types[0] for columns in types)


def is_untyped(column) -> bool:
    return isinstance(column.type, NullType)
