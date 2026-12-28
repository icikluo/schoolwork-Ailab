"""Check the V3.1 repository boundary and current documentation links."""
import argparse
import re
import subprocess
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[2]
FROZEN = {
    "自选作品": "1e5b6f2f9d91ca9fea8a16cb8df32fdc2af92c5a",
    "作业": "a6aa7b9ff4fff49632332a6968e5a12151acee69",
}
LINK = re.compile(r"!?\[[^\]\n]+\]\(([^\s)]+)\)")
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--links-only", action="store_true", help="check in an extracted review copy without Git")
options = parser.parse_args()
errors = []
count = 0
for path in [ROOT / n for n in ("README.md", "AGENTS.md", "CONTRIBUTING.md")] + sorted((ROOT / "docs").rglob("*.md")):
    if not path.is_file():
        errors.append(f"Missing document: {path.relative_to(ROOT)}")
        continue
    for m in LINK.finditer(path.read_text(encoding="utf-8-sig")):
        url = urlsplit(m.group(1))
        if url.scheme or url.netloc or not url.path:
            continue
        count += 1
        target = (path.parent / unquote(url.path)).resolve()
        if not target.is_relative_to(ROOT.resolve()) or not target.exists():
            errors.append(f"{path.relative_to(ROOT)}: {m.group(1)}")
if not options.links_only:
    for path, expected in FROZEN.items():
        data = subprocess.check_output(["git", "ls-tree", "-z", "HEAD", "--", path], cwd=ROOT)
        fields = data.split(b"\t", 1)[0].split()
        actual = fields[2].decode("ascii") if len(fields) == 3 else None
        if actual != expected:
            errors.append(f"Frozen directory changed: {path} expected={expected} actual={actual}")
        else:
            print(f"Frozen directory OK: {path}")
print(f"Relative document links checked: {count}")
if errors:
    for error in errors:
        print(error)
    raise SystemExit(1)
print("Repository checks passed.")
