import io

import pandas as pd

from tests.conftest import register


def test_dynamic_extractor_upload_extract_export_and_rag(client):
    h = register(client, "West Zone Test", "wz@test.com")
    requested_fields = [
        "Name",
        "Pack Size",
        "Opening quantity",
        "Purchase quantity",
        "Sales quantity",
        "Closing quantity",
    ]

    # 1. CSV with banner rows above header (exact Janta.csv pattern)
    csv_bytes = (
        b"JANATA MEDICAL STORE,,,,,\n"
        b"Stock and Sale Statement,,,,,\n"
        b"Name,Pack,Opening,Receipt,Sales,Closing\n"
        b"ACITROM 0.5MG TAB,10'S,7,,6,1\n"
        b"BACTRIM SYRUP 50ML,50ML,10,20,5,25\n"
    )
    up_csv = client.post("/extractor/upload", files={"file": ("janta.csv", csv_bytes)}, headers=h)
    assert up_csv.status_code == 200, up_csv.text
    sid = up_csv.json()["session_id"]
    assert up_csv.json()["row_count"] == 2
    assert up_csv.json()["suggested_fields"] == requested_fields

    ext_csv = client.post(
        "/extractor/extract",
        headers=h,
        json={"session_id": sid, "fields": requested_fields},
    )
    assert ext_csv.status_code == 200, ext_csv.text
    rows = ext_csv.json()["rows"]
    assert rows[0] == {
        "Name": "ACITROM 0.5MG TAB",
        "Pack Size": "10'S",
        "Opening quantity": 7,
        "Purchase quantity": 0,
        "Sales quantity": 6,
        "Closing quantity": 1,
    }
    assert ext_csv.json()["totals"]["Closing quantity"] == 26

    # Export to XLSX & CSV
    exp_csv = client.post(
        "/extractor/export",
        headers=h,
        json={"session_id": sid, "fields": requested_fields, "format": "csv"},
    )
    assert exp_csv.status_code == 200
    assert "Opening quantity" in exp_csv.text

    exp_xlsx = client.post(
        "/extractor/export",
        headers=h,
        json={"session_id": sid, "fields": requested_fields, "format": "xlsx"},
    )
    assert exp_xlsx.status_code == 200
    assert len(exp_xlsx.content) > 1000

    # RAG Q&A over uploaded document
    ask = client.post(
        "/extractor/ask",
        headers=h,
        json={"session_id": sid, "question": "closing stock for ACITROM"},
    )
    assert ask.status_code == 200
    assert "ACITROM" in ask.json()["answer"]

    # 2. Excel (.xlsx) with trailing pack size inside ITEM DESCRIPTION
    df = pd.DataFrame(
        [
            ["M/S JAIN MEDICAL", "", "", "", ""],
            ["ITEM DESCRIPTION", "OPENING", "RECEIPT", "ISSUE", "CLOSING"],
            ["BILAGEST 20 TAB 10TAB", 10, 10, 6, 14],
            ["LIBRAX TAB 1X15", 18, 20, 14, 24],
        ]
    )
    buf = io.BytesIO()
    df.to_excel(buf, index=False, header=False)
    up_xls = client.post("/extractor/upload", files={"file": ("jain.xlsx", buf.getvalue())}, headers=h)
    assert up_xls.status_code == 200, up_xls.text
    ext_xls = client.post(
        "/extractor/extract",
        headers=h,
        json={"session_id": up_xls.json()["session_id"], "fields": requested_fields},
    ).json()
    assert ext_xls["rows"][0]["Name"] == "BILAGEST 20 TAB"
    assert ext_xls["rows"][0]["Pack Size"] == "10TAB"
    assert ext_xls["rows"][0]["Purchase quantity"] == 10
    assert ext_xls["rows"][0]["Sales quantity"] == 6
    assert ext_xls["rows"][0]["Closing quantity"] == 14

    # 3. Fixed-width TXT stock statement
    txt_bytes = (
        "SETHI PHARMA DISTRIBUTORS\n"
        "--------------------------------------------------------------------------------\n"
        " SNO. NAME OF MEDICINE                 OPENING RECEIPT  SALES  CLOSING\n"
        "--------------------------------------------------------------------------------\n"
        "   1 ACITRON 3 MG TAB                      25       20       45        0\n"
        "   2 ACITRON 4 MGTAB                       26       20       35       11\n"
        "   3 ACITRON .5MG TAB                      33                17       16\n"
        "   4 ACITRON 1MG TABLETS 10S               14       50       41       23\n"
    ).encode("utf-8")
    up_txt = client.post("/extractor/upload", files={"file": ("sethi.txt", txt_bytes)}, headers=h)
    assert up_txt.status_code == 200, up_txt.text
    ext_txt = client.post(
        "/extractor/extract",
        headers=h,
        json={"session_id": up_txt.json()["session_id"], "fields": requested_fields},
    ).json()
    assert len(ext_txt["rows"]) == 4
    assert ext_txt["rows"][1]["Opening quantity"] == 26
    assert ext_txt["rows"][1]["Sales quantity"] == 35
    assert ext_txt["rows"][1]["Closing quantity"] == 11
    assert ext_txt["rows"][3]["Pack Size"] == "10S"
