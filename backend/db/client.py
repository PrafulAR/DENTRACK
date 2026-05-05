import os
from functools import lru_cache
from typing import Any

from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase


MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
MONGO_DB_NAME = os.getenv("MONGO_DB_NAME", "dentrack")


@lru_cache(maxsize=1)
def get_client() -> AsyncIOMotorClient:
    return AsyncIOMotorClient(MONGO_URI)


def get_database() -> AsyncIOMotorDatabase:
    return get_client()[MONGO_DB_NAME]


def get_users_collection() -> Any:
    return get_database()["users"]


def get_predictions_collection() -> Any:
    return get_database()["predictions"]


def get_cost_estimates_collection() -> Any:
    return get_database()["cost_estimates"]


def close_client() -> None:
    get_client().close()

