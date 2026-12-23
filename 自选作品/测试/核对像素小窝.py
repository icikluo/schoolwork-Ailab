"""核对像素小窝 · v2.0 会员专属（2D 像素小窝）

验证 像素小窝数据.js 的静态与路径、像素小窝反馈.js 的会员门槛，
以及 养成.html 里的接入点。
"""
from pathlib import Path

根 = Path(__file__).resolve().parent.parent
数据源 = (根 / "像素小窝数据.js").read_text(encoding="utf-8")
反馈源 = (根 / "像素小窝反馈.js").read_text(encoding="utf-8")
养成页 = (根 / "养成.html").read_text(encoding="utf-8")

通过 = 0
失败 = 0


def 检查(名称, 实际, 期望):
    global 通过, 失败
    if 实际 == 期望:
        通过 += 1
        print(f"  ✓ {名称}：{实际}")
    else:
        失败 += 1
        print(f"  ✗ {名称}：实际 {实际}，期望 {期望}")


print("=" * 52)
print("核对像素小窝 · v2.0 2D 像素小窝（会员专属）")
print("=" * 52)
print()

print("1. 数据层静态检查")
for 符号 in ["window.像素小窝数据", "配色", "家具种类", "装饰种类", "墙纸种类",
             "背景路径", "家具路径", "装饰路径", "默认摆位"]:
    检查(f"像素小窝数据.js 含 `{符号}`", 符号 in 数据源, True)
检查("数据层不碰 DOM（无 document.）", "document." in 数据源, False)
检查("数据层不做网络请求（无 fetch）", "fetch(" in 数据源, False)

print()
print("2. 素材文件是否齐全（v2.0：换成卧室主题素材）")
素材 = 根 / "数据" / "像素小窝"
检查("素材目录存在", 素材.exists(), True)
检查("卧室目录存在（4 套主题）", (素材 / "卧室").exists(), True)
检查("背景目录存在", (素材 / "背景_backgrounds").exists(), True)
检查("装饰目录存在", (素材 / "装饰_decorations").exists(), True)

背景 = list((素材 / "背景_backgrounds").glob("*.png"))
装饰 = list((素材 / "装饰_decorations").glob("*.png"))
检查("背景 PNG 数量 = 35", len(背景), 35)
检查("装饰 PNG 数量 = 80（16 种 × 5 配色）", len(装饰), 80)

# 卧室 4 套主题
主题们 = ["奶油原木卧室", "薄荷清新卧室", "蜜桃粉卧室", "海盐蓝卧室"]
检查("4 套卧室主题目录都在", all((素材 / "卧室" / t).exists() for t in 主题们), True)
卧室文件 = list((素材 / "卧室").rglob("*.png"))
检查("卧室 PNG 总数 = 40（4 套 × 10 件）", len(卧室文件), 40)

# 抽验具体路径（与 卧室家具路径 的拼接规则一致）
检查("奶油原木卧室 床 存在", (素材 / "卧室" / "奶油原木卧室" / "奶油原木卧室_床_bed.png").exists(), True)
检查("海盐蓝卧室 书架 存在", (素材 / "卧室" / "海盐蓝卧室" / "海盐蓝卧室_书架_bookshelf.png").exists(), True)
检查("背景 caramel/plain 存在", (素材 / "背景_backgrounds" / "room_caramel_plain.png").exists(), True)
检查("装饰 caramel 星星存在", (素材 / "装饰_decorations" / "caramel_star.png").exists(), True)

print()
print("3. 4 套卧室 × 10 种家具 是否都有文件")
卧室家具键 = ["bed", "nightstand", "wardrobe", "desk", "bookshelf",
           "vanity", "rug", "window", "lamp", "plant"]
卧室中文 = {"bed": "床", "nightstand": "床头柜与台灯", "wardrobe": "衣柜",
          "desk": "书桌与椅子", "bookshelf": "书架", "vanity": "梳妆台与镜子",
          "rug": "地毯", "window": "窗帘与窗", "lamp": "落地灯", "plant": "盆栽"}
缺失 = []
for t in 主题们:
    for k in 卧室家具键:
        p = 素材 / "卧室" / t / f"{t}_{卧室中文[k]}_{k}.png"
        if not p.exists():
            缺失.append(f"{t} · {k}")
检查("4 主题 × 10 家具 全部存在（缺失 0）", len(缺失), 0)
if 缺失:
    print("    缺失:", 缺失[:10])

print()
print("4. 视图层的会员门槛")
检查("像素小窝反馈.js 含 window.像素小窝反馈", "window.像素小窝反馈" in 反馈源, True)
检查("视图层检查会员（是否会员）", "是否会员" in 反馈源, True)
检查("非会员有锁定提示（像素锁）", "像素锁" in 反馈源, True)
检查("视图层不引第三方库", any(x in 反馈源 for x in ["chart.js", "echarts", "jquery"]), False)

print()
print("4b. 人物素材（双人人物素材包）")
角色目录 = 素材 / "角色"
检查("角色目录存在", 角色目录.exists(), True)
检查("棕发背带裤目录存在", (角色目录 / "棕发背带裤").exists(), True)
检查("绿发绿裙女孩目录存在", (角色目录 / "绿发绿裙女孩").exists(), True)
棕 = list((角色目录 / "棕发背带裤").glob("*.png"))
绿 = list((角色目录 / "绿发绿裙女孩").glob("*.png"))
检查("棕发背带裤 PNG 数量 = 11（10 帧 + 1 sprite）", len(棕), 11)
检查("绿发绿裙女孩 PNG 数量 = 11（10 帧 + 1 sprite）", len(绿), 11)
检查("棕发 01_站立微笑 存在", (角色目录 / "棕发背带裤" / "01_站立微笑.png").exists(), True)
检查("绿发 10_坐姿 存在", (角色目录 / "绿发绿裙女孩" / "10_坐姿.png").exists(), True)
检查("棕发 横排 sprite 存在", (角色目录 / "棕发背带裤" / "横排10帧整张sprite.png").exists(), True)
检查("绿发 横排 sprite 存在", (角色目录 / "绿发绿裙女孩" / "横排10帧整张sprite.png").exists(), True)

