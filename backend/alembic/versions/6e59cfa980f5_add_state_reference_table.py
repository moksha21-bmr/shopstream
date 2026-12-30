"""add state reference table

Revision ID: 6e59cfa980f5
Revises: aa952bf07cf9
Create Date: 2026-12-30 18:13:49.474264

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import re


# revision identifiers, used by Alembic.
revision: str = '6e59cfa980f5'
down_revision: Union[str, Sequence[str], None] = 'aa952bf07cf9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


STATES = {
    "Andhra Pradesh": ["ap", "andhra"],
    "Arunachal Pradesh": ["ar"],
    "Assam": ["as"],
    "Bihar": ["br"],
    "Chhattisgarh": ["cg", "chattisgarh"],
    "Goa": ["ga"],
    "Gujarat": ["gj"],
    "Haryana": ["hr"],
    "Himachal Pradesh": ["hp"],
    "Jharkhand": ["jh"],
    "Karnataka": ["ka"],
    "Kerala": ["kl"],
    "Madhya Pradesh": ["mp"],
    "Maharashtra": ["mh"],
    "Manipur": ["mn"],
    "Meghalaya": ["ml"],
    "Mizoram": ["mz"],
    "Nagaland": ["nl"],
    "Odisha": ["od", "orissa"],
    "Punjab": ["pb"],
    "Rajasthan": ["rj"],
    "Sikkim": ["sk"],
    "Tamil Nadu": ["tn"],
    "Telangana": ["ts", "tg", "telengana"],
    "Tripura": ["tr"],
    "Uttar Pradesh": ["up"],
    "Uttarakhand": ["uk", "uttaranchal"],
    "West Bengal": ["wb"],
    "Andaman and Nicobar Islands": ["an"],
    "Chandigarh": ["ch"],
    "Dadra and Nagar Haveli and Daman and Diu": ["dn", "dd", "daman and diu"],
    "Delhi": ["dl", "new delhi", "nct of delhi"],
    "Jammu and Kashmir": ["jk"],
    "Ladakh": ["la"],
    "Lakshadweep": ["ld"],
    "Puducherry": ["py", "pondicherry"],
}


def normalise(text: str) -> str:
    """Lower case, letters only: 'Andhra Pradesh!' becomes 'andhrapradesh'."""
    return re.sub(r"[^a-z]", "", text.lower())


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE analytics.ref_state (
            norm_key varchar(80) PRIMARY KEY,
            state_name varchar(100) NOT NULL
        )
        """
    )
    rows = {}
    for name, aliases in STATES.items():
        for variant in [name, *aliases]:
            rows[normalise(variant)] = name
    state_table = sa.table(
        "ref_state",
        sa.column("norm_key", sa.String),
        sa.column("state_name", sa.String),
        schema="analytics",
    )
    op.bulk_insert(
        state_table,
        [{"norm_key": key, "state_name": name} for key, name in rows.items()],
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS analytics.ref_state")