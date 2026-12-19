import csv
from pathlib import Path

from sqlalchemy import select

from app.ai.automapper import map_org_items
from app.core.database import SessionLocal
from app.models import MasterItem, Organization, OrgItemMapping

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def test_pharmacy_1000_complicated_items_accuracy(client):
    with open(DATA_DIR / "pharmacy_master_10000.csv", newline="", encoding="utf-8") as f:
        master_rows = list(csv.DictReader(f))
    with open(DATA_DIR / "pharmacy_user_1000.csv", newline="", encoding="utf-8") as f:
        user_rows = list(csv.DictReader(f))

    assert len(master_rows) == 10000
    assert len(user_rows) == 1000

    with SessionLocal() as db:
        db.bulk_save_objects(
            [
                MasterItem(
                    master_code=r["master_code"],
                    name=r["name"],
                    category=r["category"],
                    unit=r["unit"],
                    description=r["description"],
                )
                for r in master_rows
            ]
        )
        org = Organization(name="test@gmail.com Org")
        db.add(org)
        db.flush()

        org_items = [
            OrgItemMapping(
                organization_id=org.id,
                business_type="b2b",
                source_sku=r["source_sku"],
                source_name=r["source_name"],
                source_category=r["source_category"],
                source_unit=r["source_unit"],
                source_description=r["source_description"],
            )
            for r in user_rows
        ]
        db.add_all(org_items)
        db.commit()

        masters = list(db.scalars(select(MasterItem)))
        masters_by_id = {m.id: m for m in masters}
        map_org_items(db, org_items, masters)

        exact = sum(
            1
            for item, row in zip(org_items, user_rows)
            if item.master_item_id and masters_by_id[item.master_item_id].master_code == row["expected_master_code"]
        )
        assert exact >= 970, f"Expected >= 97% accuracy on 1,000 complicated items, got {exact}/1000"
