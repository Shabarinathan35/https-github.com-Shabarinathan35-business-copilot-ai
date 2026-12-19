import io

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.automapper import ensure_default_master_items, map_org_items
from app.api.deps import Principal, current_principal, require_role
from app.core.database import get_db
from app.models import MasterItem, OrgItemMapping

router = APIRouter(prefix="/automap", tags=["automap"])
MAX_UPLOAD = 10 * 1024 * 1024


class MasterItemIn(BaseModel):
    master_code: str = Field(min_length=2, max_length=64)
    name: str = Field(min_length=1, max_length=200)
    category: str = Field(default="General", max_length=100)
    unit: str = Field(default="pcs", max_length=40)
    description: str = ""


class OrgItemIn(BaseModel):
    source_sku: str = Field(min_length=1, max_length=100)
    source_name: str = Field(min_length=1, max_length=200)
    source_category: str = Field(default="", max_length=100)
    source_unit: str = Field(default="pcs", max_length=40)
    source_description: str = ""


class LoadOrgItemsReq(BaseModel):
    business_type: str = Field(default="b2b", max_length=30)
    auto_run: bool = True
    items: list[OrgItemIn] = Field(min_length=1, max_length=500)


class RunAutoMapReq(BaseModel):
    force: bool = False


class UpdateMappingReq(BaseModel):
    master_item_id: int | None = None
    mapping_status: str | None = None  # approved | rejected | needs_review | unmapped
    promote_to_master: bool = False


def _serialize_master(m: MasterItem) -> dict:
    return {
        "id": m.id,
        "master_code": m.master_code,
        "name": m.name,
        "category": m.category,
        "unit": m.unit,
        "description": m.description,
    }


def _serialize_mapping(item: OrgItemMapping, masters_by_id: dict[int, MasterItem]) -> dict:
    m = masters_by_id.get(item.master_item_id) if item.master_item_id else None
    return {
        "id": item.id,
        "business_type": item.business_type,
        "source_sku": item.source_sku,
        "source_name": item.source_name,
        "source_category": item.source_category,
        "source_unit": item.source_unit,
        "source_description": item.source_description,
        "master_item": _serialize_master(m) if m else None,
        "confidence": item.confidence,
        "mapping_status": item.mapping_status,
        "match_reason": item.match_reason,
    }


class MasterListReq(BaseModel):
    q: str = ""
    limit: int = 100


class MappingsListReq(BaseModel):
    status: str = "all"
    q: str = ""
    limit: int = 50
    offset: int = 0


class MappingUpdatePostReq(UpdateMappingReq):
    item_id: int


@router.post("/master-items/list")
def list_master_items_post(
    body: MasterListReq | None = None,
    p: Principal = Depends(current_principal),
    db: Session = Depends(get_db),
):
    req = body or MasterListReq()
    return list_master_items(q=req.q, limit=req.limit, p=p, db=db)


@router.get("/master-items")
def list_master_items(
    q: str = "",
    limit: int = 100,
    p: Principal = Depends(current_principal),
    db: Session = Depends(get_db),
):
    ensure_default_master_items(db)
    from sqlalchemy import func
    total = db.scalar(select(func.count()).select_from(MasterItem)) or 0
    stmt = select(MasterItem)
    if q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(MasterItem.name.ilike(like) | MasterItem.master_code.ilike(like))
    items = list(db.scalars(stmt.order_by(MasterItem.id).limit(max(1, min(limit, 500)))))
    return {"total": total, "items": [_serialize_master(m) for m in items]}


@router.post("/master-items/create")
@router.post("/master-items")
def create_master_item(
    body: MasterItemIn,
    p: Principal = Depends(require_role("owner", "manager")),
    db: Session = Depends(get_db),
):
    exists = db.scalar(select(MasterItem).where(MasterItem.master_code == body.master_code.strip()))
    if exists:
        raise HTTPException(409, f"Master code '{body.master_code}' already exists")
    m = MasterItem(
        master_code=body.master_code.strip(),
        name=body.name.strip(),
        category=body.category.strip() or "General",
        unit=body.unit.strip() or "pcs",
        description=body.description.strip(),
    )
    db.add(m)
    db.commit()
    db.refresh(m)
    return _serialize_master(m)


