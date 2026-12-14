#!/usr/bin/env python3
"""Compare the installed implement-factory version with its GitHub source."""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

DEFAULT_REMOTE_URL = (
    "https://raw.githubusercontent.com/nghiahsgs/skills/"
    "main/implement-factory/SKILL.md"
)
MAX_REMOTE_BYTES = 128 * 1024
VERSION_PATTERN = re.compile(
    r"^\s*version:\s*[\"']?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)"
    r"[\"']?\s*$",
    re.MULTILINE,
)


def read_remote(url: str, timeout: float) -> str:
    parts = urllib.parse.urlsplit(url)
    if parts.scheme in {"http", "https"}:
        query = urllib.parse.parse_qsl(parts.query, keep_blank_values=True)
        query.append(("factory_check", str(time.time_ns())))
        url = urllib.parse.urlunsplit(
            parts._replace(query=urllib.parse.urlencode(query))
        )
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": "implement-factory-version-check",
            "Cache-Control": "no-cache",
            "Pragma": "no-cache",
        },
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        content = response.read(MAX_REMOTE_BYTES + 1)
    if len(content) > MAX_REMOTE_BYTES:
        raise ValueError("remote SKILL.md exceeds the version-check size limit")
    return content.decode("utf-8")


def version_from_skill(text: str) -> str:
    parts = text.split("---", 2)
    if len(parts) < 3:
        raise ValueError("SKILL.md has no YAML frontmatter")
    match = VERSION_PATTERN.search(parts[1])
    if not match:
        raise ValueError("metadata.version is missing or is not semantic versioning")
    return match.group(1)


def semver_key(version: str) -> tuple[int, int, int, int, str]:
    core, separator, prerelease = version.partition("-")
    major, minor, patch = (int(part) for part in core.split("."))
    return major, minor, patch, 0 if separator else 1, prerelease


def emit(status: str, **details: object) -> None:
    print(json.dumps({"status": status, **details}, sort_keys=True))


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--local",
        type=Path,
        default=Path(__file__).resolve().parents[1] / "SKILL.md",
    )
    parser.add_argument("--remote-url", default=DEFAULT_REMOTE_URL)
    parser.add_argument("--timeout", type=float, default=10.0)
    args = parser.parse_args()

    try:
        local_version = version_from_skill(args.local.read_text(encoding="utf-8"))
    except (OSError, UnicodeError, ValueError) as error:
        emit("invalid_local", error=str(error))
        return 0

    try:
        remote_version = version_from_skill(
            read_remote(args.remote_url, args.timeout)
        )
    except (
        OSError,
        UnicodeError,
        ValueError,
        urllib.error.URLError,
    ) as error:
        emit(
            "unavailable",
            localVersion=local_version,
            remoteUrl=args.remote_url,
            error=str(error),
        )
        return 0

    local_key = semver_key(local_version)
    remote_key = semver_key(remote_version)
    if remote_key > local_key:
        status = "update_available"
    elif remote_key < local_key:
        status = "local_newer"
    else:
        status = "current"

    emit(
        status,
        localVersion=local_version,
        remoteVersion=remote_version,
        remoteUrl=args.remote_url,
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
