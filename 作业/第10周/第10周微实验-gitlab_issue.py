"""GitLab 操作脚本（A5 MR 评审）

用 Python 发请求，避开 PowerShell 的中文编码问题。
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
    """发一个 GitLab API 请求"""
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


def 建issue(标题, 描述):
    r = 请求("POST", "/issues", {"title": 标题, "description": 描述})
    print(f"Issue #{r['iid']} 已建：{r['title']}")
    print(f"  {r['web_url']}")
    return r


if __name__ == "__main__":
    标题 = "为三不原则第 3 条（不做 30 天计划）补自动化防护"
    描述 = """## 背景

三不原则第 3 条（`自选作品/文档/PRD.md` 第六节）：

> **不做**一个月（30 天）的食谱计划。

## 本次发现的缺口（A5 实测）

把 `脚本.js` 的 `var 计划天数 = 7;` 改成 `30` 后：

- 九项测试**全部通过**（exit=0）
- 没有任何测试检查计划天数必须是 7
- 三不原则第 3 条在代码层**没有防护**，只靠一个常量和一句界面文案

这是 A5「三不原则执行」要解决的缺口：**边界写在文档里，但没有写进测试。**

## 需求

为三不原则第 3 条补上自动化防护。

## 验收标准

1. 新增测试能拦住「计划天数 改成 30」→ 报红，exit=1
2. 新增测试能拦住「计划天数 改成任何 > 7 的值」
3. 原有九项测试不回归
4. 测试本身必须有负向验证（故意改坏能报红），不能只看"跑起来是绿的"

## 明确不做（三不原则）

- 不改 `计划天数` 的值（保持 7）
- 不新增 30 天选项
- 不做自动优化算法、不做图表（三不原则第 2 条）

## 参考

- `作业/第8周-Issue草稿-一周食谱计划.md`（第 8 周需求裁剪记录）
- 课程第 8 周《画蛇添足与第二系统效应》
"""
    r = 建issue(标题, 描述)
    print()
    print("IID =", r["iid"])