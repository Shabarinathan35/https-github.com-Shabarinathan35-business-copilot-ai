import csv
from pathlib import Path

from sqlalchemy import select

from app.ai.automapper import map_org_items
from app.core.database import SessionLocal
from app.models import MasterItem, Organization, OrgItemMapping

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def test_pharmacy_10000_master_and_10_user_items_accuracy(client):
    with open(DATA_DIR / "pharmacy_master_10000.csv", newline="", encoding="utf-8") as f:
        master_rows = list(csv.DictReader(f))
    assert len(master_rows) == 10000

    with open(DATA_DIR / "pharmacy_user_items.csv", newline="", encoding="utf-8") as f:
        user_rows = list(csv.DictReader(f))
    assert len(user_rows) == 10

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
        org = Organization(name="MedPlus Pharmacy")
        db.add(org)
        db.flush()

        org_items = [
            OrgItemMapping(
                organization_id=org.id,
                business_type="b2c",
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

        summary = map_org_items(db, org_items, masters)
        assert summary["auto_mapped"] + summary["needs_review"] == 10

        correct = 0
        for item, expected_row in zip(org_items, user_rows):
            matched_name = masters_by_id[item.master_item_id].name if item.master_item_id else None
            if matched_name == expected_row["expected_master_name"]:
                correct += 1
            else:
                print(
                    f"MISMATCH: {item.source_name!r} -> {matched_name!r} "
                    f"(expected {expected_row['expected_master_name']!r}, conf={item.confidence})"
                )

        assert correct == 10, f"Expected 10/10 accurate matches, got {correct}/10"
