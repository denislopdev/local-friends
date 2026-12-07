#!/usr/bin/env python3
"""Run demo seed on live localfriends.ca (13 main cities)."""

from __future__ import annotations

import io
import json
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

    creds = ftp_creds()
    buf = io.BytesIO()
    ftp = ftplib.FTP()
    ftp.connect(creds["host"], 21, timeout=60)
    ftp.login(creds["user"], creds["password"])
    ftp.set_pasv(True)
    ftp.retrbinary("RETR private/data/notes_secret.php", buf.write)
    ftp.quit()
    text = buf.getvalue().decode("utf-8", "ignore")
    start = text.find("'")
    end = text.rfind("'")
    if start < 0 or end <= start:
        raise SystemExit("Could not parse notes_secret.php")
    return text[start + 1 : end]


def main() -> None:
    token = fetch_secret()
    url = f"https://localfriends.ca/api/_seed_demo.php?token={token}"
    req = urllib.request.Request(url, headers={"User-Agent": "LocalFriendsSeed/1.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        print(r.read().decode())


if __name__ == "__main__":
    main()
