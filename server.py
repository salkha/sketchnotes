"""Start Boardnotes. Run with --help to see the options."""

import argparse
import sys
import threading
import webbrowser
from pathlib import Path

from boardnotes.api.boards import purge_deleted_boards
from boardnotes.database import Database
from boardnotes.http_server import HOST, Server, is_already_running

ROOT = Path(__file__).resolve().parent
DEFAULT_PORT = 5860
PORTS_TO_TRY = 10


def main():
    parser = argparse.ArgumentParser(description="Run Boardnotes on this computer.")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    parser.add_argument("--db", default=str(ROOT / "data" / "boards.db"))
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()

    database = Database(args.db)
    purge_deleted_boards(database)

    server = None
    for port in range(args.port, args.port + PORTS_TO_TRY):
        try:
            server = Server(port, database, ROOT / "public")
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


if __name__ == "__main__":
    sys.exit(main())
