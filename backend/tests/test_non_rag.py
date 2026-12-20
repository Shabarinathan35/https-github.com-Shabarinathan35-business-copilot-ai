import io

import pandas as pd

from tests.conftest import register


def test_non_rag_duckdb_suggestions_and_automap_flow(client):
    h = register(client, "Non RAG Org", "nonrag@test.com")
    fields = [
        "Name",
        "Pack Size",
        "Opening quantity",
        "Purchase quantity",
        "Sales quantity",
        "Closing quantity",
    ]

    csv_bytes = (
        b"JANATA MEDICAL STORE,,,,,\n"
        b"Name,Pack,Opening,Receipt,Sales,Closing\n"
        b"ACITROM 0.5MG TAB,10'S,7,0,6,1\n"
        b"DOLO 650 TAB,15'S,100,50,120,30\n"
        b"PAN D CAP,10'S,20,10,5,25\n"
    )
    up = client.post("/extractor/upload?engine=non_rag", files={"file": ("stock.csv", csv_bytes)}, headers=h)
    assert up.status_code == 200, up.text
    body = up.json()
    sid = body["session_id"]

    # Proactive profiler & suggestion pills
    profile = body["profile"]
    assert profile["document_type"] == "Stock & Sales Statement"
    assert len(profile["suggestion_pills"]) >= 3
    assert "balanced" in profile["clarifying_question"].lower()

    # Pydantic schema validation on extract
    ext = client.post("/extractor/extract", headers=h, json={"session_id": sid, "fields": fields, "mode": "non_rag"})
    assert ext.status_code == 200, ext.text
    assert ext.json()["schema_accuracy_pct"] == 100.0
    assert ext.json()["validation_engine"] == "pydantic-dynamic-schema"

    # DuckDB exact analytics beats classic RAG on sums & audits
    ans_sum = client.post(
        "/extractor/ask",
        headers=h,
        json={"session_id": sid, "question": "What is the total closing quantity?", "mode": "non_rag"},
    )
    assert ans_sum.status_code == 200, ans_sum.text
    assert ans_sum.json()["engine"] == "duckdb-exact-analytics"
    assert "56" in ans_sum.json()["answer"]

    ans_mis = client.post(
        "/extractor/ask",
        headers=h,
        json={"session_id": sid, "question": "How many items have mismatched closing stock?", "mode": "non_rag"},
    )
    assert ans_mis.status_code == 200
    assert "0 mismatched" in ans_mis.json()["answer"].lower()

    # Send extracted items directly to AI Item Automapping & bulk approve
    sent = client.post(
        "/extractor/send-to-automap",
        headers=h,
        json={"session_id": sid, "business_category": "Pharmacy", "business_type": "b2b"},
    )
    assert sent.status_code == 200, sent.text
    assert sent.json()["added"] == 3

    bulk = client.post(
        "/automap/mappings/bulk-approve",
        headers=h,
        json={"approve_all_matched": True},
    )
    assert bulk.status_code == 200, bulk.text
    assert bulk.json()["total_matched"] >= 0
