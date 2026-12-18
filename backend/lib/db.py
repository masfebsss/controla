"""Shared Mongo handle — import `client`/`db` from here (server.py, routers, seed.py)."""

import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING, IndexModel

load_dotenv(Path(__file__).parent.parent / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

logger = logging.getLogger(__name__)

# One entry per collection: every field a route filters, sorts, or dedupes on. Applied by ensure_indexes() at startup.
INDEXES: dict[str, list[IndexModel]] = {
    "status_checks": [IndexModel([("timestamp", DESCENDING)], name="timestamp_desc")],
    "projects": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("created_at", DESCENDING)], name="created_desc"),
    ],
    "rab_groups": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("project_id", ASCENDING), ("urutan", ASCENDING)], name="project_urutan"),
    ],
    "rab_subgroups": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("group_id", ASCENDING), ("urutan", ASCENDING)], name="group_urutan"),
        IndexModel([("project_id", ASCENDING)], name="project"),
    ],
    "rab_items": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("subgroup_id", ASCENDING), ("urutan", ASCENDING)], name="subgroup_urutan"),
        IndexModel([("project_id", ASCENDING)], name="project"),
    ],
    "transactions": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("project_id", ASCENDING), ("tanggal", DESCENDING)], name="project_tanggal"),
    ],
    "materials": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("project_id", ASCENDING)], name="project"),
    ],
    "progress_records": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("item_id", ASCENDING), ("tanggal", ASCENDING)], name="item_tanggal"),
        IndexModel([("project_id", ASCENDING)], name="project"),
    ],
    "forecasts": [IndexModel([("project_id", ASCENDING), ("created_at", DESCENDING)], name="project_waktu")],
    "addendums": [IndexModel([("project_id", ASCENDING), ("nomor", ASCENDING)], name="project_nomor")],
    "audit_logs": [IndexModel([("project_id", ASCENDING), ("waktu", DESCENDING)], name="project_waktu")],
    "users": [
        IndexModel([("email", ASCENDING)], name="email", unique=True),
        IndexModel([("clerk_user_id", ASCENDING)], name="clerk"),
    ],
    "cost_categories": [IndexModel([("kode", ASCENDING)], name="kode", unique=True)],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:  # one at a time so a bad spec skips only itself
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:  # never block boot on an index; the log line names what to fix
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)
