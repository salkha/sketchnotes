"""Serves the API and the app's files, after logging in.

Runs on this computer by default. With `public=True` it runs as a website behind
a hosting service's proxy (such as Railway), which provides HTTPS.
"""

import hashlib
import json
import socketserver
import sys
import traceback
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from http.cookies import CookieError, SimpleCookie
from urllib.parse import unquote, urlsplit

from . import api  # noqa: F401  (registers the API routes)
from . import auth
from .routing import ApiError, Request, find_route, route

HOST = "127.0.0.1"  # Only this computer can connect.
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
    "object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
)

# Files the login page needs. Everything else needs a login.
LOGIN_PAGE = "/login.html"
OPEN_FILES = {LOGIN_PAGE, "/favicon.svg", "/js/login.js"}
OPEN_FOLDERS = ("/styles/", "/fonts/")
OPEN_API = {"/health", "/login", "/logout", "/session"}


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
            logged_in = auth.session_is_valid(self.server.db, self._session_token())
            if path.startswith("/api/"):
                api_path = path[len("/api"):]
                if api_path in ("/login", "/logout", "/session"):
                    return self._handle_login(method, api_path, logged_in)
                if not logged_in and api_path not in OPEN_API:
                    raise ApiError(401, "Please log in.")
                handler, params = find_route(method, api_path)
                body = self._read_body() if method in ("POST", "PUT") else {}
                self._send_json(200, handler(Request(self.server.db, params, body)))
            elif method == "GET":
                if path == LOGIN_PAGE and logged_in:
                    return self._redirect("/")
                if not logged_in and not self._is_open_file(path):
                    if path in ("/", "/index.html"):
                        return self._redirect(LOGIN_PAGE)
                    raise ApiError(401, "Please log in.")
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
        host = self.headers.get("Host") or ""
        if self.server.public:
            allowed = self.server.allowed_hosts
            # The hosting service checks health with its own address.
            if allowed and host.split(":")[0].lower() not in allowed and self.path != "/api/health":
                raise ApiError(403, "Open the app at its own address.")
        else:
            port = self.server.server_port
            if host not in (f"{HOST}:{port}", f"localhost:{port}"):
                raise ApiError(403, "Open the app at its local address.")
        # Other websites can't send this header without the server allowing it.
        if method != "GET" and self.headers.get("X-Boardnotes") != "1":
            raise ApiError(403, "Changes are only accepted from the app.")

    @staticmethod
    def _is_open_file(path):
        return path in OPEN_FILES or (path.startswith(OPEN_FOLDERS) and ".." not in path)

    def _handle_login(self, method, api_path, logged_in):
        db = self.server.db
        if api_path == "/session" and method == "GET":
            return self._send_json(200, {"loggedIn": logged_in})
        if method != "POST":
            raise ApiError(405, "Method not allowed.")
        if api_path == "/logout":
            auth.end_session(db, self._session_token())
            return self._send_json(200, {"loggedIn": False}, cookie=self._cookie("", 0))

        address = self._client_address()
        wait = self.server.throttle.seconds_left(address)
        if wait:
            minutes = (wait + 59) // 60
            raise ApiError(429, f"Too many wrong tries. Try again in {minutes} minute{'s' * (minutes != 1)}.")
        body = self._read_body()
        login = self.server.login
        if login is None or not login.check(body.get("email"), body.get("password")):
            self.server.throttle.failed(address)
            raise ApiError(401, "The email or password is wrong.")
        self.server.throttle.succeeded(address)
        token = auth.create_session(db)
        max_age = auth.SESSION_DAYS * 24 * 60 * 60
        return self._send_json(200, {"loggedIn": True}, cookie=self._cookie(token, max_age))

    def _client_address(self):
        """The visitor's address. Behind a proxy, it's in a header the proxy sets."""
        if self.server.public:
            real_ip = (self.headers.get("X-Real-IP") or "").strip()
            if real_ip:
                return real_ip
            # The proxy adds the address it saw last; earlier ones could be made up.
            forwarded = (self.headers.get("X-Forwarded-For") or "").split(",")[-1].strip()
            if forwarded:
                return forwarded
        return self.client_address[0]

    def _is_https(self):
        return self.server.public and self.headers.get("X-Forwarded-Proto") == "https"

    def _session_token(self):
        try:
            morsel = SimpleCookie(self.headers.get("Cookie") or "").get(auth.COOKIE_NAME)
        except CookieError:
            return None
        return morsel.value if morsel else None

    def _cookie(self, value, max_age):
        cookie = f"{auth.COOKIE_NAME}={value}; Path=/; Max-Age={max_age}; HttpOnly; SameSite=Strict"
        if self._is_https():
            cookie += "; Secure"
        return cookie

    def _redirect(self, location):
        self.send_response(302)
        self.send_header("Location", location)
        self.send_header("Content-Length", "0")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()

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
        files = self.server.files
        target = (files / (path.lstrip("/") or "index.html")).resolve()
        content_type = CONTENT_TYPES.get(target.suffix.lower())
        if files not in target.parents or not content_type or not target.is_file():
            raise ApiError(404, "Not found.")
        self._send(200, content_type, target.read_bytes())

    def _send_json(self, status, payload, cookie=None):
        try:
            body = json.dumps(payload).encode("utf-8")
            self._send(status, "application/json; charset=utf-8", body, cookie)
        except ConnectionError:
            pass

    def _send(self, status, content_type, body, cookie=None):
        self.send_response(status)
        if cookie:
            self.send_header("Set-Cookie", cookie)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", CONTENT_SECURITY_POLICY)
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        if self._is_https():
            self.send_header("Strict-Transport-Security", "max-age=31536000")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass  # Keeps the window readable. Errors are still printed.


class Server(ThreadingHTTPServer):
    daemon_threads = True
    # On Windows, address reuse would let two copies share one port.
    allow_reuse_address = sys.platform != "win32"

    def __init__(self, port, database, files, login=None, host=HOST, allowed_hosts=(), public=None):
        """`files` is the folder with the app's files. Any `host` other than
        HOST runs the app as a website (or set `public`). `allowed_hosts` limits which addresses
        it answers to, such as its Railway domain. Empty means any."""
        self.db = database
        self.files = Path(files).resolve()
        self.login = login
        self.throttle = auth.Throttle()
        self.public = host != HOST if public is None else public
        self.allowed_hosts = {name.lower() for name in allowed_hosts if name}
        super().__init__((host, port), Handler)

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
