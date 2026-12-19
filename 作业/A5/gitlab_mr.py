"""创建 MR 并写评审意见（A5 评分点②）

真实流程：建 MR → 人类审查 diff → 写评审意见 → 修改 → 合并
"""
import json
import os
import sys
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
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        print(f"HTTP {e.code}: {e.read().decode('utf-8', 'replace')}")
        raise


标题 = "边界测试：为三不原则第 3 条补自动化防护"
描述 = """## 关联 Issue

Closes #2

## 这个 MR 解决什么

把 `脚本.js` 的 `var 计划天数 = 7;` 改成 `30` 后，**九项测试全部通过**。
也就是说三不原则第 3 条「不做 30 天计划」在代码层没有任何防护。

本 MR 新增 `测试/边界测试.py`（20 项），补上三类既有九项都不管的检查。

## 改动内容

| 类别 | 项数 | 检查什么 |
|---|---|---|
| A. 三不原则边界 | 5 | 计划天数=7 / 不为 30 / 不大于 7 / 界面无 30 天选项 / 有说明文案 |
| B. 异常输入 | 6 | 极轻体重触发下限、极重体重不崩、未知人群/活动量必须抛异常 |
| C. 回归锁 | 9 | A1 目标回写、第 1 周绝对路径、A4 动作名唯一性 |

## 负向验证（证明测试真的会拦）

| 故意改坏 | 结果 |
|---|---|
| 计划天数 7 → 30 | 3 项失败，exit=1 |
| 注释掉目标回写调用 | 「A1 缺陷回归锁」失败，exit=1 |
| 某脚本写死 `D:\\lab` | 「不写死绝对路径」失败，exit=1 |

## 测试全量

十项全部 exit=0（原九项 + 新增边界测试）。

## 请评审重点看

1. `测试/边界测试.py` 的 C1「A1 缺陷回归锁」——这个检查迭代了三次才写对，
   初版查子串会被注释掉的代码骗过。请看最终实现是否真的严谨。
2. B 类异常输入：目前用的是"抛异常即算拒绝"的判定，是否符合项目契约风格？

## 明确不做

- 不改 `计划天数` 的值（保持 7）
- 不新增 30 天选项
- 不引入第三方依赖
"""

r = 请求("POST", "/merge_requests", {
    "source_branch": "feat/issue-1-边界测试",
    "target_branch": "main",
    "title": 标题,
    "description": 描述,
    "remove_source_branch": False,
})

print("MR 已创建")
print(f"  IID   = {r['iid']}")
print(f"  标题  = {r['title']}")
print(f"  状态  = {r['state']}")
print(f"  来源  = {r['source_branch']} → {r['target_branch']}")
print(f"  链接  = {r['web_url']}")
print()
print("改动统计：")
print(f"  commits  = {len(r.get('commits', []))}")
print(f"  changes  = {r.get('changes_count')}")