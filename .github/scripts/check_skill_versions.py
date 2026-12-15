#!/usr/bin/env python3
"""Fail when a skill changes without a higher metadata.version.

Usage: check_skill_versions.py <base-ref>

Rules:
- every top-level skill directory has a SKILL.md with metadata.version;
- a skill whose files differ from <base-ref> has a version higher than the
  version at <base-ref> (a new skill only needs a version);
- every scripts/check_version.py is identical, so all skills check the same way.
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

VERSION = re.compile(
    r"^\s*version:\s*[\"']?(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?[\"']?\s*$",
    re.MULTILINE,
)


def version(text: str) -> tuple[int, int, int] | None:
    parts = text.split("---", 2)
    if len(parts) < 3:
        return None
    match = VERSION.search(parts[1])
    return tuple(int(x) for x in match.groups()) if match else None


def git(*args: str) -> str:
    return subprocess.run(
        ["git", *args], check=True, capture_output=True, text=True
    ).stdout


def main() -> int:
    base = sys.argv[1]
    errors: list[str] = []
    skills = sorted(p.parent for p in Path(".").glob("*/SKILL.md"))
    changed = {
        line.split("/", 1)[0]
        for line in git("diff", "--name-only", f"{base}...HEAD").splitlines()
        if "/" in line
    }

    for skill in skills:
        name = skill.name
        head = version((skill / "SKILL.md").read_text(encoding="utf-8"))
        if head is None:
            errors.append(f"{name}: SKILL.md has no metadata.version")
            continue
        if name not in changed:
            continue
        try:
            old_text = git("show", f"{base}:{name}/SKILL.md")
        except subprocess.CalledProcessError:
            continue  # new skill
        old = version(old_text)
        if old is not None and head <= old:
            errors.append(
                f"{name}: files changed but metadata.version "
                f"{'.'.join(map(str, head))} is not higher than "
                f"{'.'.join(map(str, old))} on {base}"
            )

    scripts = sorted(Path(".").glob("*/scripts/check_version.py"))
    if scripts:
        reference = scripts[0].read_bytes()
        for script in scripts[1:]:
            if script.read_bytes() != reference:
                errors.append(f"{script} differs from {scripts[0]}; keep every copy identical")

    for error in errors:
        print(f"::error::{error}")
    if not errors:
        print(f"OK: {len(skills)} skills versioned; changed: {', '.join(sorted(changed & {s.name for s in skills})) or 'none'}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
