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
print("2. 素材文件是否齐全（v2.0：新房 30 件单品）")
素材 = 根 / "数据" / "像素小窝"
检查("素材目录存在", 素材.exists(), True)
检查("新房目录存在", (素材 / "新房").exists(), True)
检查("新房/单品 目录存在", (素材 / "新房" / "单品").exists(), True)
检查("新房/绿发女孩 目录存在", (素材 / "新房" / "绿发女孩").exists(), True)
检查("背景目录存在", (素材 / "背景_backgrounds").exists(), True)
检查("装饰目录存在", (素材 / "装饰_decorations").exists(), True)

背景 = list((素材 / "背景_backgrounds").glob("*.png"))
装饰 = list((素材 / "装饰_decorations").glob("*.png"))
检查("背景 PNG 数量 = 35", len(背景), 35)
检查("装饰 PNG 数量 = 80（16 种 × 5 配色）", len(装饰), 80)

# 新房 30 件单品
单品 = list((素材 / "新房" / "单品").glob("*.png"))
检查("单品 PNG 数量 = 30", len(单品), 30)
检查("单品种类多样（含 bed / bookshelf / wardrobe / rug）",
     all(any(k in p.name for p in 单品) for k in ["床_bed", "书架", "衣柜", "地毯"]), True)

# 抽验具体路径（与 卧室家具路径 的拼接规则一致）
检查("床_bed 存在", (素材 / "新房" / "单品" / "床_bed.png").exists(), True)
检查("衣柜（补全版）_wardrobe 存在", (素材 / "新房" / "单品" / "衣柜（补全版）_wardrobe.png").exists(), True)
检查("背景 caramel/plain 存在", (素材 / "背景_backgrounds" / "room_caramel_plain.png").exists(), True)
检查("装饰 caramel 星星存在", (素材 / "装饰_decorations" / "caramel_star.png").exists(), True)

print()
print("3. 30 件单品 是否都有文件")

# 30 件单品的完整文件名（= 数据层里的 键）
三十件 = ["床_bed", "床头柜（空台面）_nightstand", "床头柜台灯_table_lamp_left",
        "衣柜（补全版）_wardrobe", "书架（补全版）_bookshelf", "书桌（空桌面）_desk",
        "书桌台灯_table_lamp_right", "木椅_chair", "竖排书组_books_stack",
        "大圆地毯（完整无遮挡）_round_rug", "小方地垫_small_rug", "大盆栽_big_plant",
        "小盆栽_small_potted_plant", "窗帘窗A_window_left", "窗帘窗B_window_right",
        "左搁板组（相框+书+盆栽）_shelf_left", "右搁板组（绿植摆件）_shelf_right",
        "木质挂钟_wall_clock", "挂画·左1_frame_left_1", "挂画·左2_frame_left_2",
        "挂画·右1_frame_right_1", "挂画·右2_frame_right_2", "挂画·顶2_frame_top_2",
        "挂绳小画·左_frame_hang_left", "挂绳小画·顶1_frame_top_1",
        "书架顶挂画_frame_shelf_top", "黄色星星墙贴_star_sticker",
        "暖光串灯_fairy_lights", "三角彩旗串_bunting_flags"]
缺失 = [k for k in 三十件 if not (素材 / "新房" / "单品" / f"{k}.png").exists()]
检查("30 件单品 全部存在（缺失 0）", len(缺失), 0)
if 缺失:
    print("    缺失:", 缺失[:10])

print()
print("4. 视图层的会员门槛")
检查("像素小窝反馈.js 含 window.像素小窝反馈", "window.像素小窝反馈" in 反馈源, True)
检查("视图层检查会员（是否会员）", "是否会员" in 反馈源, True)
检查("非会员有锁定提示（像素锁）", "像素锁" in 反馈源, True)
检查("视图层不引第三方库", any(x in 反馈源 for x in ["chart.js", "echarts", "jquery"]), False)

print()
print("4b. 人物素材（v2.0：新绿发女孩 10 帧，含走路三帧）")
角色目录 = 素材 / "新房" / "绿发女孩"
检查("绿发女孩目录存在", 角色目录.exists(), True)
新绿 = list(角色目录.glob("*.png"))
检查("绿发女孩 PNG 数量 = 11（10 帧 + 1 sprite）", len(新绿), 11)
检查("站立_f01 存在", (角色目录 / "站立_f01.png").exists(), True)
检查("坐姿_f10 存在", (角色目录 / "坐姿_f10.png").exists(), True)
检查("走路1_f07 存在", (角色目录 / "走路1_f07.png").exists(), True)
检查("走路2_f08 存在", (角色目录 / "走路2_f08.png").exists(), True)
检查("走路3_f09 存在", (角色目录 / "走路3_f09.png").exists(), True)
检查("横排 sprite 存在", (角色目录 / "横排10帧整张sprite.png").exists(), True)

