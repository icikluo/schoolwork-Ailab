"""审查 MR 的改动内容（模拟人类逐行审查 diff）"""
import json
import os
import urllib.error
import urllib.request

TOKEN = os.environ["GLTOKEN"]
BASE = "http://127.0.0.1:8929/api/v4"
PROJECT = f"{BASE}/projects/1"


def 请求(方法, 路径, 数据=None):
    url = 路径 if 路径.startswith("http") else PROJECT + 路径
    body = None
    headers = {"PRIVATE-TOKEN": TOKEN}
    if 数据 is not None:
        body = json.dumps(数据, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json; charset=utf-8"
    req = urllib.request.Request(url, data=body, method=方法, headers=headers)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


mr = 请求("GET", "/merge_requests/1")
print("=" * 56)
print("MR !1 审查")
print("=" * 56)
print(f"标题     : {mr['title']}")
print(f"状态     : {mr['state']}")
print(f"分支     : {mr['source_branch']} → {mr['target_branch']}")
print(f"作者     : {mr['author']['name']}")
print(f"合并状态 : {mr['detailed_merge_status']}")
print(f"有冲突   : {mr['has_conflicts']}")
print()

变更 = 请求("GET", "/merge_requests/1/changes")
print(f"改动文件数: {len(变更.get('changes', []))}")
for c in 变更.get("changes", []):
    print(f"  {c['new_path']}  (+{c.get('diff', '').count(chr(10) + '+')})")

print()
提交 = 请求("GET", "/merge_requests/1/commits")
print(f"提交数: {len(提交)}")
for c in 提交:
    print(f"  {c['short_id']}  {c['title']}")

print()
pipeline = mr.get("pipeline")
print(f"Pipeline: {pipeline if pipeline else '无（本项目未配置 CI）'}")
print(f"评审人  : {mr.get('reviewers') or '未指派'}")
print(f"评论数  : 0（下一步）")