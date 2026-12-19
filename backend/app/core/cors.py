import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

DEFAULT_LOCALHOST_ORIGINS = (
    "http://localhost:3000",
    "http://127.0.0.1:3000",
)


def get_allowed_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", ",".join(DEFAULT_LOCALHOST_ORIGINS))
    origins = [o.strip().rstrip("/") for o in raw.split(",") if o.strip() and o.strip() != "*"]
    return origins or list(DEFAULT_LOCALHOST_ORIGINS)


def apply_localhost_cors(app: FastAPI) -> None:
    """Allow CORS strictly for configured localhost origins."""
    app.add_middleware(
        CORSMiddleware,
        allow_origins=get_allowed_origins(),
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )
