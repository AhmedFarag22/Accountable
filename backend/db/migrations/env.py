"""Run by backend/db/migrate.py, which passes the connection in, or none to
write the SQL out."""

from alembic import context

from backend.db.tables import metadata

if context.is_offline_mode():
    context.configure(dialect_name="postgresql", target_metadata=metadata, literal_binds=True)
else:
    context.configure(
        connection=context.config.attributes["connection"],
        target_metadata=metadata,
        render_as_batch=True,
    )
context.run_migrations()
