"""Invoice extraction & MRP/GST verification for PDF, JPG/PNG, CSV, Excel, and TXT."""
from __future__ import annotations

import io
import json
import re
from typing import Any

import pandas as pd
from pypdf import PdfReader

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


def _to_float(val: Any, default: float = 0.0) -> float:
    if val is None or val == "":
        return default
    if isinstance(val, (int, float)):
        return 0.0 if pd.isna(val) else float(val)
    cleaned = re.sub(r"[^0-9.\-]", "", str(val))
    try:
        return float(cleaned) if cleaned else default
    except ValueError:
        return default


def _pick_col(row: dict, *aliases: str) -> Any:
    for a in aliases:
        if a in row and str(row[a]).strip() != "":
            return row[a]
    return ""


def validate_line_item(item: dict) -> dict:
    qty = max(0.0, _to_float(item.get("quantity"), 1.0))
    mrp = max(0.0, _to_float(item.get("mrp"), 0.0))
    unit_price = max(0.0, _to_float(item.get("unit_price"), 0.0))
    gst_pct = max(0.0, _to_float(item.get("gst_percent"), 0.0))

    taxable = qty * unit_price
    expected_gst = round(taxable * (gst_pct / 100.0), 2)
    raw_gst = item.get("gst_amount")
    gst_amt = round(_to_float(raw_gst, expected_gst), 2) if raw_gst not in (None, "") else expected_gst

    raw_total = item.get("line_total")
    expected_total = round(taxable + gst_amt, 2)
    line_total = round(_to_float(raw_total, expected_total), 2) if raw_total not in (None, "") else expected_total

    # MRP check: unit_price should not exceed MRP (when MRP is provided > 0)
    mrp_ok = True if mrp <= 0 else (unit_price <= mrp + 0.01)
    # GST check: gst_amount within 1.50 tolerance of expected taxable * gst_pct / 100
    gst_ok = True if gst_pct <= 0 and gst_amt == 0 else (abs(gst_amt - expected_gst) <= max(1.5, expected_gst * 0.02))

    return {
        "item_name": str(item.get("item_name") or "Unnamed Item").strip(),
        "sku": str(item.get("sku") or "").strip(),
        "quantity": qty,
        "mrp": mrp,
        "unit_price": unit_price,
        "gst_percent": gst_pct,
        "gst_amount": gst_amt,
        "line_total": line_total,
        "mrp_ok": mrp_ok,
        "gst_ok": gst_ok,
    }


def _extract_from_dataframe(df: pd.DataFrame, required_fields: list[str]) -> dict:
    df.columns = [str(c).strip().lower() for c in df.columns]
    rows = df.fillna("").to_dict("records")
    if not rows:
        return {"header": {}, "items": [], "custom_data": {}, "notes": ["Empty spreadsheet"]}

    first = rows[0]
    header = {
        "invoice_number": str(_pick_col(first, "invoice_number", "invoice_no", "inv_no", "bill_no") or "INV-AUTO"),
        "invoice_date": str(_pick_col(first, "invoice_date", "date", "bill_date") or ""),
        "party_name": str(_pick_col(first, "party_name", "vendor", "supplier", "customer", "client") or ""),
        "gstin": str(_pick_col(first, "gstin", "gst_no", "tax_id") or ""),
    }

    custom_data: dict[str, str] = {}
    for field in required_fields:
        k = field.strip().lower()
        if k not in header and k in first and str(first[k]).strip() != "":
            custom_data[field] = str(first[k]).strip()

    items = []
    for r in rows:
        name = _pick_col(r, "item_name", "product_name", "item", "product", "description", "name")
        if not name:
            continue
        items.append(
            validate_line_item(
                {
                    "item_name": name,
                    "sku": _pick_col(r, "sku", "product_sku", "item_code", "hsn_code", "hsn"),
                    "quantity": _pick_col(r, "quantity", "qty", "units"),
                    "mrp": _pick_col(r, "mrp", "max_retail_price"),
                    "unit_price": _pick_col(r, "unit_price", "rate", "price", "selling_price"),
                    "gst_percent": _pick_col(r, "gst_percent", "gst%", "gst", "tax_percent", "tax%"),
                    "gst_amount": _pick_col(r, "gst_amount", "tax_amount", "gst_amt"),
                    "line_total": _pick_col(r, "line_total", "total", "amount"),
                }
            )
        )

    return {"header": header, "items": items, "custom_data": custom_data, "notes": []}


