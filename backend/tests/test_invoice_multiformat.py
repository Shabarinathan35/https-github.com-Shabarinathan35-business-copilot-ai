import io

import pandas as pd
from PIL import Image, ImageDraw, ImageFont
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet

from app.ai.invoice_extractor import DEFAULT_ORG_FIELDS, extract_invoice_payload


def _make_invoice_image_bytes(fmt: str = "JPEG") -> bytes:
    img = Image.new("RGB", (1400, 900), "white")
    draw = ImageDraw.Draw(img)
    try:
        font_lg = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 34)
        font_md = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 24)
    except OSError:
        font_lg = ImageFont.load_default()
        font_md = ImageFont.load_default()

    draw.text((60, 40), "TAX INVOICE", fill="black", font=font_lg)
    draw.text((60, 100), "Invoice No: INV-OCR-2026", fill="black", font=font_md)
    draw.text((60, 138), "Date: 2026-12-20", fill="black", font=font_md)
    draw.text((60, 176), "Vendor: Apex Pharma Distributors", fill="black", font=font_md)
    draw.text((60, 214), "GSTIN: 29ABCDE1234F1Z5", fill="black", font=font_md)
    draw.text((60, 252), "PO No: PO-8842", fill="black", font=font_md)

    y = 330
    cols_x = [60, 560, 700, 860, 1020, 1180]
    headers = ["Item Name", "Qty", "MRP", "Rate", "GST%", "Total"]
    draw.line([(50, y - 10), (1340, y - 10)], fill="black", width=2)
    for x, h in zip(cols_x, headers):
        draw.text((x, y), h, fill="black", font=font_md)
    y += 45
    draw.line([(50, y - 10), (1340, y - 10)], fill="black", width=2)

    rows = [
        ("Dolo 650mg Tablet", "10", "35", "30", "12", "336.00"),
        ("Augmentin 625mg Tab", "2", "220", "250", "12", "560.00"),  # MRP mismatch: 250 > 220
        ("Pan-D Capsule", "5", "200", "180", "18", "1062.00"),
    ]
    for r in rows:
        for x, val in zip(cols_x, r):
            draw.text((x, y), val, fill="black", font=font_md)
        y += 50

    draw.line([(50, y + 5), (1340, y + 5)], fill="black", width=2)
    draw.text((860, y + 30), "Grand Total: 1958.00", fill="black", font=font_lg)

    buf = io.BytesIO()
    img.save(buf, format=fmt, quality=95 if fmt == "JPEG" else None)
    return buf.getvalue()


def _make_digital_pdf_bytes() -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=letter)
    styles = getSampleStyleSheet()
    story = [
        Paragraph("TAX INVOICE", styles["Title"]),
        Paragraph("Invoice No: INV-PDF-501 | Date: 2026-12-20", styles["Normal"]),
        Paragraph("Vendor: MediCore Supplies | GSTIN: 27AADCB2230M1Z2", styles["Normal"]),
        Paragraph("PO No: PO-5511", styles["Normal"]),
        Spacer(1, 16),
    ]
    data = [
        ["Item Name", "HSN", "Qty", "MRP", "Rate", "GST%", "Total"],
        ["Dolo 650mg Tablet", "3004", "10", "35", "30", "12", "336.00"],
        ["Shelcal 500mg Tablet", "3004", "4", "140", "120", "12", "537.60"],
        ["USB-C Multiport Hub", "8544", "1", "999", "1150", "18", "1357.00"],
    ]
    tbl = Table(data)
    tbl.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.75, colors.black),
                ("BACKGROUND", (0, 0), (-1, 0), colors.lightgrey),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(tbl)
    doc.build(story)
    return buf.getvalue()


def _make_scanned_pdf_bytes() -> bytes:
    jpg_bytes = _make_invoice_image_bytes("PNG")
    pil_img = Image.open(io.BytesIO(jpg_bytes)).convert("RGB")
    buf = io.BytesIO()
    pil_img.save(buf, format="PDF")
    return buf.getvalue()


def test_extract_jpg_invoice_with_rapidocr():
    content = _make_invoice_image_bytes("JPEG")
    res = extract_invoice_payload(content, "bill_photo.jpg", DEFAULT_ORG_FIELDS)
    print("JPG OCR ENGINE:", res["extraction_engine"])
    print("JPG HEADER:", res["header"])
    print("JPG ITEMS:", res["items"])
    assert res["extraction_engine"] == "rapidocr-onnxruntime-ocr"
    assert "INV-OCR-2026" in res["header"]["invoice_number"]
    assert res["header"]["gstin"] == "29ABCDE1234F1Z5"
    assert len(res["items"]) == 3
    assert any(not it["mrp_ok"] for it in res["items"])  # Augmentin 250 > MRP 220


def test_extract_digital_pdf_with_pdfplumber_table():
    content = _make_digital_pdf_bytes()
    res = extract_invoice_payload(content, "digital_inv.pdf", DEFAULT_ORG_FIELDS)
    print("PDF ENGINE:", res["extraction_engine"])
    print("PDF HEADER:", res["header"])
    print("PDF ITEMS:", res["items"])
    assert res["extraction_engine"] == "pdfplumber-table"
    assert res["header"]["invoice_number"] == "INV-PDF-501"
    assert res["header"]["gstin"] == "27AADCB2230M1Z2"
    assert len(res["items"]) == 3
    assert res["items"][2]["mrp_ok"] is False  # 1150 > MRP 999


def test_extract_scanned_pdf_with_pypdfium2_and_rapidocr():
    content = _make_scanned_pdf_bytes()
    res = extract_invoice_payload(content, "scanned_inv.pdf", DEFAULT_ORG_FIELDS)
    print("SCANNED PDF ENGINE:", res["extraction_engine"])
    print("SCANNED PDF ITEMS:", res["items"])
    assert res["extraction_engine"] == "rapidocr-onnxruntime-pdf"
    assert res["header"]["gstin"] == "29ABCDE1234F1Z5"
    assert len(res["items"]) == 3


def test_extract_csv_and_excel_invoices_cgst_sgst():
    df = pd.DataFrame(
        [
            {
                "invoice_number": "INV-XLS-77",
                "invoice_date": "2026-12-20",
                "vendor": "Prime Wholesale",
                "gstin": "29ABCDE1234F1Z5",
                "eway_bill": "EWB-99881",
                "item_name": "Wireless Mouse",
                "qty": 2,
                "mrp": 600,
                "rate": 500,
                "cgst%": 9,
                "sgst%": 9,
                "gst_amount": 180,
                "total": 1180,
            }
        ]
    )
    csv_res = extract_invoice_payload(df.to_csv(index=False).encode(), "inv.csv", ["eway_bill"])
    assert csv_res["extraction_engine"] == "pandas-csv"
    assert csv_res["custom_data"]["eway_bill"] == "EWB-99881"
    assert csv_res["items"][0]["gst_percent"] == 18.0
    assert csv_res["items"][0]["gst_ok"] is True

    buf = io.BytesIO()
    df.to_excel(buf, index=False)
    xls_res = extract_invoice_payload(buf.getvalue(), "inv.xlsx", ["eway_bill"])
    assert xls_res["extraction_engine"] == "pandas-excel"
    assert xls_res["items"][0]["line_total"] == 1180.0
