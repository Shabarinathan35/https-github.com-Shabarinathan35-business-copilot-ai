import io
import json

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.ai.automapper import ensure_default_master_items, map_org_items
from app.ai.dynamic_extractor import (
    PRESETS,
    extract_requested_fields,
    parse_document_for_session,
    rag_answer,
)
from app.ai.non_rag_engine import (
    parse_document_non_rag,
    profile_and_suggest,
    query_duckdb,
    validate_with_pydantic,
)
from app.api.deps import Principal, current_principal
from app.core.database import get_db
from app.models import DocumentChunk, ExtractionSession, MasterItem, OrgItemMapping

router = APIRouter(prefix="/extractor", tags=["extractor"])
MAX_UPLOAD = 20 * 1024 * 1024


class ExtractFieldsReq(BaseModel):
    session_id: int
    fields: list[str] = Field(min_length=1, max_length=30)
    mode: str = "non_rag"  # non_rag | rag


class ExportReq(ExtractFieldsReq):
    format: str = "csv"  # csv | xlsx


class AskDocReq(BaseModel):
    session_id: int
    question: str = Field(min_length=1, max_length=1000)
    mode: str = "non_rag"  # non_rag (DuckDB exact) | rag (classic chunk retrieval)


class SendToAutomapReq(BaseModel):
    session_id: int
    business_category: str = "Pharmacy"
    business_type: str = "b2b"
    limit: int = 500


class SessionIdReq(BaseModel):
    session_id: int


def _get_session(db: Session, org_id: int, session_id: int) -> ExtractionSession:
    sess = db.scalar(
        select(ExtractionSession).where(
            ExtractionSession.id == session_id,
            ExtractionSession.organization_id == org_id,
        )
    )
    if not sess:
        raise HTTPException(404, "Extraction session not found")
    return sess


@router.post("/upload")
async def upload_for_extraction(
    file: UploadFile,
    engine: str = Query(default="non_rag"),  # non_rag | docling | baseline
    p: Principal = Depends(current_principal),
    db: Session = Depends(get_db),
):
    content = await file.read(MAX_UPLOAD + 1)
    if len(content) > MAX_UPLOAD:
        raise HTTPException(413, "File too large (20 MB max)")
    filename = file.filename or "document.txt"

    try:
        if engine == "baseline":
            parsed = parse_document_for_session(content, filename)
            profile = profile_and_suggest(
                filename,
                parsed["detected_columns"],
                parsed["rows"],
                parsed["extraction_engine"],
            )
            parsed["profile"] = profile
        else:
            parsed = parse_document_non_rag(content, filename, prefer_docling=(engine == "docling"))
    except Exception as e:
        raise HTTPException(422, f"Could not parse file: {e}") from e

    sess = ExtractionSession(
        organization_id=p.org_id,
        filename=filename,
        file_type=parsed["file_type"],
        extraction_engine=parsed["extraction_engine"],
        detected_columns_json=json.dumps(parsed["detected_columns"]),
        suggested_fields_json=json.dumps(parsed["suggested_fields"]),
        rows_json=json.dumps(parsed["rows"]),
        raw_text=parsed["raw_text"],
        row_count=parsed["row_count"],
    )
    db.add(sess)
    db.flush()

    chunks = [
        DocumentChunk(
            session_id=sess.id,
            organization_id=p.org_id,
            chunk_index=i,
            chunk_text=txt,
        )
        for i, txt in enumerate(parsed["chunks"])
    ]
    if chunks:
        db.bulk_save_objects(chunks)
    db.commit()
    db.refresh(sess)

    return {
        "session_id": sess.id,
        "filename": sess.filename,
        "file_type": sess.file_type,
        "extraction_engine": sess.extraction_engine,
        "detected_columns": parsed["detected_columns"],
        "suggested_fields": parsed["suggested_fields"],
        "presets": PRESETS,
        "row_count": sess.row_count,
        "preview_rows": parsed["rows"][:8],
        "raw_text_preview": parsed["raw_text"][:2000],
        "profile": parsed["profile"],
    }


@router.post("/extract")
def extract_fields(
    body: ExtractFieldsReq,
    p: Principal = Depends(current_principal),
    db: Session = Depends(get_db),
):
    sess = _get_session(db, p.org_id, body.session_id)
    columns = json.loads(sess.detected_columns_json or "[]")
    rows = json.loads(sess.rows_json or "[]")
    res = extract_requested_fields(columns, rows, body.fields, sess.raw_text)

    schema_info = {}
    if body.mode != "rag":
        validated = validate_with_pydantic(res["fields"], res["rows"])
        res["rows"] = validated["rows"]
        schema_info = {
            "schema_valid_count": validated["schema_valid_count"],
            "schema_invalid_count": validated["schema_invalid_count"],
            "schema_accuracy_pct": validated["schema_accuracy_pct"],
            "validation_engine": "pydantic-dynamic-schema",
        }

    return {
        "session_id": sess.id,
        "filename": sess.filename,
        "extraction_engine": sess.extraction_engine,
        "detected_columns": columns,
        **schema_info,
        **res,
    }


