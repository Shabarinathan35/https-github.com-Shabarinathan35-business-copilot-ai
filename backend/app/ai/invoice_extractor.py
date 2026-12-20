"""Multi-engine open-source Invoice Extraction & MRP/GST Verification.

Engines used (all 100% open source, zero external API required):
- CSV / Excel: pandas tabular alias mapper
- Digital PDF: pdfplumber (layout-aware table + text extraction)
- Scanned PDF: pypdfium2 page rendering + rapidocr-onnxruntime (ONNX PaddleOCR)
- Images (JPG/PNG/WEBP/TIFF/BMP): rapidocr-onnxruntime with Y/X bounding-box row reconstruction
- Optional semantic refinement: configured LLM provider (Groq / Gemini / Ollama)
"""
from __future__ import annotations

import io
import re
from functools import lru_cache
from typing import Any

import numpy as np
import pandas as pd
import pdfplumber
import pypdfium2 as pdfium
from PIL import Image

from app.ai.llm import extract_json, get_provider
from app.core.config import settings

DEFAULT_ORG_FIELDS = [
    "invoice_number",
    "invoice_date",
    "party_name",
    "gstin",
    "mrp",
    "gst_percent",
    "hsn_code",
    "po_number",
]

_COL_ALIASES = {
    "item_name": ("item_name", "product_name", "item", "product", "particulars", "description", "medicine", "name"),
    "sku": ("sku", "product_sku", "item_code", "code", "hsn_code", "hsn", "batch", "batch_no"),
    "quantity": ("quantity", "qty", "units", "pcs", "nos"),
    "mrp": ("mrp", "max_retail_price", "m.r.p", "m.r.p."),
    "unit_price": ("unit_price", "rate", "price", "selling_price", "unit_rate", "ptr", "pts", "base_price"),
    "gst_percent": ("gst_percent", "gst%", "gst", "tax_percent", "tax%", "igst%", "tax_rate", "gst_rate"),
    "gst_amount": ("gst_amount", "tax_amount", "gst_amt", "tax_amt", "cgst_sgst"),
    "line_total": ("line_total", "total", "amount", "net_amount", "value"),
}


@lru_cache(maxsize=1)
def _get_ocr_engine():
    """Lazy-load RapidOCR ONNX engine once per process."""
    from rapidocr_onnxruntime import RapidOCR

    return RapidOCR()


def _to_float(val: Any, default: float = 0.0) -> float:
    if val is None or val == "":
        return default
    if isinstance(val, (int, float)):
        return 0.0 if pd.isna(val) else float(val)
    text = str(val).replace(",", "").replace("₹", "").replace("Rs.", "").replace("Rs", "")
    text = re.sub(r"[^0-9.\-]", "", text)
    if text in ("", "-", ".", "-."):
        return default
    try:
        return float(text)
    except ValueError:
        return default


def _norm_col(col: Any) -> str:
    return re.sub(r"\s+", "_", str(col or "").strip().lower()).strip("_")


def _pick_col(row: dict, *aliases: str) -> Any:
    norm_row = {_norm_col(k): v for k, v in row.items()}
    for a in aliases:
        na = _norm_col(a)
        if na in norm_row and str(norm_row[na]).strip() != "":
            return norm_row[na]
    # Substring fallback for OCR'd headers like "unit_price_(rs)" or "gst_%"
    for a in aliases:
        na = _norm_col(a)
        for k, v in norm_row.items():
            if na and na in k and str(v).strip() != "":
                return v
    return ""


