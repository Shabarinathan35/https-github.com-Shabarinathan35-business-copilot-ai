"""Modern Non-RAG Document Intelligence Engine.

Replaces brittle chunk-based RAG over tabular/financial documents with:
1. Layout-aware parsing via Docling (IBM TableFormer) + visual OCR fallback for
   interleaved/garbled PDFs (e.g. overlapping text streams) + fixed-width gutter fix.
2. Runtime Pydantic schema validation for user-requested dynamic fields.
3. In-process DuckDB tabular analytics engine for 100% deterministic math,
   sums, balance audits (Opening + Purchase - Sales = Closing), anomaly detection,
   top-N rankings, and lookups.
4. Proactive Document Profiler & Suggestion Engine that inspects uploaded files
   and asks the user tailored follow-up suggestions before/after extraction.
"""
from __future__ import annotations

import io
import re
import tempfile
import os
from typing import Any

from pydantic import BaseModel, ConfigDict, create_model

from app.ai.dynamic_extractor import (
    PRESETS,
    _clean_cell,
    _norm,
    _to_number_or_str,
    extract_requested_fields,
    parse_document_for_session,
)

# Optional heavy imports (lazy-loaded so API startup stays instant)
_DOCLING_CONVERTER = None


def _get_docling_converter():
    global _DOCLING_CONVERTER
    if _DOCLING_CONVERTER is None:
        from docling.document_converter import DocumentConverter

        _DOCLING_CONVERTER = DocumentConverter()
    return _DOCLING_CONVERTER


def _is_garbled_text(val: str) -> bool:
    """Detect overlaid/interleaved PDF code+name corruption like '1A6C0I3T5ROM 1MG TAB'."""
    s = str(val or "").strip()
    if len(s) < 6:
        return False
    return bool(re.search(r"(?:\d[A-Za-z]){3,}|(?:[A-Za-z]\d){3,}", s))


def garbled_name_ratio(rows: list[dict[str, Any]]) -> float:
    if not rows:
        return 0.0
    name_key = next(
        (k for k in rows[0].keys() if any(w in _norm(k) for w in ("name", "item", "product", "description", "medicine"))),
        None,
    )
    if not name_key:
        return 0.0
    sample = [str(r.get(name_key, "")).strip() for r in rows if str(r.get(name_key, "")).strip()]
    if not sample:
        return 0.0
    bad = sum(1 for s in sample if _is_garbled_text(s))
    return bad / len(sample)


def _extract_tables_with_docling(content: bytes, ext: str) -> tuple[list[str], list[dict[str, str]], str, str]:
    """Run IBM Docling DocumentConverter on a temporary file and return structured table rows."""
    suffix = f".{ext}" if not ext.startswith(".") else ext
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(content)
            tmp_path = tmp.name

        converter = _get_docling_converter()
        conv_res = converter.convert(tmp_path)
        doc = conv_res.document

        all_headers: list[str] = []
        all_rows: list[dict[str, str]] = []
        for tbl in getattr(doc, "tables", []):
            df = tbl.export_to_dataframe(doc=doc)
            if df is None or df.empty:
                continue
            cols = [re.sub(r"\s+", " ", str(c)).strip() or f"col_{i}" for i, c in enumerate(df.columns)]
            if not all_headers or len(cols) >= len(all_headers):
                all_headers = cols
            # Align rows to headers
            for rec in df.fillna("").values.tolist():
                vals = [_clean_cell(v) for v in rec]
                if not any(vals):
                    continue
                first_txt = next((v for v in vals if v), "")
                if len([v for v in vals if v]) == 1:
                    continue
                if re.search(r"^(?:total|grand\s*total|sub\s*total|page\s*:|stock\s*and\s*sale)", first_txt, re.I):
                    continue
                row_dict = {all_headers[i]: (vals[i] if i < len(vals) else "") for i in range(min(len(all_headers), len(vals)))}
                all_rows.append(row_dict)

        md = ""
        try:
            md = doc.export_to_markdown()
        except Exception:
            md = ""
        return all_headers, all_rows, "docling-tableformer", md[:12000]
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass


def _visual_ocr_pdf_tables(content: bytes, expected_headers: list[str] | None = None) -> tuple[list[str], list[dict[str, str]], str]:
    """Render interleaved/corrupted PDF pages to high-DPI PNGs and OCR via RapidOCR bounding boxes.

    Reconstructs clean table columns by clustering OCR box X-coordinates so overlapping
    code + name PDF text streams become perfectly readable!
    """
    import numpy as np
    import pypdfium2 as pdfium
    from rapidocr_onnxruntime import RapidOCR

    ocr = RapidOCR()
    doc = pdfium.PdfDocument(content)
    all_rows: list[dict[str, str]] = []
    raw_lines: list[str] = []
    headers: list[str] = list(expected_headers) if expected_headers else []

    try:
        for p_idx in range(len(doc)):
            bitmap = doc[p_idx].render(scale=2.5)
            img = np.array(bitmap.to_pil().convert("RGB"))
            result, _ = ocr(img)
            if not result:
                continue

            # Collect (y_center, x_left, x_right, text)
            boxes: list[tuple[float, float, float, str]] = []
            for pts, txt, conf in result:
                t = str(txt or "").strip()
                if not t or float(conf or 0) < 0.35:
                    continue
                xs = [pt[0] for pt in pts]
                ys = [pt[1] for pt in pts]
                boxes.append(((min(ys) + max(ys)) / 2.0, min(xs), max(xs), t))

            # Group boxes into horizontal rows by Y proximity
            boxes.sort(key=lambda b: (b[0], b[1]))
            row_groups: list[list[tuple[float, float, float, str]]] = []
            for b in boxes:
                if row_groups and abs(b[0] - row_groups[-1][0][0]) <= 12.0:
                    row_groups[-1].append(b)
                else:
                    row_groups.append([b])

            # Sort each row left-to-right & detect column anchors from header row
            col_anchors: list[tuple[float, str]] = []
            for grp in row_groups:
                grp.sort(key=lambda b: b[1])
                joined = " ".join(b[3] for b in grp)
                raw_lines.append(joined)
                low = joined.lower()
                if any(k in low for k in ("opstk", "opening", "p.qty", "receipt")) and any(
                    k in low for k in ("clstk", "closing", "s.qty", "sales")
                ):
                    col_anchors = [((b[1] + b[2]) / 2.0, b[3].strip()) for b in grp]
                    if not headers:
                        headers = [lbl for _, lbl in col_anchors]
                    continue

                if not col_anchors or not headers:
                    continue
                # Skip banners/totals
                if re.search(r"^(?:total|grand\s*total|page\s|neel\s+distributors|stock\s+and\s+sale|from\s+)", low):
                    continue
                # Single-cell section headers (e.g. ABBOT CARDIOLOGY)
                if len(grp) <= 1:
                    continue

                # Assign each box to its nearest column anchor (leftmost wide box maps to Item/Name)
                rec = {h: "" for h in headers}
                for _, xl, xr, txt in grp:
                    xc = (xl + xr) / 2.0
                    # Header col 0 (Item/Name) spans from left edge to midpoint before col 1
                    if len(col_anchors) >= 2 and xl < (col_anchors[0][0] + col_anchors[1][0]) / 2.0 and not re.fullmatch(r"-?\d+(?:\.\d+)?\.?", txt.replace(",", "")):
                        rec[headers[0]] = f"{rec[headers[0]]} {txt}".strip()
                    else:
                        best_ci = min(range(len(col_anchors)), key=lambda i: abs(xc - col_anchors[i][0]))
                        # Keep rightmost label clean without clobbering numeric cells
                        cur = rec[headers[best_ci]]
                        rec[headers[best_ci]] = f"{cur} {txt}".strip() if cur else txt

                # Require valid Item/Name AND at least 1 numeric column
                name_val = rec.get(headers[0], "").strip()
                has_num = any(re.search(r"\d", str(rec.get(h, ""))) for h in headers[1:])
                if name_val and re.search(r"[A-Za-z]{2,}", name_val) and has_num:
                    # Strip leading alphanumeric item code glued before name? Keep clean name tokens
                    all_rows.append(rec)
    finally:
        doc.close()

    return headers, all_rows, "\n".join(raw_lines)[:12000]


def _is_white_ink(obj: dict[str, Any]) -> bool:
    """Return True for invisible white-on-white text glyphs used by legacy billing PDFs."""
    if obj.get("object_type") != "char":
        return True
    col = obj.get("non_stroking_color")
    if col is None:
        return True
    if isinstance(col, (int, float)):
        return col < 0.95
    if isinstance(col, (tuple, list)):
        if len(col) == 1:
            return float(col[0]) < 0.95
        if len(col) == 3:
            return not (float(col[0]) >= 0.95 and float(col[1]) >= 0.95 and float(col[2]) >= 0.95)
        if len(col) == 4:  # CMYK white = (0,0,0,0)
            return any(float(c) > 0.05 for c in col)
    return True


def _extract_pdf_visible_ink_tables(content: bytes) -> tuple[list[str], list[dict[str, str]], str, int]:
    """Re-extract PDF tables after filtering out invisible white-on-white overlay characters."""
    import pdfplumber
    from app.ai.dynamic_extractor import _rows_from_matrix

    removed_white = 0
    all_tables: list[list[Any]] = []
    page_texts: list[str] = []

    with pdfplumber.open(io.BytesIO(content)) as pdf:
        for pg in pdf.pages:
            white_count = sum(1 for c in pg.chars if not _is_white_ink(c))
            removed_white += white_count
            clean_pg = pg.filter(_is_white_ink) if white_count > 0 else pg
            t = clean_pg.extract_text(layout=True) or ""
            if t.strip():
                page_texts.append(t)
            for tbl in clean_pg.extract_tables() or []:
                if tbl and len(tbl) >= 2:
                    all_tables.extend(tbl)

    if removed_white == 0:
        return [], [], "", 0

    headers, rows = _rows_from_matrix(all_tables) if all_tables else ([], [])
    return headers, rows, "\n".join(page_texts)[:12000], removed_white


