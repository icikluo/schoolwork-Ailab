"""合并 MR !1（A5 评分点②完整流程收尾）"""
import json
import os
import urllib.request

TOKEN = os.environ["GLTOKEN"]
BASE = "http://127.0.0.1:8929/api/v4"
PROJECT = f"{BASE}/projects/1"


def 请求(方法, 路径, 数据=None):
    url = PROJECT + 路径
    body = None
    headers = {"PRIVATE-TOKEN": TOKEN}
    if 数据 is not None:
        body = json.dumps(数据, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json; charset=utf-8"
    req = urllib.request.Request(url, data=body, method=方法, headers=headers)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


# 合并前最后一次确认
mr = 请求("GET", "/merge_requests/1")
print("合并前：")
print(f"  状态        : {mr['state']}")
print(f"  合并可行性  : {mr['detailed_merge_status']}")
print(f"  有冲突      : {mr['has_conflicts']}")
print(f"  源分支      : {mr['source_branch']}")
print()

if mr["detailed_merge_status"] not in ("mergeable", "ci_still_running", "unchecked"):
    print(f"无法合并：{mr['detailed_merge_status']}")
    raise SystemExit(1)

# 合并（保留源分支，便于回溯；squash 关闭，保留 3 个原子提交）
合并后 = 请求("PUT", "/merge_requests/1/merge", {
    "merge_commit_message": "合并 MR !1：边界测试为三不原则第 3 条补自动化防护",
    "squash": False,
    "should_remove_source_branch": False,
})

print("=" * 56)
print("MR 已合并")
print("=" * 56)
print(f"  状态      : {合并后['state']}")
print(f"  合并提交  : {合并后.get('merge_commit_sha')}")
print(f"  合并人    : {合并后.get('merged_by', {}).get('name')}")
print(f"  合并时间  : {合并后.get('merged_at')}")
print(f"  链接      : {合并后['web_url']}")
print()
print(f"  源分支保留: {合并后['source_branch']}")

# Issue 是否被自动关闭（MR 描述里写了 Closes #2）
issue = 请求("GET", "/issues/2")
print()
print(f"Issue #2 状态: {issue['state']}")