def validate_line_item(item: dict) -> dict:
    qty = max(0.0, _to_float(item.get("quantity"), 1.0))
    if qty == 0.0:
        qty = 1.0
    mrp = max(0.0, _to_float(item.get("mrp"), 0.0))
    unit_price = max(0.0, _to_float(item.get("unit_price"), 0.0))
    gst_pct = max(0.0, _to_float(item.get("gst_percent"), 0.0))
    if gst_pct > 100:
        gst_pct = 0.0

    taxable = qty * unit_price
    expected_gst = round(taxable * (gst_pct / 100.0), 2)
    raw_gst = item.get("gst_amount")
    gst_amt = round(_to_float(raw_gst, expected_gst), 2) if raw_gst not in (None, "", 0, "0") else expected_gst

    raw_total = item.get("line_total")
    expected_total = round(taxable + gst_amt, 2)
    line_total = round(_to_float(raw_total, expected_total), 2) if raw_total not in (None, "", 0, "0") else expected_total

    # MRP check: unit_price should not exceed MRP (when MRP > 0)
    mrp_ok = True if mrp <= 0 else (unit_price <= mrp + 0.01)
    # GST check: gst_amount within tolerance of expected taxable * gst_pct / 100
    gst_ok = True if gst_pct <= 0 and gst_amt == 0 else (abs(gst_amt - expected_gst) <= max(1.5, expected_gst * 0.02))

    return {
        "item_name": str(item.get("item_name") or "Unnamed Item").strip()[:200],
        "sku": str(item.get("sku") or "").strip()[:100],
        "quantity": round(qty, 3),
        "mrp": round(mrp, 2),
        "unit_price": round(unit_price, 2),
        "gst_percent": round(gst_pct, 2),
        "gst_amount": gst_amt,
        "line_total": line_total,
        "mrp_ok": mrp_ok,
        "gst_ok": gst_ok,
    }


def _extract_header_from_text(text: str, required_fields: list[str]) -> tuple[dict, dict]:
    inv_no = re.search(
        r"(?:invoice|inv|bill)\s*(?:no|number|num|#)\s*\.?\s*[:\-]\s*([A-Z0-9][A-Z0-9\-\/]{2,30})",
        text,
        re.I,
    ) or re.search(
        r"\b((?:INV|BILL|SAL|PUR)[\-\/][A-Z0-9\-\/]{2,24})\b",
        text,
        re.I,
    )
    inv_date = re.search(
        r"(?:invoice\s*)?date\s*[:\-]?\s*(\d{4}[\/\-]\d{2}[\/\-]\d{2}|\d{2}[\/\-]\d{2}[\/\-]\d{2,4})",
        text,
        re.I,
    )
    # Indian 15-character GSTIN (tolerate minor OCR spaces/case)
    gstin = re.search(r"\b(\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9])\b", text.upper())
    party = re.search(
        r"(?:vendor|supplier|seller|customer|billed\s*to|bill\s*to|party|from)\s*[:\-]\s*([^\n|]{2,100})",
        text,
        re.I,
    )

    header = {
        "invoice_number": inv_no.group(1).strip() if inv_no else "",
        "invoice_date": inv_date.group(1).strip() if inv_date else "",
        "party_name": party.group(1).strip()[:120] if party else "",
        "gstin": gstin.group(1).strip() if gstin else "",
    }

    custom_data: dict[str, str] = {}
    for field in required_fields:
        if field in header:
            continue
        label = field.replace("_", r"[\s_]*")
        m = re.search(rf"(?:{label})\s*[:\-]?\s*([A-Za-z0-9\-\/._ ]{{2,60}})", text, re.I)
        if m:
            custom_data[field] = m.group(1).strip().split("  ")[0][:100]

    # Always try capturing common extras if present
    for extra_key, pat in [
        ("po_number", r"(?:po|p\.o\.?|purchase\s*order)\s*(?:no|number|#)?\s*[:\-]\s*([A-Z0-9\-\/]+)"),
        ("hsn_code", r"(?:hsn|sac)\s*(?:code)?\s*[:\-]?\s*(\d{4,8})"),
        ("eway_bill", r"(?:e[\-\s]?way\s*bill)\s*(?:no)?\s*[:\-]\s*([A-Z0-9\-]+)"),
    ]:
        if extra_key not in custom_data:
            m = re.search(pat, text, re.I)
            if m:
                custom_data[extra_key] = m.group(1).strip()

    return header, custom_data


