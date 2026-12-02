"""Serves the API and the app's files to this computer only."""

import hashlib
import json
import socketserver
import sys
import traceback
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from . import api  # noqa: F401  (registers the API routes)
from .routing import ApiError, Request, find_route, route

HOST = "127.0.0.1"
MAX_BODY_BYTES = 20 * 1024 * 1024

# Set explicitly because Windows can report the wrong type for .js files.
CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".woff2": "font/woff2",
}

CONTENT_SECURITY_POLICY = (
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; "
    "object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
)


@route("GET", "/health")
def health(request):
    return {"app": "boardnotes", "instance": _instance_id(request.db)}


class Handler(BaseHTTPRequestHandler):
    server_version = "Boardnotes"
    sys_version = ""

    def do_GET(self):
        self._respond("GET")

    def do_POST(self):
        self._respond("POST")

    def do_PUT(self):
        self._respond("PUT")

    def do_DELETE(self):
        self._respond("DELETE")

    def _respond(self, method):
        try:
            self._check_source(method)
            path = unquote(urlsplit(self.path).path)
            if path.startswith("/api/"):
                handler, params = find_route(method, path[len("/api"):])
                body = self._read_body() if method in ("POST", "PUT") else {}
                self._send_json(200, handler(Request(self.server.db, params, body)))
            elif method == "GET":
                self._send_file(path)
            else:
                raise ApiError(405, "Method not allowed.")
        except ApiError as error:
            self._send_json(error.status, {"error": error.message})
        except ConnectionError:
            pass  # The browser closed the connection.
        except Exception:
            traceback.print_exc()
            self._send_json(500, {"error": "Something went wrong in the app's server."})

    def _check_source(self, method):
        """Stop other websites from reading or changing boards."""
        port = self.server.server_port
        if self.headers.get("Host") not in (f"{HOST}:{port}", f"localhost:{port}"):
            raise ApiError(403, "Open the app at its local address.")
        if method != "GET" and self.headers.get("X-Boardnotes") != "1":
            raise ApiError(403, "Changes are only accepted from the app.")

    def _read_body(self):
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            raise ApiError(400, "The request length isn't valid.")
        if not 0 <= length <= MAX_BODY_BYTES:
            raise ApiError(413, "This board is too large to save.")
        if length == 0:
            return {}
        try:
            body = json.loads(self.rfile.read(length))
        except ValueError:
            raise ApiError(400, "The request isn't valid JSON.")
        if not isinstance(body, dict):
            raise ApiError(400, "The request isn't valid.")
        return body

    def _send_file(self, path):
        public = self.server.public
        target = (public / (path.lstrip("/") or "index.html")).resolve()
        content_type = CONTENT_TYPES.get(target.suffix.lower())
        if public not in target.parents or not content_type or not target.is_file():
            raise ApiError(404, "Not found.")
        self._send(200, content_type, target.read_bytes())

    def _send_json(self, status, payload):
        try:
            body = json.dumps(payload).encode("utf-8")
            self._send(status, "application/json; charset=utf-8", body)
        except ConnectionError:
            pass

    def _send(self, status, content_type, body):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", CONTENT_SECURITY_POLICY)
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass  # Keeps the window readable. Errors are still printed.


class Server(ThreadingHTTPServer):
    daemon_threads = True
    # On Windows, address reuse would let two copies share one port.
    allow_reuse_address = sys.platform != "win32"

    def __init__(self, port, database, public):
        self.db = database
        self.public = Path(public).resolve()
        super().__init__((HOST, port), Handler)

    def server_bind(self):
        # Skips HTTPServer's host name lookup, which is slow on some networks.
        socketserver.TCPServer.server_bind(self)
        self.server_name, self.server_port = self.server_address[:2]


def is_already_running(port, database):
    """Check whether this port belongs to a copy of the app using this database."""
    # An empty ProxyHandler keeps a company proxy from handling this local request.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(f"http://{HOST}:{port}/api/health", timeout=2) as response:
            return json.load(response) == {
                "app": "boardnotes",
                "instance": _instance_id(database),
            }
    except (OSError, ValueError):
        return False


def _instance_id(database):
    return hashlib.sha256(str(database.path).lower().encode("utf-8")).hexdigest()[:16]