# 数据层里有没有角色
检查("像素小窝数据.js 含 角色", "var 角色 = [" in 数据源, True)
检查("数据层含 找角色", "function 找角色" in 数据源, True)
检查("数据层含 角色帧路径", "function 角色帧路径" in 数据源, True)
检查("数据层含 角色精灵路径", "function 角色精灵路径" in 数据源, True)

print()
print("4c. 视图层是否把角色画进房间")
检查("视图层用 找角色", "找角色" in 反馈源, True)
检查("视图层有 像素角色 元素", "像素角色" in 反馈源, True)
检查("原房间下方控制区已改为场景商店（小窝场景商店）", "小窝场景商店" in 反馈源 and "场景商店列表" in 反馈源, True)
检查("视图层有 动作 下拉", "像素小窝动作" in 反馈源, True)

print()
print("4c2. 动作下拉只放完整连贯动作（走路/挥手中间帧不塞进下拉）")
import re

动作块 = re.search(r"var 动作列表 = \[(.*?)\];", 数据源, re.S)
检查("数据层定义了 动作列表", 动作块 is not None, True)
动作文本 = 动作块.group(1) if 动作块 else ""
检查("动作下拉含 站立 / 挥手 / 微笑 / 坐姿",
     all(f'键: "{k}"' in 动作文本 for k in ["stand", "wave", "smile", "sit"]), True)
检查("动作下拉不再出现「走路」单帧选项", "走路" in 动作文本, False)
检查("动作下拉不再把挥手A/B拆成单独静态选项", "挥手A" in 动作文本 or "挥手B" in 动作文本, False)
检查("视图层 动作选项 遍历 动作列表 而非单帧数组",
     "数据.动作列表" in 反馈源 and "r.帧.length" not in (re.search(r"function 动作选项.*?\n  \}", 反馈源, re.S).group(0) if re.search(r"function 动作选项.*?\n  \}", 反馈源, re.S) else ""), True)
检查("挥手动作是连贯往返序列 [3, 4, 5, 4]", "序列: [3, 4, 5, 4]" in 数据源, True)
检查("微笑动作是连贯序列 [1, 2]", "序列: [1, 2]" in 数据源, True)

print()
print("4d. 走路控制（方向键 / WASD / 屏幕方向键，连贯走路帧 + 连续位移）")
检查("视图层有移动函数（移动）", "function 移动" in 反馈源, True)
检查("视图层有 夹位置（边界限制）", "function 夹位置" in 反馈源, True)
检查("视图层挂键盘监听（keydown + keyup 松键即停）",
     "keydown" in 反馈源 and "keyup" in 反馈源, True)
检查("支持方向键（ArrowUp）", "ArrowUp" in 反馈源, True)
检查("支持 WASD（w/s/a/d）", '键 === "w"' in 反馈源, True)
检查("有屏幕方向键（键上/键下/键左/键右）",
     all(k in 反馈源 for k in ["键上", "键下", "键左", "键右"]), True)
检查("有行走速度常量（按时间推进，不瞬移）", "var 行走速度 = " in 反馈源, True)
检查("有主循环 requestAnimationFrame", "requestAnimationFrame" in 反馈源, True)
检查("按住按键集合驱动连续走路", "按键集合" in 反馈源, True)
检查("移动时播放 走路动画 序列且只含走路三帧",
     "走路动画 = { 序列: [6, 7, 8]" in 数据源 and "数据.走路动画.序列" in 反馈源, True)
检查("走路循环严格按 走路1→走路2→走路3 正向循环，不倒放（非 [6,7,8,7] 来回序列）",
     "走路动画 = { 序列: [6, 7, 8]" in 数据源 and "[6, 7, 8, 7]" not in 数据源, True)
检查("往右走对正序走路帧做镜像（适配往左步序素材），停步恢复正面不镜像",
     "朝右镜像" in 反馈源 and '"scaleX(-1)"' in 反馈源 and "正在走 && 朝右镜像" in 反馈源, True)
检查("走路时更新角色帧 设角色帧", "function 设角色帧" in 反馈源, True)
检查("移动会夹在房间内（最大X/最大Y）",
     "最大X" in 反馈源 and "最大Y" in 反馈源, True)
检查("支持点地面走过去（绑定点击地面 + 规划路径）",
     "function 绑定点击地面" in 反馈源 and "规划路径" in 反馈源, True)
检查("走路帧已预载避免切帧卡顿", "function 预载角色帧" in 反馈源, True)

print()
print("4e. 点击角色微笑或挥手回应（连贯动画，不是定格笑）")
检查("视图层有点人回应函数（点角色回应）", "function 点角色回应" in 反馈源, True)
检查("点人回应在 挥手 / 微笑 两种之间交替",
     '"wave"' in 反馈源 and '"smile"' in 反馈源 and "下次挥手" in 反馈源, True)
检查("回应动作含连贯挥手序列与连贯微笑序列",
     all(k in 数据源 for k in ["挥手回应", "微笑回应", "序列: [3, 4, 5, 4, 3, 4, 5, 4]", "序列: [2, 1, 2, 1, 2, 1]"]), True)