def _extract_from_records(rows: list[dict], required_fields: list[str], extra_text: str = "") -> dict:
    if not rows:
        return {"header": {}, "items": [], "custom_data": {}, "notes": ["Empty table"]}

    first = rows[0]
    header = {
        "invoice_number": str(_pick_col(first, "invoice_number", "invoice_no", "inv_no", "bill_no") or ""),
        "invoice_date": str(_pick_col(first, "invoice_date", "date", "bill_date") or ""),
        "party_name": str(_pick_col(first, "party_name", "vendor", "supplier", "customer", "client") or ""),
        "gstin": str(_pick_col(first, "gstin", "gst_no", "tax_id") or ""),
    }

    if extra_text:
        text_hdr, text_custom = _extract_header_from_text(extra_text, required_fields)
        for k, v in text_hdr.items():
            if not header.get(k) and v:
                header[k] = v
    else:
        text_custom = {}

    custom_data: dict[str, str] = dict(text_custom)
    for field in required_fields:
        k = _norm_col(field)
        val = _pick_col(first, k)
        if k not in header and val != "":
            custom_data[field] = str(val).strip()

    items = []
    for r in rows:
        name = _pick_col(r, *_COL_ALIASES["item_name"])
        if not name or re.search(r"^(sub\s*total|grand\s*total|total|tax\s*summary|amount\s*in\s*words)$", str(name).strip(), re.I):
            continue
        # Prefer explicit GST/IGST column; otherwise sum CGST% + SGST%
        norm_keys = {_norm_col(k): v for k, v in r.items()}
        raw_gst_pct = ""
        for a in _COL_ALIASES["gst_percent"]:
            na = _norm_col(a)
            if na in norm_keys and str(norm_keys[na]).strip() != "":
                raw_gst_pct = norm_keys[na]
                break
        if raw_gst_pct == "":
            cgst = _to_float(_pick_col(r, "cgst%", "cgst_percent", "cgst_rate"), 0.0)
            sgst = _to_float(_pick_col(r, "sgst%", "sgst_percent", "sgst_rate"), 0.0)
            if cgst or sgst:
                raw_gst_pct = cgst + sgst
        if raw_gst_pct == "":
            for k, v in norm_keys.items():
                if "gst" in k and "cgst" not in k and "sgst" not in k and "amt" not in k and "amount" not in k and str(v).strip() != "":
                    raw_gst_pct = v
                    break
        items.append(
            validate_line_item(
                {
                    "item_name": name,
                    "sku": _pick_col(r, *_COL_ALIASES["sku"]),
                    "quantity": _pick_col(r, *_COL_ALIASES["quantity"]),
                    "mrp": _pick_col(r, *_COL_ALIASES["mrp"]),
                    "unit_price": _pick_col(r, *_COL_ALIASES["unit_price"]),
                    "gst_percent": raw_gst_pct,
                    "gst_amount": _pick_col(r, *_COL_ALIASES["gst_amount"]),
                    "line_total": _pick_col(r, *_COL_ALIASES["line_total"]),
                }
            )
        )

    if not header["invoice_number"]:
        header["invoice_number"] = "INV-AUTO"
    return {"header": header, "items": items, "custom_data": custom_data, "notes": []}


def _extract_from_dataframe(df: pd.DataFrame, required_fields: list[str]) -> dict:
    df = df.copy()
    df.columns = [str(c).strip().lower() for c in df.columns]
    rows = df.fillna("").to_dict("records")
    return _extract_from_records(rows, required_fields)


def _rows_from_ocr_result(result: list | None) -> list[str]:
    """Reconstruct readable table rows by grouping RapidOCR boxes by Y coordinate."""
    if not result:
        return []
    boxes = []
    for entry in result:
        bbox, text, score = entry
        if not text or float(score) < 0.25:
            continue
        ys = [pt[1] for pt in bbox]
        xs = [pt[0] for pt in bbox]
        cy = sum(ys) / len(ys)
        x0 = min(xs)
        h = max(ys) - min(ys)
        boxes.append((cy, x0, max(12.0, h), str(text).strip()))

    if not boxes:
        return []

    boxes.sort(key=lambda b: b[0])
    median_h = float(np.median([b[2] for b in boxes]))
    row_tol = max(10.0, median_h * 0.65)

    grouped: list[list[tuple[float, float, float, str]]] = []
    for b in boxes:
        if grouped and abs(b[0] - np.mean([x[0] for x in grouped[-1]])) <= row_tol:
            grouped[-1].append(b)
        else:
            grouped.append([b])

    lines = []
    for row in grouped:
        row.sort(key=lambda b: b[1])
        lines.append(" | ".join(b[3] for b in row))
    return lines


