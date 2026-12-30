import logging

from sqlalchemy import text

from app.database import engine

logger = logging.getLogger("shopstream.etl")

# Dates in the warehouse start here and run up to tomorrow (India time)
WAREHOUSE_START = "2026-01-01"
# Any fixed number works. It makes sure only one ETL run happens at a time.
LOCK_KEY = 7317001

# Day boundaries follow India time, so a late-night order counts for the
# right day.
LOCAL = "AT TIME ZONE 'Asia/Kolkata'"


class EtlBusy(Exception):
    pass


class DataQualityError(Exception):
    pass


SQL_DIM_DATE = f"""
INSERT INTO analytics.dim_date
    (date_key, full_date, year, quarter, month, month_name,
     day, day_of_week, day_name, is_weekend)
SELECT
    CAST(to_char(g.d, 'YYYYMMDD') AS integer),
    CAST(g.d AS date),
    CAST(EXTRACT(year FROM g.d) AS smallint),
    CAST(EXTRACT(quarter FROM g.d) AS smallint),
    CAST(EXTRACT(month FROM g.d) AS smallint),
    trim(to_char(g.d, 'FMMonth')),
    CAST(EXTRACT(day FROM g.d) AS smallint),
    CAST(EXTRACT(isodow FROM g.d) AS smallint),
    trim(to_char(g.d, 'FMDay')),
    EXTRACT(isodow FROM g.d) >= 6
FROM generate_series(
    CAST(:start AS timestamp),
    CAST(CAST(now() {LOCAL} AS date) + 1 AS timestamp),
    interval '1 day'
) AS g(d)
ON CONFLICT (date_key) DO NOTHING
"""

SQL_DIM_PRODUCT = """
INSERT INTO analytics.dim_product
    (product_id, name, category_name, current_price_paise, is_active, updated_at)
SELECT p.id, p.name, COALESCE(c.name, 'Uncategorised'),
       p.price_paise, p.is_active, now()
FROM products p
LEFT JOIN categories c ON c.id = p.category_id
ON CONFLICT (product_id) DO UPDATE SET
    name = EXCLUDED.name,
    category_name = EXCLUDED.category_name,
    current_price_paise = EXCLUDED.current_price_paise,
    is_active = EXCLUDED.is_active,
    updated_at = now()
"""

# Only real customers are loaded. Orders placed with the admin account
# (our own tests) are left out of the analytics.
SQL_DIM_CUSTOMER = f"""
INSERT INTO analytics.dim_customer (user_id, signup_date, first_order_date)
SELECT
    u.id,
    CAST(u.created_at {LOCAL} AS date),
    (SELECT MIN(CAST(o.created_at {LOCAL} AS date))
       FROM orders o
      WHERE o.user_id = u.id AND o.payment_status = 'paid')
FROM users u
WHERE u.role = 'customer'
ON CONFLICT (user_id) DO UPDATE SET
    first_order_date = EXCLUDED.first_order_date,
    updated_at = now()
"""

SQL_FACT = f"""
INSERT INTO analytics.fact_order_items
    (order_item_id, order_id, date_key, product_key, customer_key,
     quantity, unit_price_paise, line_revenue_paise,
     order_status, payment_status, ship_state, ship_city, ordered_at)
SELECT
    oi.id,
    o.id,
    CAST(to_char(o.created_at {LOCAL}, 'YYYYMMDD') AS integer),
    dp.product_key,
    dc.customer_key,
    oi.quantity,
    oi.unit_price_paise,
    CAST(oi.unit_price_paise AS bigint) * oi.quantity,
    o.status,
    o.payment_status,
    COALESCE(rs.state_name,
             NULLIF(initcap(trim(o.shipping_address ->> 'state')), ''),
             'Unknown'),
    NULLIF(initcap(trim(o.shipping_address ->> 'city')), ''),
    o.created_at
FROM order_items oi
JOIN orders o ON o.id = oi.order_id
JOIN analytics.dim_customer dc ON dc.user_id = o.user_id
LEFT JOIN analytics.dim_product dp ON dp.product_id = oi.product_id
LEFT JOIN analytics.ref_state rs
       ON rs.norm_key = lower(regexp_replace(
              COALESCE(o.shipping_address ->> 'state', ''), '[^a-zA-Z]', '', 'g'))
ON CONFLICT (order_item_id) DO UPDATE SET
    product_key = EXCLUDED.product_key,
    quantity = EXCLUDED.quantity,
    unit_price_paise = EXCLUDED.unit_price_paise,
    line_revenue_paise = EXCLUDED.line_revenue_paise,
    order_status = EXCLUDED.order_status,
    payment_status = EXCLUDED.payment_status,
    ship_state = EXCLUDED.ship_state,
    ship_city = EXCLUDED.ship_city
"""


