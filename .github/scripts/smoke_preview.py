"""Serve the frozen V3.1 tree locally and smoke-test its seven HTML entry points."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from pathlib import Path
from threading import Thread
from urllib.parse import quote
from urllib.request import build_opener, ProxyHandler
import subprocess

ROOT = Path(__file__).resolve().parents[2]
PAGES = ("index.html", "目标.html", "食谱.html", "计划.html", "记录.html", "训练.html", "养成.html")
handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT / "自选作品"))
with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
    worker = Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        opener = build_opener(ProxyHandler({}))
        for page in PAGES:
            with opener.open(f"http://127.0.0.1:{server.server_port}/{quote(page)}", timeout=10) as response:
                body = response.read()
                if response.status != 200 or b"<html" not in body.lower():
                    raise RuntimeError(f"Invalid HTML response: {page}")
                print(f"PASS HTTP {page}: {len(body)} bytes")
    finally:
        server.shutdown()
        worker.join(timeout=5)
print(f"PASS {len(PAGES)}/{len(PAGES)} local HTTP entry points")
shallow = subprocess.check_output(["git", "rev-parse", "--is-shallow-repository"], cwd=ROOT, text=True).strip()
git_dir = Path(subprocess.check_output(["git", "rev-parse", "--absolute-git-dir"], cwd=ROOT, text=True).strip())
pack_bytes = sum(p.stat().st_size for p in (git_dir / "objects" / "pack").glob("*.pack"))
print(f"Checkout shallow: {shallow}; local Git pack bytes: {pack_bytes} (not download bytes or speed)")