@router.post("/org-items")
def load_org_items(
    body: LoadOrgItemsReq,
    p: Principal = Depends(require_role("owner", "manager")),
    db: Session = Depends(get_db),
):
    masters = ensure_default_master_items(db)
    existing = {
        x.source_sku: x
        for x in db.scalars(select(OrgItemMapping).where(OrgItemMapping.organization_id == p.org_id))
    }
    added = updated = 0
    to_map: list[OrgItemMapping] = []
    btype = body.business_type.strip().lower() or "b2b"

    for row in body.items:
        sku = row.source_sku.strip()
        if sku in existing:
            obj = existing[sku]
            obj.business_type = btype
            obj.source_name = row.source_name.strip()
            obj.source_category = row.source_category.strip()
            obj.source_unit = row.source_unit.strip() or "pcs"
            obj.source_description = row.source_description.strip()
            if obj.mapping_status != "approved":
                obj.mapping_status = "unmapped"
                to_map.append(obj)
            updated += 1
        else:
            obj = OrgItemMapping(
                organization_id=p.org_id,
                business_type=btype,
                source_sku=sku,
                source_name=row.source_name.strip(),
                source_category=row.source_category.strip(),
                source_unit=row.source_unit.strip() or "pcs",
                source_description=row.source_description.strip(),
            )
            db.add(obj)
            existing[sku] = obj
            to_map.append(obj)
            added += 1

    db.commit()
    summary = map_org_items(db, to_map, masters) if body.auto_run and to_map else {"auto_mapped": 0, "needs_review": 0, "unmapped": len(to_map)}
    return {"added": added, "updated": updated, "mapping_summary": summary}


@router.post("/org-items/upload")
async def upload_org_items(
    file: UploadFile,
    business_type: str = "b2b",
    auto_run: bool = True,
    p: Principal = Depends(require_role("owner", "manager")),
    db: Session = Depends(get_db),
):
    content = await file.read(MAX_UPLOAD + 1)
    if len(content) > MAX_UPLOAD:
        raise HTTPException(413, "File too large (10 MB max)")
    try:
        name = (file.filename or "").lower()
        df = pd.read_excel(io.BytesIO(content)) if name.endswith((".xlsx", ".xls")) else pd.read_csv(io.BytesIO(content))
    except Exception as e:
        raise HTTPException(422, f"Could not read file: {e}") from e

    df.columns = [str(c).strip().lower() for c in df.columns]
    sku_col = "source_sku" if "source_sku" in df.columns else ("sku" if "sku" in df.columns else None)
    name_col = "source_name" if "source_name" in df.columns else ("name" if "name" in df.columns else None)
    if not sku_col or not name_col:
        raise HTTPException(422, "Missing columns: need sku/source_sku and name/source_name")

    items = [
        OrgItemIn(
            source_sku=str(r[sku_col]),
            source_name=str(r[name_col]),
            source_category=str(r.get("source_category") or r.get("category") or ""),
            source_unit=str(r.get("source_unit") or r.get("unit") or "pcs"),
            source_description=str(r.get("source_description") or r.get("description") or ""),
        )
        for r in df.fillna("").to_dict("records")
        if str(r[sku_col]).strip() and str(r[name_col]).strip()
    ]
    if not items:
        raise HTTPException(422, "No valid rows found in file")
    return load_org_items(LoadOrgItemsReq(business_type=business_type, auto_run=auto_run, items=items), p, db)


@router.post("/run")
def run_automapping(
    body: RunAutoMapReq | None = None,
    p: Principal = Depends(require_role("owner", "manager")),
    db: Session = Depends(get_db),
):
    masters = ensure_default_master_items(db)
    force = body.force if body else False
    q = select(OrgItemMapping).where(OrgItemMapping.organization_id == p.org_id)
    if not force:
        q = q.where(OrgItemMapping.mapping_status.in_(["unmapped", "needs_review"]))
    else:
        q = q.where(OrgItemMapping.mapping_status != "approved")
    items = list(db.scalars(q))
    summary = map_org_items(db, items, masters)
    return {"processed": len(items), **summary}


