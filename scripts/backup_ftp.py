#!/usr/bin/env python3
"""Read-only mirror of the whole FTP web root into backups/site-<date>/ (never modifies the server)."""

from __future__ import annotations

import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ftp_util import connect_ftp, load_ftp_creds

ROOT = Path(__file__).resolve().parents[1]


def walk(ftp, remote: str, local: Path, stats: dict[str, int], errors: list[str]) -> None:
    local.mkdir(parents=True, exist_ok=True)
    try:
        entries = list(ftp.mlsd(remote or "."))
    except Exception as e:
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
    print(f"Connecting to {creds['host']} via FTP_TLS ...")
    ftp = connect_ftp(creds)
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
