#!/usr/bin/env python3
"""Upload event-share UI files + patch live uevent bodies."""

from __future__ import annotations

import ftplib
import io
import json
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ftp_util import connect_ftp, load_ftp_creds

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"

FILES = [
    "index.html",
    "assets/css/app.css",
    "assets/js/app.js",
    "assets/js/i18n.js",
]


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
    creds = load_ftp_creds()
    print(f"Connecting to {creds['host']} via FTP_TLS ...")
    ftp = connect_ftp(creds)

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

    # Best-effort cleanup of retired one-shot seed endpoint if still on the host.
    try:
        ftp.delete("api/_seed_demo.php")
        print("removed api/_seed_demo.php from host")
    except Exception:
        pass

    token = fetch_secret(ftp)
    ftp.quit()

    patch_path = SITE / "api" / "_patch_uevent_bodies.php"
    if patch_path.is_file():
        url = f"https://localfriends.ca/api/_patch_uevent_bodies.php?token={token}"
        req = urllib.request.Request(url, headers={"User-Agent": "LocalFriendsPatch/1.0"})
        with urllib.request.urlopen(req, timeout=60) as r:
            print("patch:", r.read().decode())
    else:
        print("skip patch: api/_patch_uevent_bodies.php not present locally")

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
