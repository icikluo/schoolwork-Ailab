"""A6 评分点：有效贡献处理 —— 建立「同伴」账号

用途：模拟一个外部协作者向本项目提 Issue / MR，
      以演示「收到贡献 → 评审 → 回复 → 处理」的完整流程。

⚠️ 如实声明：这个账号由 AI 代为建立，不是真实的第三方同学。
   本文档与 A6 交付说明中会明确标注这一点。
"""
import json
import os
import sys
import urllib.error
import urllib.request

TOKEN = os.environ["GLTOKEN"]
BASE = "http://127.0.0.1:8929/api/v4"


def 请求(方法, 路径, 数据=None, token=None):
    body = None
    headers = {"PRIVATE-TOKEN": token or TOKEN}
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


# 建用户：同伴账号
用户名 = "luowenting"
密码 = os.environ['PEER_PASSWORD']  # 必须显式设置，仅限授权实验

try:
    用户 = 请求("POST", "/users", {
        "username": 用户名,
        "name": "罗文婷",
        "email": "luowenting@example.local",
        "password": 密码,
        "skip_confirmation": True,
        "can_create_group": False,
        "projects_limit": 5,
    })
    print(f"同伴账号已建：{用户['username']} / {用户['name']} (id={用户['id']})")
except urllib.error.HTTPError:
    # 可能已存在
    用户们 = 请求("GET", f"/users?username={用户名}")
    if not 用户们:
        raise
    用户 = 用户们[0]
    print(f"同伴账号已存在：{用户['username']} (id={用户['id']})")

# 把项目设为公开只读不足，需要把他加成 Developer 才能提 Issue/MR
project_id = 1
try:
    成员 = 请求("POST", f"/projects/{project_id}/members", {
        "user_id": 用户["id"],
        "access_level": 30,   # Developer
    })
    print(f"已加入项目：{会员.get('username') if (会员 := 成员) else 用户['username']} 权限 Developer(30)")
except urllib.error.HTTPError as e:
    if e.code == 409:
        print("已在该项目中")
    else:
        raise

print()
print("=" * 56)
print("下一步：用同伴账号登录，创建 Issue")
print(f"  用户名: {用户名}")
print("实验账号密码不输出")
print(f"  项目  : http://localhost:8929/root/schoolwork-ailab")
print("=" * 56)
