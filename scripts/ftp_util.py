#!/usr/bin/env python3
"""Shared FTP helpers — always prefer encrypted FTP_TLS."""

from __future__ import annotations

import ftplib
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FTP_FILE = ROOT / "FTP Accounts.txt"


def load_ftp_creds(path: Path | None = None) -> dict[str, str]:
    file_path = path or FTP_FILE
    text = file_path.read_text(encoding="utf-8", errors="ignore")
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
        raise SystemExit(f"Could not parse {file_path.name}")
    return {"user": user, "host": host, "password": password}


def connect_ftp(creds: dict[str, str] | None = None, timeout: int = 120) -> ftplib.FTP:
    """Connect with FTP_TLS (encrypted control + data). Plain FTP only if FORCE_PLAIN_FTP=1."""
    creds = creds or load_ftp_creds()
    allow_plain = os.environ.get("FORCE_PLAIN_FTP", "").strip() in {"1", "true", "yes"}

    if not allow_plain:
        ftp = ftplib.FTP_TLS()
        ftp.connect(creds["host"], 21, timeout=timeout)
        ftp.login(creds["user"], creds["password"])
        ftp.prot_p()
        ftp.set_pasv(True)
        try:
            ftp.sendcmd("OPTS UTF8 ON")
        except Exception:
            pass
        return ftp

    print("WARNING: FORCE_PLAIN_FTP=1 — credentials travel in cleartext.")
    ftp = ftplib.FTP()
    ftp.connect(creds["host"], 21, timeout=timeout)
    ftp.login(creds["user"], creds["password"])
    ftp.set_pasv(True)
    try:
        ftp.sendcmd("OPTS UTF8 ON")
    except Exception:
        pass
    return ftp
