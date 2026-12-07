#!/usr/bin/env python3
"""Hide a City Note on localfriends.ca (and its reply chain).

Usage:
  python scripts/hide_note.py 12
"""

from __future__ import annotations

import json
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FTP_FILE = ROOT / "FTP Accounts.txt"


def ftp_creds() -> dict[str, str]:
    text = FTP_FILE.read_text(encoding="utf-8", errors="ignore")
    data: dict[str, str] = {}
    for line in text.splitlines():
        if ":" not in line:
            continue
        k, v = line.split(":", 1)
        data[k.strip().lower()] = v.strip()
    return {
        "host": data.get("ftp server") or data.get("server") or "",
        "user": data.get("ftp username") or data.get("username") or "",
        "password": data.get("ftp password") or data.get("password") or "",
    }


def fetch_secret() -> str:
    import ftplib
    import io

    creds = ftp_creds()
    buf = io.BytesIO()
    ftp = ftplib.FTP()
    ftp.connect(creds["host"], 21, timeout=60)
    ftp.login(creds["user"], creds["password"])
    ftp.set_pasv(True)
    ftp.retrbinary("RETR private/data/notes_secret.php", buf.write)
    ftp.quit()
    text = buf.getvalue().decode("utf-8", "ignore")
    # file content: <?php\nreturn 'SECRET';\n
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