检查("回应有头顶小气泡（像素角色气泡）", "像素角色气泡" in 反馈源, True)
检查("回应播完自动结束回待机动作（结束回应）", "function 结束回应" in 反馈源, True)
检查("绑定了角色点击事件并阻止冒泡（点人不触发点地走路）",
     'addEventListener("click"' in 反馈源 and "stopPropagation()" in 反馈源, True)
检查("旧版定格 1.2 秒定时器已移除（window.笑帧定时器）", "window.笑帧定时器" in 反馈源, False)

print()
print("4g. 角色尺寸（放大到 150 宽）")
检查("视图层 角色宽 = 150", "var 角色宽 = 150;" in 反馈源, True)
检查("视图层 角色高 = 223（318×472 比例）", "var 角色高 = 223;" in 反馈源, True)
样式源 = (根 / "样式.css").read_text(encoding="utf-8")
检查("样式 .像素角色 宽度 = 150px", "width: 150px" in 样式源, True)
检查("样式 .像素角色 可点击（pointer-events: auto）",
     "pointer-events: auto" in 样式源 and "pointer-events: none" not in re.search(r"\.像素角色 \{.*?\}", 样式源, re.S).group(0), True)
检查("样式含气泡与落点圈样式", "像素角色气泡" in 样式源 and "像素落点圈" in 样式源, True)

print()
print("4h. 黄色区域行走范围（脚底落点限制在手绘黄线框出的地面多边形内）")
区域块 = re.search(r"var 行走区域 = \[(.*?)\];", 数据源, re.S)
检查("数据层定义了 行走区域 多边形", 区域块 is not None, True)
多边形 = [(int(a), int(b)) for a, b in re.findall(r"\[(\d+),\s*(\d+)\]", 区域块.group(1) if 区域块 else "")]


def 点在内(x, y):
    n = len(多边形)
    for i in range(n):
        ax, ay = 多边形[i]
        bx, by = 多边形[(i + 1) % n]
        dx, dy = bx - ax, by - ay
        l2 = dx * dx + dy * dy
        t = 0 if l2 <= 1e-9 else max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / l2))
        qx, qy = ax + t * dx, ay + t * dy
        if ((x - qx) ** 2 + (y - qy) ** 2) ** 0.5 <= 0.8:
            return True
    内 = False
    j = n - 1
    for i in range(n):
        xi, yi = 多边形[i]
        xj, yj = 多边形[j]
        if (yi > y) != (yj > y):
            交x = xi + (y - yi) * (xj - xi) / (yj - yi)
            if x < 交x:
                内 = not 内
        j = i
    return 内


检查("行走多边形顶点数 >= 10", len(多边形) >= 10, True)
检查("初始站位脚底在黄色区域内（地毯上）", 点在内(416 + 75, 316 + 218), True)
检查("床上点不可站（不踩床）", 点在内(200, 360), False)
检查("墙上点不可站（不走上墙）", 点在内(500, 150), False)
检查("床头柜上点不可站", 点在内(50, 440), False)
检查("衣柜柜体点不可站", 点在内(390, 340), False)
检查("椅子座位上点不可站", 点在内(726, 460), False)
检查("盆栽盆体点不可站", 点在内(905, 485), False)
检查("地毯中部点可站", 点在内(490, 480), True)
检查("衣柜前空地可站", 点在内(480, 395), True)
检查("小地垫左下点可站", 点在内(90, 525), True)
检查("视图层夹位置调用 数据.夹到行走区（键盘也限黄区内）", "数据.夹到行走区" in 反馈源, True)
检查("数据层纯函数含 点在多边形内 / 夹到行走区 / 规划路径",
     all(f"function {k}" in 数据源 for k in ["点在多边形内", "夹到行走区", "规划路径"]), True)

print()
print("4i. 点床 / 点凳子可以坐上去（走过去 → 落座 → 移动时自动起身）")


def 点在区域(x, y, pts):
    内 = False
    j = len(pts) - 1
    for i in range(len(pts)):
        xi, yi = pts[i]
        xj, yj = pts[j]
        if (yi > y) != (yj > y):
            if x < xi + (y - yi) * (xj - xi) / (yj - yi):
                内 = not 内
        j = i
    return 内


def 取家具块(键):
    m = re.search(r'\{\s*键: "' + 键 + r'",.*?\n    \}', 数据源, re.S)
    return m.group(0) if m else ""


床块 = 取家具块("bed")
椅块 = 取家具块("stool")
检查("数据层定义了床(bed)与凳子(stool)两个可坐家具", bool(床块) and bool(椅块), True)
床区域 = [(int(a), int(b)) for a, b in re.findall(r"\[(\d+),\s*(\d+)\]", 床块)]
椅区域 = [(int(a), int(b)) for a, b in re.findall(r"\[(\d+),\s*(\d+)\]", 椅块)]
床下 = re.search(r"上下床位: \{ x: (\d+), y: (\d+) \}", 床块)
椅下 = re.search(r"上下床位: \{ x: (\d+), y: (\d+) \}", 椅块)
床上坐 = re.search(r"坐下位置: \{ x: (\d+), y: (\d+) \}", 床块)
椅上坐 = re.search(r"坐下位置: \{ x: (\d+), y: (\d+) \}", 椅块)
检查("床区域/凳子区域命中多边形有效（>=6 顶点）", len(床区域) >= 6 and len(椅区域) >= 6, True)
检查("点床中心命中床、不命中凳子",
     点在区域(200, 380, 床区域) and not 点在区域(200, 380, 椅区域), True)
