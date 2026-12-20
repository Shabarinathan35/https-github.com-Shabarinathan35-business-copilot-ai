from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import settings


def _normalize_db_url(url: str) -> str:
    """Ensure PostgreSQL URLs use the installed psycopg (v3) driver."""
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


_db_url = _normalize_db_url(settings.database_url)
_connect_args = {"check_same_thread": False} if _db_url.startswith("sqlite") else {}
engine = create_engine(_db_url, connect_args=_connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def ensure_schema() -> None:
    """Create missing tables and safely add new columns on existing databases."""
    Base.metadata.create_all(engine)
    inspector = inspect(engine)
    migrations = [
        ("master_items", "business_category", "VARCHAR(80) DEFAULT 'General'"),
        ("org_item_mappings", "business_category", "VARCHAR(80) DEFAULT 'General'"),
        ("invoices", "extraction_engine", "VARCHAR(60) DEFAULT ''"),
        ("invoices", "raw_text", "TEXT DEFAULT ''"),
    ]
    with engine.begin() as conn:
        for table, col, ddl in migrations:
            if not inspector.has_table(table):
                continue
            existing_cols = {c["name"] for c in inspector.get_columns(table)}
            if col not in existing_cols:
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col} {ddl}"))
        # Backfill existing pharmacy master items into the Pharmacy business category
        if inspector.has_table("master_items"):
            conn.execute(
                text(
                    "UPDATE master_items SET business_category = 'Pharmacy' "
                    "WHERE (business_category IS NULL OR business_category = 'General') "
                    "AND master_code LIKE 'PHM-%'"
                )
            )
            conn.execute(
                text(
                    "UPDATE master_items SET business_category = 'Electronics' "
                    "WHERE (business_category IS NULL OR business_category = 'General') "
                    "AND master_code LIKE 'MST-%'"
                )
            )


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