@router.post("/export")
def export_extracted(
    body: ExportReq,
    p: Principal = Depends(current_principal),
    db: Session = Depends(get_db),
):
    sess = _get_session(db, p.org_id, body.session_id)
    columns = json.loads(sess.detected_columns_json or "[]")
    rows = json.loads(sess.rows_json or "[]")
    res = extract_requested_fields(columns, rows, body.fields, sess.raw_text)
    df = pd.DataFrame(res["rows"], columns=res["fields"])

    stem = (sess.filename.rsplit(".", 1)[0] or "extracted") + "_extracted"
    if body.format.lower() == "xlsx":
        buf = io.BytesIO()
        df.to_excel(buf, index=False)
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="{stem}.xlsx"'},
        )
    buf = io.StringIO()
    df.to_csv(buf, index=False)
    return StreamingResponse(
        io.BytesIO(buf.getvalue().encode("utf-8-sig")),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{stem}.csv"'},
    )


@router.post("/ask")
def ask_document(
    body: AskDocReq,
    p: Principal = Depends(current_principal),
    db: Session = Depends(get_db),
):
    sess = _get_session(db, p.org_id, body.session_id)
    if body.mode == "rag":
        chunk_texts = list(
            db.scalars(
                select(DocumentChunk.chunk_text)
                .where(DocumentChunk.session_id == sess.id)
                .order_by(DocumentChunk.chunk_index)
            )
        )
        out = rag_answer(chunk_texts, body.question)
        return {
            "session_id": sess.id,
            "filename": sess.filename,
            "question": body.question,
            "engine": "classic-rag-chunks",
            **out,
        }

    rows = json.loads(sess.rows_json or "[]")
    out = query_duckdb(rows, body.question)
    return {
        "session_id": sess.id,
        "filename": sess.filename,
        "question": body.question,
        "retrieved_chunks": [],
        **out,
    }


@router.post("/send-to-automap")
def send_extracted_to_automap(
    body: SendToAutomapReq,
    p: Principal = Depends(current_principal),
    db: Session = Depends(get_db),
):
    """Push extracted items from any uploaded document directly into AI Item Automapping."""
    ensure_default_master_items(db)
    sess = _get_session(db, p.org_id, body.session_id)
    columns = json.loads(sess.detected_columns_json or "[]")
    rows = json.loads(sess.rows_json or "[]")
    ext = extract_requested_fields(columns, rows, PRESETS["stock_sales"], sess.raw_text)

    bcat = body.business_category.strip() or "General"
    btype = body.business_type.strip().lower() or "b2b"
    masters = list(db.scalars(select(MasterItem).where(func.lower(MasterItem.business_category) == bcat.lower())))
    if not masters:
        masters = list(db.scalars(select(MasterItem)))

    existing = {
        x.source_sku: x
        for x in db.scalars(select(OrgItemMapping).where(OrgItemMapping.organization_id == p.org_id))
    }
    to_map: list[OrgItemMapping] = []
    added = updated = 0

    for idx, r in enumerate(ext["rows"][: max(1, min(body.limit, 1000))]):
        name = str(r.get("Name", "")).strip()
        if not name:
            continue
        pack = str(r.get("Pack Size", "")).strip()
        sku = f"DOC{sess.id}-{idx+1:04d}"
        if sku in existing:
            obj = existing[sku]
            obj.source_name = f"{name} {pack}".strip()
            obj.source_unit = pack or "unit"
            obj.business_category = bcat
            obj.business_type = btype
            if obj.mapping_status != "approved":
                obj.mapping_status = "unmapped"
                to_map.append(obj)
            updated += 1
        else:
            obj = OrgItemMapping(
                organization_id=p.org_id,
                business_category=bcat,
                business_type=btype,
                source_sku=sku,
                source_name=f"{name} {pack}".strip(),
                source_category=bcat,
                source_unit=pack or "unit",
                source_description=f"Extracted from {sess.filename}",
            )
            db.add(obj)
            existing[sku] = obj
            to_map.append(obj)
            added += 1

    db.commit()
    summary = map_org_items(db, to_map, masters) if to_map else {"auto_mapped": 0, "needs_review": 0, "unmapped": 0}
    return {
        "session_id": sess.id,
        "filename": sess.filename,
        "added": added,
        "updated": updated,
        "business_category": bcat,
        "mapping_summary": summary,
    }


@router.post("/sessions/list")
def list_sessions(
    p: Principal = Depends(current_principal),
    db: Session = Depends(get_db),
):
    sessions = list(
        db.scalars(
            select(ExtractionSession)
            .where(ExtractionSession.organization_id == p.org_id)
            .order_by(ExtractionSession.id.desc())
            .limit(30)
        )
    )
    return {
        "sessions": [
            {
                "session_id": s.id,
                "filename": s.filename,
                "file_type": s.file_type,
                "extraction_engine": s.extraction_engine,
                "detected_columns": json.loads(s.detected_columns_json or "[]"),
                "suggested_fields": json.loads(s.suggested_fields_json or "[]"),
                "row_count": s.row_count,
                "created_at": s.created_at.isoformat(),
            }
            for s in sessions
        ]
    }