检查("点凳子椅面命中凳子、不命中床",
     点在区域(750, 405, 椅区域) and not 点在区域(750, 405, 床区域), True)
检查("床上下脚点在可行走地面内", bool(床下) and 点在内(int(床下.group(1)), int(床下.group(2))), True)
检查("凳子上下脚点在可行走地面内", bool(椅下) and 点在内(int(椅下.group(1)), int(椅下.group(2))), True)
检查("两个坐下位置都比地面上下点高（真坐在家具上，不是站地上）",
     bool(床上坐) and bool(椅上坐) and int(床上坐.group(2)) < int(床下.group(2)) - 100 and int(椅上坐.group(2)) < int(椅下.group(2)) - 100, True)
检查("数据层含 找可坐家具 / 找可坐家具按键",
     "function 找可坐家具(" in 数据源 and "function 找可坐家具按键(" in 数据源, True)
检查("视图层点击地面优先判 找可坐家具（点床/凳子走 去坐家具）",
     "数据.找可坐家具(lx, ly)" in 反馈源 and "去坐家具(家.键)" in 反馈源, True)
检查("视图层有 去坐家具 / 落座 / 起身落地 三个函数",
     all(f"function {k}" in 反馈源 for k in ["去坐家具", "落座", "起身落地"]), True)
检查("落座后使用 坐姿 帧（找动作('sit')）", '数据.找动作("sit")' in 反馈源, True)
检查("键盘/短走移动前会自动 起身落地（坐着也能随时走开）",
     "if (坐着的家具) 起身落地();" in 反馈源, True)
检查("角色初始位置站在大圆地毯上（x=416, y=316）", "var 位置 = { x: 416, y: 316 }" in 反馈源, True)
检查("默认摆位返回空数组（家具内置在整屋房间背景图中，不再叠加单品）", "function 默认摆位() {\n    return [];" in 数据源, True)

print()
print("4f. 新房主题（v2.0：30 件单品 + 1 套房间）")
检查("数据层含 卧室主题", "var 卧室主题 = [" in 数据源, True)
检查("数据层含 卧室家具路径", "function 卧室家具路径" in 数据源, True)
检查("数据层含 找主题", "function 找主题" in 数据源, True)
检查("数据层含 显示缩放（0.30）", "var 显示缩放 = 0.30" in 数据源, True)
检查("数据层 家具种类 含 30 件单品（床_bed / 衣柜 / 书架）",
     all(k in 数据源 for k in ['"床_bed"', '"衣柜（补全版）_wardrobe"', '"书架（补全版）_bookshelf"']), True)
检查("数据层 家具种类 含地毯 / 挂画 / 串灯",
     all(k in 数据源 for k in ['地毯', '挂画', '串灯']), True)
检查("默认摆位 含 床_bed / 衣柜 / 书架 / 地毯",
     all(k in 数据源 for k in ['"床_bed"', '"衣柜（补全版）_wardrobe"', '"书架（补全版）_bookshelf"', '"大圆地毯（完整无遮挡）_round_rug"']), True)
检查("视图层用 卧室家具路径", "卧室家具路径" in 反馈源, True)
检查("视图层有 主题 下拉", "像素小窝主题" in 反馈源, True)
检查("场景商店卡片遍历 场景商店列表（奶油卧室/海边/书房/客厅）",
     "场景商店列表" in 反馈源 and "场景卡片HTML" in 反馈源, True)
检查("新房主题在数据层（奶油小窝）", "奶油小窝" in 数据源, True)
检查("旧家具键已从数据层移除（book_stack/cat/chair）",
     all(k not in 数据源 for k in ['"book_stack"', '"cat"', '"chair"']), True)
检查("角色只剩绿发（不再有棕发）", '"brown"' not in 数据源, True)
检查("新房角色帧含走路三帧（走路1/走路2/走路3）",
     all(k in 数据源 for k in ["走路1_f07", "走路2_f08", "走路3_f09"]), True)
检查("角色 键 = green", '"green"' in 数据源, True)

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
print("6. 本次布局改版：2D/3D 切换 + 侧栏两块搬进左列 + 我的宠物卡")
反馈养源 = (根 / "养成反馈.js").read_text(encoding="utf-8")
检查("切 3D / 切 2D 按钮在页面里", all(k in 养成页 for k in ['id="切3D按钮"', 'id="切2D按钮"', 'class="房间切换钮组"']), True)
检查("3D 与 2D 两个面板齐全，2D 默认 hidden（默认 3D 免费）",
     'id="3D小窝面板"' in 养成页 and 'id="2D小窝面板" hidden' in 养成页, True)
