#!/usr/bin/env python3
"""Replace live localfriends.ca web root with site/ after archiving the previous root."""

from __future__ import annotations

import ftplib
import io
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
FTP_FILE = ROOT / "FTP Accounts.txt"

# Keep these at the FTP root when archiving the old site.
KEEP_ROOT = {"_archive", "cgi-bin", ".well-known"}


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


def ftp_mkdirs(ftp: ftplib.FTP, remote_dir: str) -> None:
    parts = [p for p in remote_dir.replace("\\", "/").split("/") if p]
    cur = ""
    for p in parts:
        cur = f"{cur}/{p}" if cur else p
        try:
            ftp.mkd(cur)
        except ftplib.error_perm:
            pass


def upload_bytes(ftp: ftplib.FTP, remote: str, data: bytes) -> None:
    remote = remote.replace("\\", "/")
    parent = "/".join(remote.split("/")[:-1])
    if parent:
        ftp_mkdirs(ftp, parent)
    ftp.storbinary(f"STOR {remote}", io.BytesIO(data))


def upload_file(ftp: ftplib.FTP, local: Path, remote: str) -> None:
    remote = remote.replace("\\", "/")
    parent = "/".join(remote.split("/")[:-1])
    if parent:
        ftp_mkdirs(ftp, parent)
    with local.open("rb") as f:
        ftp.storbinary(f"STOR {remote}", f)


def list_root(ftp: ftplib.FTP) -> list[tuple[str, str]]:
    """Return [(name, type)] for the FTP root. type is 'dir' or 'file'."""
    out: list[tuple[str, str]] = []
    try:
        for name, facts in ftp.mlsd("."):
            if name in (".", ".."):
                continue
            out.append((name, facts.get("type", "file")))
        return out
    except ftplib.error_perm:
        pass
    # Fallback LIST parse
    lines: list[str] = []
    ftp.retrlines("LIST", lines.append)
    for line in lines:
        parts = line.split(maxsplit=8)
        if len(parts) < 9:
            continue
        name = parts[8]
        kind = "dir" if line.startswith("d") else "file"
        out.append((name, kind))
    return out


def archive_old(ftp: ftplib.FTP, stamp: str) -> list[str]:
    dest = f"_archive/{stamp}"
    ftp_mkdirs(ftp, dest)
    moved: list[str] = []
    for name, kind in list_root(ftp):
        if name in KEEP_ROOT or name.startswith("_archive"):
            continue
        target = f"{dest}/{name}"
        try:
            ftp.rename(name, target)
            moved.append(f"{name} ({kind}) -> {target}")
            print(f"  archive {name}")
        except Exception as e:
            print(f"  WARN could not move {name}: {e}")
    return moved


def try_chmod(ftp: ftplib.FTP, path: str, mode: str = "0755") -> None:
    try:
        ftp.sendcmd(f"SITE CHMOD {mode} {path}")
    except Exception:
        pass


def main() -> None:
    if not SITE.is_dir():
        raise SystemExit(f"Missing {SITE}")

    creds = load_ftp_creds()
    stamp = datetime.now().strftime("%Y-%m-%d_%H%M")
    print(f"Connecting to {creds['host']} as {creds['user']} ...")
    ftp = ftplib.FTP()
    ftp.connect(creds["host"], 21, timeout=120)
    ftp.login(creds["user"], creds["password"])
    ftp.set_pasv(True)
    try:
        ftp.sendcmd("OPTS UTF8 ON")
    except Exception:
        pass

    print("PWD:", ftp.pwd())
    print("Archiving current web root ...")
    moved = archive_old(ftp, stamp)
    print(f"Archived {len(moved)} items into _archive/{stamp}/")

    print("Uploading new site/ ...")
    uploaded = 0
    errors: list[str] = []
    for path in SITE.rglob("*"):
        if not path.is_file():
            continue
        if path.name == ".DS_Store":
            continue
        rel = path.relative_to(SITE).as_posix()
        try:
            upload_file(ftp, path, rel)
            uploaded += 1
            print(f"  {rel}")
        except Exception as e:
            errors.append(f"{rel}: {e}")

    # Writable runtime dirs
    for d in ("private/cache", "private/data", "private/cache/rl"):
        ftp_mkdirs(ftp, d)
        try_chmod(ftp, d, "0755")
    try_chmod(ftp, "private", "0755")

    # Marker so we know what is live
    note = (
        f"Local Friends Connecting Canada\n"
        f"Deployed: {stamp}\n"
        f"Previous site: /_archive/{stamp}/\n"
        f"Local backup also at Desktop/local friends/backups/\n"
    ).encode("utf-8")
    upload_bytes(ftp, f"_archive/{stamp}/README_DEPLOY.txt", note)

    ftp.quit()
    print(f"Done. Uploaded {uploaded} files.")
    if errors:
        print(f"{len(errors)} errors:")
        for e in errors[:30]:
            print(" -", e)
        sys.exit(1)
    print("Open https://localfriends.ca/")
    print(f"Rollback path on server: /_archive/{stamp}/")


if __name__ == "__main__":
    main()
