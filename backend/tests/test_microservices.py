from fastapi.testclient import TestClient

from microservices.auth_service import app as auth_app
from microservices.automap_service import app as automap_app
from microservices.copilot_service import app as copilot_app
from microservices.invoice_service import app as invoice_app
from tests.conftest import register


def test_auth_verify_and_localhost_only_cors(client):
    headers = register(client, "Micro Corp", "micro@corp.com")

    # Auth verify endpoint
    v = client.post("/auth/verify", headers=headers)
    assert v.status_code == 200
    assert v.json()["authenticated"] is True
    assert client.post("/auth/verify").status_code == 401

    # Strict localhost CORS: localhost:3000 allowed, external origin blocked
    ok_cors = client.options(
        "/health",
        headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "POST"},
    )
    assert ok_cors.headers.get("access-control-allow-origin") == "http://localhost:3000"

    bad_cors = client.options(
        "/health",
        headers={"Origin": "https://evil.example.com", "Access-Control-Request-Method": "POST"},
    )
    assert "access-control-allow-origin" not in bad_cors.headers


def test_post_sub_endpoints_and_individual_microservices(client):
    headers = register(client, "Post Org", "post@org.com")

    assert client.post("/dashboard/sales", headers=headers).status_code == 200
    assert client.post("/dashboard/inventory", headers=headers).status_code == 200
    assert client.post("/dashboard/orders/pending", headers=headers).status_code == 200
    assert client.post("/ai/history", headers=headers).status_code == 200
    assert client.post("/automap/master-items/list", headers=headers, json={"q": "", "limit": 5}).status_code == 200
    assert client.post("/automap/mappings/list", headers=headers, json={"status": "all"}).status_code == 200
    assert client.post("/invoices/config/get", headers=headers, json={"invoice_type": "purchase"}).status_code == 200
    assert client.post("/invoices/list", headers=headers, json={}).status_code == 200

    # Verify each standalone microservice health endpoint
    for svc_app, expected_name in [
        (auth_app, "auth-service"),
        (automap_app, "automap-service"),
        (invoice_app, "invoice-service"),
        (copilot_app, "copilot-service"),
    ]:
        with TestClient(svc_app) as sc:
            r = sc.post("/health")
            assert r.status_code == 200
            assert r.json()["service"] == expected_name