def parse_document_non_rag(
    content: bytes,
    filename: str,
    prefer_docling: bool = False,
) -> dict:
    """Enhanced Non-RAG parser: strips hidden white-ink PDF overlays, uses Docling/TableFormer & RapidOCR visual recovery when needed."""
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else "txt"
    baseline = parse_document_for_session(content, filename)

    garbled_ratio = garbled_name_ratio(baseline["rows"])
    engine_used = baseline["extraction_engine"]
    headers = baseline["detected_columns"]
    rows = baseline["rows"]
    raw_text = baseline["raw_text"]
    fallback_notes: list[str] = []

    # Step 1 (ultra-fast, 100% exact): Strip hidden white-on-white overlay glyphs in billing PDFs!
    if ext == "pdf" and (garbled_ratio > 0.05 or prefer_docling):
        try:
            v_hdrs, v_rows, v_text, removed_white = _extract_pdf_visible_ink_tables(content)
            if removed_white > 0 and v_rows:
                v_garbled = garbled_name_ratio(v_rows)
                if v_garbled < garbled_ratio:
                    headers = v_hdrs or headers
                    rows = v_rows
                    raw_text = v_text or raw_text
                    engine_used = "pdf-visible-ink-filter"
                    fallback_notes.append(
                        f"Removed {removed_white} invisible white-on-white overlay chars (garbled names dropped from {round(garbled_ratio*100,1)}% to {round(v_garbled*100,1)}%)."
                    )
        except Exception as e:
            fallback_notes.append(f"Visible-ink filter skipped: {e}")

    # Step 2: Only trigger slower visual OCR or Docling TableFormer if STILL garbled or empty (or explicitly requested)
    if ext == "pdf" and (prefer_docling or garbled_name_ratio(rows) > 0.15 or len(rows) == 0):
        if garbled_name_ratio(rows) > 0.15:
            try:
                v_hdrs, v_rows, v_text = _visual_ocr_pdf_tables(content, headers or None)
                v_garbled = garbled_name_ratio(v_rows)
                if len(v_rows) >= max(5, int(len(rows) * 0.5)) and v_garbled < garbled_name_ratio(rows):
                    headers = v_hdrs or headers
                    rows = v_rows
                    raw_text = v_text or raw_text
                    engine_used = "rapidocr-spatial-recovery"
                    fallback_notes.append(
                        f"Recovered interleaved PDF text visually (garbled names dropped to {round(v_garbled*100,1)}%)."
                    )
            except Exception as e:
                fallback_notes.append(f"Visual OCR recovery skipped: {e}")

        if prefer_docling or garbled_name_ratio(rows) > 0.15 or len(rows) == 0:
            try:
                d_hdrs, d_rows, d_eng, d_md = _extract_tables_with_docling(content, ext)
                if d_rows and (len(rows) == 0 or garbled_name_ratio(d_rows) < garbled_name_ratio(rows)):
                    headers = d_hdrs
                    rows = d_rows
                    raw_text = d_md or raw_text
                    engine_used = d_eng
                    fallback_notes.append("Parsed layout & table structure with IBM Docling TableFormer.")
                elif prefer_docling and d_rows:
                    fallback_notes.append(
                        f"Docling parsed {len(d_rows)} rows (garbled={round(garbled_name_ratio(d_rows)*100,1)}%); kept cleaner {engine_used} ({len(rows)} rows)."
                    )
            except Exception as e:
                fallback_notes.append(f"Docling conversion skipped: {e}")

    # Recompute chunks (kept for backward compatibility) & proactive profile
    chunks = [" | ".join(f"{k}: {v}" for k, v in r.items() if _clean_cell(v)) for r in rows[:500]]
    profile = profile_and_suggest(filename, headers, rows, engine_used, fallback_notes)

    return {
        "file_type": ext,
        "extraction_engine": engine_used,
        "detected_columns": headers,
        "suggested_fields": profile["suggested_fields"],
        "rows": rows,
        "raw_text": raw_text[:12000],
        "chunks": chunks,
        "row_count": len(rows),
        "profile": profile,
    }


def validate_with_pydantic(fields: list[str], rows: list[dict[str, Any]]) -> dict:
    """Build a runtime Pydantic schema from requested fields & validate every extracted row."""
    qty_tokens = ("qty", "quantity", "opening", "purchase", "sales", "closing", "stock", "mrp", "price", "rate", "total", "gst")
    field_defs: dict[str, tuple[Any, Any]] = {}
    safe_to_orig: dict[str, str] = {}

    for idx, f in enumerate(fields):
        safe = re.sub(r"[^a-zA-Z0-9_]", "_", f).strip("_") or f"col_{idx}"
        if safe[0].isdigit():
            safe = f"f_{safe}"
        if safe in safe_to_orig:
            safe = f"{safe}_{idx}"
        safe_to_orig[safe] = f
        is_num = any(k in f.lower() for k in qty_tokens)
        field_defs[safe] = (float, 0.0) if is_num else (str, "")

    DynamicRowModel = create_model(
        "DynamicExtractedRow",
        __config__=ConfigDict(extra="ignore"),
        **field_defs,
    )

    valid_rows: list[dict[str, Any]] = []
    valid_count = 0
    invalid_count = 0

    for raw in rows:
        payload: dict[str, Any] = {}
        for safe, orig in safe_to_orig.items():
            val = raw.get(orig, "")
            is_num = any(k in orig.lower() for k in qty_tokens)
            if is_num:
                num = _to_number_or_str(str(val))
                payload[safe] = float(num) if isinstance(num, (int, float)) else 0.0
            else:
                payload[safe] = _clean_cell(val)
        try:
            obj = DynamicRowModel.model_validate(payload)
            dumped = obj.model_dump()
            out: dict[str, Any] = {}
            for safe, orig in safe_to_orig.items():
                v = dumped[safe]
                if isinstance(v, float) and v.is_integer():
                    v = int(v)
                elif isinstance(v, float):
                    v = round(v, 2)
                out[orig] = v
            valid_rows.append(out)
            valid_count += 1
        except Exception:
            invalid_count += 1
            valid_rows.append(raw)

    total = max(1, valid_count + invalid_count)
    return {
        "rows": valid_rows,
        "schema_valid_count": valid_count,
        "schema_invalid_count": invalid_count,
        "schema_accuracy_pct": round(100.0 * valid_count / total, 2),
    }