def _ocr_image_to_text(pil_img: Image.Image) -> str:
    rgb = pil_img.convert("RGB")
    arr = np.array(rgb)
    ocr = _get_ocr_engine()
    result, _ = ocr(arr)
    return "\n".join(_rows_from_ocr_result(result))


def _parse_line_items_from_text(text: str) -> list[dict]:
    """Parse structured invoice lines from OCR or PDF text (supports pipe, multi-space, and header-guided rows)."""
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    header_idx = -1
    col_map: dict[str, int] = {}

    # 1. Try pipe-separated OCR header row detection (e.g. "Item | Qty | MRP | Rate | GST% | Total")
    for idx, ln in enumerate(lines):
        if "|" in ln:
            cells = [_norm_col(c) for c in ln.split("|")]
            matched = {}
            for ci, cell in enumerate(cells):
                for key, aliases in _COL_ALIASES.items():
                    if key in matched:
                        continue
                    if any(cell == _norm_col(a) or (_norm_col(a) in cell and len(_norm_col(a)) >= 3) for a in aliases):
                        matched[key] = ci
            if "item_name" in matched and len(matched) >= 3:
                header_idx = idx
                col_map = matched
                break

    items: list[dict] = []
    if header_idx >= 0:
        for ln in lines[header_idx + 1 :]:
            if re.search(r"^(sub\s*total|grand\s*total|total\b|net\s*total|amount\s*in\s*words|thank|signature|terms|authorized)", ln, re.I):
                if re.search(r"(grand\s*total|sub\s*total|amount\s*in\s*words|thank|signature)", ln, re.I):
                    break
                continue
            cells = [c.strip() for c in ln.split("|")]
            if len(cells) < 3:
                continue
            item_name = cells[col_map["item_name"]] if col_map["item_name"] < len(cells) else ""
            if not item_name or not re.search(r"[A-Za-z]", item_name):
                continue
            def _get(k: str):
                ci = col_map.get(k)
                return cells[ci] if ci is not None and ci < len(cells) else ""
            items.append(
                validate_line_item(
                    {
                        "item_name": item_name,
                        "sku": _get("sku"),
                        "quantity": _get("quantity"),
                        "mrp": _get("mrp"),
                        "unit_price": _get("unit_price"),
                        "gst_percent": _get("gst_percent"),
                        "gst_amount": _get("gst_amount"),
                        "line_total": _get("line_total"),
                    }
                )
            )
        if items:
            return items

    # 2. Fallback: numeric pattern rows (e.g. "Wireless Mouse  2  599  499  18%  1177.64")
    skip_pat = re.compile(
        r"(sub\s*total|grand\s*total|tax\s*total|gst\s*total|cgst|sgst|igst|gstin|invoice\s*(?:no|date|number)|"
        r"bill\s*to|vendor|supplier|customer|po\s*no|address|phone|email|date\s*:|hsn\s*code\s*:|bank|ifsc|page\s*\d|"
        r"\bitem\b.*\bqty\b|\bdescription\b.*\brate\b|\bparticulars\b)",
        re.I,
    )
    for ln in lines:
        if skip_pat.search(ln):
            continue
        cleaned = ln.replace("₹", " ").replace("Rs.", " ").replace("Rs", " ").replace(",", "")
        # Find numeric columns after the item name
        parts = [p.strip() for p in re.split(r"\s*\|\s*|\s{2,}|\t", cleaned) if p.strip()]
        if len(parts) >= 4:
            name_part = parts[0]
            nums = [n for p in parts[1:] for n in re.findall(r"\d+(?:\.\d+)?", p)]
        else:
            m = re.match(r"^([A-Za-z][A-Za-z0-9\-\s/()]{2,60}?)\s+(\d+(?:\.\d+)?.*)$", cleaned)
            if not m:
                continue
            name_part = m.group(1).strip(" -:|")
            nums = re.findall(r"\d+(?:\.\d+)?", m.group(2))

        if not name_part or not re.search(r"[A-Za-z]{2,}", name_part) or len(nums) < 3:
            continue

        # Handle optional leading SKU/HSN code column if >= 5 numbers and first is 4-8 digits
        sku = ""
        if len(nums) >= 5 and re.fullmatch(r"\d{4,8}", nums[0]) and _to_float(nums[1]) < 1000:
            sku = nums[0]
            nums = nums[1:]

        qty = _to_float(nums[0], 1.0)
        mrp = _to_float(nums[1], 0.0)
        rate = _to_float(nums[2], mrp)
        gst_pct = _to_float(nums[3], 18.0) if len(nums) >= 4 else 18.0
        line_total = _to_float(nums[4], 0.0) if len(nums) >= 5 else ""
        # Guard: GST percent must be sensible (0, 5, 12, 18, 28, or <= 40)
        if gst_pct > 40:
            gst_pct = 18.0
        items.append(
            validate_line_item(
                {
                    "item_name": name_part,
                    "sku": sku,
                    "quantity": qty,
                    "mrp": mrp,
                    "unit_price": rate,
                    "gst_percent": gst_pct,
                    "line_total": line_total,
                }
            )
        )
    return items


