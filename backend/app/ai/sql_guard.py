"""Make LLM-written SQL safe: single read-only SELECT, allow-listed tables,
tenant filter forced by shadowing every table with an org-scoped CTE, row limit."""
import sqlglot
from sqlglot import exp

ALLOWED_TABLES = {"products", "orders"}


class UnsafeSQL(ValueError):
    pass


def make_safe(sql: str, row_limit: int = 200) -> str:
    try:
        statements = sqlglot.parse(sql.strip().rstrip(";"))
    except sqlglot.errors.ParseError as e:
        raise UnsafeSQL(f"Could not parse SQL: {e}") from e
    if len(statements) != 1 or statements[0] is None:
        raise UnsafeSQL("Exactly one statement is allowed")
    tree = statements[0]
    if not isinstance(tree, (exp.Select, exp.Union)):
        raise UnsafeSQL("Only SELECT statements are allowed")
    if tree.find(exp.With):
        raise UnsafeSQL("CTEs are not allowed")
    forbidden = (exp.Insert, exp.Update, exp.Delete, exp.Drop, exp.Create, exp.Alter,
                 exp.Command, exp.Pragma, exp.Attach)
    if tree.find(*forbidden):
        raise UnsafeSQL("Write/DDL operations are not allowed")
    tables = {t.name.lower() for t in tree.find_all(exp.Table)}
    if not tables:
        raise UnsafeSQL("Query must read from an allowed table")
    bad = tables - ALLOWED_TABLES
    if bad:
        raise UnsafeSQL(f"Table not allowed: {', '.join(sorted(bad))}")
    for t in tree.find_all(exp.Table):
        if t.db or t.catalog:
            raise UnsafeSQL("Schema-qualified tables are not allowed")
    # Point each table at an org-scoped CTE (different name: SQLite treats a CTE that
    # shares its source table's name as a circular reference). Keep the original name
    # as alias so qualified columns like orders.amount still resolve.
    for t in tree.find_all(exp.Table):
        original = t.name
        alias = t.alias or original
        t.set("this", exp.to_identifier(f"scoped_{original.lower()}"))
        t.set("alias", exp.TableAlias(this=exp.to_identifier(alias)))
    inner = tree.sql()
    ctes = ", ".join(
        f"scoped_{t} AS (SELECT * FROM {t} WHERE organization_id = :org_id)" for t in sorted(tables)
    )
    return f"WITH {ctes} SELECT * FROM ({inner}) AS q LIMIT {int(row_limit)}"
