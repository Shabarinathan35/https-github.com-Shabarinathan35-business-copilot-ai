from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.ai.llm import LLMProvider, get_provider
from app.ai.orchestrator import answer_question
from app.api.deps import Principal, current_principal
from app.core.config import settings
from app.core.database import get_db
from app.models import AIUsageLog, ChatMessage

router = APIRouter(prefix="/ai", tags=["ai"])


class ChatIn(BaseModel):
    question: str = Field(min_length=1, max_length=2000)


def llm_dep() -> LLMProvider:
    return get_provider()


@router.post("/chat")
def chat(body: ChatIn, p: Principal = Depends(current_principal),
         db: Session = Depends(get_db), llm: LLMProvider = Depends(llm_dep)):
    month_start = datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    used = db.scalar(select(func.count()).select_from(AIUsageLog).where(
        AIUsageLog.organization_id == p.org_id, AIUsageLog.created_at >= month_start))
    if used >= settings.monthly_question_limit:
        raise HTTPException(429, "Monthly question limit reached")
    try:
        result = answer_question(db, llm, p.org_id, body.question)
    except Exception as e:
        raise HTTPException(502, f"AI provider error: {e.__class__.__name__}")
    db.add(ChatMessage(organization_id=p.org_id, user_id=p.user_id, question=body.question,
                       sql=result["sql"], answer=result["answer"]))
    db.add(AIUsageLog(organization_id=p.org_id, user_id=p.user_id, provider=llm.name,
                      model=llm.model, latency_ms=result["latency_ms"], cost_usd=0.0))
    db.commit()
    return result


@router.post("/history")
@router.get("/history")
def history(p: Principal = Depends(current_principal), db: Session = Depends(get_db)):
    rows = db.scalars(select(ChatMessage).where(ChatMessage.organization_id == p.org_id)
                      .order_by(ChatMessage.id.desc()).limit(50)).all()
    return [{"question": m.question, "answer": m.answer, "sql": m.sql} for m in rows]
