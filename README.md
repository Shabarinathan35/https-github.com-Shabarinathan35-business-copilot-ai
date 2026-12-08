# Business Copilot AI (open source)

Multi-tenant business analytics with a natural-language assistant. No paid APIs: the LLM is an
open-weights model served locally by [Ollama](https://ollama.com).

## Run
```bash
cp .env.example .env            # set JWT_SECRET
docker compose up -d
docker compose exec ollama ollama pull qwen2.5:7b-instruct
# Frontend: http://localhost:3000
# API docs: http://localhost:8000/docs
```
Local dev without Docker:
```bash
# Terminal 1 (Backend on :8000; uses SQLite, set LLM_PROVIDER=fake to run without Ollama)
cd backend && pip install -r requirements.txt && uvicorn app.main:app --reload

# Terminal 2 (Frontend on :3000, proxies /api/* to http://127.0.0.1:8000)
cd frontend && npm install && npm run dev
```

## What is implemented
- **Next.js Frontend (`frontend/`)**: Auth (Create Org / Sign In), Sales & Inventory Dashboards, CSV/Excel Upload with sample templates, and AI Business Copilot chat with SQL inspector
- Register (creates organization + owner), login, JWT, role checks
- CSV/Excel upload for orders and products (validated, de-duplicated, 10 MB cap)
- SQL-only dashboards: sales, inventory reorder, pending/delayed orders
- AI chat: question -> LLM writes SQL -> **SQL guard** -> run -> LLM summarizes the result rows
- Per-org monthly question limit, chat history, usage log (cost always $0)

## Safety model for AI SQL (`app/ai/sql_guard.py`)
Single SELECT only; allow-listed tables (`products`, `orders`); no CTEs, no schema-qualified names;
each table is replaced with an organization-scoped CTE so the model cannot read another tenant even
if it writes `organization_id = 2`; forced row limit. Covered by tests.

## Not yet built
Document RAG (pgvector), scheduled reports, billing, Alembic migrations,
email invites. Tested on SQLite only; run the suite against PostgreSQL before deploying.

## Tests
`cd backend && pytest`