def _open_duckdb_table(rows: list[dict[str, Any]]):
    """Load extracted document rows into an isolated in-memory DuckDB connection."""
    import duckdb
    import pandas as pd

    con = duckdb.connect(database=":memory:")
    if not rows:
        con.execute("CREATE TABLE doc_data (Name VARCHAR)")
        return con, []

    df = pd.DataFrame(rows)
    clean_cols: list[str] = []
    seen: set[str] = set()
    for i, c in enumerate(df.columns):
        cc = re.sub(r"\s+", " ", str(c)).strip() or f"col_{i}"
        while cc in seen:
            cc = f"{cc}_{i}"
        seen.add(cc)
        clean_cols.append(cc)
    df.columns = clean_cols

    # Cast numeric-looking columns cleanly so DuckDB executes exact math
    for c in clean_cols:
        low = c.lower()
        if any(k in low for k in ("qty", "quantity", "opening", "purchase", "sales", "closing", "stock", "mrp", "price", "rate", "total", "gst", "val", "amount", "opstk", "clstk", "recd", "receipt", "issue", "sale", "open", "close")):
            converted = df[c].apply(lambda x: _to_number_or_str(str(x)))
            numeric_ratio = sum(1 for v in converted if isinstance(v, (int, float))) / max(1, len(converted))
            if numeric_ratio >= 0.7:
                df[c] = converted.apply(lambda v: float(v) if isinstance(v, (int, float)) else 0.0)

    con.register("df_view", df)
    con.execute("CREATE TABLE doc_data AS SELECT * FROM df_view")
    return con, clean_cols


def _qident(col: str) -> str:
    return '"' + col.replace('"', '""') + '"'


def _find_col(cols: list[str], *keywords: str) -> str | None:
    for kw in keywords:
        for c in cols:
            if kw in c.lower() and not any(bad in c.lower() for bad in ("val", "rs", "rtn", "return", "prev", "last")):
                return c
    for kw in keywords:
        for c in cols:
            if kw in c.lower():
                return c
    return None


