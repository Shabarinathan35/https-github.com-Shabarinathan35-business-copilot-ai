import json

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.invoice_extractor import DEFAULT_ORG_FIELDS, extract_invoice_payload, validate_line_item
from app.api.deps import Principal, current_principal, require_role
from app.core.database import get_db
from app.models import Invoice, InvoiceFieldProfile, InvoiceLineItem

router = APIRouter(prefix="/invoices", tags=["invoices"])
MAX_UPLOAD = 15 * 1024 * 1024


class FieldConfigReq(BaseModel):
    invoice_type: str = Field(default="purchase")  # sales | purchase
    fields: list[str] = Field(min_length=1, max_length=40)


class LineItemIn(BaseModel):
    item_name: str = Field(min_length=1, max_length=200)
    sku: str = ""
    quantity: float = 1.0
    mrp: float = 0.0
    unit_price: float = 0.0
    gst_percent: float = 0.0
    gst_amount: float | None = None
    line_total: float | None = None


class InvoiceUpdateReq(BaseModel):
    invoice_number: str | None = None
    invoice_date: str | None = None
    party_name: str | None = None
    gstin: str | None = None
    status: str | None = None  # extracted | verified
    custom_data: dict[str, str] | None = None
    items: list[LineItemIn] | None = None


def _get_org_fields(db: Session, org_id: int, invoice_type: str) -> list[str]:
    profile = db.scalar(
        select(InvoiceFieldProfile).where(
            InvoiceFieldProfile.organization_id == org_id,
            InvoiceFieldProfile.invoice_type == invoice_type,
        )
    )
    if not profile:
        return list(DEFAULT_ORG_FIELDS)
    try:
        parsed = json.loads(profile.fields_json)
        return [str(x) for x in parsed] if isinstance(parsed, list) and parsed else list(DEFAULT_ORG_FIELDS)
    except Exception:
        return list(DEFAULT_ORG_FIELDS)


def _serialize_invoice(inv: Invoice, items: list[InvoiceLineItem]) -> dict:
    try:
        custom_data = json.loads(inv.custom_data_json or "{}")
    except Exception:
        custom_data = {}
    return {
        "id": inv.id,
        "invoice_type": inv.invoice_type,
        "invoice_number": inv.invoice_number,
        "invoice_date": inv.invoice_date,
        "party_name": inv.party_name,
        "gstin": inv.gstin,
        "subtotal": inv.subtotal,
        "gst_total": inv.gst_total,
        "grand_total": inv.grand_total,
        "source_filename": inv.source_filename,
        "file_type": inv.file_type,
        "status": inv.status,
        "extraction_engine": inv.extraction_engine,
        "raw_text": inv.raw_text,
        "custom_data": custom_data,
        "validation_notes": inv.validation_notes,
        "created_at": inv.created_at.isoformat(),
        "items": [
            {
                "id": it.id,
                "item_name": it.item_name,
                "sku": it.sku,
                "quantity": it.quantity,
                "mrp": it.mrp,
                "unit_price": it.unit_price,
                "gst_percent": it.gst_percent,
                "gst_amount": it.gst_amount,
                "line_total": it.line_total,
                "mrp_ok": it.mrp_ok,
                "gst_ok": it.gst_ok,
            }
            for it in items
        ],
    }


class InvoiceTypeReq(BaseModel):
    invoice_type: str = "purchase"


class InvoiceListReq(BaseModel):
    invoice_type: str | None = None


class InvoiceUpdatePostReq(InvoiceUpdateReq):
    invoice_id: int


class InvoiceDeleteReq(BaseModel):
    invoice_id: int


@router.post("/config/get")
def get_invoice_config_post(
    body: InvoiceTypeReq | None = None,
    p: Principal = Depends(current_principal),
    db: Session = Depends(get_db),
):
    return get_invoice_config(invoice_type=(body.invoice_type if body else "purchase"), p=p, db=db)


