import logging

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import text
from sqlalchemy.exc import ProgrammingError
from sqlalchemy.orm import Session

from app import etl
from app.database import get_db
from app.deps import require_admin

logger = logging.getLogger("shopstream.analytics")

router = APIRouter(
    prefix="/admin/analytics",
    tags=["analytics"],
    dependencies=[Depends(require_admin)],
)

NOT_READY = "The analytics warehouse has not been set up yet"

# "Today" follows India time, to match how the ETL assigns orders to days
TODAY = "CAST(now() AT TIME ZONE 'Asia/Kolkata' AS date)"

# Every query below counts PAID orders only, inside the chosen period.
IN_PERIOD = f"""
    f.payment_status = 'paid'
    AND d.full_date > {TODAY} - CAST(:days AS integer)
    AND d.full_date <= {TODAY}
"""

SQL_KPIS = f"""
SELECT
    CASE WHEN d.full_date > {TODAY} - CAST(:days AS integer)
         THEN 'current' ELSE 'previous' END AS period,
    CAST(COALESCE(SUM(f.line_revenue_paise), 0) AS bigint) AS revenue_paise,
    COUNT(DISTINCT f.order_id) AS orders,
    CAST(COALESCE(SUM(f.quantity), 0) AS bigint) AS units,
    COUNT(DISTINCT f.customer_key) AS customers
FROM analytics.fact_order_items f
JOIN analytics.dim_date d ON d.date_key = f.date_key
WHERE f.payment_status = 'paid'
  AND d.full_date > {TODAY} - 2 * CAST(:days AS integer)
  AND d.full_date <= {TODAY}
GROUP BY 1
"""

SQL_TREND = f"""
WITH days AS (
    SELECT CAST(g AS date) AS day
    FROM generate_series(
        CAST({TODAY} - (CAST(:days AS integer) - 1) AS timestamp),
        CAST({TODAY} AS timestamp),
        interval '1 day'
    ) AS g
)
SELECT days.day AS day,
       CAST(COALESCE(SUM(f.line_revenue_paise), 0) AS bigint) AS revenue_paise,
       COUNT(DISTINCT f.order_id) AS orders
FROM days
LEFT JOIN analytics.fact_order_items f
       ON f.date_key = CAST(to_char(days.day, 'YYYYMMDD') AS integer)
      AND f.payment_status = 'paid'
GROUP BY days.day
ORDER BY days.day
"""

SQL_TOP_PRODUCTS = f"""
SELECT COALESCE(p.name, 'Removed product') AS name,
       COALESCE(p.category_name, 'Uncategorised') AS category,
       CAST(SUM(f.quantity) AS bigint) AS units,
       CAST(SUM(f.line_revenue_paise) AS bigint) AS revenue_paise
FROM analytics.fact_order_items f
JOIN analytics.dim_date d ON d.date_key = f.date_key
LEFT JOIN analytics.dim_product p ON p.product_key = f.product_key
WHERE {IN_PERIOD}
GROUP BY 1, 2
ORDER BY revenue_paise DESC, name
LIMIT 5
"""

SQL_CATEGORIES = f"""
SELECT COALESCE(p.category_name, 'Uncategorised') AS category,
       CAST(SUM(f.quantity) AS bigint) AS units,
       CAST(SUM(f.line_revenue_paise) AS bigint) AS revenue_paise
FROM analytics.fact_order_items f
JOIN analytics.dim_date d ON d.date_key = f.date_key
LEFT JOIN analytics.dim_product p ON p.product_key = f.product_key
WHERE {IN_PERIOD}
GROUP BY 1
ORDER BY revenue_paise DESC
"""

SQL_STATES = f"""
SELECT COALESCE(f.ship_state, 'Unknown') AS state,
       COUNT(DISTINCT f.order_id) AS orders,
       CAST(SUM(f.line_revenue_paise) AS bigint) AS revenue_paise
FROM analytics.fact_order_items f
JOIN analytics.dim_date d ON d.date_key = f.date_key
WHERE {IN_PERIOD}
GROUP BY 1
ORDER BY revenue_paise DESC
LIMIT 6
"""

SQL_CUSTOMERS = f"""
SELECT
    COUNT(DISTINCT CASE WHEN c.first_order_date > {TODAY} - CAST(:days AS integer)
                        THEN c.customer_key END) AS new_customers,
    COUNT(DISTINCT CASE WHEN c.first_order_date <= {TODAY} - CAST(:days AS integer)
                        THEN c.customer_key END) AS returning_customers
FROM analytics.fact_order_items f
JOIN analytics.dim_date d ON d.date_key = f.date_key
JOIN analytics.dim_customer c ON c.customer_key = f.customer_key
WHERE {IN_PERIOD}
"""

SQL_LAST_RUN = """
SELECT status, started_at, finished_at, rows_loaded, message
FROM analytics.etl_runs ORDER BY id DESC LIMIT 1
"""

SQL_LAST_SUCCESS = """
SELECT MAX(finished_at) FROM analytics.etl_runs WHERE status = 'success'
"""


def period_values(rows, name: str) -> dict:
    base = {"revenue_paise": 0, "orders": 0, "units": 0, "customers": 0}
    row = next((r for r in rows if r["period"] == name), None)
    return {key: int(row[key]) for key in base} if row else base


def as_dicts(rows) -> list[dict]:
    return [dict(row) for row in rows]


@router.get("")
def get_analytics(
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db),
):
    params = {"days": days}
    try:
        kpi_rows = db.execute(text(SQL_KPIS), params).mappings().all()
        trend = db.execute(text(SQL_TREND), params).mappings().all()
        top_products = db.execute(text(SQL_TOP_PRODUCTS), params).mappings().all()
        categories = db.execute(text(SQL_CATEGORIES), params).mappings().all()
        states = db.execute(text(SQL_STATES), params).mappings().all()
        customers = db.execute(text(SQL_CUSTOMERS), params).mappings().one()
        last_run = db.execute(text(SQL_LAST_RUN)).mappings().first()
        last_success = db.execute(text(SQL_LAST_SUCCESS)).scalar()
    except ProgrammingError:
        logger.exception("Analytics query failed")
        db.rollback()
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, NOT_READY)

    return {
        "days": days,
        "kpis": {
            "current": period_values(kpi_rows, "current"),
            "previous": period_values(kpi_rows, "previous"),
        },
        "trend": as_dicts(trend),
        "top_products": as_dicts(top_products),
        "categories": as_dicts(categories),
        "states": as_dicts(states),
        "customers": {
            "new": int(customers["new_customers"]),
            "returning": int(customers["returning_customers"]),
        },
        "last_run": dict(last_run) if last_run else None,
        "last_success_at": last_success,
    }


@router.post("/refresh")
def refresh_analytics():
    """Run the ETL now. Safe to call repeatedly."""
    try:
        return etl.run_etl()
    except ProgrammingError:
        logger.exception("ETL could not start")
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, NOT_READY)