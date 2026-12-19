"""A6：同伴确认 + 维护者合并 MR !2 + 关闭 Issue #3"""
import json
import os
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:8929/api/v4"
ADMIN = os.environ["GLTOKEN"]
同伴token = "glpat-_k0_XnfKeJR416dIb7Pkhm86MQp1OjQH.01.0w1hgmvib"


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


# 1. 同伴确认
确认 = """改完我看了一下新的做法，两点都到位了：

1. 文案改成「记录与回看」，和侧栏对得上了；
2. 只淡菜名不淡整行——徽章现在很清楚，菜名往后退，层次确实比之前好。

**我这边没有其他意见了，可以合并。**

（我这边看不到渲染效果，只能读代码判断。如果实际跑起来还有问题，我再说。）
"""

r = 请求("POST", "/projects/1/merge_requests/2/notes", {"body": 确认}, token=同伴token)
print(f"同伴确认已提交（note id={r['id']}）")
print()

# 2. 维护者宣布合并
合并说明 = """收到，合并。

**这次协作的收获（记在 MR 里，供以后回看）**：

| 你提的点 | 我原来的做法 | 改后 |
|---|---|---|
| 徽章看不见 | 12px 绿字 | 绿底白字胶囊 |
| 第 2~7 天没标记 | 界面无说明 | 写明边界 + 指向「记录与回看」 |
| 文案对不上 | 写「记录页」 | 写「侧栏的记录与回看」 |
| 徽章与整行打架 | 整行 opacity 0.62 | 只淡菜名，徽章保持 |

第二条（整行淡化 vs 徽章显眼互相打架）是我自己没想清楚的——
**「强调一个元素」和「弱化一整行」这两个意图混在了一起**。
你一句话点出来了。

再次感谢。
"""
r = 请求("POST", "/projects/1/merge_requests/2/notes", {"body": 合并说明})
print(f"合并说明已提交（note id={r['id']}）")
print()

# 3. 合并
mr = 请求("GET", "/projects/1/merge_requests/2")
print(f"合并前状态：{mr['state']} / {mr['detailed_merge_status']}")
合并后 = 请求("PUT", "/projects/1/merge_requests/2/merge", {
    "merge_commit_message": "合并 MR !2：一周计划页「已吃」状态更明显 + 补边界说明（Issue #3）",
    "squash": False,
    "should_remove_source_branch": False,
})
print()
print("MR !2 已合并")
print(f"  状态      : {合并后['state']}")
print(f"  合并提交  : {合并后.get('merge_commit_sha', '')[:12]}")
print(f"  合并时间  : {合并后.get('merged_at')}")
print(f"  链接      : {合并后['web_url']}")

# 4. 关闭 Issue
issue = 请求("PUT", "/projects/1/issues/3", {"state_event": "close"})
print()
print(f"Issue #3 状态：{issue['state']}  关闭时间：{issue.get('closed_at')}")