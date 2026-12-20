"""Universal Dynamic Document & RAG Extractor for ANY business and ANY file type.

Supports:
- CSV / TSV (with auto header-row detection past title banners)
- Excel .xlsx (openpyxl) & legacy .xls (xlrd) (with auto header-row detection)
- Digital PDF (pdfplumber table + layout-preserving fixed-width column slicer)
- Scanned PDF & Images (pypdfium2 + rapidocr-onnxruntime ONNX PaddleOCR)
- Plain-text fixed-width Stock & Sales statements (.txt, .log)

Flow:
1. Upload file -> parse raw structured rows + build searchable RAG chunks + detect columns & suggest fields.
2. User specifies exact desired output fields (e.g. Name, Pack Size, Opening quantity, Purchase quantity, Sales quantity, Closing quantity).
3. Hybrid semantic alias matcher + pack-size splitter (+ optional LLM refinement) extracts those exact fields.
"""
from __future__ import annotations

import csv
import io
import math
import re
from collections import Counter
from difflib import SequenceMatcher
from typing import Any

import pandas as pd
import pdfplumber
import pypdfium2 as pdfium
from PIL import Image

from app.ai.invoice_extractor import _ocr_image_to_text
from app.ai.llm import extract_json, get_provider
from app.core.config import settings

PRESETS: dict[str, list[str]] = {
    "stock_sales": [
        "Name",
        "Pack Size",
        "Opening quantity",
        "Purchase quantity",
        "Sales quantity",
        "Closing quantity",
    ],
    "invoice_mrp_gst": [
        "Item Name",
        "Pack Size",
        "Quantity",
        "MRP",
        "Unit Price",
        "GST %",
        "Line Total",
    ],
    "product_catalog": ["SKU", "Name", "Pack Size", "Category", "Price", "Stock"],
}

# Semantic concept groups (order matters for header detection and matching)
_CONCEPTS: dict[str, tuple[str, ...]] = {
    "name": (
        "name",
        "product name",
        "item description",
        "name of medicine",
        "item name",
        "medicine",
        "particulars",
        "description",
        "product",
        "item",
    ),
    "pack": ("pack size", "pack", "packing", "pkg", "uom", "unit size", "size"),
    "opening": ("opening quantity", "opening qty", "opening stock", "opening", "opstk", "op qty", "op.qty", "open", "op"),
    "purchase": (
        "purchase quantity",
        "purchase qty",
        "purchase",
        "receipt",
        "recd",
        "recd.",
        "recv",
        "p.qty",
        "pqty",
        "pur qty",
        "pur",
        "inward",
    ),
    "sales": (
        "sales quantity",
        "sales qty",
        "sale qty",
        "sales",
        "sale",
        "issue",
        "s.qty",
        "sqty",
        "sold",
        "outward",
    ),
    "closing": (
        "closing quantity",
        "closing qty",
        "closing stock",
        "closing",
        "clstk",
        "cl qty",
        "cl.qty",
        "close",
        "bal",
        "balance",
        "cl",
    ),
    "mrp": ("mrp", "m.r.p", "max retail price"),
    "rate": ("unit price", "rate", "price", "ptr", "pts", "selling price"),
    "gst": ("gst %", "gst%", "gst percent", "gst rate", "gst", "tax %", "tax"),
    "total": ("line total", "total value", "amount", "total", "salevalue", "cl.value", "clval", "value"),
    "sku": ("sku", "pcode", "item code", "code", "product code", "hsn", "hsn code"),
}

_HEADER_HINTS = {
    "name", "product", "item", "medicine", "particulars", "description", "pack", "packing",
    "open", "opening", "opstk", "recd", "receipt", "purchase", "p.qty", "sale", "sales",
    "issue", "s.qty", "close", "closing", "clstk", "balance", "qty", "quantity", "mrp",
    "rate", "price", "gst", "amount", "total", "sno", "sl", "value", "hsn", "sku", "pcode",
}

