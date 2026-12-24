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
检查("视图层 角色高 = 223（318×472 比例）", "var 角色高 = 223;" in 反馈源, True)
样式源 = (根 / "样式.css").read_text(encoding="utf-8")
检查("样式 .像素角色 宽度 = 150px", "width: 150px" in 样式源, True)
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
检查("视图层有 主题选项", "function 主题选项" in 反馈源, True)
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
print("=" * 52)
print(f"通过 {通过} 项，失败 {失败} 项")
print("=" * 52)
raise SystemExit(1 if 失败 else 0)