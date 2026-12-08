import io

import pandas as pd
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Order, Product

ORDER_COLS = ["order_id", "store", "product_sku", "quantity", "amount", "status", "order_date"]
PRODUCT_COLS = ["sku", "name", "price", "stock", "reorder_level"]


class IngestError(ValueError):
    pass


def _read(content: bytes, filename: str) -> pd.DataFrame:
    try:
        if filename.lower().endswith((".xlsx", ".xls")):
            return pd.read_excel(io.BytesIO(content))
        return pd.read_csv(io.BytesIO(content))
    except Exception as e:
        raise IngestError(f"Could not read file: {e}") from e


def _check(df: pd.DataFrame, required: list[str], optional: list[str]):
    df.columns = [str(c).strip().lower() for c in df.columns]
    missing = [c for c in required if c not in df.columns]
    if missing:
        raise IngestError(f"Missing columns: {', '.join(missing)}")


def ingest_orders(db: Session, org_id: int, content: bytes, filename: str) -> dict:
    df = _read(content, filename)
    _check(df, ["order_id", "product_sku", "amount", "order_date"], [])
    df["order_date"] = pd.to_datetime(df["order_date"], errors="coerce").dt.date
    bad = df["order_date"].isna() | df["amount"].isna() | df["order_id"].isna()
    skipped = int(bad.sum())
    df = df[~bad]
    existing = set(db.scalars(select(Order.order_id).where(Order.organization_id == org_id)))
    added = 0
    for r in df.to_dict("records"):
        oid = str(r["order_id"])
        if oid in existing:
            skipped += 1
            continue
        existing.add(oid)
        db.add(Order(
            organization_id=org_id, order_id=oid,
            store=str(r.get("store", "main")), product_sku=str(r["product_sku"]),
            quantity=int(r.get("quantity", 1) or 1), amount=float(r["amount"]),
            status=str(r.get("status", "completed")).lower(), order_date=r["order_date"],
        ))
        added += 1
    db.commit()
    return {"added": added, "skipped": skipped}


def ingest_products(db: Session, org_id: int, content: bytes, filename: str) -> dict:
    df = _read(content, filename)
    _check(df, ["sku", "name"], [])
    existing = {p.sku: p for p in db.scalars(select(Product).where(Product.organization_id == org_id))}
    added = updated = 0
    for r in df.to_dict("records"):
        sku = str(r["sku"])
        vals = dict(name=str(r["name"]), price=float(r.get("price", 0) or 0),
                    stock=int(r.get("stock", 0) or 0), reorder_level=int(r.get("reorder_level", 0) or 0))
        if sku in existing:
            for k, v in vals.items():
                setattr(existing[sku], k, v)
            updated += 1
        else:
            p = Product(organization_id=org_id, sku=sku, **vals)
            db.add(p)
            existing[sku] = p
            added += 1
    db.commit()
    return {"added": added, "updated": updated}