_PACK_RE = re.compile(
    r"^(.*?)\s+("
    r"\d+\s*[xX*]\s*\d+[A-Za-z'\"\.]{0,5}"
    r"|\d+\s*(?:ML|GM|G|KG|LTR|L|TAB|TABS|CAP|CAPS|VIAL|VAIL|AMP|AMPS|STRIP|BOX|NOS|PCS)\.?s?"
    r"|\d+\s*['\"]\s*[sS]"
    r"|\d+[sS]"
    r"|VIAL|VAIL|BOTTLE|TUBE|SYRUP|AMP"
    r")\s*$",
    re.I,
)

_SKIP_ROW_RE = re.compile(
    r"^\s*(?:-{3,}|={3,}|total\b|grand\s*total|sub\s*total|company\s*:|page\s*:|"
    r"stock\s*(?:&|and)\s*sale|from\s*:|printed|summary|end\s*of\s*report|"
    r"\*{2,}\s*total|abbott[\s\-]|note\s*:)",
    re.I,
)


def _norm(s: Any) -> str:
    return re.sub(r"[^a-z0-9.]+", " ", str(s or "").strip().lower()).strip()


def _clean_cell(v: Any) -> str:
    if v is None:
        return ""
    if isinstance(v, float) and math.isnan(v):
        return ""
    s = str(v).strip()
    if s in ("-", "--", "nan", "NaN", "None"):
        return ""
    return s


def _to_number_or_str(val: str) -> Any:
    s = _clean_cell(val)
    if s == "":
        return 0
    cleaned = s.replace(",", "").replace("₹", "").replace("Rs.", "").replace("Rs", "").strip()
    # Collapse PDF artifact spaces inside numeric cells like "1 2 ." or "1 5 0"
    if re.fullmatch(r"-?[\d\s]+\.?\s*[\d\s]*", cleaned):
        cleaned = re.sub(r"\s+", "", cleaned)
    # Trailing dot in PDF numbers like "8." or "12."
    if re.fullmatch(r"-?\d+\.", cleaned):
        cleaned = cleaned[:-1]
    if re.fullmatch(r"-?\d+(?:\.\d+)?", cleaned):
        f = float(cleaned)
        return int(f) if f.is_integer() else round(f, 2)
    return s


def _is_numeric_like(s: str) -> bool:
    c = _clean_cell(s).replace(",", "").rstrip(".")
    return c == "" or bool(re.fullmatch(r"-?\d+(?:\.\d+)?", c))


def split_name_and_pack(raw_name: str, existing_pack: str = "") -> tuple[str, str]:
    name = re.sub(r"\s+", " ", _clean_cell(raw_name)).strip()
    pack = _clean_cell(existing_pack)
    if pack:
        return name, pack
    m = _PACK_RE.match(name)
    if m and len(m.group(1).strip()) >= 2:
        return m.group(1).strip(" -"), m.group(2).strip().upper()
    return name, ""


def _header_score(row_vals: list[Any]) -> int:
    score = 0
    non_empty = 0
    for c in row_vals:
        t = _norm(c)
        if not t:
            continue
        non_empty += 1
        words = set(t.replace(".", " ").split())
        if t in _HEADER_HINTS or (words & _HEADER_HINTS):
            score += 2
    return score if non_empty >= 2 else 0


def _detect_header_row(matrix: list[list[Any]]) -> int:
    best_idx = 0
    best_score = -1
    for i, row in enumerate(matrix[:30]):
        sc = _header_score(row)
        if sc > best_score:
            best_score = sc
            best_idx = i
    return best_idx if best_score >= 4 else 0


