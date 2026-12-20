from tests.conftest import register


def test_admin_multi_business_master_upload_and_dynamic_user_mapping(client):
    admin = register(client, "Platform Admin Org", "admin@platform.com")

    # 1. Seed multi-business master catalog
    seed = client.post("/automap/admin/master-items/seed-multi", headers=admin)
    assert seed.status_code == 200, seed.text
    cats = {c["business_category"]: c["count"] for c in seed.json()["categories"]}
    assert "Electronics" in cats
    assert "Pharmacy" in cats
    assert "Grocery" in cats
    assert "Hardware" in cats
    assert "Apparel" in cats

    # 2. Admin uploads a brand-new business category (AutoParts) via CSV
    master_csv = (
        b"master_code,name,category,unit,description\n"
        b"AUT-001,Bosch Spark Plug Double Iridium,Ignition,pcs,bosch spark plug iridium car engine\n"
        b"AUT-002,Castrol Edge 5W-30 Engine Oil 4L,Lubricants,can,castrol edge synthetic engine oil 5w30 4l\n"
    )
    up_master = client.post(
        "/automap/admin/master-items/upload?business_category=AutoParts",
        files={"file": ("autoparts_master.csv", master_csv)},
        headers=admin,
    )
    assert up_master.status_code == 200, up_master.text
    assert up_master.json()["added"] == 2

    # 3. User org fetches dynamic categories from Master Catalog
    user_org = register(client, "Fresh Mart Org", "mart@example.com")
    cat_res = client.post("/automap/categories/list", headers=user_org).json()["categories"]
    cat_names = {c["business_category"] for c in cat_res}
    assert {"Electronics", "Pharmacy", "Grocery", "AutoParts"} <= cat_names

    # 4. User selects Grocery and uploads messy grocery items
    grocery_csv = (
        b"sku,name,category,unit,description\n"
        b"FM-1,aashirvaad atta 5kg,Staples,bag,whole wheat flour 5kg\n"
        b"FM-2,tata iodized salt 1kg,Staples,pack,tata salt 1kg\n"
    )
    up_g = client.post(
        "/automap/org-items/upload?business_category=Grocery&business_type=b2c&auto_run=true",
        files={"file": ("grocery.csv", grocery_csv)},
        headers=user_org,
    )
    assert up_g.status_code == 200, up_g.text
    mappings = client.post(
        "/automap/mappings/list",
        headers=user_org,
        json={"business_category": "Grocery"},
    ).json()["mappings"]
    assert len(mappings) == 2
    assert all(m["master_item"]["business_category"] == "Grocery" for m in mappings)
    assert {m["master_item"]["master_code"] for m in mappings} == {"GRC-001", "GRC-002"}

    # 5. Another user selects AutoParts and maps strictly inside AutoParts
    auto_org = register(client, "Speedy Motors", "parts@motors.com")
    up_a = client.post(
        "/automap/org-items",
        headers=auto_org,
        json={
            "business_category": "AutoParts",
            "business_type": "b2b",
            "auto_run": True,
            "items": [
                {"source_sku": "M-OIL", "source_name": "castrol 5w-30 engine oil 4l", "source_category": "Lubricants"}
            ],
        },
    )
    assert up_a.status_code == 200
    a_maps = client.post(
        "/automap/mappings/list",
        headers=auto_org,
        json={"business_category": "AutoParts"},
    ).json()["mappings"]
    assert a_maps[0]["master_item"]["master_code"] == "AUT-002"

    # 6. Admin overview and delete-category
    ov = client.post("/automap/admin/overview", headers=admin).json()
    assert ov["total_orgs"] >= 3
    assert ov["total_masters"] >= 30

    deleted = client.post(
        "/automap/admin/master-items/delete-category",
        headers=admin,
        json={"business_category": "AutoParts"},
    )
    assert deleted.status_code == 200
    assert deleted.json()["deleted_count"] == 2
