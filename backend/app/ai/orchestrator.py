import json
import time
from decimal import Decimal
from datetime import date

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.ai.llm import LLMProvider, extract_json
from app.ai.sql_guard import UnsafeSQL, make_safe
from app.core.config import settings

SCHEMA = """Tables (SQL dialect: SQLite/PostgreSQL-compatible):
products(sku, name, price, stock, reorder_level)
orders(order_id, store, product_sku, quantity, amount, status, order_date)  -- status: completed|pending|delayed|cancelled
Do NOT reference organization_id; tenant filtering is applied for you."""

SQL_SYSTEM = f"""You translate business questions into ONE read-only SQL SELECT query.
{SCHEMA}
Return ONLY JSON: {{"sql": "SELECT ..."}}. No prose, no CTEs, no writes."""

ANSWER_SYSTEM = """You are a business analyst. Answer the question using ONLY the query result provided.
Quote numbers exactly as given. If the result is empty, say no data was found. Be concise."""


def _jsonable(v):
    if isinstance(v, (date,)):
        return v.isoformat()
    if isinstance(v, Decimal):
        return float(v)
    return v


def answer_question(db: Session, llm: LLMProvider, org_id: int, question: str) -> dict:
    t0 = time.time()
    raw = llm.complete(SQL_SYSTEM, question)
    try:
        candidate = extract_json(raw)["sql"]
        safe_sql = make_safe(candidate, settings.sql_row_limit)
    except (UnsafeSQL, ValueError, KeyError) as e:
        return {"answer": f"I could not run a safe query for that question ({e}).",
                "sql": None, "rows": [], "latency_ms": int((time.time() - t0) * 1000)}
    try:
        res = db.execute(text(safe_sql), {"org_id": org_id})
        cols = list(res.keys())
        rows = [dict(zip(cols, map(_jsonable, r))) for r in res.fetchall()]
    except Exception as e:  # bad column names etc.
        return {"answer": f"The query failed: {e.__class__.__name__}.", "sql": candidate,
                "rows": [], "latency_ms": int((time.time() - t0) * 1000)}
    summary = llm.complete(ANSWER_SYSTEM, f"Question: {question}\nResult rows: {json.dumps(rows[:50])}")
    return {"answer": summary, "sql": candidate, "rows": rows,
            "latency_ms": int((time.time() - t0) * 1000)}
