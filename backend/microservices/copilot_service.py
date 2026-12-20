from contextlib import asynccontextmanager
from fastapi import FastAPI

from app.api import chat, data, extractor
from app.core.cors import apply_localhost_cors
from app.core.database import ensure_schema
import app.models  # noqa: F401


@asynccontextmanager
async def lifespan(_: FastAPI):
    ensure_schema()
    yield


app = FastAPI(title="Business Copilot & Data Service", version="1.0.0", lifespan=lifespan)
apply_localhost_cors(app)
app.include_router(data.router)
app.include_router(chat.router)
app.include_router(extractor.router)


@app.get("/health")
@app.post("/health")
def health():
    return {"service": "copilot-service", "status": "ok"}
