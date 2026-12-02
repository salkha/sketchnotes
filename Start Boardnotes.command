#!/bin/sh
# Double-click this file on a Mac to start Boardnotes.
cd "$(dirname "$0")" || exit 1

if ! command -v python3 >/dev/null 2>&1; then
  echo "Boardnotes needs Python 3.8 or newer. Install it from python.org,"
  echo "then open this file again. Press Return to close."
  read -r _
  exit 1
fi

exec python3 server.py
