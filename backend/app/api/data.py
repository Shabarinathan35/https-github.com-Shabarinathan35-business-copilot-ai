from fastapi import APIRouter, Depends, HTTPException, UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import Principal, current_principal, require_role
from app.core.database import get_db
from app.models import Order, Product
from app.services import ingest

router = APIRouter(tags=["data"])
MAX_UPLOAD = 10 * 1024 * 1024


async def _read_upload(file: UploadFile) -> bytes:
    content = await file.read(MAX_UPLOAD + 1)
    if len(content) > MAX_UPLOAD:
        raise HTTPException(413, "File too large (10 MB max)")
    return content


@router.post("/upload/orders")
async def upload_orders(file: UploadFile, p: Principal = Depends(require_role("owner", "manager")),
                        db: Session = Depends(get_db)):
    content = await _read_upload(file)
    try:
        return ingest.ingest_orders(db, p.org_id, content, file.filename or "")
    except ingest.IngestError as e:
        raise HTTPException(422, str(e))


@router.post("/upload/products")
async def upload_products(file: UploadFile, p: Principal = Depends(require_role("owner", "manager")),
                          db: Session = Depends(get_db)):
    content = await _read_upload(file)
    try:
        return ingest.ingest_products(db, p.org_id, content, file.filename or "")
    except ingest.IngestError as e:
        raise HTTPException(422, str(e))


@router.post("/dashboard/sales")
@router.get("/dashboard/sales")
def sales_dashboard(p: Principal = Depends(current_principal), db: Session = Depends(get_db)):
    """Pure SQL, no AI cost."""
    base = (Order.organization_id == p.org_id, Order.status != "cancelled")
    total = db.scalar(select(func.coalesce(func.sum(Order.amount), 0)).where(*base))
    count = db.scalar(select(func.count()).select_from(Order).where(*base))
    by_store = db.execute(select(Order.store, func.sum(Order.amount)).where(*base)
                          .group_by(Order.store).order_by(func.sum(Order.amount).desc())).all()
    by_day = db.execute(select(Order.order_date, func.sum(Order.amount)).where(*base)
                        .group_by(Order.order_date).order_by(Order.order_date)).all()
    return {"total_revenue": total, "orders": count,
            "by_store": [{"store": s, "revenue": r} for s, r in by_store],
            "by_day": [{"date": d.isoformat(), "revenue": r} for d, r in by_day]}


@router.post("/dashboard/inventory")
@router.get("/dashboard/inventory")
def inventory_dashboard(p: Principal = Depends(current_principal), db: Session = Depends(get_db)):
    low = db.scalars(select(Product).where(Product.organization_id == p.org_id,
                                           Product.stock <= Product.reorder_level)).all()
    return {"reorder": [{"sku": x.sku, "name": x.name, "stock": x.stock,
                         "reorder_level": x.reorder_level} for x in low]}


@router.post("/dashboard/orders/pending")
@router.get("/dashboard/orders/pending")
def pending_orders(p: Principal = Depends(current_principal), db: Session = Depends(get_db)):
    rows = db.scalars(select(Order).where(Order.organization_id == p.org_id,
                                          Order.status.in_(["pending", "delayed"]))
                      .order_by(Order.order_date).limit(200)).all()
    return {"orders": [{"order_id": o.order_id, "store": o.store, "status": o.status,
                        "amount": o.amount, "order_date": o.order_date.isoformat()} for o in rows]}
