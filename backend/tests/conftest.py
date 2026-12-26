import pytest
from fastapi.testclient import TestClient

from backend import startup
from backend.main import create_app


@pytest.fixture(autouse=True)
def own_data_and_date(tmp_path, monkeypatch):
    """Every test gets its own data folder and the same date."""
    monkeypatch.setenv("ACCOUNTABLE_DATA_DIR", str(tmp_path / "data"))
    monkeypatch.setenv("ACCOUNTABLE_NOW", "2026-12-25T10:00:00")


@pytest.fixture
def client():
    with TestClient(create_app(), base_url="http://127.0.0.1:8000", raise_server_exceptions=False) as client:
        yield client


@pytest.fixture
def empty(client):
    """The API with no records. Returns helpers that add one and check it was saved."""
    startup.replace_records(client.app.state.database, with_sample_data=False)
    return Records(client)


class Records:
    def __init__(self, client: TestClient):
        self.client = client

    def add(self, kind: str, **values) -> dict:
        response = self.client.post(f"/api/{kind}", json=values)
        assert response.status_code == 201, response.text
        return response.json()

    def organization(self, name="Harbor Foods", **values) -> dict:
        return self.add("organizations", name=name, **values)

    def contact(self, organization: dict, name="Dana Reyes", **values) -> dict:
        return self.add("contacts", name=name, organization_id=organization["id"], **values)

    def deal(self, contact: dict, name="Kitchen refit", stage="New", value_cents=100_000, **values) -> dict:
        if stage not in ("Won", "Lost"):
            values.setdefault("close_date", "2027-01-31")
        links = {"organization_id": contact["organization_id"], "contact_id": contact["id"]}
        return self.add("deals", name=name, stage=stage, value_cents=value_cents, **links | values)

    def get(self, path: str):
        response = self.client.get(f"/api/{path}")
        assert response.status_code == 200, response.text
        return response.json()

    def edit(self, kind: str, record: dict, **changes):
        """Saves a record the way its form does: every field, with some changed."""
        fields = {
            "organizations": ["name", "website", "industry", "notes"],
            "contacts": ["name", "email", "phone", "job_title", "status", "organization_id"],
            "deals": ["name", "organization_id", "contact_id", "stage", "value_cents", "probability", "close_date"],
        }[kind]
        return self.client.patch(f"/api/{kind}/{record['id']}", json={key: record[key] for key in fields} | changes)
