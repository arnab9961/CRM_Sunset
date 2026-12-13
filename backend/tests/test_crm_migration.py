from pathlib import Path

from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, inspect

import app.models  # noqa: F401 - register every model
from app.core.database import Base

BACKEND_DIR = Path(__file__).resolve().parent.parent


def _config(url: str) -> Config:
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    config.attributes["sqlalchemy_url"] = url
    return config


def test_migrations_match_models_on_temp_sqlite(tmp_path):
    url = f"sqlite:///{(tmp_path / 'migration_check.db').as_posix()}"
    command.upgrade(_config(url), "head")

    engine = create_engine(url)
    try:
        with engine.connect() as connection:
            context = MigrationContext.configure(connection, opts={"compare_type": True})
            diff = compare_metadata(context, Base.metadata)
            assert diff == [], f"Migration and models differ: {diff}"
        tables = set(inspect(engine).get_table_names())
        assert {"crm_leads", "crm_lead_stages", "crm_call_logs", "crm_fb_leads"} <= tables
        stage_columns = {c["name"] for c in inspect(engine).get_columns("crm_lead_stages")}
        assert "funnel_order" in stage_columns
    finally:
        engine.dispose()


def test_migration_downgrade_round_trip(tmp_path):
    url = f"sqlite:///{(tmp_path / 'migration_down.db').as_posix()}"
    config = _config(url)
    command.upgrade(config, "head")
    command.downgrade(config, "59c7635ab852")
    engine = create_engine(url)
    try:
        assert "crm_leads" not in set(inspect(engine).get_table_names())
    finally:
        engine.dispose()
