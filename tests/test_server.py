import http.client
import json
import tempfile
import threading
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

from boardnotes import auth
from boardnotes.api.boards import purge_deleted_boards
from boardnotes.database import MIGRATIONS, Database, timestamp
from boardnotes.http_server import Server, is_already_running

PUBLIC = Path(__file__).resolve().parent.parent / "public"
APP_HEADER = {"X-Boardnotes": "1"}
CONTENT = {"version": 1, "nodes": [{"id": "n1", "label": "Größe 👟"}], "edges": []}
SVG = "data:image/svg+xml;base64,PHN2Zy8+"
EMAIL = "owner@example.com"
PASSWORD = "correct horse battery"
LOGIN = auth.Login(EMAIL, auth.hash_password(PASSWORD))


class ServerTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.db = Database(Path(folder.name) / "test.db")
        self.server = Server(0, self.db, PUBLIC, LOGIN)
        self.addCleanup(self.server.server_close)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.shutdown)
        self.cookie = None
        self.login()

    def login(self, email=EMAIL, password=PASSWORD):
        self.cookie = None
        status, headers, _ = self.request(
            "POST", "/api/login", {"email": email, "password": password}, APP_HEADER
        )
        if status == 200:
            self.cookie = headers["Set-Cookie"].split(";")[0]
        return status, headers

    def request(self, method, path, body=None, headers=APP_HEADER):
        """Send a request and return (status, headers, response body as text)."""
        headers = dict(headers)
        if self.cookie:
            headers["Cookie"] = self.cookie
        connection = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=5)
        try:
            data = None if body is None else json.dumps(body)
            connection.request(method, path, data, headers)
            response = connection.getresponse()
            return response.status, response.headers, response.read().decode("utf-8")
        finally:
            connection.close()

    def send(self, method, path, body=None, headers=APP_HEADER):
        """Send a request and return (status, response body as text)."""
        status, _, text = self.request(method, path, body, headers)
        return status, text

    def api(self, method, path, body=None):
        status, text = self.send(method, "/api" + path, body)
        return status, json.loads(text)

    def create_board(self, **fields):
        return self.api("POST", "/boards", {"name": "Shop", "content": CONTENT, **fields})[1]

    # --- Boards ---

    def test_board_is_saved_and_loaded_unchanged(self):
        board = self.create_board(notes="<p>Straße 👟</p>")
        status, loaded = self.api("GET", f"/boards/{board['id']}")
        self.assertEqual(status, 200)
        self.assertEqual(loaded["content"], CONTENT)
        self.assertEqual(loaded["notes"], "<p>Straße 👟</p>")

    def test_outdated_save_is_refused(self):
        board = self.create_board()
        path = f"/boards/{board['id']}"
        new = {"name": "New", "content": CONTENT, "notes": "new", "revision": 1}
        self.assertEqual(self.api("PUT", path, new)[1]["revision"], 2)
        self.assertEqual(self.api("PUT", path, {**new, "notes": "outdated"})[0], 409)
        self.assertEqual(self.api("GET", path)[1]["notes"], "new")

    def test_deleted_board_can_be_restored(self):
        path = f"/boards/{self.create_board()['id']}"
        self.api("DELETE", path)
        self.assertEqual(self.api("GET", path)[0], 404)
        self.assertEqual(self.api("GET", "/boards")[1], [])
        save = {"name": "x", "content": CONTENT, "notes": "", "revision": 1}
        self.assertEqual(self.api("PUT", path, save)[0], 404)
        self.api("POST", f"{path}/restore")
        self.assertEqual(self.api("GET", path)[0], 200)

    def test_only_boards_deleted_long_ago_are_purged(self):
        recent, old = self.create_board()["id"], self.create_board()["id"]
        kept = self.create_board()["id"]
        self.api("DELETE", f"/boards/{recent}")
        long_ago = timestamp(datetime.now(timezone.utc) - timedelta(days=31))
        with self.db.connect() as db:
            db.execute("UPDATE boards SET deleted_at = ? WHERE id = ?", (long_ago, old))
        purge_deleted_boards(self.db)
        with self.db.connect() as db:
            remaining = {row["id"] for row in db.execute("SELECT id FROM boards")}
        self.assertEqual(remaining, {recent, kept})

    def test_invalid_boards_are_refused(self):
        for body in ({"content": []}, {"content": {"nodes": []}}, {"notes": 5}, {"name": 5}):
            self.assertEqual(self.api("POST", "/boards", body)[0], 400, body)
        self.assertEqual(self.api("GET", "/boards")[1], [])

    def test_broken_unicode_does_not_block_saving(self):
        board = self.create_board(name="Half an emoji \ud83d", notes="\ud83d")
        self.assertEqual(board["name"], "Half an emoji ?")

    # --- Icons ---

    def test_removed_icon_stays_available_to_boards(self):
        _, icon = self.api("POST", "/icons", {"name": "Logo", "image": SVG})
        self.api("DELETE", f"/icons/{icon['id']}")
        self.assertEqual(self.api("GET", "/icons")[1], [{**icon, "archived": True}])

    def test_invalid_icons_are_refused(self):
        too_large = "data:image/png;base64," + "A" * 800_000
        for image in (None, "https://example.com/a.png", "data:text/html;base64,AAAA", too_large):
            self.assertEqual(self.api("POST", "/icons", {"image": image})[0], 400)

    # --- Security ---

    def test_other_websites_cannot_read_or_change_boards(self):
        self.assertEqual(self.send("POST", "/api/boards", {}, headers={})[0], 403)
        self.assertEqual(
            self.send("GET", "/api/boards", headers={"Host": "attacker.example"})[0], 403
        )

    def test_files_outside_the_public_folder_are_not_served(self):
        self.assertEqual(self.send("GET", "/")[0], 200)
        for path in ("/../server.py", "/..%2fserver.py", "/%2e%2e/package.json", "/C:/Windows/win.ini"):
            self.assertEqual(self.send("GET", path)[0], 404, path)

    def test_unknown_addresses_and_methods(self):
        self.assertEqual(self.api("GET", "/nothing")[0], 404)
        self.assertEqual(self.api("PUT", "/boards", {})[0], 405)

    # --- Logging in ---

    def test_login_sets_a_protected_cookie(self):
        status, headers = self.login()
        self.assertEqual(status, 200)
        cookie = headers["Set-Cookie"]
        for part in ("HttpOnly", "SameSite=Strict", "Path=/"):
            self.assertIn(part, cookie)

    def test_email_is_not_case_sensitive(self):
        self.assertEqual(self.login(email="  Owner@Example.COM ")[0], 200)

    def test_without_login_nothing_private_is_served(self):
        self.cookie = None
        self.assertEqual(self.api("GET", "/boards")[0], 401)
        self.assertEqual(self.api("POST", "/boards", {"name": "x"})[0], 401)
        self.assertEqual(self.send("GET", "/js/main.js")[0], 401)
        status, headers, _ = self.request("GET", "/")
        self.assertEqual((status, headers["Location"]), (302, "/login.html"))
        for path in ("/login.html", "/js/login.js", "/styles/login.css", "/favicon.svg"):
            self.assertEqual(self.send("GET", path)[0], 200, path)
        self.assertEqual(self.api("GET", "/session")[1], {"loggedIn": False})

    def test_logged_in_user_skips_the_login_page(self):
        status, headers, _ = self.request("GET", "/login.html")
        self.assertEqual((status, headers["Location"]), (302, "/"))
        self.assertEqual(self.api("GET", "/session")[1], {"loggedIn": True})

    def test_wrong_email_or_password_is_refused(self):
        self.assertEqual(self.login(password="wrong password")[0], 401)
        self.assertEqual(self.login(email="someone@example.com")[0], 401)
        self.assertEqual(self.login(password=None)[0], 401)
        self.assertEqual(self.api("GET", "/boards")[0], 401)

    def test_login_needs_the_app_header(self):
        status, _, _ = self.request(
            "POST", "/api/login", {"email": EMAIL, "password": PASSWORD}, headers={}
        )
        self.assertEqual(status, 403)

    def test_too_many_wrong_passwords_lock_out_even_the_right_one(self):
        for _ in range(auth.MAX_FAILURES):
            self.assertEqual(self.login(password="wrong password")[0], 401)
        self.assertEqual(self.login()[0], 429)

    def test_logout_ends_the_session(self):
        old_cookie = self.cookie
        status, headers, _ = self.request("POST", "/api/logout")
        self.assertEqual(status, 200)
        self.assertIn("Max-Age=0", headers["Set-Cookie"])
        self.cookie = old_cookie  # A copied cookie stops working too.
        self.assertEqual(self.api("GET", "/boards")[0], 401)

    def test_forged_or_expired_sessions_are_refused(self):
        self.cookie = f"{auth.COOKIE_NAME}=made-up-token"
        self.assertEqual(self.api("GET", "/boards")[0], 401)
        self.login()
        with self.db.connect() as db:
            db.execute("UPDATE sessions SET expires_at = '2000-01-01T00:00:00+00:00'")
        self.assertEqual(self.api("GET", "/boards")[0], 401)

    def test_password_is_stored_only_as_a_hash(self):
        stored = auth.hash_password(PASSWORD)
        self.assertNotIn(PASSWORD, stored)
        self.assertTrue(auth.verify_password(PASSWORD, stored))
        self.assertFalse(auth.verify_password(PASSWORD + "!", stored))
        self.assertNotEqual(stored, auth.hash_password(PASSWORD))  # Each has its own salt.

    # --- Starting the app ---

    def test_second_start_finds_the_running_copy(self):
        port = self.server.server_port
        self.assertTrue(is_already_running(port, self.db))
        with self.assertRaises(OSError):
            Server(port, self.db, PUBLIC)


