#!/usr/bin/env python3
"""Prepare a local, review-only rewrite for the revoked A6 GitLab token.

The token is read silently from the exact, already-identified historical A6
commit and three flagged files. It is never printed. The script creates a
private original mirror backup and a separate cleaned mirror. It NEVER pushes.
"""
from __future__ import annotations

import ast
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

REPO_URL = "https://github.com/icikluo/schoolwork-Ailab.git"
FLAGGED_COMMIT = "4b0b6cdea721450afb8c0cad9cdc659aef6acd5f"
FLAGGED_FILES = (
    "作业/A6/合并MR2.py",
    "作业/A6/同伴复看MR2.py",
    "作业/A6/处理Issue3.py",
)
BASE = Path(__file__).resolve().parent.parent
BACKUP = BASE.parent / "schoolwork-Ailab-original-backup.git"
CLEANED = BASE.parent / "schoolwork-Ailab-cleaned.git"
REPLACEMENT = "***REVOKED_A6_CREDENTIAL_REMOVED***"
TOKEN_ASSIGNMENT = re.compile(
    r"""(?m)^\s*token\s*=\s*(['"])([^'"\r\n]+)\1\s*(?:#.*)?$"""
)


def run(args: list[str], *, cwd: Path | None = None, capture: bool = True) -> str:
    result = subprocess.run(
        args, cwd=cwd, stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE if capture else subprocess.DEVNULL,
        stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace"
    )
    if result.returncode:
        raise RuntimeError(f"Command failed ({result.returncode}): {Path(args[0]).name}")
    return result.stdout if capture else ""


def extract_revoked_a6_token(mirror: Path) -> str:
    """Read only the three Gitleaks-flagged files at the flagged historical commit."""
    found: list[str] = []
    for path in FLAGGED_FILES:
        source = run(["git", "show", f"{FLAGGED_COMMIT}:{path}"], cwd=mirror)
        tree = ast.parse(source, filename=path)
        values = []
        for node in ast.walk(tree):
            if isinstance(node, ast.Assign) and any(
                isinstance(target, ast.Name) and target.id.lower() == "token"
                for target in node.targets
            ):
                if isinstance(node.value, ast.Constant) and isinstance(node.value.value, str):
                    values.append(node.value.value)
            elif isinstance(node, ast.AnnAssign) and isinstance(node.target, ast.Name) and node.target.id.lower() == "token":
                if isinstance(node.value, ast.Constant) and isinstance(node.value.value, str):
                    values.append(node.value.value)
        if len(values) != 1:
            raise RuntimeError(f"Expected exactly one literal token assignment in flagged historical file: {path}")
        found.extend(values)

    unique = set(found)
    if len(unique) != 1:
        raise RuntimeError(
            "The three flagged files do not contain one identical credential. "
            "Stopped without rewriting history; manual review is required."
        )
    token = next(iter(unique))
    if len(token) < 12:
        raise RuntimeError("The extracted value is unexpectedly short; refusing rewrite.")
    return token


def main() -> int:
    if not shutil.which("git"):
        print("ERROR: Git for Windows is required.")
        return 2
    try:
        run(["git", "filter-repo", "--version"])
    except Exception:
        print("ERROR: Install git-filter-repo first: https://github.com/newren/git-filter-repo")
        return 2

    if BACKUP.exists() or CLEANED.exists():
        print("ERROR: Output folder already exists. Rename or move it before retrying.")
        print(f"Backup:  {BACKUP}")
        print(f"Cleaned: {CLEANED}")
        return 2

    replacement_file: Path | None = None
    try:
        print("Creating original mirror backup (contains revoked credential; keep private)...")
        run(["git", "clone", "--mirror", REPO_URL, str(BACKUP)])
        print("Reading the exact Gitleaks-flagged historical A6 files without displaying secrets...")
        token = extract_revoked_a6_token(BACKUP)

        fd, name = tempfile.mkstemp(prefix="a6-secret-replacements-", suffix=".txt")
        replacement_file = Path(name)
        try:
            os.chmod(name, 0o600)
        except OSError:
            pass
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as handle:
            handle.write(f"literal:{token}==>{REPLACEMENT}\n")
        del token

        print("Creating a separate working mirror...")
        run(["git", "clone", "--mirror", str(BACKUP), str(CLEANED)])
        print("Rewriting only the single credential consistently found in all three flagged A6 files...")
        run([
            "git", "filter-repo", "--force",
            "--replace-text", str(replacement_file),
        ], cwd=CLEANED)

        print("\nPREPARATION COMPLETE")
        print(f"Original backup (sensitive; do not publish): {BACKUP}")
        print(f"Cleaned mirror for review (NOT pushed): {CLEANED}")
        print("All fetched branches and tags in the mirror were included.")
        print("No remote refs were changed.")
        if shutil.which("gitleaks"):
            result = subprocess.run(
                ["gitleaks", "detect", "--source", str(CLEANED),
                 "--log-opts=--all", "--redact", "--exit-code", "1"],
                stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True
            )
            if result.returncode == 0:
                print("Gitleaks: no findings in the cleaned mirror.")
            elif result.returncode == 1:
                print("Gitleaks: findings remain. Do NOT push; inspect a redacted report.")
            else:
                print("Gitleaks could not complete. Do NOT push.")
        else:
            print("Gitleaks is not installed locally; do not push until a full scan passes.")
        print("Before any push, compare all branch/tag refs and review the rewrite mapping.")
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