def _extract_from_text(text: str, required_fields: list[str]) -> dict:
    header, custom_data = _extract_header_from_text(text, required_fields)
    items: list[dict] = []

    # Optional LLM semantic extraction when a real LLM provider is configured
    if settings.llm_provider != "fake" and text.strip():
        try:
            sys_prompt = (
                "Extract ALL invoice data accurately. Return ONLY JSON: "
                '{"header":{"invoice_number":"","invoice_date":"","party_name":"","gstin":""},'
                '"custom_data":{},"items":[{"item_name":"","sku":"","quantity":1,"mrp":0,"unit_price":0,"gst_percent":0,"gst_amount":0,"line_total":0}]}'
            )
            raw = get_provider().complete(
                sys_prompt,
                f"Required org fields: {required_fields}\n\nInvoice text:\n{text[:5000]}",
            )
            parsed = extract_json(raw)
            if isinstance(parsed.get("header"), dict):
                header.update({k: str(v) for k, v in parsed["header"].items() if v})
            if isinstance(parsed.get("custom_data"), dict):
                custom_data.update({k: str(v) for k, v in parsed["custom_data"].items() if v})
            for it in parsed.get("items") or []:
                items.append(validate_line_item(it))
        except Exception:
            items = []

    if not items:
        items = _parse_line_items_from_text(text)

    if not header["invoice_number"]:
        header["invoice_number"] = "INV-EXTRACTED"
    notes = [] if items else ["Text extracted; review or add line items manually if layout is non-standard."]
    return {"header": header, "items": items, "custom_data": custom_data, "notes": notes}


