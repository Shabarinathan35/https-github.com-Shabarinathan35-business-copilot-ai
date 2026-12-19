from contextlib import asynccontextmanager
from fastapi import FastAPI

from app.api import automap
from app.core.cors import apply_localhost_cors
from app.core.database import Base, engine
import app.models  # noqa: F401


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(engine)
    yield


app = FastAPI(title="AI Automapping Service", version="1.0.0", lifespan=lifespan)
apply_localhost_cors(app)
app.include_router(automap.router)


@app.get("/health")
@app.post("/health")
def health():
    return {"service": "automap-service", "status": "ok"}
