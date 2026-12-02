"""Start Boardnotes. Run with --help to see the options.

On this computer it opens in the browser. As a website (on Railway, or with
--host 0.0.0.0) it's set up with these environment variables:

  PORT                    The port to use. Railway sets this.
  BOARDNOTES_DATA_DIR     Folder for boards.db (and login.json). On Railway,
                          mount a volume here, or boards are lost on each deploy.
  BOARDNOTES_LOGIN_EMAIL  The email for logging in.
  BOARDNOTES_LOGIN_HASH   The password hash, from login.json.
  BOARDNOTES_ALLOWED_HOSTS  Optional: addresses the app answers to, separated
                          by commas. Railway's own domain is added by itself.
"""

import argparse
import getpass
import os
import sys
import threading
import webbrowser
from pathlib import Path

from boardnotes import auth
from boardnotes.api.boards import purge_deleted_boards
from boardnotes.database import Database
from boardnotes.http_server import HOST, Server, is_already_running

ROOT = Path(__file__).resolve().parent
DATA = Path(os.environ.get("BOARDNOTES_DATA_DIR") or ROOT / "data")
DEFAULT_PORT = 5860
PORTS_TO_TRY = 10
PURGE_EVERY_SECONDS = 24 * 60 * 60


def main():
    on_host = "PORT" in os.environ  # Railway and similar services set PORT.
    parser = argparse.ArgumentParser(description="Run Boardnotes.")
    parser.add_argument(
        "--host", default="0.0.0.0" if on_host else HOST,
        help=f"Use 0.0.0.0 to run as a website. Default: {HOST} (this computer only).",
    )
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", DEFAULT_PORT)))
    parser.add_argument("--db", default=str(DATA / "boards.db"))
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--login-file", default=str(DATA / "login.json"))
    parser.add_argument(
        "--set-login", action="store_true",
        help="Choose the email and password for logging in, then stop.",
    )
    args = parser.parse_args()

    database = Database(args.db)
    login_file = Path(args.login_file)
    if args.set_login:
        return set_login(login_file, database)
    login = auth.load_login(login_file)
    if login is None:
        if args.host == HOST:
            print("No login is set up yet. Run this first:  python3 server.py --set-login")
        else:
            print(f"No login is set up. Set {auth.ENV_EMAIL} and {auth.ENV_HASH}.")
        return 1
    purge_deleted_boards(database)

    if args.host != HOST:
        return run_website(args, database, login)

    server = None
    for port in range(args.port, args.port + PORTS_TO_TRY):
        try:
            server = Server(port, database, ROOT / "public", login)
            break
        except OSError:
            if is_already_running(port, database):
                print(f"Boardnotes is already running at http://{HOST}:{port}")
                if not args.no_browser:
                    webbrowser.open(f"http://{HOST}:{port}")
                return 0
    if server is None:
        last = args.port + PORTS_TO_TRY - 1
        print(f"Couldn't start: ports {args.port} to {last} are all in use.")
        return 1

    url = f"http://{HOST}:{server.server_port}"
    print(f"Boardnotes is running at {url}")
    print(f"Your boards are saved in {database.path}")
    print("Keep this window open while you use the app. Close it to stop.", flush=True)
    if not args.no_browser:
        threading.Timer(0.3, webbrowser.open, [url]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("Stopped.")
    finally:
        server.server_close()
    return 0


def run_website(args, database, login):
    allowed = os.environ.get("BOARDNOTES_ALLOWED_HOSTS", "").split(",")
    allowed.append(os.environ.get("RAILWAY_PUBLIC_DOMAIN", ""))
    allowed = [name.strip() for name in allowed if name.strip()]
    server = Server(args.port, database, ROOT / "public", login, args.host, allowed)
    purge_daily(database)
    print(f"Boardnotes is running as a website on port {server.server_port}", flush=True)
    print(f"Boards are saved in {database.path}", flush=True)
    if allowed:
        print(f"It answers to: {', '.join(allowed)}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("Stopped.")
    finally:
        server.server_close()
    return 0


def purge_daily(database):
    """Remove boards deleted long ago, also while the website runs for weeks."""
    def run():
        try:
            purge_deleted_boards(database)
        finally:
            purge_daily(database)

    timer = threading.Timer(PURGE_EVERY_SECONDS, run)
    timer.daemon = True
    timer.start()


def set_login(login_file, database):
    email = auth.normalize_email(input("Email: "))
    if "@" not in email:
        print("That isn't an email address.")
        return 1
    password = getpass.getpass(f"Password (at least {auth.MIN_PASSWORD_LENGTH} characters): ")
    if len(password) < auth.MIN_PASSWORD_LENGTH:
        print("That password is too short. Nothing was changed.")
        return 1
    if getpass.getpass("Type the password again: ") != password:
        print("The passwords don't match. Nothing was changed.")
        return 1
    auth.save_login(login_file, email, password)
    auth.end_all_sessions(database)
    print(f"Saved. Log in with {email}. Anyone who was logged in has to log in again.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