@router.get("/config")
def get_invoice_config(
    invoice_type: str = "purchase",
    p: Principal = Depends(current_principal),
    db: Session = Depends(get_db),
):
    itype = "sales" if invoice_type.lower() == "sales" else "purchase"
    return {"invoice_type": itype, "fields": _get_org_fields(db, p.org_id, itype)}


@router.post("/config/save")
@router.put("/config")
def save_invoice_config(
    body: FieldConfigReq,
    p: Principal = Depends(require_role("owner", "manager")),
    db: Session = Depends(get_db),
):
    itype = "sales" if body.invoice_type.lower() == "sales" else "purchase"
    cleaned = [f.strip() for f in body.fields if f.strip()]
    if not cleaned:
        raise HTTPException(422, "At least one field is required")
    profile = db.scalar(
        select(InvoiceFieldProfile).where(
            InvoiceFieldProfile.organization_id == p.org_id,
            InvoiceFieldProfile.invoice_type == itype,
        )
    )
    if not profile:
        profile = InvoiceFieldProfile(organization_id=p.org_id, invoice_type=itype, fields_json=json.dumps(cleaned))
        db.add(profile)
    else:
        profile.fields_json = json.dumps(cleaned)
    db.commit()
    return {"invoice_type": itype, "fields": cleaned}


@router.post("/upload")
async def upload_invoice(
    file: UploadFile,
    invoice_type: str = "purchase",
    p: Principal = Depends(require_role("owner", "manager")),
    db: Session = Depends(get_db),
):
    content = await file.read(MAX_UPLOAD + 1)
    if len(content) > MAX_UPLOAD:
        raise HTTPException(413, "File too large (15 MB max)")
    itype = "sales" if invoice_type.lower() == "sales" else "purchase"
    required_fields = _get_org_fields(db, p.org_id, itype)

    try:
        extracted = extract_invoice_payload(content, file.filename or "invoice.csv", required_fields)
    except Exception as e:
        raise HTTPException(422, f"Could not parse invoice: {e}") from e

    hdr = extracted["header"]
    inv = Invoice(
        organization_id=p.org_id,
        invoice_type=itype,
        invoice_number=hdr.get("invoice_number", ""),
        invoice_date=hdr.get("invoice_date", ""),
        party_name=hdr.get("party_name", ""),
        gstin=hdr.get("gstin", ""),
        subtotal=extracted["subtotal"],
        gst_total=extracted["gst_total"],
        grand_total=extracted["grand_total"],
        source_filename=file.filename or "upload",
        file_type=extracted["file_type"],
        status="extracted",
        extraction_engine=extracted.get("extraction_engine", ""),
        raw_text=extracted.get("raw_text", ""),
        custom_data_json=json.dumps(extracted["custom_data"]),
        validation_notes=extracted["validation_notes"],
    )
    db.add(inv)
    db.flush()

    line_objs = []
    for it in extracted["items"]:
        obj = InvoiceLineItem(invoice_id=inv.id, organization_id=p.org_id, **it)
        db.add(obj)
        line_objs.append(obj)

    db.commit()
    db.refresh(inv)
    for obj in line_objs:
        db.refresh(obj)
    return _serialize_invoice(inv, line_objs)


@router.post("/list")
def list_invoices_post(
    body: InvoiceListReq | None = None,
    p: Principal = Depends(current_principal),
    db: Session = Depends(get_db),
):
    return list_invoices(invoice_type=(body.invoice_type if body else None), p=p, db=db)


