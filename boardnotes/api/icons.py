"""Icons the user has added.

Removing an icon only archives it, because saved boards may still use it.
"""

import re
import uuid

from ..database import timestamp
from ..routing import ApiError, clean_name, route

MAX_IMAGE_CHARS = 700_000  # About 500 KB once encoded as base64.
IMAGE_PATTERN = re.compile(
    r"data:image/(?:png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/]+={0,2}"
)


@route("GET", "/icons")
def list_icons(request):
    with request.db.connect() as db:
        rows = db.execute(
            "SELECT id, name, image, archived FROM icons ORDER BY created_at, rowid"
        ).fetchall()
    return [{**dict(row), "archived": bool(row["archived"])} for row in rows]


@route("POST", "/icons")
def create_icon(request):
    image = request.body.get("image")
    if isinstance(image, str) and len(image) > MAX_IMAGE_CHARS:
        raise ApiError(400, "This image is too large. Use one under 500 KB.")
    if not isinstance(image, str) or not IMAGE_PATTERN.fullmatch(image):
        raise ApiError(400, "Use an SVG, PNG, JPG or WebP image.")
    name = clean_name(request.body.get("name", ""), "My icon")
    icon_id = uuid.uuid4().hex
    with request.db.connect() as db:
        db.execute(
            "INSERT INTO icons (id, name, image, created_at) VALUES (?, ?, ?, ?)",
            (icon_id, name, image, timestamp()),
        )
    return {"id": icon_id, "name": name, "image": image, "archived": False}


@route("DELETE", "/icons/{id}")
def archive_icon(request):
    return _set_archived(request, True)


@route("POST", "/icons/{id}/restore")
def restore_icon(request):
    return _set_archived(request, False)


def _set_archived(request, archived):
    icon_id = request.params["id"]
    with request.db.connect() as db:
        changed = db.execute(
            "UPDATE icons SET archived = ? WHERE id = ?", (int(archived), icon_id)
        ).rowcount
    if not changed:
        raise ApiError(404, "This icon no longer exists.")
    return {"id": icon_id, "archived": archived}
