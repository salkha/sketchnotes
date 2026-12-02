"""Boards: a drawing and its notes, saved together."""

import json
import uuid
from datetime import datetime, timedelta, timezone

from ..database import timestamp
from ..routing import ApiError, clean_name, clean_text, route

KEEP_DELETED_DAYS = 30


@route("GET", "/boards")
def list_boards(request):
    with request.db.connect() as db:
        rows = db.execute(
            "SELECT id, name, updated_at FROM boards "
            "WHERE deleted_at IS NULL ORDER BY updated_at DESC, rowid DESC"
        ).fetchall()
    return [dict(row) for row in rows]


@route("POST", "/boards")
def create_board(request):
    name, content, notes = _read_fields(request.body)
    board_id, now = uuid.uuid4().hex, timestamp()
    with request.db.connect() as db:
        db.execute(
            "INSERT INTO boards (id, name, content, notes, created_at, updated_at) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (board_id, name, content, notes, now, now),
        )
    return _load(request.db, board_id)


@route("GET", "/boards/{id}")
def get_board(request):
    return _load(request.db, request.params["id"])


@route("PUT", "/boards/{id}")
def save_board(request):
    """Save only if no other tab has saved since this revision was loaded."""
    board_id, revision = request.params["id"], request.body.get("revision")
    if not isinstance(revision, int):
        raise ApiError(400, "The board revision is missing.")
    name, content, notes = _read_fields(request.body)
    now = timestamp()
    with request.db.connect() as db:
        saved = db.execute(
            "UPDATE boards SET name = ?, content = ?, notes = ?, updated_at = ?, "
            "revision = revision + 1 "
            "WHERE id = ? AND revision = ? AND deleted_at IS NULL",
            (name, content, notes, now, board_id, revision),
        ).rowcount
    if not saved:
        _load(request.db, board_id)  # Raises 404 if the board was deleted.
        raise ApiError(409, "This board was changed in another tab.")
    return {"revision": revision + 1, "updated_at": now}


@route("DELETE", "/boards/{id}")
def delete_board(request):
    return _set_deleted_at(request, timestamp())


@route("POST", "/boards/{id}/restore")
def restore_board(request):
    return _set_deleted_at(request, None)


def purge_deleted_boards(database):
    """Permanently remove boards that were deleted a while ago."""
    cutoff = datetime.now(timezone.utc) - timedelta(days=KEEP_DELETED_DAYS)
    with database.connect() as db:
        db.execute("DELETE FROM boards WHERE deleted_at < ?", (timestamp(cutoff),))


def _load(database, board_id):
    with database.connect() as db:
        row = db.execute(
            "SELECT id, name, content, notes, revision, updated_at FROM boards "
            "WHERE id = ? AND deleted_at IS NULL",
            (board_id,),
        ).fetchone()
    if row is None:
        raise ApiError(404, "This board no longer exists.")
    return {**dict(row), "content": json.loads(row["content"])}


def _set_deleted_at(request, deleted_at):
    board_id = request.params["id"]
    with request.db.connect() as db:
        changed = db.execute(
            "UPDATE boards SET deleted_at = ? WHERE id = ?", (deleted_at, board_id)
        ).rowcount
    if not changed:
        raise ApiError(404, "This board no longer exists.")
    return {"id": board_id}


def _read_fields(body):
    content = body.get("content", {"nodes": [], "edges": []})
    if (
        not isinstance(content, dict)
        or not isinstance(content.get("nodes"), list)
        or not isinstance(content.get("edges"), list)
    ):
        raise ApiError(400, "The drawing data isn't valid.")
    return (
        clean_name(body.get("name", ""), "Untitled board"),
        json.dumps(content),
        clean_text(body.get("notes", ""), "The notes must be text."),
    )