@router.get("")
def list_invoices(
    invoice_type: str | None = None,
    p: Principal = Depends(current_principal),
    db: Session = Depends(get_db),
):
    q = select(Invoice).where(Invoice.organization_id == p.org_id).order_by(Invoice.id.desc())
    if invoice_type in ("sales", "purchase"):
        q = q.where(Invoice.invoice_type == invoice_type)
    invoices = list(db.scalars(q.limit(100)))
    if not invoices:
        return {"invoices": []}

    inv_ids = [i.id for i in invoices]
    all_items = list(db.scalars(select(InvoiceLineItem).where(InvoiceLineItem.invoice_id.in_(inv_ids))))
    by_inv: dict[int, list[InvoiceLineItem]] = {i.id: [] for i in invoices}
    for it in all_items:
        by_inv.setdefault(it.invoice_id, []).append(it)
    return {"invoices": [_serialize_invoice(i, by_inv.get(i.id, [])) for i in invoices]}


@router.post("/update")
def update_invoice_post(
    body: InvoiceUpdatePostReq,
    p: Principal = Depends(require_role("owner", "manager")),
    db: Session = Depends(get_db),
):
    return update_invoice(invoice_id=body.invoice_id, body=body, p=p, db=db)


@router.patch("/{invoice_id}")
def update_invoice(
    invoice_id: int,
    body: InvoiceUpdateReq,
    p: Principal = Depends(require_role("owner", "manager")),
    db: Session = Depends(get_db),
):
    inv = db.scalar(select(Invoice).where(Invoice.id == invoice_id, Invoice.organization_id == p.org_id))
    if not inv:
        raise HTTPException(404, "Invoice not found")

    if body.invoice_number is not None:
        inv.invoice_number = body.invoice_number.strip()
    if body.invoice_date is not None:
        inv.invoice_date = body.invoice_date.strip()
    if body.party_name is not None:
        inv.party_name = body.party_name.strip()
    if body.gstin is not None:
        inv.gstin = body.gstin.strip()
    if body.status is not None:
        if body.status not in ("extracted", "verified"):
            raise HTTPException(422, "Invalid status")
        inv.status = body.status
    if body.custom_data is not None:
        inv.custom_data_json = json.dumps(body.custom_data)

    if body.items is not None:
        existing_items = list(db.scalars(select(InvoiceLineItem).where(InvoiceLineItem.invoice_id == inv.id)))
        for old in existing_items:
            db.delete(old)
        db.flush()

        validated = [validate_line_item(it.model_dump()) for it in body.items]
        for v in validated:
            db.add(InvoiceLineItem(invoice_id=inv.id, organization_id=p.org_id, **v))
        inv.subtotal = round(sum(v["quantity"] * v["unit_price"] for v in validated), 2)
        inv.gst_total = round(sum(v["gst_amount"] for v in validated), 2)
        inv.grand_total = round(sum(v["line_total"] for v in validated), 2)

        mrp_flags = [v["item_name"] for v in validated if not v["mrp_ok"]]
        gst_flags = [v["item_name"] for v in validated if not v["gst_ok"]]
        notes = []
        if mrp_flags:
            notes.append(f"MRP Alert (unit price > MRP): {', '.join(mrp_flags)}")
        if gst_flags:
            notes.append(f"GST Alert (tax mismatch): {', '.join(gst_flags)}")
        inv.validation_notes = " | ".join(notes) if notes else "All MRP & GST checks passed"

    db.commit()
    db.refresh(inv)
    items = list(db.scalars(select(InvoiceLineItem).where(InvoiceLineItem.invoice_id == inv.id)))
    return _serialize_invoice(inv, items)


@router.post("/delete")
def delete_invoice_post(
    body: InvoiceDeleteReq,
    p: Principal = Depends(require_role("owner", "manager")),
    db: Session = Depends(get_db),
):
    return delete_invoice(invoice_id=body.invoice_id, p=p, db=db)


@router.delete("/{invoice_id}")
def delete_invoice(
    invoice_id: int,
    p: Principal = Depends(require_role("owner", "manager")),
    db: Session = Depends(get_db),
):
    inv = db.scalar(select(Invoice).where(Invoice.id == invoice_id, Invoice.organization_id == p.org_id))
    if not inv:
        raise HTTPException(404, "Invoice not found")
    db.delete(inv)
    db.commit()
    return {"deleted": invoice_id}
