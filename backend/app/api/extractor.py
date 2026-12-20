import io
import json

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.dynamic_extractor import (
    PRESETS,
    extract_requested_fields,
    parse_document_for_session,
    rag_answer,
)
from app.api.deps import Principal, current_principal
from app.core.database import get_db
from app.models import DocumentChunk, ExtractionSession

router = APIRouter(prefix="/extractor", tags=["extractor"])
MAX_UPLOAD = 20 * 1024 * 1024


class ExtractFieldsReq(BaseModel):
    session_id: int
    fields: list[str] = Field(min_length=1, max_length=30)


class ExportReq(ExtractFieldsReq):
    format: str = "csv"  # csv | xlsx


class AskDocReq(BaseModel):
    session_id: int
    question: str = Field(min_length=1, max_length=1000)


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
    p: Principal = Depends(current_principal),
    db: Session = Depends(get_db),
):
    content = await file.read(MAX_UPLOAD + 1)
    if len(content) > MAX_UPLOAD:
        raise HTTPException(413, "File too large (20 MB max)")
    filename = file.filename or "document.txt"

    try:
        parsed = parse_document_for_session(content, filename)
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
    return {
        "session_id": sess.id,
        "filename": sess.filename,
        "extraction_engine": sess.extraction_engine,
        "detected_columns": columns,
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
def ask_document_rag(
    body: AskDocReq,
    p: Principal = Depends(current_principal),
    db: Session = Depends(get_db),
):
    sess = _get_session(db, p.org_id, body.session_id)
    chunk_texts = list(
        db.scalars(
            select(DocumentChunk.chunk_text)
            .where(DocumentChunk.session_id == sess.id)
            .order_by(DocumentChunk.chunk_index)
        )
    )
    out = rag_answer(chunk_texts, body.question)
    return {"session_id": sess.id, "filename": sess.filename, "question": body.question, **out}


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
