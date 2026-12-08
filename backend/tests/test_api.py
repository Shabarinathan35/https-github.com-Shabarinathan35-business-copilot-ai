from app.ai.llm import FakeProvider
from tests.conftest import register


def test_register_login_and_duplicate(client):
    register(client, "X", "x@x.com")
    assert client.post("/auth/register", json={"organization_name": "Y", "email": "x@x.com",
                                               "password": "password123"}).status_code == 409
    assert client.post("/auth/login", json={"email": "x@x.com", "password": "wrong-pass"}).status_code == 401
    assert client.post("/auth/login", json={"email": "x@x.com", "password": "password123"}).status_code == 200


def test_requires_auth(client):
    assert client.get("/dashboard/sales").status_code == 401
    assert client.get("/dashboard/sales", headers={"Authorization": "Bearer junk"}).status_code == 401


def test_upload_validation_and_dedupe(client):
    h = register(client, "X", "x@x.com")
    r = client.post("/upload/orders", files={"file": ("o.csv", b"a,b\n1,2\n")}, headers=h)
    assert r.status_code == 422 and "Missing columns" in r.text
    good = b"order_id,product_sku,amount,order_date\n1,P1,10,2026-11-01\n"
    assert client.post("/upload/orders", files={"file": ("o.csv", good)}, headers=h).json()["added"] == 1
    again = client.post("/upload/orders", files={"file": ("o.csv", good)}, headers=h).json()
    assert again == {"added": 0, "skipped": 1}


def test_dashboards(client, two_tenants):
    a, b = two_tenants
    s = client.get("/dashboard/sales", headers=a).json()
    assert s["total_revenue"] == 450 and s["orders"] == 3
    assert s["by_store"][0] == {"store": "South", "revenue": 300}
    inv = client.get("/dashboard/inventory", headers=a).json()
    assert [x["sku"] for x in inv["reorder"]] == ["P1"]
    assert len(client.get("/dashboard/orders/pending", headers=a).json()["orders"]) == 1


def test_dashboard_tenant_isolation(client, two_tenants):
    a, b = two_tenants
    assert client.get("/dashboard/sales", headers=b).json()["total_revenue"] == 9999
    assert client.get("/dashboard/inventory", headers=b).json()["reorder"] == []


def test_chat_answers_from_tenant_data(client, two_tenants):
    a, b = two_tenants
    r = client.post("/ai/chat", json={"question": "total sales?"}, headers=a).json()
    assert r["rows"] == [{"total": 450.0}]
    r = client.post("/ai/chat", json={"question": "total sales?"}, headers=b).json()
    assert r["rows"] == [{"total": 9999.0}]


def test_chat_cannot_read_other_tenant_even_if_llm_tries(client, two_tenants):
    a, b = two_tenants
    from app.main import app
    app.state.fake = FakeProvider(sql="SELECT SUM(amount) AS total FROM orders WHERE organization_id = 2")
    r = client.post("/ai/chat", json={"question": "steal"}, headers=a).json()
    assert r["rows"] == [{"total": None}]  # CTE shadowing: org A only sees its own rows


def test_chat_blocks_malicious_sql(client, two_tenants):
    a, _ = two_tenants
    from app.main import app
    app.state.fake = FakeProvider(sql="DROP TABLE orders")
    r = client.post("/ai/chat", json={"question": "x"}, headers=a).json()
    assert r["sql"] is None and "safe query" in r["answer"]
    assert client.get("/dashboard/sales", headers=a).json()["orders"] == 3  # table intact


def test_chat_history_is_tenant_scoped(client, two_tenants):
    a, b = two_tenants
    client.post("/ai/chat", json={"question": "mine"}, headers=a)
    assert len(client.get("/ai/history", headers=a).json()) == 1
    assert client.get("/ai/history", headers=b).json() == []


def test_chat_join_with_qualified_columns(client, two_tenants):
    a, _ = two_tenants
    from app.main import app
    app.state.fake = FakeProvider(
        sql="SELECT p.name, SUM(orders.amount) AS rev FROM orders JOIN products p "
            "ON orders.product_sku = p.sku GROUP BY p.name ORDER BY rev DESC")
    r = client.post("/ai/chat", json={"question": "revenue by product"}, headers=a).json()
    assert r["rows"] == [{"name": "Widget", "rev": 400.0}, {"name": "Gadget", "rev": 50.0}]
