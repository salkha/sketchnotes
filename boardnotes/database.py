"""The SQLite file and its versioned structure."""

import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

# Each entry upgrades the database by one version and runs once per database.
# To change the structure, add a new entry at the end. Never edit an existing
# one, because databases that already ran it won't run it again.
MIGRATIONS = [
    """
    CREATE TABLE boards (
        id         TEXT PRIMARY KEY,
        name       TEXT NOT NULL,
        content    TEXT NOT NULL,
        notes      TEXT NOT NULL,
        revision   INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
    );
    CREATE TABLE icons (
        id         TEXT PRIMARY KEY,
        name       TEXT NOT NULL,
        image      TEXT NOT NULL,
        archived   INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
    );
    """,
    """
    CREATE TABLE sessions (
        token_hash TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL
    );
    """,
]


def timestamp(moment=None):
    return (moment or datetime.now(timezone.utc)).isoformat(timespec="seconds")


class Database:
    def __init__(self, path, migrations=None):
        self.path = Path(path).resolve()
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._migrate(MIGRATIONS if migrations is None else migrations)

    @contextmanager
    def connect(self):
        """Open a connection that commits on success and rolls back on an error."""
        connection = sqlite3.connect(str(self.path), timeout=10)
        connection.row_factory = sqlite3.Row
        try:
            with connection:
                yield connection
        finally:
            connection.close()

    def _migrate(self, migrations):
        with self.connect() as db:
            current = db.execute("PRAGMA user_version").fetchone()[0]
            if current > len(migrations):
                raise RuntimeError(
                    "This database was made by a newer version of Boardnotes."
                )
            for version, script in enumerate(migrations[current:], start=current + 1):
                # The structure and version number change together or not at all.
                db.executescript(
                    f"BEGIN;\n{script}\nPRAGMA user_version = {version};\nCOMMIT;"
                )
