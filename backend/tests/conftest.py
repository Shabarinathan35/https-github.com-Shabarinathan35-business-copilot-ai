import os
import tempfile

_tmp = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/test.db"
os.environ["LLM_PROVIDER"] = "fake"
os.environ["JWT_SECRET"] = "test-secret-test-secret-test-secret-123"

import pytest
from fastapi.testclient import TestClient

from app.ai.llm import FakeProvider
from app.api.chat import llm_dep
from app.core.database import Base, engine
from app.main import app

ORDERS_A = b"""order_id,store,product_sku,quantity,amount,status,order_date
1,North,P1,2,100,completed,2026-11-01
2,North,P2,1,50,pending,2026-11-02
3,South,P1,1,300,completed,2026-11-03
"""
ORDERS_B = b"order_id,store,product_sku,quantity,amount,status,order_date\n9,East,P9,1,9999,completed,2026-11-01\n"
PRODUCTS_A = b"sku,name,price,stock,reorder_level\nP1,Widget,50,3,10\nP2,Gadget,50,100,10\n"


@pytest.fixture()
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    app.state.fake = FakeProvider()
    app.dependency_overrides[llm_dep] = lambda: app.state.fake
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def register(client, org, email):
    r = client.post("/auth/register", json={"organization_name": org, "email": email, "password": "password123"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture()
def two_tenants(client):
    a = register(client, "Org A", "a@a.com")
    b = register(client, "Org B", "b@b.com")
    assert client.post("/upload/orders", files={"file": ("o.csv", ORDERS_A)}, headers=a).status_code == 200
    assert client.post("/upload/products", files={"file": ("p.csv", PRODUCTS_A)}, headers=a).status_code == 200
    assert client.post("/upload/orders", files={"file": ("o.csv", ORDERS_B)}, headers=b).status_code == 200
    return a, b
