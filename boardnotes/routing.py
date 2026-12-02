"""Routes, requests and errors shared by all API modules."""

import re
from dataclasses import dataclass, field

from .database import Database


class ApiError(Exception):
    """An error whose message is safe to show in the app."""

    def __init__(self, status, message):
        super().__init__(message)
        self.status = status
        self.message = message


@dataclass
class Request:
    db: Database
    params: dict = field(default_factory=dict)
    body: dict = field(default_factory=dict)


_routes = []


def route(method, pattern):
    """Register an API handler, e.g. @route("GET", "/boards/{id}").

    Each {name} matches a generated id and is available in request.params.
    The handler returns data that can be sent as JSON.
    """
    regex = re.compile(re.sub(r"\{(\w+)\}", r"(?P<\1>[0-9a-f]{32})", pattern))

    def register(handler):
        _routes.append((method, regex, handler))
        return handler

    return register


def find_route(method, path):
    path_exists = False
    for route_method, regex, handler in _routes:
        match = regex.fullmatch(path)
        if match:
            if route_method == method:
                return handler, match.groupdict()
            path_exists = True
    if path_exists:
        raise ApiError(405, "Method not allowed.")
    raise ApiError(404, "Not found.")


def clean_text(value, message):
    """Check that a value is text, and replace broken Unicode SQLite would reject."""
    if not isinstance(value, str):
        raise ApiError(400, message)
    return value.encode("utf-8", "replace").decode("utf-8")


def clean_name(value, fallback):
    return clean_text(value, "The name must be text.").strip()[:120] or fallback