def _rows_from_matrix(matrix: list[list[Any]]) -> tuple[list[str], list[dict[str, str]]]:
    if not matrix:
        return [], []
    hdr_idx = _detect_header_row(matrix)
    raw_hdrs = [_clean_cell(c) or f"col_{i}" for i, c in enumerate(matrix[hdr_idx])]
    # Deduplicate header names
    seen: dict[str, int] = {}
    headers: list[str] = []
    for h in raw_hdrs:
        if h in seen:
            seen[h] += 1
            headers.append(f"{h}_{seen[h]}")
        else:
            seen[h] = 0
            headers.append(h)

    rows: list[dict[str, str]] = []
    for raw in matrix[hdr_idx + 1 :]:
        vals = [_clean_cell(c) for c in raw]
        if not any(vals):
            continue
        # Skip section dividers (only 1 non-empty text cell like "ABBOTT-ACUTE CARE") & TOTAL rows
        non_empty = [v for v in vals if v]
        first_txt = next((v for v in vals if v), "")
        if len(non_empty) == 1:
            continue
        if _SKIP_ROW_RE.search(first_txt):
            continue
        rec = {headers[i]: (vals[i] if i < len(vals) else "") for i in range(len(headers))}
        rows.append(rec)
    return headers, rows


def _parse_fixed_width_text(text: str, force_fixed_width: bool = False) -> tuple[list[str], list[dict[str, str]]]:
    """Header-anchored fixed-width slicer for TXT & PDF stock statements (preserves blank cells!)."""
    lines = [ln.rstrip("\r\n") for ln in text.splitlines() if ln.strip()]
    if not lines:
        return [], []

    # 1. Locate header line (highest number of distinct header hint tokens)
    hdr_idx = -1
    best_score = 0
    for i, ln in enumerate(lines[:40]):
        if _SKIP_ROW_RE.search(ln) and "sno" not in ln.lower() and "product" not in ln.lower():
            continue
        tokens = re.findall(r"[A-Za-z][A-Za-z0-9./%]*", ln.lower())
        hits = sum(1 for t in tokens if t.rstrip(".") in _HEADER_HINTS or t in _HEADER_HINTS)
        if hits >= 3 and hits > best_score:
            best_score = hits
            hdr_idx = i

    if hdr_idx < 0:
        return ["raw_line"], [{"raw_line": ln.strip()} for ln in lines if not _SKIP_ROW_RE.search(ln)]

    hdr_line = lines[hdr_idx]

    # Build column label spans on hdr_line, merging ONLY true multi-word labels (never distinct headers like OPENING + RECEIPT or Sales + Close!)
    raw_spans = [(m.start(), m.end(), m.group(0).strip()) for m in re.finditer(r"\S+", hdr_line)]
    _MULTI_WORD_PAIRS = {
        ("product", "name"),
        ("item", "name"),
        ("item", "description"),
        ("pack", "size"),
        ("name", "of"),
        ("of", "medicine"),
        ("sales", "rs"),
        ("sales", "val"),
        ("sales", "value"),
        ("opening", "qty"),
        ("opening", "stock"),
        ("closing", "qty"),
        ("closing", "stock"),
        ("closing", "val"),
        ("purchase", "qty"),
        ("cl", "val"),
        ("op", "stk"),
        ("cl", "stk"),
    }
    col_spans: list[tuple[int, int, str]] = []
    for st, en, tok in raw_spans:
        if col_spans:
            prev_st, prev_en, prev_tok = col_spans[-1]
            gap = st - prev_en
            pl = prev_tok.split()[-1].lower().rstrip(".")
            tl = tok.lower().rstrip(".")
            if gap == 1 and (pl, tl) in _MULTI_WORD_PAIRS:
                col_spans[-1] = (prev_st, en, f"{prev_tok} {tok}")
                continue
        col_spans.append((st, en, tok))

    headers = [c[2] for c in col_spans]
    n_cols = len(col_spans)

    # Identify Name column and numeric columns
    name_idx = next(
        (i for i, h in enumerate(headers) if any(k in _norm(h) for k in ("name", "item", "product", "medicine", "description"))),
        0,
    )
    # Build character slice bounds:
    # - For Name column, end at the midpoint? No, for fixed-width reports with right-aligned numbers,
    #   each numeric column spans from (prev_col_end) to (this_col_end + 1), while Name ends where the first numeric column starts.
    first_num_idx = next(
        (
            i for i in range(name_idx + 1, n_cols)
            if _norm(headers[i]).replace(".", "") not in ("pack", "packing", "pkg", "uom")
        ),
        n_cols,
    )

    bounds: list[tuple[int, int]] = []
    for i, (st, en, label) in enumerate(col_spans):
        if i == 0:
            left, right = 0, (col_spans[1][0] if n_cols > 1 else 9999)
        elif i == name_idx:
            left = col_spans[i - 1][1]
            right = (col_spans[i + 1][0] - 2 if i + 1 < n_cols and col_spans[i + 1][0] - en > 4 else (col_spans[i + 1][0] if i + 1 < n_cols else 9999))
        elif i >= first_num_idx:
            # Right-aligned numeric columns: slice strictly from prev header end + 1 to this header end + 1
            left = col_spans[i - 1][1] + 1 if i > first_num_idx else bounds[i - 1][1]
            right = en + 1 if i < n_cols - 1 else 9999
        else:
            left = col_spans[i - 1][1]
            right = col_spans[i + 1][0] if i + 1 < n_cols else 9999
        bounds.append((max(0, left), right))

    num_col_indices = [
        i for i, (_, _, h) in enumerate(col_spans)
        if i > name_idx and _norm(h).replace(".", "") not in ("pack", "packing", "pkg", "uom", "lstmove", "flag")
    ]

    # Pre-check layout style: true fixed-width (sethi_rewa.txt) vs compressed PDF text (ABBOTT_RESPICARE.pdf / KANTILAL.pdf)
    # In compressed PDF text, lines don't preserve header column spacing; right-to-left numeric extraction is exact!
    sample_data = [
        ln for ln in lines[hdr_idx + 1 : hdr_idx + 30]
        if not _SKIP_ROW_RE.search(ln) and re.search(r"\d", ln) and hdr_line.strip()[:16].lower() not in ln.lower()
    ]
    fw_valid = 0
    for sln in sample_data[:12]:
        spad = sln.ljust(col_spans[-1][1] + 10)
        # Check if slices in numeric columns are clean single tokens (no merged two numbers like "11   23")
        bad = False
        hits = 0
        for ci in num_col_indices:
            chunk = _clean_cell(spad[bounds[ci][0] : bounds[ci][1]])
            if not chunk:
                continue
            if re.fullmatch(r"-?\d+(?:\.\d+)?\.?", chunk.replace(",", "")):
                hits += 1
            elif len(chunk.split()) >= 2:
                bad = True
        if hits >= 2 and not bad:
            fw_valid += 1
    use_fixed_width = True if force_fixed_width else (fw_valid >= max(1, len(sample_data[:12]) // 2))

    # For true fixed-width files, detect real vertical whitespace gutters across data lines
    # so right-aligned numeric columns never split digits (e.g. sethi_rewa.txt).
    if force_fixed_width and sample_data:
        max_len = max(len(hdr_line), *(len(s) for s in sample_data))
        data_padded = [s.ljust(max_len) for s in sample_data]
        # Start scanning gutters right before the first numeric column header
        # Use data lines with ANY digits; skip lines with header text
        scan_start = max(0, (col_spans[first_num_idx][0] - 2) if first_num_idx < len(col_spans) else 0)
        # Collect clean data lines (skip title/address/date banners that would fill vertical gutters!)
        all_data = [
            ln.ljust(max_len)
            for ln in lines[hdr_idx + 1 :]
            if not _SKIP_ROW_RE.search(ln)
            and re.search(r"\d", ln)
            and hdr_line.strip()[:16].lower() not in ln.lower()
            and not re.search(r"\b(?:ph|phone|mob|gst|date|from|to|road|complex|marg|dist|report|statement|limited|ltd|pvt)\b", ln, re.I)
            and (re.match(r"^\s*\d+\s+[A-Za-z]", ln) if name_idx > 0 else True)
        ]
        if not all_data:
            all_data = [
                ln.ljust(max_len)
                for ln in lines[hdr_idx + 1 :]
                if not _SKIP_ROW_RE.search(ln) and re.search(r"\d", ln) and hdr_line.strip()[:16].lower() not in ln.lower()
            ]
        # Pad max_len across all_data too
        max_len = max(max_len, *(len(ln) for ln in all_data))
        all_data = [ln.ljust(max_len) for ln in all_data]
        gutter_ranges: list[tuple[int, int]] = []
        in_space = False
        g_st = 0
        for pos in range(scan_start, max_len):
            space_frac = sum(1 for row_s in all_data if row_s[pos] == " ") / len(all_data)
            if space_frac >= 0.995 and not in_space:
                in_space = True
                g_st = pos
            elif space_frac < 0.995 and in_space:
                in_space = False
                if pos - g_st >= 1:
                    gutter_ranges.append((g_st, pos))
        # Build intervals strictly across non-space digit columns (dropping any leading gutter before first number)
        prev = max(0, (col_spans[name_idx][0] - 2) if name_idx < len(col_spans) else 0)
        if name_idx > 0:
            bounds[0] = (0, prev)
        # Keep only gutters that separate non-empty data columns
        non_empty_intervals: list[tuple[int, int]] = []
        cur = prev
        for gs, ge in gutter_ranges:
            if gs > cur and any(row_s[cur:gs].strip() for row_s in all_data):
                non_empty_intervals.append((cur, gs))
            cur = ge
        if cur < max_len and any(row_s[cur:max_len].strip() for row_s in all_data):
            non_empty_intervals.append((cur, max_len + 5))

        target_cols = [i for i in range(name_idx, n_cols)]
        # Assign matched intervals cleanly to Name + numeric columns
        if non_empty_intervals:
            bounds[name_idx] = non_empty_intervals[0]
            num_intervals = non_empty_intervals[1:]
            num_targets = target_cols[1:]
            for k in range(min(len(num_targets), len(num_intervals))):
                bounds[num_targets[k]] = num_intervals[k]

    rows: list[dict[str, str]] = []
    for ln in lines[hdr_idx + 1 :]:
        if _SKIP_ROW_RE.search(ln):
            continue
        if hdr_line.strip()[:18].lower() in ln.lower():
            continue
        if not re.search(r"\d", ln):
            continue

        rec: dict[str, str] = {h: "" for h in headers}
        if use_fixed_width:
            padded = ln.ljust(col_spans[-1][1] + 10)
            for i, (left, right) in enumerate(bounds):
                rec[headers[i]] = _clean_cell(padded[left:right])
            # Strip leading serial number if merged into Name
            if name_idx == 0 and re.match(r"^\d{1,4}\s+", rec[headers[name_idx]]):
                rec[headers[name_idx]] = re.sub(r"^\d{1,4}\s+", "", rec[headers[name_idx]]).strip()
        else:
            # Exact right-to-left numeric token alignment for compressed PDF layouts (KANTILAL, ABBOTT_RESPICARE)
            parts = ln.split()
            if len(parts) < 3:
                continue
            tail_nums: list[str] = []
            idx_p = len(parts) - 1
            # Handle trailing '*' or date column (LstMove)
            while idx_p >= 0 and (parts[idx_p] == "*" or re.fullmatch(r"\d{2}/\d{2}/\d{2,4}", parts[idx_p])):
                idx_p -= 1
            while idx_p >= 0 and (parts[idx_p] == "-" or re.fullmatch(r"-?\d+(?:\.\d+)?\.?", parts[idx_p].replace(",", ""))):
                tail_nums.append("" if parts[idx_p] == "-" else parts[idx_p].rstrip("."))
                idx_p -= 1
            tail_nums.reverse()
            prefix = parts[: idx_p + 1]

            # Align trailing numeric cells against the rightmost numeric columns
            # (or leftmost if extra trailing columns like LstMove were stripped)
            assign_cols = [c for c in num_col_indices if _norm(headers[c]).replace(".", "") != "lstmove"]
            has_lstmove = any(_norm(h).replace(".", "") == "lstmove" for h in headers)
            if has_lstmove and len(tail_nums) == len(assign_cols):
                for ci, val in zip(assign_cols, tail_nums):
                    rec[headers[ci]] = val
            elif len(tail_nums) >= len(assign_cols):
                for ci, val in zip(assign_cols, tail_nums[-len(assign_cols) :]):
                    rec[headers[ci]] = val
            else:
                for ci, val in zip(assign_cols[: len(tail_nums)], tail_nums):
                    rec[headers[ci]] = val

            # Strip leading metadata columns before Name (Sno, Comp., RC, Pcode)
            # In ABBOTT_RESPICARE, 'RC' can be missing or combined, so keep 'ACITROM' when only 3 metadata cols precede it.
            lead_idx = 0
            while lead_idx < name_idx and lead_idx < len(prefix):
                tok = prefix[lead_idx]
                h_norm = _norm(headers[lead_idx]).replace(".", "")
                if h_norm == "pcode" and re.fullmatch(r"[A-Za-z]{4,}", tok) and tok.upper() not in ("REP", "GEN", "OTC", "DIV"):
                    break
                rec[headers[lead_idx]] = tok
                lead_idx += 1
            name_toks = prefix[lead_idx:]

            # Extract Pack token if headers contain a separate Pack column
            pack_idx = next((i for i, h in enumerate(headers) if _norm(h) in ("pack", "packing", "pkg")), None)
            if pack_idx is not None and len(name_toks) >= 2:
                rec[headers[pack_idx]] = name_toks[-1]
                name_toks = name_toks[:-1]

            rec[headers[name_idx]] = " ".join(name_toks)

        name_val = rec.get(headers[name_idx], "")
        if not name_val or not re.search(r"[A-Za-z]{2,}", name_val):
            continue
        rows.append(rec)

    return headers, rows


def _suggest_fields(headers: list[str], rows: list[dict[str, str]]) -> list[str]:
    norm_hdrs = " ".join(_norm(h) for h in headers)
    has_stock = any(k in norm_hdrs for k in ("open", "opstk", "opening")) and any(
        k in norm_hdrs for k in ("close", "clstk", "closing", "sales", "issue")
    )
    if has_stock:
        return list(PRESETS["stock_sales"])
    has_inv = any(k in norm_hdrs for k in ("mrp", "gst", "tax"))
    if has_inv:
        return list(PRESETS["invoice_mrp_gst"])
    return headers[:8] if headers else list(PRESETS["stock_sales"])


def _read_excel_or_csv(content: bytes, ext: str) -> tuple[list[str], list[dict[str, str]], str, str]:
    if ext == "csv":
        decoded = None
        for enc in ("utf-8-sig", "utf-8", "latin-1"):
            try:
                decoded = content.decode(enc)
                break
            except UnicodeDecodeError:
                continue
        text = decoded or content.decode("latin-1", errors="ignore")
        reader = csv.reader(io.StringIO(text))
        matrix = [row for row in reader]
        headers, rows = _rows_from_matrix(matrix)
        return headers, rows, "pandas-csv", text[:8000]

    engine = "xlrd" if ext == "xls" else "openpyxl"
    df = pd.read_excel(io.BytesIO(content), header=None, engine=engine)
    matrix = df.fillna("").values.tolist()
    headers, rows = _rows_from_matrix(matrix)
    raw_preview = "\n".join(" | ".join(_clean_cell(c) for c in r if _clean_cell(c)) for r in matrix[:40])
    return headers, rows, f"pandas-{ext}", raw_preview[:8000]


def parse_document_for_session(content: bytes, filename: str) -> dict:
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else "txt"
    headers: list[str] = []
    rows: list[dict[str, str]] = []
    engine = "text-fixed-width"
    raw_text = ""

    if ext in ("csv", "xlsx", "xls"):
        headers, rows, engine, raw_text = _read_excel_or_csv(content, ext)
    elif ext == "pdf":
        all_tables: list[list[Any]] = []
        page_texts: list[str] = []
        with pdfplumber.open(io.BytesIO(content)) as pdf:
            for page in pdf.pages:
                t = page.extract_text(layout=True) or ""
                if t.strip():
                    page_texts.append(t)
                for tbl in page.extract_tables() or []:
                    if tbl and len(tbl) >= 2:
                        all_tables.extend(tbl)

        raw_text = "\n".join(page_texts).strip()
        if all_tables:
            headers, rows = _rows_from_matrix(all_tables)
            engine = "pdfplumber-table"
        if not rows and len(raw_text) >= 25:
            headers, rows = _parse_fixed_width_text(raw_text)
            engine = "pdfplumber-fixed-width"
        if not rows and len(raw_text) < 25:
            # Scanned image PDF -> pypdfium2 + RapidOCR ONNX
            ocr_pages: list[str] = []
            doc = pdfium.PdfDocument(content)
            try:
                for i in range(min(len(doc), 5)):
                    bitmap = doc[i].render(scale=2.0)
                    ocr_pages.append(_ocr_image_to_text(bitmap.to_pil()))
            finally:
                doc.close()
            raw_text = "\n".join(ocr_pages).strip()
            headers, rows = _parse_fixed_width_text(raw_text)
            engine = "rapidocr-onnxruntime-pdf"
    elif ext in ("jpg", "jpeg", "png", "webp", "bmp", "tif", "tiff"):
        pil_img = Image.open(io.BytesIO(content))
        raw_text = _ocr_image_to_text(pil_img)
        headers, rows = _parse_fixed_width_text(raw_text)
        engine = "rapidocr-onnxruntime-ocr"
    else:
        for enc in ("utf-8-sig", "utf-8", "latin-1"):
            try:
                raw_text = content.decode(enc)
                break
            except UnicodeDecodeError:
                continue
        if not raw_text:
            raw_text = content.decode("latin-1", errors="ignore")
        # Check for tab or pipe delimited TXT before fixed-width
        sample_lines = [ln for ln in raw_text.splitlines()[:25] if ln.strip()]
        if sample_lines and sum(1 for ln in sample_lines if "\t" in ln) >= 3:
            matrix = [ln.split("\t") for ln in raw_text.splitlines() if ln.strip()]
            headers, rows = _rows_from_matrix(matrix)
            engine = "tsv-parser"
        else:
            headers, rows = _parse_fixed_width_text(raw_text, force_fixed_width=True)
            engine = "text-fixed-width"

    suggested = _suggest_fields(headers, rows)
    chunks = [
        " | ".join(f"{k}: {v}" for k, v in r.items() if _clean_cell(v))
        for r in rows[:500]
    ]
    return {
        "file_type": ext,
        "extraction_engine": engine,
        "detected_columns": headers,
        "suggested_fields": suggested,
        "rows": rows,
        "raw_text": raw_text[:12000],
        "chunks": chunks,
        "row_count": len(rows),
    }


def _match_field_to_column(requested_field: str, columns: list[str]) -> str | None:
    rf = _norm(requested_field)
    norm_cols = {c: _norm(c) for c in columns}

    # 1. Exact normalized match
    for col, nc in norm_cols.items():
        if nc == rf:
            return col

    # 2. Concept alias group match
    matched_concept = None
    for concept, aliases in _CONCEPTS.items():
        if rf == concept or rf in aliases or any(a in rf for a in aliases):
            matched_concept = concept
            break

    if matched_concept:
        aliases = _CONCEPTS[matched_concept]
        best_col = None
        best_rank = -1
        for col, nc in norm_cols.items():
            nc_clean = nc.rstrip(".")
            words = set(nc_clean.replace(".", " ").split())
            if nc_clean == matched_concept or nc_clean in aliases:
                rank = 100
            elif words & set(aliases):
                rank = 80
            elif any(len(a) >= 3 and a in nc_clean for a in aliases):
                rank = 60
            else:
                continue
            # Avoid mapping "sales value" / "cl.value" to quantity concepts
            if matched_concept in ("opening", "purchase", "sales", "closing") and any(
                bad in nc_clean for bad in ("val", "rs", "rtn", "return", "prev", "last")
            ):
                rank -= 50
            if rank > best_rank:
                best_rank = rank
                best_col = col
        if best_col is not None and best_rank > 20:
            return best_col

    # 3. Fuzzy similarity fallback
    best_col = None
    best_ratio = 0.0
    for col, nc in norm_cols.items():
        ratio = SequenceMatcher(None, rf, nc).ratio()
        if ratio > best_ratio:
            best_ratio = ratio
            best_col = col
    return best_col if best_ratio >= 0.58 else None


def extract_requested_fields(
    detected_columns: list[str],
    rows: list[dict[str, str]],
    requested_fields: list[str],
    raw_text: str = "",
) -> dict:
    clean_fields = [f.strip() for f in requested_fields if f.strip()]
    field_map: dict[str, str | None] = {}
    for rf in clean_fields:
        field_map[rf] = _match_field_to_column(rf, detected_columns)

    # Check if user asked for Pack Size and Name column exists (so we can split trailing pack sizes!)
    pack_field = next((f for f in clean_fields if "pack" in f.lower()), None)
    name_field = next((f for f in clean_fields if "name" in f.lower() or "product" in f.lower() or "item" in f.lower()), None)
    qty_fields = [f for f in clean_fields if any(k in f.lower() for k in ("qty", "quantity", "opening", "purchase", "sales", "closing", "stock", "mrp", "price", "rate", "total", "gst"))]

    out_rows: list[dict[str, Any]] = []
    for r in rows:
        item: dict[str, Any] = {}
        name_col = field_map.get(name_field) if name_field else None
        pack_col = field_map.get(pack_field) if pack_field else None

        split_name, split_pack = ("", "")
        if name_col and name_field:
            raw_n = r.get(name_col, "")
            raw_p = r.get(pack_col, "") if pack_col else ""
            split_name, split_pack = split_name_and_pack(raw_n, raw_p)

        for rf in clean_fields:
            col = field_map.get(rf)
            if rf == name_field and name_col:
                item[rf] = split_name
            elif rf == pack_field and (pack_col or split_pack):
                item[rf] = split_pack
            elif col is not None:
                raw_val = r.get(col, "")
                item[rf] = _to_number_or_str(raw_val) if rf in qty_fields else _clean_cell(raw_val)
            else:
                item[rf] = 0 if rf in qty_fields else ""

        # Skip blank rows without a name when a name field was requested
        if name_field and not str(item.get(name_field, "")).strip():
            continue
        out_rows.append(item)

    totals: dict[str, float] = {}
    for rf in qty_fields:
        vals = [row[rf] for row in out_rows if isinstance(row.get(rf), (int, float))]
        if vals:
            totals[rf] = round(sum(vals), 2)

    return {
        "fields": clean_fields,
        "field_mapping": field_map,
        "total_rows": len(out_rows),
        "totals": totals,
        "rows": out_rows,
    }


def rag_answer(chunks: list[str], question: str, top_k: int = 8) -> dict:
    """Retrieve top-K relevant chunks via TF/token overlap and answer via LLM or structured summary."""
    q_toks = set(re.findall(r"[a-z0-9]+", (question or "").lower()))
    scored: list[tuple[int, str]] = []
    for ch in chunks:
        c_toks = Counter(re.findall(r"[a-z0-9]+", ch.lower()))
        overlap = sum(c_toks.get(t, 0) for t in q_toks)
        if overlap > 0:
            scored.append((overlap, ch))
    scored.sort(key=lambda x: x[0], reverse=True)
    top_chunks = [c for _, c in scored[:top_k]] or chunks[:top_k]

    context = "\n".join(f"- {c}" for c in top_chunks)
    if settings.llm_provider != "fake" and context:
        try:
            ans = get_provider().complete(
                "Answer the user's question strictly using the retrieved document rows below. Be concise and exact.",
                f"Question: {question}\n\nRetrieved rows:\n{context}",
            )
            return {"answer": ans, "retrieved_chunks": top_chunks}
        except Exception:
            pass

    if not top_chunks:
        return {"answer": "No matching records found in this document.", "retrieved_chunks": []}
    return {
        "answer": f"Found {len(top_chunks)} relevant record(s) matching your query:\n" + "\n".join(f"• {c}" for c in top_chunks[:5]),
        "retrieved_chunks": top_chunks,
    }