def run_quality_checks(conn) -> None:
    """Compare the warehouse with the source. Any mismatch aborts the load."""
    problems = []

    source_items = conn.execute(
        text(
            """
            SELECT COUNT(*) FROM order_items oi
            JOIN orders o ON o.id = oi.order_id
            JOIN users u ON u.id = o.user_id
            WHERE u.role = 'customer'
            """
        )
    ).scalar_one()
    warehouse_items = conn.execute(
        text("SELECT COUNT(*) FROM analytics.fact_order_items")
    ).scalar_one()
    if source_items != warehouse_items:
        problems.append(
            f"row count mismatch: source {source_items}, warehouse {warehouse_items}"
        )

    source_revenue = conn.execute(
        text(
            """
            SELECT COALESCE(SUM(o.subtotal_paise), 0) FROM orders o
            JOIN users u ON u.id = o.user_id
            WHERE u.role = 'customer' AND o.payment_status = 'paid'
            """
        )
    ).scalar_one()
    warehouse_revenue = conn.execute(
        text(
            """
            SELECT COALESCE(SUM(line_revenue_paise), 0)
            FROM analytics.fact_order_items
            WHERE payment_status = 'paid'
            """
        )
    ).scalar_one()
    if int(source_revenue) != int(warehouse_revenue):
        problems.append(
            f"revenue mismatch: source {source_revenue}, warehouse {warehouse_revenue}"
        )

    bad_rows = conn.execute(
        text(
            """
            SELECT COUNT(*) FROM analytics.fact_order_items
            WHERE quantity <= 0 OR unit_price_paise < 0
            """
        )
    ).scalar_one()
    if bad_rows:
        problems.append(f"{bad_rows} rows with a bad quantity or price")

    if problems:
        raise DataQualityError("; ".join(problems))

def count_unrecognised_states(conn) -> int:
    return conn.execute(
        text(
            """
            SELECT COUNT(*) FROM analytics.fact_order_items
            WHERE ship_state NOT IN (SELECT state_name FROM analytics.ref_state)
            """
        )
    ).scalar_one()


def _finish(run_id: int, status: str, rows: int | None, message: str) -> None:
    with engine.begin() as conn:
        conn.execute(
            text(
                """
                UPDATE analytics.etl_runs
                SET finished_at = now(), status = :status,
                    rows_loaded = :rows, message = :message
                WHERE id = :id
                """
            ),
            {"status": status, "rows": rows, "message": message, "id": run_id},
        )


def run_etl() -> dict:
    # The run is logged in its own transaction, so even a failed run leaves a record
    with engine.begin() as conn:
        run_id = conn.execute(
            text(
                """
                INSERT INTO analytics.etl_runs (started_at, status)
                VALUES (now(), 'running') RETURNING id
                """
            )
        ).scalar_one()

    try:
        # Everything below is ONE transaction. If anything fails, all of it
        # is undone and the warehouse keeps its last good state.
        with engine.begin() as conn:
            got_lock = conn.execute(
                text("SELECT pg_try_advisory_xact_lock(:key)"), {"key": LOCK_KEY}
            ).scalar_one()
            if not got_lock:
                raise EtlBusy()

            conn.execute(text(SQL_DIM_DATE), {"start": WAREHOUSE_START})
            conn.execute(text(SQL_DIM_PRODUCT))
            conn.execute(text(SQL_DIM_CUSTOMER))
            rows_loaded = conn.execute(text(SQL_FACT)).rowcount
            run_quality_checks(conn)
            unrecognised = count_unrecognised_states(conn)

        note = "ok"
        if unrecognised:
            note = f"ok, but {unrecognised} items have an unrecognised state"
        _finish(run_id, "success", rows_loaded, note)
        return {"status": "success", "rows_loaded": rows_loaded}
    except EtlBusy:
        _finish(run_id, "skipped", 0, "Another run was already in progress")
        return {"status": "skipped", "message": "Another run was in progress"}
    except Exception as exc:
        logger.exception("ETL run failed")
        message = str(exc)[:500]
        _finish(run_id, "failed", None, message)
        return {"status": "failed", "message": message}


if __name__ == "__main__":
    print(run_etl())