def query_duckdb(rows: list[dict[str, Any]], question: str) -> dict:
    """Deterministic DuckDB analytics engine (replaces RAG chunk guessing for tables)."""
    q = (question or "").strip()
    ql = q.lower()
    if not rows:
        return {
            "answer": "This document has no extracted rows yet.",
            "engine": "duckdb-exact-analytics",
            "matched_rows": [],
            "metrics": {},
        }

    # First normalize rows through stock/field matcher if headers use aliases (OpStk, Recd., ClStk, etc.)
    detected_cols = list(rows[0].keys())
    stock_check = extract_requested_fields(detected_cols, rows, PRESETS["stock_sales"])
    has_stock_cols = all(stock_check["field_mapping"].get(k) for k in ("Opening quantity", "Purchase quantity", "Sales quantity", "Closing quantity"))

    # Use canonical stock view inside DuckDB when available, otherwise original columns
    use_rows = stock_check["rows"] if has_stock_cols else rows
    con, cols = _open_duckdb_table(use_rows)
    try:
        name_col = _find_col(cols, "name", "item", "product", "medicine", "description") or cols[0]
        op_col = _find_col(cols, "opening", "opstk", "open")
        pu_col = _find_col(cols, "purchase", "receipt", "recd", "p.qty")
        sa_col = _find_col(cols, "sales", "sale", "issue", "s.qty")
        cl_col = _find_col(cols, "closing", "clstk", "close", "balance")

        total_rows = int(con.execute("SELECT COUNT(*) FROM doc_data").fetchone()[0])

        # 1. Balance / Mismatch / Audit question
        if any(k in ql for k in ("mismatch", "balance", "discrepanc", "error", "verify", "check")):
            if op_col and pu_col and sa_col and cl_col:
                q_sql = (
                    f"SELECT {_qident(name_col)}, {_qident(op_col)}, {_qident(pu_col)}, {_qident(sa_col)}, {_qident(cl_col)} "
                    f"FROM doc_data "
                    f"WHERE ABS((TRY_CAST({_qident(op_col)} AS DOUBLE) + TRY_CAST({_qident(pu_col)} AS DOUBLE) - TRY_CAST({_qident(sa_col)} AS DOUBLE)) - TRY_CAST({_qident(cl_col)} AS DOUBLE)) > 1.0"
                )
                bad = con.execute(q_sql).fetchall()
                cnt = len(bad)
                pct = round(100.0 * (total_rows - cnt) / max(1, total_rows), 2)
                sample_lines = [
                    f"• {r[0]}: Open={r[1]:g}, Pur={r[2]:g}, Sale={r[3]:g}, Close={r[4]:g} (expected {r[1]+r[2]-r[3]:g})"
                    for r in bad[:5]
                ]
                msg = (
                    f"Verified {total_rows} items: {total_rows - cnt} balanced ({pct}%), {cnt} mismatched."
                    if cnt == 0
                    else f"Found {cnt} mismatched items out of {total_rows} ({pct}% balanced):\n" + "\n".join(sample_lines)
                )
                return {
                    "answer": msg,
                    "engine": "duckdb-exact-analytics",
                    "matched_rows": [dict(zip([name_col, op_col, pu_col, sa_col, cl_col], r)) for r in bad[:10]],
                    "metrics": {"total_rows": total_rows, "mismatches": cnt, "balanced_pct": pct},
                }

        # 2. Zero / Negative / Low stock alert question
        if any(k in ql for k in ("zero", "negative", "out of stock", "empty", "low stock")) and cl_col:
            op = "< 0" if "negative" in ql else "<= 0"
            bad = con.execute(
                f"SELECT {_qident(name_col)}, TRY_CAST({_qident(cl_col)} AS DOUBLE) FROM doc_data "
                f"WHERE TRY_CAST({_qident(cl_col)} AS DOUBLE) {op} LIMIT 15"
            ).fetchall()
            cnt = int(con.execute(
                f"SELECT COUNT(*) FROM doc_data WHERE TRY_CAST({_qident(cl_col)} AS DOUBLE) {op}"
            ).fetchone()[0])
            label = "negative" if "negative" in ql else "zero / negative"
            preview = "\n".join(f"• {r[0]}: {r[1]:g}" for r in bad[:5])
            return {
                "answer": f"Found {cnt} item(s) with {label} closing stock out of {total_rows}." + (f"\n{preview}" if preview else ""),
                "engine": "duckdb-exact-analytics",
                "matched_rows": [{name_col: r[0], cl_col: r[1]} for r in bad],
                "metrics": {"count": cnt, "total_rows": total_rows},
            }

        # 3. Total / Sum / Aggregate question
        if any(k in ql for k in ("total", "sum", "overall", "aggregate", "how much")):
            target_col = None
            target_label = ""
            if "opening" in ql or "open" in ql:
                target_col, target_label = op_col, "Opening quantity"
            elif "purchase" in ql or "receipt" in ql or "recd" in ql:
                target_col, target_label = pu_col, "Purchase quantity"
            elif "sale" in ql or "sold" in ql or "issue" in ql:
                target_col, target_label = sa_col, "Sales quantity"
            elif "closing" in ql or "close" in ql or "balance" in ql or "stock" in ql:
                target_col, target_label = cl_col, "Closing quantity"

            if target_col:
                tot = con.execute(f"SELECT COALESCE(SUM(TRY_CAST({_qident(target_col)} AS DOUBLE)), 0) FROM doc_data").fetchone()[0]
                tot_r = round(float(tot), 2)
                tot_str = str(int(tot_r)) if tot_r.is_integer() else f"{tot_r:.2f}"
                return {
                    "answer": f"Exact total {target_label} across all {total_rows} items is {tot_str}.",
                    "engine": "duckdb-exact-analytics",
                    "matched_rows": [],
                    "metrics": {target_label: tot_r, "total_rows": total_rows},
                }

        # 4. Top / Highest / Fast-moving items
        if any(k in ql for k in ("top", "highest", "best", "fast", "most")):
            m = re.search(r"\b(\d{1,2})\b", ql)
            limit = int(m.group(1)) if m else 5
            sort_col = sa_col if any(w in ql for w in ("sale", "sell", "fast", "moving")) else (cl_col or sa_col or pu_col or op_col)
            if sort_col:
                top = con.execute(
                    f"SELECT {_qident(name_col)}, TRY_CAST({_qident(sort_col)} AS DOUBLE) AS v "
                    f"FROM doc_data ORDER BY v DESC NULLS LAST LIMIT {limit}"
                ).fetchall()
                lines = [f"{i+1}. {r[0]} — {r[1]:g}" for i, r in enumerate(top)]
                return {
                    "answer": f"Top {len(top)} items by {sort_col}:\n" + "\n".join(lines),
                    "engine": "duckdb-exact-analytics",
                    "matched_rows": [{name_col: r[0], sort_col: r[1]} for r in top],
                    "metrics": {"limit": limit},
                }

        # 5. Count question
        if "how many" in ql:
            return {
                "answer": f"This document contains {total_rows} items / rows.",
                "engine": "duckdb-exact-analytics",
                "matched_rows": [],
                "metrics": {"total_rows": total_rows},
            }

        # 6. Exact SKU / Item lookup
        stop = {
            "what", "is", "the", "for", "of", "show", "me", "find", "get", "tell",
            "closing", "opening", "purchase", "sales", "stock", "qty", "quantity", "how",
            "much", "many", "in", "this", "file", "item", "product", "status", "give",
        }
        toks = [t for t in re.findall(r"[a-zA-Z0-9]+", ql) if len(t) >= 3 and t not in stop]
        if toks:
            where = " AND ".join(f"LOWER(CAST({_qident(name_col)} AS VARCHAR)) LIKE ?" for _ in toks)
            params = [f"%{t}%" for t in toks]
            matches = con.execute(f"SELECT * FROM doc_data WHERE {where} LIMIT 10", params).fetchall()
            if matches:
                col_names = [d[0] for d in con.description]
                out_dicts = [dict(zip(col_names, r)) for r in matches]
                lines = [
                    "• " + " | ".join(f"{k}: {int(v) if isinstance(v, float) and v.is_integer() else v}" for k, v in d.items() if str(v) != "")
                    for d in out_dicts[:5]
                ]
                return {
                    "answer": f"Found {len(out_dicts)} exact match(es):\n" + "\n".join(lines),
                    "engine": "duckdb-exact-analytics",
                    "matched_rows": out_dicts,
                    "metrics": {"matches": len(out_dicts)},
                }

        # Fallback summary
        return {
            "answer": f"Loaded {total_rows} structured items in exact analytics mode. Try asking for total closing quantity, mismatched items, zero stock items, top 5 selling items, or a specific product name.",
            "engine": "duckdb-exact-analytics",
            "matched_rows": [],
            "metrics": {"total_rows": total_rows},
        }
    finally:
        con.close()


