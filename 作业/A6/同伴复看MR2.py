"""A6：同伴复看 MR !2 并给出意见，维护者逐条回复后合并

同伴的意见要真实、有针对性，不能是敷衍的「好、通过」。
"""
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


# ---------- 同伴意见 1 ----------
同伴意见 = """谢谢修改，胶囊徽章明显多了，一眼能看到。

两个回复：

**1. 关于第 2~7 天没标记**

看到界面上那句说明之后我理解了，是我之前没注意到。
不过建议文案再直白一点——现在写的是「请在『记录』页按实际吃的记录」，
我一开始没反应过来「记录页」是哪个页面（侧栏上叫「记录与回看」）。
要不要写成「侧栏的【记录与回看】」？

**2. 关于透明度 0.62**

我按你说的看了下图，**确实有点淡**，特别是「已吃」那一行的菜名，
要凑近看才认得出。建议调到 0.75 左右比较合适。

另外有个小问题：**徽章加粗了但整行变淡了，两者有点打架**。
既然徽章已经足够显眼，整行的淡化幅度其实不用那么大，
能不能只让「菜名」淡一点、徽章保持正常？
"""

r = 请求("POST", "/projects/1/merge_requests/2/notes",
         {"body": 同伴意见}, token=同伴token)
print(f"同伴意见 1 已提交（note id={r['id']}）")
print()


# ---------- 维护者回复并采纳 ----------
回复 = """两条都采纳，说得具体、可执行。

**1. 文案改成「记录与回看」**

你说得对，「记录页」是我脑子里的叫法，侧栏上实际是「记录与回看」。
按侧栏文案写，用户才对得上。

**2. 透明度改 0.75，并且只淡化菜名**

你指出的「徽章加粗但整行变淡，两者打架」是个真问题——
我原来的做法是整行 `opacity: 0.62`，结果徽章也被一起淡掉了，
等于**削弱了我刚加强的东西**。

改成：整行不降透明度，只让 `.已吃行 .菜名 { opacity: 0.6; }`，
这样徽章保持正常强度、菜名退到后面，视觉层次才对。

马上改。
"""

r = 请求("POST", "/projects/1/merge_requests/2/notes",
         {"body": 回复}, token=ADMIN)
print(f"维护者回复已提交（note id={r['id']}）")