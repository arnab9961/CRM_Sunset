#!/bin/sh
set -e

# Apply the single Phase 0 migration, then run the idempotent seed.
alembic upgrade head
python -m app.seed

exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers
