#!/usr/bin/env python3
"""Hide a City Note on localfriends.ca (and its reply chain).

Usage:
  python scripts/hide_note.py 12
"""

from __future__ import annotations

import io
import json
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ftp_util import connect_ftp, load_ftp_creds


def fetch_secret() -> str:
    creds = load_ftp_creds()
    buf = io.BytesIO()
    ftp = connect_ftp(creds, timeout=60)
    ftp.retrbinary("RETR private/data/notes_secret.php", buf.write)
    ftp.quit()
    text = buf.getvalue().decode("utf-8", "ignore")
    start = text.find("'")
    end = text.rfind("'")
    if start < 0 or end <= start:
        raise SystemExit("Could not parse notes_secret.php")
    return text[start + 1 : end]


def main() -> None:
    if len(sys.argv) < 2 or not sys.argv[1].isdigit():
        raise SystemExit("Usage: python scripts/hide_note.py <note_id>")
    note_id = int(sys.argv[1])
    token = fetch_secret()
    payload = json.dumps({"action": "hide", "id": note_id, "token": token}).encode()
    req = urllib.request.Request(
        "https://localfriends.ca/api/notes.php",
        data=payload,
        headers={"Content-Type": "application/json", "Accept": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        print(r.read().decode())


if __name__ == "__main__":
    main()
