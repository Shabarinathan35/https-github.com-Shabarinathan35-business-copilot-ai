import os
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, Request, Response

from app.api import auth, automap, chat, data, extractor, invoices
from app.core.cors import apply_localhost_cors
from app.core.database import ensure_schema
import app.models  # noqa: F401

USE_HTTP_GATEWAY = os.getenv("USE_HTTP_GATEWAY", "false").lower() == "true"

SERVICE_ROUTES = (
    ("/auth", os.getenv("AUTH_SERVICE_URL", "http://127.0.0.1:8001")),
    ("/automap", os.getenv("AUTOMAP_SERVICE_URL", "http://127.0.0.1:8002")),
    ("/invoices", os.getenv("INVOICE_SERVICE_URL", "http://127.0.0.1:8003")),
    ("/ai", os.getenv("COPILOT_SERVICE_URL", "http://127.0.0.1:8004")),
    ("/dashboard", os.getenv("COPILOT_SERVICE_URL", "http://127.0.0.1:8004")),
    ("/upload", os.getenv("COPILOT_SERVICE_URL", "http://127.0.0.1:8004")),
    ("/extractor", os.getenv("COPILOT_SERVICE_URL", "http://127.0.0.1:8004")),
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    ensure_schema()
    yield


app = FastAPI(title="Business Copilot API Gateway", version="1.0.0", lifespan=lifespan)
apply_localhost_cors(app)

if USE_HTTP_GATEWAY:
    _auth_url = os.getenv("AUTH_SERVICE_URL", "http://127.0.0.1:8001").rstrip("/")

    @app.api_route("/{full_path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"])
    async def gateway_proxy(full_path: str, request: Request):
        path = "/" + full_path
        if path == "/health":
            return {"service": "api-gateway", "mode": "microservices", "status": "ok"}

        target_base = next((url for prefix, url in SERVICE_ROUTES if path.startswith(prefix)), None)
        if not target_base:
            return Response(status_code=404, content='{"detail":"Not found"}', media_type="application/json")

        # Authenticate non-public requests via Auth Service before forwarding
        if not path.startswith("/auth"):
            auth_header = request.headers.get("authorization", "")
            async with httpx.AsyncClient(timeout=15) as client:
                vr = await client.post(f"{_auth_url}/auth/verify", headers={"authorization": auth_header})
                if vr.status_code != 200:
                    return Response(status_code=vr.status_code, content=vr.content, media_type="application/json")

        body = await request.body()
        headers = {k: v for k, v in request.headers.items() if k.lower() not in ("host", "content-length")}
        async with httpx.AsyncClient(timeout=180) as client:
            upstream = await client.request(
                method=request.method,
                url=f"{target_base.rstrip('/')}{path}",
                params=request.query_params,
                headers=headers,
                content=body,
            )
        return Response(
            status_code=upstream.status_code,
            content=upstream.content,
            media_type=upstream.headers.get("content-type", "application/json"),
        )
else:
    app.include_router(auth.router)
    app.include_router(data.router)
    app.include_router(chat.router)
    app.include_router(automap.router)
    app.include_router(invoices.router)
    app.include_router(extractor.router)


@app.get("/health")
@app.post("/health")
def health():
    return {"service": "api-gateway", "mode": "microservices" if USE_HTTP_GATEWAY else "integrated", "status": "ok"}