@router.post("/mappings/list")
def list_mappings_post(
    body: MappingsListReq | None = None,
    p: Principal = Depends(current_principal),
    db: Session = Depends(get_db),
):
    req = body or MappingsListReq()
    return list_mappings(status=req.status, q=req.q, limit=req.limit, offset=req.offset, p=p, db=db)


@router.get("/mappings")
def list_mappings(
    status: str = "all",
    q: str = "",
    limit: int = 50,
    offset: int = 0,
    p: Principal = Depends(current_principal),
    db: Session = Depends(get_db),
):
    ensure_default_master_items(db)
    all_items = list(
        db.scalars(
            select(OrgItemMapping)
            .where(OrgItemMapping.organization_id == p.org_id)
            .order_by(OrgItemMapping.id.asc())
        )
    )
    counts = {
        "total": len(all_items),
        "auto_mapped": sum(1 for i in all_items if i.mapping_status == "auto_mapped"),
        "needs_review": sum(1 for i in all_items if i.mapping_status == "needs_review"),
        "approved": sum(1 for i in all_items if i.mapping_status == "approved"),
        "unmapped": sum(1 for i in all_items if i.mapping_status in ("unmapped", "rejected")),
        "avg_confidence": round(sum(i.confidence for i in all_items) / len(all_items), 3) if all_items else 0.0,
    }

    filtered = all_items
    if status != "all":
        if status == "unmapped":
            filtered = [i for i in filtered if i.mapping_status in ("unmapped", "rejected")]
        else:
            filtered = [i for i in filtered if i.mapping_status == status]
    if q.strip():
        needle = q.strip().lower()
        filtered = [
            i for i in filtered
            if needle in i.source_name.lower() or needle in i.source_sku.lower()
        ]

    page = filtered[offset : offset + max(1, min(limit, 200))]
    needed_master_ids = {i.master_item_id for i in page if i.master_item_id is not None}
    masters_by_id = (
        {m.id: m for m in db.scalars(select(MasterItem).where(MasterItem.id.in_(needed_master_ids)))}
        if needed_master_ids
        else {}
    )
    return {
        "summary": counts,
        "filtered_total": len(filtered),
        "mappings": [_serialize_mapping(i, masters_by_id) for i in page],
    }


@router.post("/mappings/update")
def update_mapping_post(
    body: MappingUpdatePostReq,
    p: Principal = Depends(require_role("owner", "manager")),
    db: Session = Depends(get_db),
):
    return update_mapping(item_id=body.item_id, body=body, p=p, db=db)


@router.patch("/mappings/{item_id}")
def update_mapping(
    item_id: int,
    body: UpdateMappingReq,
    p: Principal = Depends(require_role("owner", "manager")),
    db: Session = Depends(get_db),
):
    item = db.scalar(
        select(OrgItemMapping).where(OrgItemMapping.id == item_id, OrgItemMapping.organization_id == p.org_id)
    )
    if not item:
        raise HTTPException(404, "Mapping item not found")

    if body.promote_to_master:
        code = f"MST-ORG{p.org_id}-{item.source_sku[:20].upper()}"
        master = db.scalar(select(MasterItem).where(MasterItem.master_code == code))
        if not master:
            master = MasterItem(
                master_code=code,
                name=item.source_name,
                category=item.source_category or "General",
                unit=item.source_unit or "pcs",
                description=item.source_description or item.source_name,
            )
            db.add(master)
            db.flush()
        item.master_item_id = master.id
        item.confidence = 1.0
        item.mapping_status = "approved"
        item.match_reason = "Promoted to new Master Item"
    else:
        if body.master_item_id is not None:
            master = db.get(MasterItem, body.master_item_id)
            if not master:
                raise HTTPException(404, "Master item not found")
            item.master_item_id = master.id
            item.confidence = 1.0
            item.match_reason = "Manually mapped"
        if body.mapping_status is not None:
            if body.mapping_status not in ("approved", "rejected", "needs_review", "unmapped"):
                raise HTTPException(422, "Invalid mapping_status")
            item.mapping_status = body.mapping_status
            if body.mapping_status == "rejected":
                item.master_item_id = None
                item.confidence = 0.0

    db.commit()
    db.refresh(item)
    masters_by_id = {m.id: m for m in db.scalars(select(MasterItem))}
    return _serialize_mapping(item, masters_by_id)
