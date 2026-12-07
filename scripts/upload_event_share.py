#!/usr/bin/env python3
"""Upload event-share UI files + patch live uevent bodies."""

from __future__ import annotations

import ftplib
import io
import json
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
FTP_FILE = ROOT / "FTP Accounts.txt"

FILES = [
    "index.html",
    "assets/css/app.css",
    "assets/js/app.js",
    "assets/js/i18n.js",
    "api/_seed_demo.php",
    "api/_patch_uevent_bodies.php",
]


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


def ftp_mkdirs(ftp: ftplib.FTP, remote_dir: str) -> None:
    parts = [p for p in remote_dir.replace("\\", "/").split("/") if p]
    cur = ""
    for p in parts:
        cur = f"{cur}/{p}" if cur else p
        try:
            ftp.mkd(cur)
        except ftplib.error_perm:
            pass


def fetch_secret(ftp: ftplib.FTP) -> str:
    buf = io.BytesIO()
    ftp.retrbinary("RETR private/data/notes_secret.php", buf.write)
    text = buf.getvalue().decode("utf-8", "ignore")
    start = text.find("'")
    end = text.rfind("'")
    if start < 0 or end <= start:
        raise SystemExit("Could not parse notes_secret.php")
    return text[start + 1 : end]


def main() -> None:
    creds = ftp_creds()
    ftp = ftplib.FTP()
    ftp.connect(creds["host"], 21, timeout=120)
    ftp.login(creds["user"], creds["password"])
    ftp.set_pasv(True)
    try:
        ftp.sendcmd("OPTS UTF8 ON")
    except ftplib.error_perm:
        pass

    for rel in FILES:
        local = SITE / rel
        if not local.is_file():
            raise SystemExit(f"Missing {local}")
        parent = "/".join(rel.replace("\\", "/").split("/")[:-1])
        if parent:
            ftp_mkdirs(ftp, parent)
        with local.open("rb") as f:
            ftp.storbinary(f"STOR {rel.replace(chr(92), '/')}", f)
        print("uploaded", rel)

    token = fetch_secret(ftp)
    ftp.quit()

    url = f"https://localfriends.ca/api/_patch_uevent_bodies.php?token={token}"
    req = urllib.request.Request(url, headers={"User-Agent": "LocalFriendsPatch/1.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        print("patch:", r.read().decode())

    # quick smoke: feed should include body + source local
    with urllib.request.urlopen(
        "https://localfriends.ca/api/uevents.php?action=feed&limit=5",
        timeout=30,
    ) as r:
        data = json.loads(r.read().decode())
    events = data.get("events") or []
    print("feed_ok", data.get("ok"), "n", len(events))
    if events:
        e0 = events[0]
        print("sample_body_len", len((e0.get("body") or "")), "has_share_btn_fields", bool(e0.get("id")))


if __name__ == "__main__":
    main()
