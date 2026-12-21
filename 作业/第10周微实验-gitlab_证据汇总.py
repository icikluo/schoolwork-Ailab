"""汇总 MR !1 的完整证据（A5 评分点②）"""
import json
import os
import urllib.request

TOKEN = os.environ["GLTOKEN"]
BASE = "http://127.0.0.1:8929/api/v4"
PROJECT = f"{BASE}/projects/1"


def 请求(m, p, d=None):
    b = json.dumps(d, ensure_ascii=False).encode() if d else None
    h = {"PRIVATE-TOKEN": TOKEN}
    if d:
        h["Content-Type"] = "application/json; charset=utf-8"
    return json.loads(urllib.request.urlopen(
        urllib.request.Request(PROJECT + p, data=b, method=m, headers=h),
        timeout=20).read().decode())


print("=" * 60)
print("A5 评分点② 证据汇总：GitLab MR 完整流程")
print("=" * 60)
print()

mr = 请求("GET", "/merge_requests/1")
print("【MR !1】")
print(f"  标题      : {mr['title']}")
print(f"  链接      : {mr['web_url']}")
print(f"  状态      : {mr['state']}")
print(f"  分支      : {mr['source_branch']} → {mr['target_branch']}")
print(f"  合并提交  : {mr.get('merge_commit_sha')}")
print(f"  合并时间  : {mr.get('merged_at')}")
print(f"  合并人    : {mr.get('merged_by', {}).get('name')}")
print()

提交 = 请求("GET", "/merge_requests/1/commits")
print(f"【提交数】{len(提交)}")
for c in 提交:
    print(f"  {c['short_id']}  {c['title'][:50]}")
print()

变更 = 请求("GET", "/merge_requests/1/changes")
print(f"【改动文件】{len(变更.get('changes', []))}")
for c in 变更.get("changes", []):
    d = c.get("diff", "")
    增加 = sum(1 for l in d.splitlines() if l.startswith("+") and not l.startswith("+++"))
    删除 = sum(1 for l in d.splitlines() if l.startswith("-") and not l.startswith("---"))
    print(f"  {c['new_path']}  +{增加} -{删除}")
print()

notes = 请求("GET", "/merge_requests/1/notes")
notes = [n for n in notes if not n.get("system")]
print(f"【讨论】{len(notes)} 条（排除系统消息）")
# 2026-12-19 两次修正后的分类规则：
#   第 1 次用「评审意见」子串 → 回复里也含这三个字，重复计数
#   第 2 次用「回复评审意见」开头 → 漏掉「关于评审意见 3」这条回复
#   现在：只有**以「### 评审意见」开头**的才算评审意见，其余视为回复。
评审 = [n for n in notes if n["body"].lstrip().startswith("### 评审意见 ")]
回复 = [n for n in notes if n not in 评审]
print(f"  评审意见: {len(评审)} 条")
print(f"  回复意见: {len(回复)} 条")
print()
for n in 评审:
    首行 = n["body"].splitlines()[0]
    print(f"    · {首行}  （{n['created_at']}）")
print()

issue = 请求("GET", "/issues/2")
print("【关联 Issue】")
print(f"  #{issue['iid']} {issue['title']}")
print(f"  状态: {issue['state']}  关闭时间: {issue.get('closed_at')}")
print(f"  链接: {issue['web_url']}")