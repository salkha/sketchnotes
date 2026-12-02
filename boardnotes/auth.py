"""The login: one account, password hashes, sessions and protection against guessing."""

import hashlib
import hmac
import json
import os
import secrets
import threading
import time
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from .database import timestamp

COOKIE_NAME = "boardnotes_session"
SESSION_DAYS = 14
MIN_PASSWORD_LENGTH = 10

# Settings for scrypt, a password hash that is slow on purpose to make guessing costly.
SCRYPT_N, SCRYPT_R, SCRYPT_P = 2**15, 8, 1
SCRYPT_MAXMEM = 64 * 1024 * 1024

# After this many wrong passwords from one address, it has to wait.
MAX_FAILURES = 5
LOCKOUT_SECONDS = 15 * 60

# Environment variables that override data/login.json, for hosting online.
ENV_EMAIL = "BOARDNOTES_LOGIN_EMAIL"
ENV_HASH = "BOARDNOTES_LOGIN_HASH"


def hash_password(password):
    salt = secrets.token_bytes(16)
    digest = _scrypt(password, salt, SCRYPT_N, SCRYPT_R, SCRYPT_P)
    return f"scrypt${SCRYPT_N}${SCRYPT_R}${SCRYPT_P}${salt.hex()}${digest.hex()}"


def verify_password(password, stored):
    try:
        kind, n, r, p, salt, digest = stored.split("$")
        if kind != "scrypt":
            return False
        actual = _scrypt(password, bytes.fromhex(salt), int(n), int(r), int(p))
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(actual, bytes.fromhex(digest))


def _scrypt(password, salt, n, r, p):
    return hashlib.scrypt(
        password.encode("utf-8"), salt=salt, n=n, r=r, p=p, maxmem=SCRYPT_MAXMEM, dklen=32
    )


def normalize_email(email):
    return email.strip().lower() if isinstance(email, str) else ""


@dataclass
class Login:
    email: str
    password_hash: str

    def check(self, email, password):
        """Check both, always hashing so a wrong email takes as long as a wrong password."""
        if not isinstance(password, str) or len(password) > 1024:
            return False
        password_ok = verify_password(password, self.password_hash)
        email_ok = hmac.compare_digest(
            normalize_email(email).encode("utf-8"), self.email.encode("utf-8")
        )
        return password_ok and email_ok


def load_login(path):
    """Read the login from the environment, or else from the login file."""
    email, password_hash = os.environ.get(ENV_EMAIL), os.environ.get(ENV_HASH)
    if not (email and password_hash) and path.is_file():
        data = json.loads(path.read_text(encoding="utf-8"))
        email, password_hash = data.get("email"), data.get("password_hash")
    if not (email and password_hash):
        return None
    return Login(normalize_email(email), password_hash)


def save_login(path, email, password):
    path.parent.mkdir(parents=True, exist_ok=True)
    data = {"email": normalize_email(email), "password_hash": hash_password(password)}
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    try:
        os.chmod(path, 0o600)  # Only this user can read it.
    except OSError:
        pass


# --- Sessions ---


def _token_key(token):
    # Only a hash of the token is stored, so a copy of the database can't be used to log in.
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_session(db):
    token = secrets.token_urlsafe(32)
    now = datetime.now(timezone.utc)
    with db.connect() as connection:
        connection.execute("DELETE FROM sessions WHERE expires_at < ?", (timestamp(now),))
        connection.execute(
            "INSERT INTO sessions (token_hash, created_at, expires_at) VALUES (?, ?, ?)",
            (_token_key(token), timestamp(now), timestamp(now + timedelta(days=SESSION_DAYS))),
        )
    return token


def session_is_valid(db, token):
    if not token:
        return False
    with db.connect() as connection:
        row = connection.execute(
            "SELECT expires_at FROM sessions WHERE token_hash = ?", (_token_key(token),)
        ).fetchone()
    return bool(row) and row["expires_at"] > timestamp()


def end_session(db, token):
    if token:
        with db.connect() as connection:
            connection.execute("DELETE FROM sessions WHERE token_hash = ?", (_token_key(token),))


def end_all_sessions(db):
    with db.connect() as connection:
        connection.execute("DELETE FROM sessions")


class Throttle:
    """Counts wrong passwords per address and locks it out for a while after too many."""

    def __init__(self, max_failures=MAX_FAILURES, lockout_seconds=LOCKOUT_SECONDS):
        self.max_failures = max_failures
        self.lockout_seconds = lockout_seconds
        self._failures = {}
        self._lock = threading.Lock()

    def seconds_left(self, address):
        with self._lock:
            count, first = self._failures.get(address, (0, 0))
            elapsed = time.monotonic() - first
            if elapsed > self.lockout_seconds:
                self._failures.pop(address, None)
                return 0
            return int(self.lockout_seconds - elapsed) + 1 if count >= self.max_failures else 0

    def failed(self, address):
        with self._lock:
            count, first = self._failures.get(address, (0, time.monotonic()))
            self._failures[address] = (count + 1, first)

    def succeeded(self, address):
        with self._lock:
            self._failures.pop(address, None)