class WebsiteTest(ServerTest):
    """The same app as a website behind a proxy, as on Railway."""

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.db = Database(Path(folder.name) / "test.db")
        self.server = Server(0, self.db, PUBLIC, LOGIN, allowed_hosts=["boards.example.com"], public=True)
        self.addCleanup(self.server.server_close)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.shutdown)
        self.proxy_headers = {
            "Host": "boards.example.com",
            "X-Forwarded-Proto": "https",
            "X-Real-IP": "203.0.113.7",
        }
        self.cookie = None
        self.login()

    def request(self, method, path, body=None, headers=APP_HEADER):
        headers = {**self.proxy_headers, **headers}
        connection = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=5)
        if self.cookie:
            headers["Cookie"] = self.cookie
        try:
            data = None if body is None else json.dumps(body)
            connection.request(method, path, data, headers)
            response = connection.getresponse()
            return response.status, response.headers, response.read().decode("utf-8")
        finally:
            connection.close()

    def test_other_websites_cannot_read_or_change_boards(self):
        self.assertEqual(self.send("POST", "/api/boards", {}, headers={})[0], 403)
        self.assertEqual(
            self.send("GET", "/api/boards", headers={"Host": "attacker.example"})[0], 403
        )

    def test_health_check_works_from_the_hosting_service(self):
        self.cookie = None
        status, _ = self.send("GET", "/api/health", headers={"Host": "healthcheck.railway.app"})
        self.assertEqual(status, 200)

    def test_https_cookie_and_headers(self):
        status, headers = self.login()
        self.assertIn("Secure", headers["Set-Cookie"])
        self.assertIn("max-age", headers["Strict-Transport-Security"])

    def test_lockout_is_per_visitor_not_per_proxy(self):
        for _ in range(auth.MAX_FAILURES):
            self.login(password="wrong password")
        self.assertEqual(self.login()[0], 429)
        self.proxy_headers["X-Real-IP"] = "198.51.100.9"
        self.assertEqual(self.login()[0], 200)

    def test_second_start_finds_the_running_copy(self):
        pass  # Only for the app on this computer.


class MigrationTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "test.db"

    def add_board(self):
        with Database(self.path).connect() as db:
            db.execute(
                "INSERT INTO boards (id, name, content, notes, created_at, updated_at) "
                "VALUES ('b1', 'Keep me', '{}', '', '', '')"
            )

    def test_upgrades_keep_existing_boards(self):
        self.add_board()
        upgraded = [*MIGRATIONS, "ALTER TABLE boards ADD COLUMN share_code TEXT;"]
        for _ in range(2):  # The second start must not run the upgrade again.
            with Database(self.path, upgraded).connect() as db:
                row = db.execute("SELECT name, share_code FROM boards").fetchone()
                self.assertEqual(tuple(row), ("Keep me", None))

    def test_failed_upgrade_changes_nothing(self):
        self.add_board()
        broken = [*MIGRATIONS, "ALTER TABLE boards ADD COLUMN extra TEXT; NOT VALID SQL;"]
        with self.assertRaises(Exception):
            Database(self.path, broken)
        with Database(self.path).connect() as db:
            columns = [row["name"] for row in db.execute("PRAGMA table_info(boards)")]
            self.assertNotIn("extra", columns)
            self.assertEqual(db.execute("SELECT name FROM boards").fetchone()["name"], "Keep me")

    def test_newer_database_is_refused(self):
        Database(self.path, [*MIGRATIONS, "CREATE TABLE future (id TEXT);"])
        with self.assertRaisesRegex(RuntimeError, "newer version"):
            Database(self.path)


if __name__ == "__main__":
    unittest.main()