def _extract_from_pdf(content: bytes, required_fields: list[str]) -> tuple[dict, str, str]:
    full_text_parts: list[str] = []
    table_records: list[dict] = []

    with pdfplumber.open(io.BytesIO(content)) as pdf:
        for page in pdf.pages:
            txt = page.extract_text(layout=True) or ""
            if txt.strip():
                full_text_parts.append(txt)
            for table in page.extract_tables() or []:
                if not table or len(table) < 2:
                    continue
                # Find the header row inside the table
                hdr_idx = -1
                for r_i, row in enumerate(table):
                    joined = " ".join(str(c or "") for c in row).lower()
                    if any(k in joined for k in ("item", "product", "particular", "description")) and any(
                        k in joined for k in ("qty", "quantity", "mrp", "rate", "price", "gst", "amount", "total")
                    ):
                        hdr_idx = r_i
                        break
                if hdr_idx < 0:
                    continue
                headers = [str(c or f"col_{i}").strip() for i, c in enumerate(table[hdr_idx])]
                for row in table[hdr_idx + 1 :]:
                    if not any(str(c or "").strip() for c in row):
                        continue
                    rec = {headers[i]: (row[i] if i < len(row) else "") for i in range(len(headers))}
                    table_records.append(rec)

    combined_text = "\n".join(full_text_parts).strip()

    if table_records:
        res = _extract_from_records(table_records, required_fields, extra_text=combined_text)
        if res["items"]:
            return res, "pdfplumber-table", combined_text

    if len(combined_text) >= 25:
        res = _extract_from_text(combined_text, required_fields)
        return res, "pdfplumber-text", combined_text

    # Scanned / image-only PDF → render pages via pypdfium2 and run RapidOCR (ONNX PaddleOCR)
    ocr_pages: list[str] = []
    doc = pdfium.PdfDocument(content)
    try:
        for i in range(min(len(doc), 5)):
            page = doc[i]
            bitmap = page.render(scale=2.0)
            pil_img = bitmap.to_pil()
            ocr_pages.append(_ocr_image_to_text(pil_img))
    finally:
        doc.close()

    ocr_text = "\n".join(ocr_pages).strip()
    res = _extract_from_text(ocr_text, required_fields)
    if not res["items"]:
        res["notes"].append("Scanned PDF processed with RapidOCR; verify extracted values below.")
    return res, "rapidocr-onnxruntime-pdf", ocr_text


def extract_invoice_payload(content: bytes, filename: str, required_fields: list[str]) -> dict:
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    notes: list[str] = []
    engine = "text-regex"
    raw_text = ""

    if ext == "csv":
        df = pd.read_csv(io.BytesIO(content))
        res = _extract_from_dataframe(df, required_fields)
        engine = "pandas-csv"
        raw_text = df.head(30).to_csv(index=False)
    elif ext in ("xlsx", "xls"):
        df = pd.read_excel(io.BytesIO(content))
        res = _extract_from_dataframe(df, required_fields)
        engine = "pandas-excel"
        raw_text = df.head(30).to_csv(index=False)
    elif ext == "pdf":
        res, engine, raw_text = _extract_from_pdf(content, required_fields)
    elif ext in ("jpg", "jpeg", "png", "webp", "bmp", "tif", "tiff"):
        try:
            pil_img = Image.open(io.BytesIO(content))
            raw_text = _ocr_image_to_text(pil_img)
            res = _extract_from_text(raw_text, required_fields)
            engine = "rapidocr-onnxruntime-ocr"
        except Exception:
            res = {
                "header": {"invoice_number": "INV-IMG", "invoice_date": "", "party_name": "", "gstin": ""},
                "items": [],
                "custom_data": {},
                "notes": ["Could not decode image for OCR. Review or enter MRP, GST, and org fields manually."],
            }
            engine = "rapidocr-fallback"
    else:
        raw_text = content.decode("utf-8", errors="ignore")
        res = _extract_from_text(raw_text, required_fields)
        engine = "text-regex"

    items = res["items"]
    subtotal = round(sum(i["quantity"] * i["unit_price"] for i in items), 2)
    gst_total = round(sum(i["gst_amount"] for i in items), 2)
    grand_total = round(sum(i["line_total"] for i in items), 2)

    mrp_flags = [i["item_name"] for i in items if not i["mrp_ok"]]
    gst_flags = [i["item_name"] for i in items if not i["gst_ok"]]
    notes.extend(res.get("notes", []))
    if mrp_flags:
        notes.append(f"MRP Alert (unit price > MRP): {', '.join(mrp_flags)}")
    if gst_flags:
        notes.append(f"GST Alert (tax mismatch): {', '.join(gst_flags)}")

    return {
        "file_type": ext or "unknown",
        "extraction_engine": engine,
        "raw_text": raw_text[:6000],
        "header": res["header"],
        "custom_data": res["custom_data"],
        "items": items,
        "subtotal": subtotal,
        "gst_total": gst_total,
        "grand_total": grand_total,
        "validation_notes": " | ".join(notes) if notes else "All MRP & GST checks passed",
    }
