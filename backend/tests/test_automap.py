from tests.conftest import register


def test_master_items_auto_seed_and_new_org_automaps_b2b_and_b2c(client):
    org_a = register(client, "Wholesale Corp", "a@wholesale.com")
    masters = client.get("/automap/master-items", headers=org_a).json()["items"]
    assert len(masters) >= 12

    # Org A loads B2B items with messy supplier names/abbreviations
    res = client.post(
        "/automap/org-items",
        headers=org_a,
        json={
            "business_type": "b2b",
            "auto_run": True,
            "items": [
                {
                    "source_sku": "B2B-WL-MS",
                    "source_name": "WL Optical Mouse",
                    "source_category": "Peripherals",
                    "source_unit": "box",
                    "source_description": "wireless optical mouse 2.4ghz",
                },
                {
                    "source_sku": "B2B-CHAIR-9",
                    "source_name": "Ergo Mesh Office Chair",
                    "source_category": "Furniture",
                    "source_unit": "unit",
                    "source_description": "lumbar support mesh chair",
                },
                {
                    "source_sku": "B2B-MYSTERY",
                    "source_name": "Quantum Flux Capacitor",
                    "source_category": "SciFi",
                    "source_unit": "pcs",
                    "source_description": "unknown proprietary widget",
                },
            ],
        },
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["added"] == 3
    assert data["mapping_summary"]["auto_mapped"] >= 2

    mappings = client.get("/automap/mappings", headers=org_a).json()["mappings"]
    by_sku = {m["source_sku"]: m for m in mappings}
    assert by_sku["B2B-WL-MS"]["master_item"]["master_code"] == "MST-001"
    assert by_sku["B2B-CHAIR-9"]["master_item"]["master_code"] == "MST-010"
    assert by_sku["B2B-MYSTERY"]["mapping_status"] == "unmapped"

    # Promote the unmapped item to a new Master Item so future orgs can map to it
    mystery_id = by_sku["B2B-MYSTERY"]["id"]
    promoted = client.patch(
        f"/automap/mappings/{mystery_id}",
        headers=org_a,
        json={"promote_to_master": True},
    )
    assert promoted.status_code == 200
    assert promoted.json()["mapping_status"] == "approved"
    assert promoted.json()["master_item"]["name"] == "Quantum Flux Capacitor"

    # New B2C organization joins and maps against existing + newly promoted master items
    org_b = register(client, "Retail Direct", "b@retail.com")
    res_b = client.post(
        "/automap/org-items",
        headers=org_b,
        json={
            "business_type": "b2c",
            "auto_run": True,
            "items": [
                {
                    "source_sku": "RET-QFC-1",
                    "source_name": "Quantum Flux Capacitor",
                    "source_category": "SciFi",
                }
            ],
        },
    )
    assert res_b.status_code == 200
    b_mappings = client.get("/automap/mappings", headers=org_b).json()["mappings"]
    assert len(b_mappings) == 1
    assert b_mappings[0]["master_item"]["name"] == "Quantum Flux Capacitor"
    assert b_mappings[0]["business_type"] == "b2c"


def test_automap_csv_upload_and_manual_approve(client):
    h = register(client, "B2C Shop", "shop@b2c.com")
    csv_bytes = (
        b"sku,name,category,unit,description\n"
        b"S-HUB,USB-C Multiport Hub,Accessories,pcs,usb-c dongle hdmi\n"
        b"S-LAMP,Smart LED Desk Lamp,Lighting,pcs,dimmable led lamp\n"
    )
    up = client.post(
        "/automap/org-items/upload?business_type=b2c&auto_run=true",
        files={"file": ("items.csv", csv_bytes)},
        headers=h,
    )
    assert up.status_code == 200, up.text
    assert up.json()["added"] == 2

    rows = client.get("/automap/mappings", headers=h).json()["mappings"]
    assert len(rows) == 2
    first_id = rows[0]["id"]
    patched = client.patch(
        f"/automap/mappings/{first_id}",
        headers=h,
        json={"mapping_status": "approved"},
    )
    assert patched.status_code == 200
    assert patched.json()["mapping_status"] == "approved"