# 数据层里有没有角色
检查("像素小窝数据.js 含 角色", "var 角色 = [" in 数据源, True)
检查("数据层含 找角色", "function 找角色" in 数据源, True)
检查("数据层含 角色帧路径", "function 角色帧路径" in 数据源, True)
检查("数据层含 角色精灵路径", "function 角色精灵路径" in 数据源, True)

print()
print("4c. 视图层是否把角色画进房间")
检查("视图层用 找角色", "找角色" in 反馈源, True)
检查("视图层有 像素角色 元素", "像素角色" in 反馈源, True)
检查("视图层有 角色 下拉", "像素小窝角色" in 反馈源, True)
检查("视图层有 动作 下拉", "像素小窝动作" in 反馈源, True)

print()
print("4d. 走路控制（方向键 / WASD / 屏幕方向键）")
检查("视图层有移动函数（移动）", "function 移动" in 反馈源, True)
检查("视图层有 夹位置（边界限制）", "function 夹位置" in 反馈源, True)
检查("视图层挂键盘监听（keydown）", "keydown" in 反馈源, True)
检查("支持方向键（ArrowUp）", "ArrowUp" in 反馈源, True)
检查("支持 WASD（w/s/a/d）", "键 === \"w\"" in 反馈源, True)
检查("有屏幕方向键（键上/键下/键左/键右）",
     all(k in 反馈源 for k in ["键上", "键下", "键左", "键右"]), True)
检查("有步长常量", "步长" in 反馈源, True)
检查("移动会夹在房间内（最大X/最大Y）",
     "最大X" in 反馈源 and "最大Y" in 反馈源, True)

print()
print("4e. 点击角色会笑")
检查("视图层有 找笑帧", "function 找笑帧" in 反馈源, True)
检查("找笑帧按「笑」字匹配", 'indexOf("笑")' in 反馈源, True)
检查("绑定了角色点击事件", 'addEventListener("click"' in 反馈源, True)
检查("笑 1.2 秒后恢复（1200）", "1200" in 反馈源, True)
检查("有 笑帧 状态", "笑帧" in 反馈源, True)

print()
print("4g. 角色尺寸（放大到 150 宽）")
检查("视图层 角色宽 = 150", "var 角色宽 = 150;" in 反馈源, True)
检查("视图层 角色高 = 203", "var 角色高 = 203;" in 反馈源, True)
样式源 = (根 / "样式.css").read_text(encoding="utf-8")
检查("样式 .像素角色 宽度 = 150px", "width: 150px" in 样式源, True)
检查("角色初始位置已避开家具（x=200）", "var 位置 = { x: 200" in 反馈源, True)

print()
print("4f. 卧室主题（v2.0：4 套主题替换旧家具）")
检查("数据层含 卧室主题", "var 卧室主题 = [" in 数据源, True)
检查("数据层含 卧室家具路径", "function 卧室家具路径" in 数据源, True)
检查("数据层含 找主题", "function 找主题" in 数据源, True)
检查("数据层 家具种类 已换成卧室 10 件（含 bed）", '键: "bed"' in 数据源, True)
检查("数据层 家具种类 含 nightstand / wardrobe / vanity",
     all(k in 数据源 for k in ['"nightstand"', '"wardrobe"', '"vanity"']), True)
检查("默认摆位 含 bed / wardrobe / vanity / nightstand",
     all(k in 数据源 for k in ['"bed"', '"wardrobe"', '"vanity"', '"nightstand"']), True)
检查("视图层用 卧室家具路径", "卧室家具路径" in 反馈源, True)
检查("视图层有 主题 下拉", "像素小窝主题" in 反馈源, True)
检查("视图层有 主题选项", "function 主题选项" in 反馈源, True)
检查("4 套卧室主题在数据层（奶油原木/薄荷清新/蜜桃粉/海盐蓝）",
     all(t in 数据源 for t in ["奶油原木卧室", "薄荷清新卧室", "蜜桃粉卧室", "海盐蓝卧室"]), True)
检查("旧家具键已从数据层移除（book_stack/cat/chair）",
     all(k not in 数据源 for k in ['"book_stack"', '"cat"', '"chair"']), True)

print()
print("5. 养成.html 的接入点")
检查("养成.html 含 像素小窝区 容器", 'id="像素小窝区"' in 养成页, True)
检查("养成.html 加载 像素小窝数据.js", 'src="像素小窝数据.js"' in 养成页, True)
检查("养成.html 加载 像素小窝反馈.js", 'src="像素小窝反馈.js"' in 养成页, True)
检查("养成.html 加载 会员.js", 'src="会员.js"' in 养成页, True)
检查("养成.html 加载 会员反馈.js", 'src="会员反馈.js"' in 养成页, True)
检查("养成.html 侧栏含 会员卡", 'id="会员卡"' in 养成页, True)
检查("养成.html 含 会员弹窗", 'id="会员弹窗"' in 养成页, True)
检查("养成.html 的 3D 舞台还在（不破坏 3D）", "小窝舞台" in 养成页, True)
检查("养成.html 的像素宠物还在", "像素宠" in 养成页, True)
检查("养成.html 的手机桌面还在", "手机桌面" in 养成页, True)

print()
print("=" * 52)
print(f"通过 {通过} 项，失败 {失败} 项")
print("=" * 52)
raise SystemExit(1 if 失败 else 0)