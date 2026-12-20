from contextlib import asynccontextmanager
from fastapi import FastAPI

from app.api import auth
from app.core.cors import apply_localhost_cors
from app.core.database import ensure_schema
import app.models  # noqa: F401


@asynccontextmanager
async def lifespan(_: FastAPI):
    ensure_schema()
    yield


app = FastAPI(title="Auth Service", version="1.0.0", lifespan=lifespan)
apply_localhost_cors(app)
app.include_router(auth.router)


@app.get("/health")
@app.post("/health")
def health():
    return {"service": "auth-service", "status": "ok"}
