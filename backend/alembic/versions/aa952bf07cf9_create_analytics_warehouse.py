"""create analytics warehouse

Revision ID: aa952bf07cf9
Revises: 585b4618d4e5
Create Date: 2026-12-29 13:05:15.427897

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'aa952bf07cf9'
down_revision: Union[str, Sequence[str], None] = '585b4618d4e5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


WAREHOUSE_DDL = [
    "CREATE SCHEMA IF NOT EXISTS analytics",
    """
    CREATE TABLE analytics.dim_date (
        date_key integer PRIMARY KEY,
        full_date date NOT NULL UNIQUE,
        year smallint NOT NULL,
        quarter smallint NOT NULL,
        month smallint NOT NULL,
        month_name varchar(10) NOT NULL,
        day smallint NOT NULL,
        day_of_week smallint NOT NULL,
        day_name varchar(10) NOT NULL,
        is_weekend boolean NOT NULL
    )
    """,
    """
    CREATE TABLE analytics.dim_product (
        product_key serial PRIMARY KEY,
        product_id integer NOT NULL UNIQUE,
        name varchar(200) NOT NULL,
        category_name varchar(100) NOT NULL,
        current_price_paise integer NOT NULL,
        is_active boolean NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
    )
    """,
    """
    CREATE TABLE analytics.dim_customer (
        customer_key serial PRIMARY KEY,
        user_id integer NOT NULL UNIQUE,
        signup_date date NOT NULL,
        first_order_date date,
        updated_at timestamptz NOT NULL DEFAULT now()
    )
    """,
    """
    CREATE TABLE analytics.fact_order_items (
        order_item_id integer PRIMARY KEY,
        order_id integer NOT NULL,
        date_key integer NOT NULL REFERENCES analytics.dim_date (date_key),
        product_key integer REFERENCES analytics.dim_product (product_key),
        customer_key integer NOT NULL REFERENCES analytics.dim_customer (customer_key),
        quantity integer NOT NULL,
        unit_price_paise integer NOT NULL,
        line_revenue_paise bigint NOT NULL,
        order_status varchar(20) NOT NULL,
        payment_status varchar(20) NOT NULL,
        ship_state varchar(100),
        ship_city varchar(100),
        ordered_at timestamptz NOT NULL
    )
    """,
    "CREATE INDEX ix_fact_order_items_date ON analytics.fact_order_items (date_key)",
    "CREATE INDEX ix_fact_order_items_product ON analytics.fact_order_items (product_key)",
    "CREATE INDEX ix_fact_order_items_customer ON analytics.fact_order_items (customer_key)",
    """
    CREATE TABLE analytics.etl_runs (
        id serial PRIMARY KEY,
        started_at timestamptz NOT NULL,
        finished_at timestamptz,
        status varchar(20) NOT NULL,
        rows_loaded integer,
        message text
    )
    """,
]


def upgrade() -> None:
    """Create the analytics warehouse."""
    for statement in WAREHOUSE_DDL:
        op.execute(statement)


def downgrade() -> None:
    """Remove the analytics warehouse."""
    op.execute("DROP SCHEMA IF EXISTS analytics CASCADE")