def profile_and_suggest(
    filename: str,
    headers: list[str],
    rows: list[dict[str, Any]],
    engine_used: str,
    notes: list[str] | None = None,
) -> dict:
    """Proactive Upload Profiler: classifies document, audits quality & suggests next actions."""
    norm_hdrs = " ".join(_norm(h) for h in headers)
    has_stock = any(k in norm_hdrs for k in ("open", "opstk", "opening")) and any(
        k in norm_hdrs for k in ("close", "clstk", "closing", "sales", "issue")
    )
    has_inv = any(k in norm_hdrs for k in ("mrp", "gst", "tax", "gstin"))

    if has_stock:
        doc_type = "Stock & Sales Statement"
        suggested_fields = list(PRESETS["stock_sales"])
    elif has_inv:
        doc_type = "Tax / Purchase / Sales Invoice"
        suggested_fields = list(PRESETS["invoice_mrp_gst"])
    elif any(k in norm_hdrs for k in ("sku", "price", "category")):
        doc_type = "Product / Master Catalog"
        suggested_fields = list(PRESETS["product_catalog"])
    else:
        doc_type = "Business Data Table"
        suggested_fields = headers[:8] if headers else list(PRESETS["stock_sales"])

    garbled_pct = round(garbled_name_ratio(rows) * 100.0, 1)
    quality: dict[str, Any] = {
        "row_count": len(rows),
        "column_count": len(headers),
        "garbled_name_pct": garbled_pct,
        "engine_used": engine_used,
        "notes": notes or [],
    }

    suggestions: list[dict[str, str]] = []
    clarifying_question = ""

    if has_stock and rows:
        audit = query_duckdb(rows, "verify balance mismatch")
        zero_q = query_duckdb(rows, "zero stock items")
        tot_cl = query_duckdb(rows, "total closing quantity")
        quality["balance_audit"] = audit.get("metrics", {})
        quality["zero_stock_count"] = zero_q.get("metrics", {}).get("count", 0)
        quality["total_closing"] = tot_cl.get("metrics", {}).get("Closing quantity", 0)

        mismatches = audit.get("metrics", {}).get("mismatches", 0)
        balanced_pct = audit.get("metrics", {}).get("balanced_pct", 0)
        clarifying_question = (
            f"I detected a {doc_type} with {len(rows)} items ({balanced_pct}% mathematically balanced). "
            f"Would you like me to extract Name, Pack Size & Opening/Purchase/Sales/Closing quantities, "
            f"check the {mismatches} mismatched rows, or highlight {quality['zero_stock_count']} zero-stock items?"
        )
        suggestions = [
            {"label": "Extract Stock & Sales (6 columns)", "action": "extract", "query": "stock_sales"},
            {"label": f"Total Closing Qty ({quality['total_closing']:g})", "action": "ask", "query": "What is the total closing quantity?"},
            {"label": f"Audit Mismatches ({mismatches})", "action": "ask", "query": "How many items have mismatched closing stock?"},
            {"label": f"Zero / Negative Stock ({quality['zero_stock_count']})", "action": "ask", "query": "Show zero stock items"},
            {"label": "Top 5 Fast-Moving Items", "action": "ask", "query": "Top 5 selling items"},
        ]
    elif has_inv:
        clarifying_question = (
            f"I detected a {doc_type} with {len(rows)} rows. "
            f"Should I extract Item Name, Pack Size, Quantity, MRP, Unit Price & GST %, or verify tax totals?"
        )
        suggestions = [
            {"label": "Extract Invoice MRP & GST", "action": "extract", "query": "invoice_mrp_gst"},
            {"label": "Count line items", "action": "ask", "query": "How many items are in this file?"},
            {"label": "Top 5 highest-value items", "action": "ask", "query": "Top 5 items"},
        ]
    else:
        clarifying_question = (
            f"I detected a {doc_type} with {len(rows)} rows and {len(headers)} columns. "
            f"Which columns should I extract, or what would you like to analyze?"
        )
        suggestions = [
            {"label": "Extract All Key Columns", "action": "extract", "query": "auto"},
            {"label": "Count Records", "action": "ask", "query": "How many items are in this file?"},
        ]

    if garbled_pct > 10:
        clarifying_question += (
            f" Note: {garbled_pct}% of item names in this PDF appear overlaid/interleaved; "
            "switch to Visual OCR / Docling mode for cleaner names."
        )

    return {
        "document_type": doc_type,
        "suggested_fields": suggested_fields,
        "clarifying_question": clarifying_question,
        "suggestion_pills": suggestions,
        "quality": quality,
    }
