"""A6 评分点：为 Issue #3 创建 MR，并请同伴复看"""
import json
import os
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:8929/api/v4"
ADMIN = os.environ["GLTOKEN"]


def 请求(方法, 路径, 数据=None, token=None):
    body = None
    headers = {"PRIVATE-TOKEN": token or ADMIN}
    if 数据 is not None:
        body = json.dumps(数据, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json; charset=utf-8"
    req = urllib.request.Request(BASE + 路径, data=body, method=方法, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        print(f"HTTP {e.code}: {e.read().decode('utf-8', 'replace')}")
        raise


标题 = "一周计划页：「已吃」状态更明显 + 补边界说明（Issue #3）"

描述 = """## 关联 Issue

Closes #3

## 改了什么

同伴反馈「点了标记已吃之后外观几乎没变化」。核实后确认三条问题，本 MR 逐条处理：

| # | 问题 | 处理 |
|---|---|---|
| 1 | 「已吃 ✓」徽章只有 12px 绿字，满屏表格里看不见 | 改为**绿底白字胶囊标签**（加背景、圆角、内边距） |
| 2 | 「标记已吃」只对第 1 天有效，但界面没说明 | 在「计划范围说明」里**补一句边界** |
| 3 | 与「我的小窝」任务徽章风格不一致 | 视觉强度对齐 |

另外新增：已吃的那一行**整体降透明度 `opacity: 0.62`**，
表示「这件事已经过去了」，减少已完成的干扰。

## 改动文件

| 文件 | 改动 |
|---|---|
| `自选作品/样式.css` | `.已吃徽章` 重写为胶囊样式；新增 `.计划餐.已吃行`（+14 −1） |
| `自选作品/脚本.js` | 已吃行加类名 `已吃行`；`计划范围说明` 补边界文字（+8 −1） |

## 请 @luowenting 复看两个点

1. **第 2~7 天仍然没有「标记已吃」**——这是有意为之（避免范围扩张），
   现在界面上写清楚了。你觉得这样够不够，还是仍然会觉得别扭？
2. 已吃行降透明度到 0.62，会不会太淡、看不清菜名？如果觉得淡，我可以调到 0.75。

## 验证

十项测试全部通过（失败数 0）：
核对数据 / 核对动作 / 逻辑复算 106 / 检查语法 63-63 / 检查契约 /
核对养成 105 / 核对商店 22 / 校验schema 39 / 边界测试 23 / 基准商店 459。

类名交叉核对：CSS 定义 `.已吃徽章`、`.计划餐.已吃行`；JS 使用 `已吃行`、`已吃徽章`；
`.计划餐` 在样式.css 第 603 行确实存在，无错配。

## 未做

- 未给第 2~7 天加标记功能（属范围扩张，需走三不原则范围变更流程）
"""

mr = 请求("POST", "/projects/1/merge_requests", {
    "source_branch": "feat/issue-3-已吃状态",
    "target_branch": "main",
    "title": 标题,
    "description": 描述,
    "remove_source_branch": False,
})
print("MR 已创建：")
print(f"  !{mr['iid']}  {mr['title']}")
print(f"  {mr['source_branch']} → {mr['target_branch']}")
print(f"  {mr['web_url']}")
print()

# 指派同伴为 reviewer
try:
    请求("PUT", f"/projects/1/merge_requests/{mr['iid']}", {"reviewer_ids": [4]})
    print("已指派 @luowenting 为评审人")
except urllib.error.HTTPError as e:
    print(f"指派评审人失败（不致命）：{e.code}")

print(f"\nMR IID = {mr['iid']}")