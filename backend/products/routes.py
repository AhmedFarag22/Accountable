"""The price list. Products are archived, never deleted (R58)."""

import unicodedata

from fastapi import APIRouter
from sqlalchemy import Connection, select, update

from backend import clock
from backend.auth.guard import CurrentPerson
from backend.db.database import Db, add_row
from backend.db.tables import products
from backend.errors import field_error, not_found
from backend.products import schemas

router = APIRouter(prefix="/api/products")


def _get(connection: Connection, product_id: int):
    row = connection.execute(select(products).where(products.c.id == product_id)).mappings().first()
    if row is None:
        raise not_found("product")
    return row


def _comparable(name: str) -> str:
    """The same for names that look alike, whatever their case and however their accents are stored."""
    return unicodedata.normalize("NFD", unicodedata.normalize("NFD", name).casefold())


def _check_name_is_free(connection: Connection, name: str, own_id: int | None = None) -> None:
    """Call it inside the save, which runs one at a time, so two people can't add the same name (R56).

    Compared here, not in the database, because SQLite ignores case only from A to Z.
    """
    wanted = _comparable(name)
    for other in connection.execute(select(products.c.id, products.c.name, products.c.archived)):
        if other.id == own_id or _comparable(other.name) != wanted:
            continue
        if other.archived:
            message = f"There's an archived product called {other.name}. Restore it, or use another name."
        else:
            message = f"There's already a product called {other.name}. Use another name."
        raise field_error("name", message)


def _set_archived(db: Db, product_id: int, archived: bool, saved_by: str):
    with db.write() as connection:
        saved = _get(connection, product_id)
        if saved["archived"] != archived:
            values = {"archived": archived, "updated_by": saved_by}
            connection.execute(update(products).where(products.c.id == product_id).values(values))
            saved = _get(connection, product_id)
    return saved


@router.get("", response_model=list[schemas.Product])
def list_products(db: Db):
    with db.read() as connection:
        return connection.execute(select(products).order_by(products.c.id)).mappings().all()


@router.post("", response_model=schemas.Product, status_code=201)
def create_product(body: schemas.ProductIn, db: Db, person: CurrentPerson):
    with db.write() as connection:
        _check_name_is_free(connection, body.name)
        values = body.model_dump() | {"created_at": clock.now(), "created_by": person.email}
        saved = _get(connection, add_row(connection, products, values))
    return saved


@router.get("/{product_id}", response_model=schemas.Product)
def get_product(product_id: int, db: Db):
    with db.read() as connection:
        return _get(connection, product_id)


@router.patch("/{product_id}", response_model=schemas.Product)
def update_product(product_id: int, body: schemas.ProductIn, db: Db, person: CurrentPerson):
    with db.write() as connection:
        _get(connection, product_id)
        _check_name_is_free(connection, body.name, own_id=product_id)
        values = body.model_dump() | {"updated_by": person.email}
        connection.execute(update(products).where(products.c.id == product_id).values(values))
        saved = _get(connection, product_id)
    return saved


@router.post("/{product_id}/archive", response_model=schemas.Product)
def archive_product(product_id: int, db: Db, person: CurrentPerson):
    return _set_archived(db, product_id, True, person.email)


@router.post("/{product_id}/restore", response_model=schemas.Product)
def restore_product(product_id: int, db: Db, person: CurrentPerson):
    return _set_archived(db, product_id, False, person.email)
