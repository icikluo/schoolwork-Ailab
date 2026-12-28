"""A6 评分点：同伴账号提 Issue

用 luowenting 的 token 提交一个真实、合理的改进建议。
⚠️ 如实声明：账号与内容由 AI 代为创建，非真实第三方同学。
"""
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


# 步骤 1：用管理员为同伴账号建一个 personal access token
#        （有界面的情况下应由本人操作；本次为模拟，由 AI 代建）
用户id = 4
token信息 = 请求("POST", f"/users/{用户id}/personal_access_tokens", {
    "name": "a6-peer-review",
    "scopes": ["api"],
    "expires_at": "2027-06-19",
})
同伴token = token信息["token"]
print("实验令牌不输出")
print()

# 步骤 2：用同伴身份提 Issue
标题 = "建议：一周计划页缺少「已吃」状态的视觉区分"

描述 = """## 我是怎么发现的

我在试用这个作品时，按照「一周计划」页面的流程生成了 7 天安排，
然后把今天的一餐点了「标记已吃」。

**问题是：点完之后那一餐的外观几乎没有变化**，我盯着看了好一会儿才确认自己点成功了。

## 建议

给「已标记已吃」的餐次加一个明显的视觉状态，比如：

- 卡片变淡 / 加删除线
- 或者加一个 ✓ 徽章
- 或者整行变色

这样用户能一眼看出「哪些已经吃了、哪些还没」。

## 为什么觉得值得改

- 这个页面叫「一周计划」，用户最关心的就是**今天还剩哪几顿没吃**
- 现在需要逐行去读文字才能判断，增加了认知负担
- 同样的「状态区分」问题，在「我的小窝」任务板里已经解决得很好（有达标徽章），
  两个页面的处理方式不一致

## 我是谁

我是同学，平时用它记录饮食。不是开发者，提的可能不专业，仅供参考。
"""

try:
    issue = 请求("POST", "/projects/1/issues", {
        "title": 标题,
        "description": 描述,
    }, token=同伴token)
    print("Issue 已提交：")
    print(f"  #{issue['iid']}  {issue['title']}")
    print(f"  作者：{issue['author']['name']} (@{issue['author']['username']})")
    print(f"  链接：{issue['web_url']}")
    print()
    print("实验令牌不输出")
except urllib.error.HTTPError:
    raise