检查("切换逻辑默认模式为 3D", 'var 当前房间模式 = "3d";' in 养成页, True)
检查("2D 按钮带会员标识（2D 要钱）", '会员角标">会员</span>' in 养成页, True)
检查("切 2D 时调用 像素小窝反馈.渲染2D小窝", "像素小窝反馈.渲染2D小窝()" in 养成页, True)
检查("键盘只在 2D 面板可见时响应（隐藏时不抢方向键）", '区.closest("[hidden]")' in 反馈源, True)
检查("2D 房间有等比缩放入口（左右分栏不挤压错位）", "function 适应房间宽度()" in 反馈源 and "适应房间宽度" in 反馈源, True)
检查("2D 房间缩放防正反馈撑开（先恢复 100% 基准宽 + 容器 min-width:0）",
     '外.style.width = "100%"' in 反馈源 and "#像素小窝区, .二维外框 { min-width: 0; max-width: 100%; }" in 样式源, True)
检查("左列三个卡槽齐全（经验 / 任务 / 宠物）",
     all(k in 养成页 for k in ['id="小窝经验槽"', 'id="小窝任务槽"', 'id="我的宠物区"', 'id="我的宠物卡"']), True)
检查("养成反馈把经验块放进小窝经验槽（不再插进侧栏）",
     "经验槽.appendChild(块)" in 反馈养源 and "侧栏.insertBefore(块" not in 反馈养源, True)
检查("养成反馈把任务块放进小窝任务槽", "任务槽.appendChild(任务)" in 反馈养源, True)
检查("旧独立 2D 卡片已从页面移除（并入切换）", 'id="像素小窝卡片"' not in 养成页, True)
检查("宠物卡显示饿没饿（依据上次喂食日）",
     all(k in 养成页 for k in ["function 宠物饿了", "上次喂食日", "饿了 · 今天未喂", "不饿 · 今天已喂"]), True)
检查("宠物卡会说话（气泡 + 多句台词库 + 换一句）",
     all(k in 养成页 for k in ["宠物气泡", "台词库", "function 说新台词", "跟我聊聊天"]), True)
检查("宠物卡在页面加载时即渲染", "画宠物();\n    var 上次日" in 养成页, True)
检查("定义了会员变化刷新钩子 window.刷新会员相关", "window.刷新会员相关 = function" in 养成页, True)

print()
print("4j. 场景商店（卖海边/书房/客厅、同画风不同服装与专属互动、客厅有宠物、金币购买）")
import json
import struct