def _extract_from_text(text: str, required_fields: list[str]) -> dict:
    inv_no = re.search(r"(?:invoice|inv|bill)\s*(?:no|number|#)?\s*[:\-]?\s*([A-Z0-9\-\/]+)", text, re.I)
    inv_date = re.search(r"(?:date)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2}|\d{2}[\/\-]\d{2}[\/\-]\d{2,4})", text, re.I)
    gstin = re.search(r"\b(\d{2}[A-Z]{5}\d{4}[A-Z]\d[Z][A-Z0-9])\b", text)
    party = re.search(r"(?:vendor|supplier|customer|billed to|from|party)\s*[:\-]\s*(.+)", text, re.I)

    header = {
        "invoice_number": inv_no.group(1).strip() if inv_no else "INV-PDF",
        "invoice_date": inv_date.group(1).strip() if inv_date else "",
        "party_name": party.group(1).strip()[:120] if party else "",
        "gstin": gstin.group(1).strip() if gstin else "",
    }

    custom_data: dict[str, str] = {}
    for field in required_fields:
        m = re.search(rf"{re.escape(field)}\s*[:\-]\s*(.+)", text, re.I)
        if m:
            custom_data[field] = m.group(1).strip()[:120]

    # Try LLM extraction when a real LLM is configured
    items: list[dict] = []
    if settings.llm_provider != "fake" and text.strip():
        try:
            sys_prompt = (
                "Extract invoice data. Return ONLY JSON: "
                '{"header":{"invoice_number":"","invoice_date":"","party_name":"","gstin":""},'
                '"custom_data":{},"items":[{"item_name":"","sku":"","quantity":1,"mrp":0,"unit_price":0,"gst_percent":0,"gst_amount":0,"line_total":0}]}'
            )
            raw = get_provider().complete(sys_prompt, f"Required org fields: {required_fields}\n\nInvoice text:\n{text[:4000]}")
            parsed = extract_json(raw)
            if isinstance(parsed.get("header"), dict):
                header.update({k: str(v) for k, v in parsed["header"].items() if v})
            if isinstance(parsed.get("custom_data"), dict):
                custom_data.update({k: str(v) for k, v in parsed["custom_data"].items() if v})
            for it in parsed.get("items") or []:
                items.append(validate_line_item(it))
        except Exception:
            items = []

    # Deterministic regex fallback for tabular text lines: e.g. "Mouse | Qty 2 | MRP 500 | Rate 450 | GST 18%"
    if not items:
        for line in text.splitlines():
            nums = re.findall(r"\d+(?:\.\d+)?", line)
            if len(nums) >= 3 and len(line.strip()) > 6 and not re.search(r"(subtotal|grand total|gstin|invoice)", line, re.I):
                name_part = re.split(r"\s{2,}|\||\t|\d", line.strip(), maxsplit=1)[0].strip(" -:")
                if name_part:
                    qty = _to_float(nums[0], 1.0)
                    mrp = _to_float(nums[1], 0.0)
                    rate = _to_float(nums[2], mrp)
                    gst_pct = _to_float(nums[3], 18.0) if len(nums) >= 4 else 18.0
                    items.append(
                        validate_line_item(
                            {
                                "item_name": name_part[:120],
                                "quantity": qty,
                                "mrp": mrp,
                                "unit_price": rate,
                                "gst_percent": gst_pct,
                            }
                        )
                    )

    notes = [] if items else ["Text extracted; review or add line items manually if scanned."]
    return {"header": header, "items": items, "custom_data": custom_data, "notes": notes}


def extract_invoice_payload(content: bytes, filename: str, required_fields: list[str]) -> dict:
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    notes: list[str] = []

    if ext in ("csv",):
        df = pd.read_csv(io.BytesIO(content))
        res = _extract_from_dataframe(df, required_fields)
    elif ext in ("xlsx", "xls"):
        df = pd.read_excel(io.BytesIO(content))
        res = _extract_from_dataframe(df, required_fields)
    elif ext == "pdf":
        reader = PdfReader(io.BytesIO(content))
        text = "\n".join((page.extract_text() or "") for page in reader.pages)
        if text.strip():
            res = _extract_from_text(text, required_fields)
        else:
            res = {
                "header": {"invoice_number": "INV-SCAN", "invoice_date": "", "party_name": "", "gstin": ""},
                "items": [],
                "custom_data": {},
                "notes": ["Scanned PDF detected (no embedded text). Confirm or enter fields below to save."],
            }
    elif ext in ("jpg", "jpeg", "png", "webp"):
        res = {
            "header": {"invoice_number": "INV-IMG", "invoice_date": "", "party_name": "", "gstin": ""},
            "items": [],
            "custom_data": {},
            "notes": ["Image invoice uploaded. Review/enter MRP, GST, and org fields below to store in database."],
        }
    else:
        text = content.decode("utf-8", errors="ignore")
        res = _extract_from_text(text, required_fields)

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
        "header": res["header"],
        "custom_data": res["custom_data"],
        "items": items,
        "subtotal": subtotal,
        "gst_total": gst_total,
        "grand_total": grand_total,
        "validation_notes": " | ".join(notes) if notes else "All MRP & GST checks passed",
    }
