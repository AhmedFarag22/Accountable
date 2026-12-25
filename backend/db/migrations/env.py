"""Run by backend/db/migrate.py, which passes the connection in."""

from alembic import context

from backend.db.tables import metadata

context.configure(
    connection=context.config.attributes["connection"],
    target_metadata=metadata,
    render_as_batch=True,
)
context.run_migrations()