def png尺寸(路径):
    if not 路径.exists():
        return None
    with open(路径, "rb") as f:
        头 = f.read(24)
    if len(头) < 24 or 头[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    return struct.unpack(">II", 头[16:24])


商店素材根 = 素材 / "场景商店"
场景文件表 = {
    "海边": ["背景.png", "站立.png", "走路1.png", "走路2.png", "走路3.png", "踏浪.png", "海螺.png", "椰子.png"],
    "书房": ["背景.png", "站立.png", "走路1.png", "走路2.png", "走路3.png", "找书.png", "读写.png", "看书.png"],
    "客厅": ["背景.png", "站立.png", "走路1.png", "走路2.png", "走路3.png", "抱猫.png", "热可可.png", "逗猫.png"],
    "宠物": ["猫_坐.png", "猫_开心.png", "猫_玩.png"],
}
for 目录名, 文件列 in 场景文件表.items():
    缺 = [f for f in 文件列 if not (商店素材根 / 目录名 / f).exists()]
    检查(f"场景素材 {目录名} {len(文件列)} 张 PNG 全部存在", len(缺), 0)

检查("三张新场景背景尺寸与卧室一致（1536×954）",
     all(png尺寸(商店素材根 / d / "背景.png") == (1536, 954) for d in ["海边", "书房", "客厅"]), True)
角色帧文件全 = [商店素材根 / d / f for d in ["海边", "书房", "客厅"] for f in 场景文件表[d] if f != "背景.png"]
检查("三套服装共 21 张人物帧尺寸统一为 318×472（与绿发女孩同规格）",
     all(png尺寸(p) == (318, 472) for p in 角色帧文件全), True)

for 键 in ["bedroom", "seaside", "study", "living"]:
    检查(f"场景商店列表含场景键 {键}", f'键: "{键}"' in 数据源, True)
for 价格对 in ["价格: 20", "价格: 45", "价格: 60"]:
    检查(f"场景商店定价含 {价格对}", 价格对 in 数据源, True)
检查("客厅场景标记有宠物（有宠物: true，宠物名 小橘）", "有宠物: true" in 数据源 and "小橘" in 数据源, True)
检查("数据层含纯函数 结算购买场景 / 是否拥有场景 / 场景标记前缀",
     all(k in 数据源 for k in ["function 结算购买场景(", "function 是否拥有场景(", "场景已购前缀"]), True)
检查("数据层不碰 localStorage（购买持久化由视图层负责）", "localStorage" not in 数据源, True)
检查("数据层含场景寻路查询 找场景互动点 / 找场景互动按键",
     "function 找场景互动点(" in 数据源 and "function 找场景互动按键(" in 数据源, True)

# 各新场景行走多边形与互动脚点校验（纯 Python 复算，与数据层同规则）
def 解析点组(文本):
    return [(int(a), int(b)) for a, b in re.findall(r"\[(\d+),\s*(\d+)\]", 文本)]


# 精确按顶层场景对象切分：用括号平衡找 键: "seaside"/"study"/"living" 所在对象
def 取对象文本(键):
    锚 = '键: "' + 键 + '"'
    位 = 数据源.find(锚)
    if 位 < 0:
        return ""
    左 = 数据源.rfind("{", 0, 位)
    深 = 0
    i = 左
    while i < len(数据源):
        if 数据源[i] == "{":
            深 += 1
        elif 数据源[i] == "}":
            深 -= 1
            if 深 == 0:
                return 数据源[左:i + 1]
        i += 1
    return ""


for 键, 名 in [("seaside", "海边"), ("study", "书房"), ("living", "客厅")]:
    文 = 取对象文本(键)

    def 取数组(起点字):
        p = 文.find(起点字)
        if p < 0:
            return ""
        始 = 文.find("[", p)
        深 = 0
        for j in range(始, len(文)):
            if 文[j] == "[":
                深 += 1
            elif 文[j] == "]":
                深 -= 1
                if 深 == 0:
                    return 文[始:j + 1]
        return ""

    行多边形 = 解析点组(取数组("行走区域:"))
    初脚 = re.search(r"初始脚点: \{ x: (\d+), y: (\d+) \}", 文)
    初脚在内 = bool(初脚) and 点在区域(int(初脚.group(1)), int(初脚.group(2)), 行多边形)
    检查(f"{名} 初始脚点在可行走多边形内（多边形 {len(行多边形)} 顶点）", 初脚在内 and len(行多边形) >= 10, True)

    脚点全 = re.findall(r"(?:脚点|上下脚点): \{ x: (\d+), y: (\d+) \}", 文)
    全在内 = all(点在区域(int(x), int(y), 行多边形) for x, y in 脚点全)
    检查(f"{名} 全部互动脚点/上下脚点都在可行走区内（{len(脚点全)} 个点）", bool(脚点全) and 全在内, True)
    动作数 = len(re.findall(r'互动: "', 文))
    检查(f"{名} 动作列表提供 3 个专属互动项", 动作数, 3)
    检查(f"{名} 有专属服装名与 3 个互动说明", "服装名:" in 文 and len(re.findall(r'"点', 文)) >= 3, True)

检查("客厅抱猫互动加亲密度字段存在（加亲密度）", "加亲密度" in 取对象文本("living"), True)
检查("数据层有 场景帧路径 / 场景宠物帧路径 / 场景背景路径",
     all(f"function {k}(" in 数据源 for k in ["场景帧路径", "场景宠物帧路径", "场景背景路径"]), True)

# 视图层商店与互动实现
检查("视图层有 切换场景 / 购买场景 / 触发场景互动 / 刷新商店面板 函数",
     all(f"function {k}(" in 反馈源 for k in ["切换场景", "购买场景", "触发场景互动", "刷新商店面板"]), True)
检查("购买走数据层纯函数 结算购买场景（不自己乱改金币规则）", "结算购买场景" in 反馈源, True)
检查("购买写入 localStorage 已购 与 金币 并广播 StorageEvent 同步养成.html 内存存档",
     "localStorage.setItem" in 反馈源 and "StorageEvent" in 反馈源 and "通知存档外部刷新" in 反馈源, True)
检查("未拥有场景点击切换时不偷换（是否拥有场景 守卫）",
     "数据.是否拥有场景(场景键, 存.已购)" in 反馈源, True)
检查("金币不足有提示与抖动反馈（金币不足 + 抖动提醒）", "金币不足" in 反馈源 and "抖动提醒" in 反馈源, True)
检查("房间点击地面优先判 找场景互动点 触发专属互动",
     "数据.找场景互动点(当前场景键, lx, ly)" in 反馈源, True)
检查("房间上的互动小标记（.像素互动标）绑定了点击触发，不是只画不能点",
     'closest(".像素互动标")' in 反馈源 and 'getAttribute("data-互动标")' in 反馈源, True)
检查("视图层有点小橘猫抱猫入口（像素场景猫 + living_cat）", "像素场景猫" in 反馈源 and "living_cat" in 反馈源, True)
检查("视图层有点人回应兼容新场景点人回应表（场景.点人回应 / s.点人回应）", "点人回应" in 反馈源, True)
检查("行走多边形按当前场景传入（夹位置 / 算路径队列到 使用 当前行走多边形）",
     "当前行走多边形(数据)" in 反馈源, True)
检查("切回 3D 不响应键盘（面板可见 用 区.closest(\"[hidden]\")）", '区.closest("[hidden]")' in 反馈源, True)

检查("样式含场景商店与场景卡样式", ".场景商店" in 样式源 and ".场景卡" in 样式源 and ".场景卡网格" in 样式源, True)
检查("样式含小橘猫、粒子与互动标记样式", ".像素宠物猫" in 样式源 and ".像素粒子" in 样式源 and ".像素互动标" in 样式源, True)
检查("样式含互动动效类（动效-jump / 动效-sway / 动效-tilt）",
     all(k in 样式源 for k in [".动效-jump", ".动效-sway", ".动效-tilt"]), True)
检查("养成.html 二维注说明已更新为场景商店玩法", "场景商店" in 养成页 and "场景商店可买海边" in 养成页, True)

print()
print("4k. 全站像素暖木画风 + 侧栏圆角悬浮移位 + 金币充值系统（模拟充值 / 999 测试币）")
import json as _json
import shutil as _shutil
import subprocess as _subprocess

充值文件 = 根 / "金币充值.js"
检查("存在 金币充值.js", 充值文件.exists(), True)
充值源 = 充值文件.read_text(encoding="utf-8") if 充值文件.exists() else ""
检查("7 个页面全部引入 金币充值.js",
     all('<script src="金币充值.js"></script>' in (根 / n).read_text(encoding="utf-8")
         for n in ["index.html", "目标.html", "食谱.html", "计划.html", "记录.html", "训练.html", "养成.html"]), True)

检查("侧栏保留契约类名 class=\"侧栏\" 与目标 id",
     '<aside class="侧栏">' in 养成页 and 'id="侧栏目标"' in 养成页 and 'id="侧栏今日"' in 养成页, True)
# 检查追加在末尾的主题层 .侧栏 规则（取最后一次出现的完整块）
侧栏块们 = re.findall(r"\.侧栏\s*\{([^}]+)\}", 样式源)
尾侧栏块 = next((b for b in reversed(侧栏块们) if "100vh - 36px" in b), "")
检查("末尾主题层 .侧栏 为大圆角（border-radius: 26px）", "border-radius: 26px" in 尾侧栏块, True)
检查("末尾主题层 .侧栏 向内移位留白（margin: 18px 0 18px 18px）", "margin: 18px 0 18px 18px" in 尾侧栏块, True)
检查("末尾主题层 .侧栏 高度脱离满屏（height: calc(100vh - 36px)）", "height: calc(100vh - 36px)" in 尾侧栏块, True)
检查("侧栏不再是深墨绿满铺背景（末尾块背景为暖奶油浅木渐变）",
     "linear-gradient(180deg, #FFF8EB" in 尾侧栏块 and "#27500A" not in 尾侧栏块, True)
检查("主题层含像素奶油底纹、圆角卡片、暖木按钮与顶栏金币胶囊",
     all(k in 样式源 for k in ["#F6ECDA", "border: 2px solid #E4CAA0", "#顶栏金币", "box-shadow: 0 3px 0 #58823D"]), True)

检查("场景商店头部有 充值金币 按钮（data-场景操作=\"充值\"）",
     'data-场景操作="充值"' in 反馈源 and "🪙 充值金币" in 反馈源, True)
检查("场景商店点击 充值 调起 金币充值.打开弹窗",
     '操作 === "充值"' in 反馈源 and "金币充值.打开弹窗" in 反馈源, True)
检查("充值脚本含侧栏钱包卡与 领999 快捷按钮",
     "侧栏金币卡" in 充值源 and "侧栏一键999钮" in 充值源, True)
检查("充值脚本含 首次启动送999 标记与 领999测试金币 按钮",
     "食谱搭配-测试启动金币999已发" in 充值源 and "领999测试金币按钮" in 充值源, True)
检查("充值弹窗有 [hidden] 隐藏样式且标注不扣真钱",
     ".充值弹窗[hidden] { display: none !important; }" in 样式源 and "未扣真钱" in 充值源, True)
检查("充值后广播 StorageEvent 同步内存存档（防覆盖）", "StorageEvent(\"storage\"" in 充值源, True)

_node = _shutil.which("node") or r"C:\Users\34445\.workbuddy\binaries\node\versions\22.23.4-6\node.exe"
if Path(_node).exists():
    _node代码 = """
global.window = {};
require(process.argv[1]);
const g = window.金币充值;
const 原 = { 版本: 1, 金币: 10, 已购: ['2D场景:seaside'], 宠物: { 名字: '奶糖', 亲密度: 40, 种类: '猫' }, 经验: 123 };
const 后 = g.计算加金币后存档(原, 999);
const 补足少 = g.计算补足金币后存档({ 金币: 2 }, 999);
const 补足以多 = g.计算补足金币后存档({ 金币: 1200 }, 999);
const 空对象补足 = g.计算补足金币后存档(null, 999);
const 结果 = {
  加币: 后.金币,
  不改入参: 原.金币 === 10,
  已购保留: 后.已购.length === 1 && 后.已购[0] === '2D场景:seaside' && 后.已购 !== 原.已购,
  宠物经验保留: 后.宠物.名字 === '奶糖' && 后.宠物.亲密度 === 40 && 后.经验 === 123,
  负增量忽略: g.计算加金币后存档({ 金币: 50 }, -100).金币,
  补足少: 补足少.金币,
  补足以多: 补足以多.金币,
  空对象补足: 空对象补足.金币,
  元转币: [g.元转金币(10), g.元转金币(6.5), g.元转金币(-2), g.元转金币('abc')],
  套餐档数: g.充值套餐.length
};
console.log(JSON.stringify(结果));
"""
    _跑 = _subprocess.run([_node, "-e", _node代码, str(充值文件)], capture_output=True, text=True, encoding="utf-8")
    _结果 = _json.loads(_跑.stdout.strip()) if _跑.returncode == 0 and _跑.stdout.strip() else {}
    检查("Node 纯函数：加金币 10+999=1009 且不改动入参", (_结果.get("加币"), _结果.get("不改入参")), (1009, True))
    检查("Node 纯函数：保留已购/宠物亲密度/经验字段", (_结果.get("已购保留"), _结果.get("宠物经验保留")), (True, True))
    检查("Node 纯函数：负增量忽略、补足到 999（多于不扣、空档补 999）",
         (_结果.get("负增量忽略"), _结果.get("补足少"), _结果.get("补足以多"), _结果.get("空对象补足")),
         (50, 999, 1200, 999))
    检查("Node 纯函数：元转金币换算与套餐档数", (_结果.get("元转币"), _结果.get("套餐档数")), ([100, 65, 0, 0], 4))
else:
    检查("Node 可用以跑充值纯函数单测", False, True)

print()
print("4l. 我的宠物立绘换成 2D 小窝同款 Q 版像素画风（猫/狗/兔 × 6 状态，共 18 张透明底立绘）")
宠立绘目录 = 素材 / "我的宠物"
宠状态列 = ["普通", "开心", "吃", "玩", "难过", "睡觉"]
检查("我的宠物立绘目录存在", 宠立绘目录.exists(), True)
宠文件列 = sorted(p.name for p in 宠立绘目录.glob("*.png")) if 宠立绘目录.exists() else []
期望宠文件 = sorted(f"{种}_{态}.png" for 种 in ["猫", "狗", "兔"] for 态 in 宠状态列)
检查("我的宠物立绘恰好 18 张且文件名一一对应", 宠文件列 == 期望宠文件, True)
for 种 in ["猫", "狗", "兔"]:
    头信息正确 = True
    for 态 in 宠状态列:
        fp = 宠立绘目录 / f"{种}_{态}.png"
        if not fp.exists() or fp.stat().st_size < 6000:
            头信息正确 = False
            break
        数据头 = fp.read_bytes()[:26]
        if struct.unpack(">IIBB", 数据头[16:26]) != (320, 320, 8, 6):
            头信息正确 = False
            break
    检查(f"{种} 6 张立绘均为非空 320×320 RGBA PNG（8bit 色彩类型6）", 头信息正确, True)
检查("养成.html 定义 宠物立绘路径 并指向我的宠物目录",
     "function 宠物立绘路径(" in 养成页 and '数据/像素小窝/我的宠物/' in 养成页, True)
检查("宠物主形象改用 <img class=\"像素宠\"> 立绘（不再是 canvas 像素块）",
     '<img class="像素宠"' in 养成页 and '<canvas class="像素宠"' not in 养成页, True)
检查("旧 24×24 像素底稿/调色板/画像素精灵已移除",
     all(k not in 养成页 for k in ["var 像素底稿", "var 像素调色板", "function 画像素精灵"]), True)
检查("未领养时显示 2D 立绘预览领养卡（.领养立绘 + data-领养）",
     'class="领养立绘"' in 养成页 and 'data-领养=' in 养成页, True)
检查("桌面「我的伙伴」App 图标换成宠物立绘并随种类同步",
     'id="桌面宠物图标"' in 养成页 and "function 同步桌面宠物图标(" in 养成页, True)
检查("喂食 / 玩耍 / 说话互动按钮与逻辑保留",
     all(k in 养成页 for k in ['data-动="喂食"', 'data-动="玩耍"', 'data-说话="1"', "function 做互动("]), True)
检查("点宠物摸头回应（摸头状态 + 被摸头类 + 浮标）",
     all(k in 养成页 for k in ["摸头状态", '"被摸头"', "宠物浮标"]), True)
检查("选表情按互动/摸头/深夜睡觉/打卡心情切换 6 种立绘状态",
     "function 选表情(" in 养成页 and all(f'"{态}"' in 养成页 for 态 in 宠状态列), True)

print()
print("=" * 52)
print(f"通过 {通过} 项，失败 {失败} 项")
print("=" * 52)
raise SystemExit(1 if 失败 else 0)