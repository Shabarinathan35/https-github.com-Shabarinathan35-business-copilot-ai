import pytest
from app.ai.sql_guard import UnsafeSQL, make_safe


@pytest.mark.parametrize("sql", [
    "DROP TABLE orders",
    "DELETE FROM orders",
    "UPDATE orders SET amount = 0",
    "INSERT INTO orders (order_id) VALUES (1)",
    "SELECT * FROM users",
    "SELECT * FROM orders; DROP TABLE orders",
    "WITH x AS (SELECT 1) SELECT * FROM x",
    "SELECT * FROM main.orders",
    "PRAGMA table_info(orders)",
    "SELECT 1",
    "SELECT * FROM orders JOIN users ON 1=1",
    "not sql at all ((",
])
def test_rejects_unsafe(sql):
    with pytest.raises(UnsafeSQL):
        make_safe(sql)


def test_accepts_select_and_scopes_tenant():
    out = make_safe("SELECT store, SUM(amount) FROM orders GROUP BY store")
    assert "organization_id = :org_id" in out and out.endswith("LIMIT 200")


def test_scopes_all_tables_in_join():
    out = make_safe("SELECT * FROM orders o JOIN products p ON o.product_sku = p.sku")
    assert out.count("organization_id = :org_id") == 2
