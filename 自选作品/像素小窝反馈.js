/* 食谱搭配 —— 2D 像素小窝 · 视图层（v2.0 会员专属）
 *
 * 把 像素小窝数据.js 里的素材拼成一间 2D 像素房间：
 *   · 背景 = room_<配色>_<墙纸>.png（960×768，8 倍像素）
 *   · 家具按坐标绝对定位叠在背景上
 *   · 角色：可在房间里走动（方向键 / WASD / 屏幕方向键），**点一下会笑**
 *   · 会员专属：非会员看到「开通会员解锁 2D 小窝」的提示
 *
 * 素材全部是 PNG，用 <img src> 加载（file:// 下可用，不用 fetch）。
 * 图片统一 image-rendering: pixelated（保持硬边像素风）。
 *
 * 对外暴露：window.像素小窝反馈
 */

(function () {
  "use strict";

  var 房间宽 = 960;
  var 房间高 = 596;      // v2.0：按 p2 背景（1536×954）比例，960×596（×0.625）
  var 角色宽 = 150;      // 放大：96 → 150（约 1.56 倍）
  var 角色高 = 223;      // 150 宽按 318×472 的比例（新绿发女孩帧）；实际按图片比例渲染
  var 步长 = 24;          // 每按一次方向键移动的像素

  // 角色位置（模块级状态，切配色/换角色时不丢）
  // v2.0：整屋背景图里的大圆地毯中心（房间 960×596，角色 150×223，脚底落在地毯上）
  var 位置 = { x: 416, y: 316 };
  // 点击笑：临时表情帧（毫秒为单位，0 = 没有临时表情）
  var 笑帧 = null;        // { 角色键, 帧序号, 剩余毫秒 }
  var 按键监听已挂 = false;

  function 取元素(id) {
    return document.getElementById(id);
  }

  // 会员门槛判断（规则层在 会员.js）
  function 是会员() {
    return !!(window.会员系统 && window.会员系统.是否会员());
  }

  // 把位置夹在房间范围内
  function 夹位置(x, y) {
    var 最大X = 房间宽 - 角色宽;
    var 最大Y = 房间高 - 角色高;
    if (x < 0) x = 0;
    if (x > 最大X) x = 最大X;
    if (y < 0) y = 0;
    if (y > 最大Y) y = 最大Y;
    return { x: x, y: y };
  }

  // 渲染整块 2D 小窝区
  function 渲染2D小窝() {
    var 区 = 取元素("像素小窝区");
    if (!区) return;

    // 非会员：锁 + 开通按钮
    if (!是会员()) {
      区.innerHTML =
        '<div class="像素锁">' +
        '<p class="像素锁文">🔒 2D 像素小窝是会员专属</p>' +
        '<p class="像素锁说明">开通会员可拥有的 2D 像素房间（整屋像素场景，绿发女孩可走动、换动作，点一下会笑）。</p>' +
        '<button type="button" class="会员开通按钮" id="像素小窝开通按钮">开通会员</button>' +
        '</div>';
      var 按钮 = 取元素("像素小窝开通按钮");
      if (按钮) {
        按钮.addEventListener("click", function () {
          if (window.会员反馈 && window.会员反馈.打开开通弹窗) {
            window.会员反馈.打开开通弹窗();
          }
        });
      }
      return;
    }

    // 会员：画房间
    var 数据 = window.像素小窝数据;
    // 整屋背景固定为新房房间图；配色/墙纸下拉已随单品叠加一起停用
    var 配色键 = "caramel";
    var 墙纸键 = "plain";
    var 主题选 = 取元素("像素小窝主题");
    var 主题键 = (主题选 && 主题选.value) || 数据.卧室主题[0].键;
    if (!数据.找主题(主题键)) 主题键 = 数据.卧室主题[0].键;
    var 角色选 = 取元素("像素小窝角色");
    var 角色键 = (角色选 && 角色选.value) || "green";
    var 动作选 = 取元素("像素小窝动作");
    var 动作序号 = 动作选 ? parseInt(动作选.value, 10) : 0;
    if (isNaN(动作序号) || 动作序号 < 0 || 动作序号 > 9) 动作序号 = 0;

    var 背景 = 数据.背景路径(配色键, 墙纸键);
    var 摆位 = 数据.默认摆位();

    var pos = 夹位置(位置.x, 位置.y);
    位置.x = pos.x;
    位置.y = pos.y;

    var html =
      '<div class="像素房间外框" id="像素房间外框" style="width:' + 房间宽 + 'px;height:' + 房间高 + 'px;overflow:hidden;margin:0 auto;position:relative">' +
      '<div class="像素房间" id="像素房间">' +
      '<img class="像素房间背景" src="' + 背景 + '" alt="像素小窝背景" />';

    // 卧室家具叠在背景上（v2.0：30 件单品，原图 1000px 级 → 按 显示缩放 缩到房间内）
    for (var i = 0; i < 摆位.length; i++) {
      var 件 = 摆位[i];
      var 种类 = 数据.找家具(件.键);
      if (!种类) continue;
      html +=
        '<img class="像素家具" src="' + 数据.卧室家具路径(主题键, 件.键) + '"' +
        ' alt="' + 种类.名 + '"' +
        ' style="left:' + 件.x + 'px;top:' + 件.y + 'px;' +
        'width:' + Math.round(种类.宽 * 数据.显示缩放) + 'px" />';
    }

    // 角色（按当前位置画；可点）
    var 角色 = 数据.找角色(角色键);
    if (角色) {
      var 显示序号 = 动作序号;
      // 临时笑帧优先
      if (笑帧 && 笑帧.角色键 === 角色键 && 笑帧.剩余毫秒 > 0) {
        显示序号 = 笑帧.帧序号;
      }
      var 帧 = 角色.帧[显示序号] || 角色.帧[0];
      html +=
        '<img class="像素角色" id="像素角色" src="' + 数据.角色帧路径(角色键, 显示序号) + '"' +
        ' alt="' + 角色.名 + ' · ' + 帧.名 + '"' +
        ' title="点我一下" ' +
        ' style="left:' + 位置.x + 'px;top:' + 位置.y + 'px" />';
    }

    html += '</div></div>';

    // 控制条：卧室主题 / 角色 / 动作（整屋背景固定，去掉失效的配色/墙纸下拉）
    html += '<div class="像素控制">' +
      '<label class="像素控制项">卧室 ' +
      '<select id="像素小窝主题">' + 主题选项(数据, 主题键) + '</select></label>' +
      '<label class="像素控制项">角色 ' +
      '<select id="像素小窝角色">' + 角色选项(数据, 角色键) + '</select></label>' +
      '<label class="像素控制项">动作 ' +
      '<select id="像素小窝动作">' + 动作选项(数据, 角色键, 动作序号) + '</select></label>' +
      '</div>';

    // 移动控制（屏幕按键，手机也能用）
    html += '<div class="像素移动条">' +
      '<span class="像素移动注">方向键 / WASD 可以走</span>' +
      '<span class="像素方向键组">' +
      '<button type="button" class="像素方向键" id="键上" aria-label="上">↑</button>' +
      '<button type="button" class="像素方向键" id="键左" aria-label="左">←</button>' +
      '<button type="button" class="像素方向键" id="键右" aria-label="右">→</button>' +
      '<button type="button" class="像素方向键" id="键下" aria-label="下">↓</button>' +
      '</span>' +
      '</div>';

    区.innerHTML = html;

    // 绑定选择器
    var 主题新 = 取元素("像素小窝主题");
    var 角色新 = 取元素("像素小窝角色");
    var 动作新 = 取元素("像素小窝动作");
    if (主题新) 主题新.addEventListener("change", 渲染2D小窝);
    if (角色新) 角色新.addEventListener("change", 渲染2D小窝);
    if (动作新) 动作新.addEventListener("change", 渲染2D小窝);

    // 绑定屏幕方向键
    绑定方向键();

    // 绑定「点角色会笑」
    绑定点击角色(数据, 角色键);

    // 键盘监听（只挂一次）
    挂键盘();
    适应房间宽度();
  }

  // 左列搬进三格卡片后，右侧宽度常小于 960：把 960×596 的逻辑房间整体等比缩放，
  // 保证整屋背景与绝对定位的角色（150px 宽）始终按同一比例缩放、不漂移错位。
  function 适应房间宽度() {
    var 外 = 取元素("像素房间外框");
    var 房 = 取元素("像素房间");
    if (!外 || !房) return;
    var 父 = 外.parentNode;
    var 可用 = 父 ? 父.clientWidth : 房间宽;
    if (!可用 || 可用 <= 0) return;
    var s = Math.min(1, 可用 / 房间宽);
    外.style.width = Math.round(房间宽 * s) + "px";
    外.style.height = Math.round(房间高 * s) + "px";
    房.style.width = 房间宽 + "px";
    房.style.height = 房间高 + "px";
    房.style.maxWidth = "none";
    房.style.transformOrigin = "top left";
    房.style.transform = s < 0.999 ? "scale(" + s + ")" : "none";
  }

  window.addEventListener("resize", 适应房间宽度);

  // 观察父容器宽度变化（左右分栏、窗口缩放），自动重新计算缩放
  if (typeof ResizeObserver !== "undefined") {
    var 容器观察器 = new ResizeObserver(function () { 适应房间宽度(); });
    var 小窝父框 = 取元素("像素小窝区");
    if (小窝父框) 容器观察器.observe(小窝父框);
  }

  // ---------- 移动 ----------

  function 移动(dx, dy) {
    位置.x += dx;
    位置.y += dy;
    var p = 夹位置(位置.x, 位置.y);
    位置.x = p.x;
    位置.y = p.y;
    // 只更新角色位置，不重绘整间屋子（避免闪烁）
    var 图 = 取元素("像素角色");
    if (图) {
      图.style.left = 位置.x + "px";
      图.style.top = 位置.y + "px";
    }
  }

  function 绑定方向键() {
    var 映射 = [
      ["键上", 0, -步长],
      ["键下", 0, 步长],
      ["键左", -步长, 0],
      ["键右", 步长, 0]
    ];
    for (var i = 0; i < 映射.length; i++) {
      var 按钮 = 取元素(映射[i][0]);
      if (!按钮) continue;
      (function (b, dx, dy) {
        b.addEventListener("click", function () { 移动(dx, dy); });
      })(按钮, 映射[i][1], 映射[i][2]);
    }
  }

  // 键盘方向键 / WASD（只在 2D 小窝区可见时生效）
  function 挂键盘() {
    if (按键监听已挂) return;
    按键监听已挂 = true;
    document.addEventListener("keydown", function (事件) {
      // 别干扰输入框/下拉框
      var t = 事件.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" ||
                t.tagName === "SELECT")) return;
      // 只有 2D 小窝区可见（当前切在 2D 模式）才响应，切回 3D 时不抢方向键
      var 区 = 取元素("像素小窝区");
      if (!区) return;
      if ((区.closest && 区.closest("[hidden]")) || 区.offsetParent === null) return;

      var 键 = 事件.key;
      var dx = 0, dy = 0;
      if (键 === "ArrowUp" || 键 === "w" || 键 === "W") dy = -步长;
      else if (键 === "ArrowDown" || 键 === "s" || 键 === "S") dy = 步长;
      else if (键 === "ArrowLeft" || 键 === "a" || 键 === "A") dx = -步长;
      else if (键 === "ArrowRight" || 键 === "d" || 键 === "D") dx = 步长;
      else return;

      事件.preventDefault();
      移动(dx, dy);
    });
  }

  // ---------- 点击笑 ----------

  // 找某个角色的「笑」帧：优先找名字带「笑」的帧
  function 找笑帧(数据, 角色键) {
    var r = 数据.找角色(角色键);
    if (!r) return -1;
    for (var i = 0; i < r.帧.length; i++) {
      if (r.帧[i].名.indexOf("笑") !== -1) return i;
    }
    return 0;
  }

  function 绑定点击角色(数据, 角色键) {
    var 图 = 取元素("像素角色");
    if (!图) return;
    图.style.pointerEvents = "auto";   // 角色需要可点
    图.style.cursor = "pointer";
    图.addEventListener("click", function () {
      var 帧号 = 找笑帧(数据, 角色键);
      if (帧号 < 0) return;
      笑帧 = { 角色键: 角色键, 帧序号: 帧号, 剩余毫秒: 1200 };
      显示表情(角色键, 帧号, 数据);
      // 1.2 秒后恢复原来的动作
      if (window.笑帧定时器) clearTimeout(window.笑帧定时器);
      window.笑帧定时器 = setTimeout(function () {
        笑帧 = null;
        渲染2D小窝();
      }, 1200);
    });
  }

  // 只切换角色图片（不重绘整屋，避免闪）
  function 显示表情(角色键, 帧号, 数据) {
    var 图 = 取元素("像素角色");
    if (!图) return;
    图.src = 数据.角色帧路径(角色键, 帧号);
    var r = 数据.找角色(角色键);
    if (r && r.帧[帧号]) {
      图.alt = r.名 + " · " + r.帧[帧号].名;
    }
  }

  // ---------- 选项生成 ----------

  function 主题选项(数据, 选中) {
    var html = "";
    for (var i = 0; i < 数据.卧室主题.length; i++) {
      var t = 数据.卧室主题[i];
      html += '<option value="' + t.键 + '"' + (t.键 === 选中 ? " selected" : "") + '>' +
        t.名 + '</option>';
    }
    return html;
  }

  function 配色选项(数据, 选中) {
    var html = "";
    for (var k in 数据.配色) {
      if (数据.配色.hasOwnProperty(k)) {
        html += '<option value="' + k + '"' + (k === 选中 ? " selected" : "") + '>' +
          数据.配色[k].名 + '</option>';
      }
    }
    return html;
  }

  function 墙纸选项(数据, 选中) {
    var html = "";
    for (var i = 0; i < 数据.墙纸种类.length; i++) {
      var w = 数据.墙纸种类[i];
      html += '<option value="' + w.键 + '"' + (w.键 === 选中 ? " selected" : "") + '>' +
        w.名 + '</option>';
    }
    return html;
  }

  function 角色选项(数据, 选中) {
    var html = "";
    for (var i = 0; i < 数据.角色.length; i++) {
      var r = 数据.角色[i];
      html += '<option value="' + r.键 + '"' + (r.键 === 选中 ? " selected" : "") + '>' +
        r.名 + '</option>';
    }
    return html;
  }

  function 动作选项(数据, 角色键, 选中序号) {
    var r = 数据.找角色(角色键);
    if (!r) return "";
    var html = "";
    for (var i = 0; i < r.帧.length; i++) {
      html += '<option value="' + i + '"' + (i === 选中序号 ? " selected" : "") + '>' +
        r.帧[i].名 + '</option>';
    }
    return html;
  }

  window.像素小窝反馈 = {
    渲染2D小窝: 渲染2D小窝,
    移动: 移动,
    夹位置: 夹位置,
    适应房间宽度: 适应房间宽度
  };

  function 初始化() {
    渲染2D小窝();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", 初始化);
  } else {
    初始化();
  }
})();