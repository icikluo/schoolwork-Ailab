#!/usr/bin/env python3
"""Prepare a local, review-only Git history rewrite for revoked A6 credentials.

This script never pushes, never prints entered secrets, and never changes the
current working repository. It creates a private original mirror backup and a
separate cleaned mirror beside the script.
"""
from __future__ import annotations

import getpass
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO_URL = "https://github.com/icikluo/schoolwork-Ailab.git"
BASE = Path(__file__).resolve().parent.parent
BACKUP = BASE.parent / "schoolwork-Ailab-original-backup.git"
CLEANED = BASE.parent / "schoolwork-Ailab-cleaned.git"
REPLACEMENT = "***REVOKED_A6_CREDENTIAL_REMOVED***"


def run(args: list[str], *, cwd: Path | None = None) -> None:
    result = subprocess.run(
        args, cwd=cwd, stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True
    )
    if result.returncode:
        # Do not echo command output: it may contain repository-sensitive data.
        raise RuntimeError(f"Command failed ({result.returncode}): {Path(args[0]).name}")


def main() -> int:
    if not shutil.which("git"):
        print("ERROR: Git for Windows is required.")
        return 2
    try:
        run(["git", "filter-repo", "--version"])
    except Exception:
        print("ERROR: Install git-filter-repo before running this script.")
        print("See: https://github.com/newren/git-filter-repo")
        return 2

    if BACKUP.exists() or CLEANED.exists():
        print("ERROR: Output folder already exists. Rename or move it before retrying.")
        print(f"Backup:  {BACKUP}")
        print(f"Cleaned: {CLEANED}")
        return 2

    secrets: list[str] = []
    print("Enter only the revoked A6 token value(s). Input is hidden.")
    print("Press Enter on an empty line when finished.")
    while True:
        value = getpass.getpass(f"Revoked A6 token #{len(secrets) + 1} (hidden): ")
        if not value:
            break
        if "\n" in value or "\r" in value:
            print("ERROR: A token cannot contain a line break.")
            return 2
        if value not in secrets:
            secrets.append(value)

    if not secrets:
        print("No token entered; nothing was changed.")
        return 2

    replacement_file = None
    try:
        fd, name = tempfile.mkstemp(prefix="a6-secret-replacements-", suffix=".txt")
        replacement_file = Path(name)
        try:
            os.chmod(name, 0o600)
        except OSError:
            pass
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as handle:
            for value in secrets:
                handle.write(f"literal:{value}==>{REPLACEMENT}\n")

        print("Creating original mirror backup (contains the old history; keep private)...")
        run(["git", "clone", "--mirror", REPO_URL, str(BACKUP)])
        print("Creating a separate working mirror...")
        run(["git", "clone", "--mirror", str(BACKUP), str(CLEANED)])
        print("Rewriting only the supplied revoked credential strings...")
        run([
            "git", "filter-repo", "--force",
            "--replace-text", str(replacement_file),
        ], cwd=CLEANED)

        print("\nPREPARATION COMPLETE")
        print(f"Original backup (sensitive; do not publish): {BACKUP}")
        print(f"Cleaned mirror for review (NOT pushed): {CLEANED}")
        print("All fetched branches and tags in the mirror were included.")
        print("No remote force-push was performed.")
        print("Next: run Gitleaks against the cleaned mirror and compare refs before any push.")
        if shutil.which("gitleaks"):
            result = subprocess.run(
                ["gitleaks", "detect", "--source", str(CLEANED),
                 "--log-opts=--all", "--redact", "--exit-code", "1"],
                stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True
            )
            if result.returncode == 0:
                print("Gitleaks: no findings in the cleaned mirror.")
            elif result.returncode == 1:
                print("Gitleaks: findings remain. Do NOT push; inspect the redacted report.")
            else:
                print("Gitleaks could not complete. Do NOT push.")
        else:
            print("Gitleaks is not installed locally; do not push until a full scan passes.")
        return 0
    except Exception as exc:
        print(f"ERROR: {exc}")
        print("No remote refs were changed. Keep any created backup private.")
        return 1
    finally:
        if replacement_file and replacement_file.exists():
            try:
                replacement_file.unlink()
            except OSError:
                print("WARNING: Could not delete temporary replacement file; delete it securely.")


if __name__ == "__main__":
    raise SystemExit(main())
