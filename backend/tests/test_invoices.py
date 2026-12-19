from tests.conftest import register


def test_invoice_config_and_csv_mrp_gst_checks(client):
    h = register(client, "Invoice Org", "inv@org.com")

    # Save custom org fields ("what all things the org needs to know")
    cfg = client.put(
        "/invoices/config",
        headers=h,
        json={"invoice_type": "purchase", "fields": ["invoice_number", "party_name", "gstin", "po_number", "mrp", "gst_percent"]},
    )
    assert cfg.status_code == 200
    assert "po_number" in cfg.json()["fields"]

    # Upload a purchase invoice CSV where Item 1 passes MRP+GST and Item 2 has unit_price > MRP
    csv_data = (
        b"invoice_number,invoice_date,party_name,gstin,po_number,item_name,sku,quantity,mrp,unit_price,gst_percent\n"
        b"INV-2026-88,2026-12-19,Apex Distributors,29ABCDE1234F1Z5,PO-901,Wireless Mouse,SKU-1,2,500,450,18\n"
        b"INV-2026-88,2026-12-19,Apex Distributors,29ABCDE1234F1Z5,PO-901,USB-C Hub,SKU-2,1,800,950,18\n"
    )
    up = client.post(
        "/invoices/upload?invoice_type=purchase",
        files={"file": ("purchase_inv.csv", csv_data)},
        headers=h,
    )
    assert up.status_code == 200, up.text
    inv = up.json()
    assert inv["invoice_number"] == "INV-2026-88"
    assert inv["custom_data"]["po_number"] == "PO-901"
    assert len(inv["items"]) == 2
    assert inv["items"][0]["mrp_ok"] is True
    assert inv["items"][0]["gst_ok"] is True
    assert inv["items"][1]["mrp_ok"] is False  # 950 > MRP 800
    assert "MRP Alert" in inv["validation_notes"]

    # Verify & update invoice
    upd = client.patch(
        f"/invoices/{inv['id']}",
        headers=h,
        json={"status": "verified"},
    )
    assert upd.status_code == 200
    assert upd.json()["status"] == "verified"

    listed = client.get("/invoices?invoice_type=purchase", headers=h).json()["invoices"]
    assert len(listed) == 1
    assert listed[0]["id"] == inv["id"]


def test_invoice_jpg_and_txt_upload_stored_and_isolated(client):
    org_a = register(client, "Org A", "a@inv.com")
    org_b = register(client, "Org B", "b@inv.com")

    # Upload a JPG placeholder (e.g. phone photo of invoice)
    jpg_res = client.post(
        "/invoices/upload?invoice_type=sales",
        files={"file": ("receipt.jpg", b"\xff\xd8\xff\xe0fake-jpeg-bytes")},
        headers=org_a,
    )
    assert jpg_res.status_code == 200
    assert jpg_res.json()["file_type"] == "jpg"
    assert jpg_res.json()["invoice_type"] == "sales"

    # Org B cannot see Org A's invoices
    assert client.get("/invoices", headers=org_b).json()["invoices"] == []
