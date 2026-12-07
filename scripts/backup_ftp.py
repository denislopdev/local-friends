#!/usr/bin/env python3
"""Read-only mirror of the whole FTP web root into backups/site-<date>/ (never modifies the server)."""

from __future__ import annotations

import ftplib
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FTP_FILE = ROOT / "FTP Accounts.txt"


def load_ftp_creds() -> dict[str, str]:
    text = FTP_FILE.read_text(encoding="utf-8", errors="ignore")
    data: dict[str, str] = {}
    for line in text.splitlines():
        if ":" not in line:
            continue
        k, v = line.split(":", 1)
        data[k.strip().lower()] = v.strip()
    user = data.get("ftp username") or data.get("username")
    host = data.get("ftp server") or data.get("server")
    password = data.get("ftp password") or data.get("password")
    if not all([user, host, password]):
        raise SystemExit("Could not parse FTP Accounts.txt")
    return {"user": user, "host": host, "password": password}


def walk(ftp: ftplib.FTP, remote: str, local: Path, stats: dict[str, int], errors: list[str]) -> None:
    local.mkdir(parents=True, exist_ok=True)
    try:
        entries = list(ftp.mlsd(remote or "."))
    except ftplib.error_perm as e:
        errors.append(f"list {remote}: {e}")
        return
    for name, facts in entries:
        if name in (".", ".."):
            continue
        path = f"{remote}/{name}" if remote else name
        kind = facts.get("type")
        if kind == "dir":
            walk(ftp, path, local / name, stats, errors)
        elif kind == "file":
            target = local / name
            try:
                with target.open("wb") as f:
                    ftp.retrbinary(f"RETR {path}", f.write)
                stats["files"] += 1
                stats["bytes"] += target.stat().st_size
                if stats["files"] % 50 == 0:
                    print(f"  ... {stats['files']} files")
            except Exception as e:
                errors.append(f"{path}: {e}")


def main() -> None:
    creds = load_ftp_creds()
    stamp = datetime.now().strftime("%Y-%m-%d_%H%M")
    dest = ROOT / "backups" / f"site-{stamp}"
    print(f"Connecting to {creds['host']} ...")
    ftp = ftplib.FTP()
    ftp.connect(creds["host"], 21, timeout=120)
    ftp.login(creds["user"], creds["password"])
    ftp.set_pasv(True)
    try:
        ftp.sendcmd("OPTS UTF8 ON")
    except Exception:
        pass

    stats = {"files": 0, "bytes": 0}
    errors: list[str] = []
    walk(ftp, "", dest, stats, errors)
    ftp.quit()

    print(f"Backup: {dest}")
    print(f"Files: {stats['files']}  Size: {stats['bytes'] / 1024 / 1024:.1f} MB")
    if errors:
        print(f"{len(errors)} errors:")
        for e in errors[:30]:
            print(" -", e)
        sys.exit(1)


if __name__ == "__main__":
    main()
