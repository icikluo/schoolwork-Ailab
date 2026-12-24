/* 食谱搭配 —— 2D 像素小窝 · 视图层（v2.0 会员专属）
 *
 * 整屋像素背景 + 可动角色（绿发女孩）：
 *   · 走路连贯：按住方向键 / WASD / 屏幕方向键，或点一下地面走过去；按 dt 平滑位移，
 *     循环播放「走路动画」帧序列，停下回到当前动作，顶到可行走边界自动停下/贴边滑动。
 *   · 只在黄色区域走：脚底落点限制在数据层 行走区域 多边形内（不踩床、墙、衣柜、书桌或盆栽）；
 *     点地面时用 规划路径 绕开床脚凹角。
 *   · 挥手连贯：动作下拉里「挥手」是往返循环动画，不是定格某一帧。
 *   · 点一下人物：交替触发「挥手回应 / 微笑回应」动画并说一句短台词，播完回当前动作。
 *   · 键盘只在 2D 面板可见时响应；切回 3D 不抢方向键、不后台偷走。
 *
 * 素材全部是本地 PNG（<img src>，file:// 可用，无 fetch、无第三方库）。
 * 对外暴露：window.像素小窝反馈
 */

(function () {
  "use strict";

  var 房间宽 = 960;
  var 房间高 = 596;      // 房间逻辑尺寸（1536×954 整屋背景 ×0.625）
  var 角色宽 = 150;      // 放大后角色显示宽
  var 角色高 = 223;      // 150 宽按 318×472 比例换算的高度
  var 脚底偏移Y = 218;   // 帧图脚底在 462/472 高度处 → 距角色 top 约 218px
  var 行走速度 = 185;    // 移动速度（像素 / 秒），乘 dt 推进，高刷屏速度一致
  var 点按最短走秒 = 0.24; // 轻点一下屏幕方向键也连贯走一小步，不瞬移
  var 到达阈值 = 3;      // 距途经点小于该距离视为到达（逻辑像素）

  // 模块级状态：切换配色/主题或 3D↔2D 重绘时不丢位置与当前动作
  var 位置 = { x: 416, y: 316 };
  var 当前角色键 = "green";
  var 当前动作键 = "stand";   // stand / wave / smile / sit（数据层 动作列表 的完整动作）
  var 当前帧序号 = -1;
  var 朝右镜像 = false;       // 往右走时把“往左迈”的正序走路帧镜像播放；停步或往左走恢复原图正面

  // 走路动画状态
  var 正在走 = false;
  var 走路计时 = 0;
  var 走路步 = 0;
  // 待机/下拉动作循环状态
  var 循环计时 = 0;
  var 循环步 = 0;

  // 输入状态（按住即连续移动，松开即停）
  var 按键集合 = { 上: false, 下: false, 左: false, 右: false };
  var 屏幕按键 = { 上: false, 下: false, 左: false, 右: false };
  var 屏幕按下时刻 = { 上: 0, 下: 0, 左: 0, 右: 0 };
  var 短走矢量 = null;        // { x, y, 剩余秒 } 轻点方向键的一小段连贯走
  var 路径队列 = [];          // [{x, y}, ...] 点地面寻路后的途经点（左上角逻辑坐标）

  // 坐在家具上的状态（点床 / 点凳子）
  var 坐着的家具 = "";        // "" 表示没坐家具；非空为可坐家具的 键（bed / stool）
  var 待坐家具 = "";          // 正走向家具跟前、到达脚边后要落座的 键
  var 泡剩余毫秒 = 0;         // 头顶气泡自动收起倒计时

  // 点人物回应状态
  var 回应 = null;            // { 类型, 配置, 步, 计时 }
  var 下次挥手 = true;        // 交替回应：先挥手、再微笑、再挥手……
  var 台词序号 = { wave: 0, smile: 0, sit: 0 };
  var 家具话序号 = { bed: 0, stool: 0 };

  // 主循环与监听句柄
  var 帧循环句柄 = null;
  var 上次时间戳 = 0;
  var 按键监听已挂 = false;
  var 预载列表 = [];

  function 取元素(id) {
    return document.getElementById(id);
  }

  function 是会员() {
    return !!(window.会员系统 && window.会员系统.是否会员());
  }

  // 2D 小窝当前是否可见（切回 3D 时返回 false，键盘与循环都不动作）
  function 面板可见() {
    var 区 = 取元素("像素小窝区");
    if (!区) return false;
    if (区.closest && 区.closest("[hidden]")) return false;
    return 区.offsetParent !== null;
  }

  // 把左上角位置限制在黄线框出的可行走地面内（按脚底落点判定）
  function 夹位置(x, y) {
    var 最大X = 房间宽 - 角色宽;
    var 最大Y = 房间高 - 角色高;
    if (x < 0) x = 0;
    if (x > 最大X) x = 最大X;
    if (y < 0) y = 0;
    if (y > 最大Y) y = 最大Y;
    var 数据 = window.像素小窝数据;
    if (数据 && 数据.夹到行走区) {
      var 脚 = 数据.夹到行走区(x + 角色宽 / 2, y + 脚底偏移Y);
      x = 脚.x - 角色宽 / 2;
      y = 脚.y - 脚底偏移Y;
    }
    return { x: x, y: y };
  }

  function 同步位置到DOM() {
    var 图 = 取元素("像素角色");
    if (!图) return;
    图.style.left = 位置.x + "px";
    图.style.top = 位置.y + "px";
    应用朝向();
  }

  // 原素材 6→7→8 是先迈左脚的往左步序：往左走原样播即自然；往右走对每帧镜像仍按 6→7→8 正序播即自然（不倒放）。
  // 只在走路且朝右时镜像，停下立即恢复未翻转的正面原图，保证站立/微笑/挥手都是原始正面。
  function 应用朝向() {
    var 图 = 取元素("像素角色");
    if (!图) return;
    var t = (正在走 && 朝右镜像) ? "scaleX(-1)" : "none";
    if (图.style.transform !== t) 图.style.transform = t;
  }

  // 只换角色 <img> 的帧与 alt（不重绘房间、不动 left/top，绝不闪烁）
  function 设角色帧(数据, 帧序号, 状态名) {
    var 图 = 取元素("像素角色");
    if (!图) return;
    var 地址 = 数据.角色帧路径(当前角色键, 帧序号);
    if (帧序号 !== 当前帧序号 || 图.getAttribute("src") !== 地址) {
      图.src = 地址;
      当前帧序号 = 帧序号;
    }
    var r = 数据.找角色(当前角色键);
    var 帧 = r && r.帧[帧序号];
    var 名 = 状态名 || (帧 ? 帧.名 : "");
    var 新alt = (r ? r.名 : "") + (名 ? " · " + 名 : "");
    if (图.alt !== 新alt) 图.alt = 新alt;
  }

  function 同步气泡位置() {
    var 泡 = 取元素("像素角色气泡");
    if (!泡 || 泡.hidden) return;
    泡.style.left = (位置.x + 角色宽 / 2) + "px";
    泡.style.top = (位置.y + 8) + "px";
  }

  // 预载全部 10 帧：切帧时立即解码显示，不卡白图
  function 预载角色帧() {
    if (typeof Image === "undefined" || 预载列表.length) return;
    var 数据 = window.像素小窝数据;
    if (!数据) return;
    var r = 数据.找角色(当前角色键);
    if (!r) return;
    for (var i = 0; i < r.帧.length; i++) {
      var 图 = new Image();
      图.src = 数据.角色帧路径(当前角色键, i);
      预载列表.push(图);
    }
  }

  // ---------- 主循环（requestAnimationFrame，单一实例） ----------

  function 启动循环() {
    if (帧循环句柄 !== null || typeof requestAnimationFrame === "undefined") return;
    上次时间戳 = 0;
    帧循环句柄 = requestAnimationFrame(主循环帧);
  }

  function 清空方向输入() {
    var ks = ["上", "下", "左", "右"];
    for (var i = 0; i < ks.length; i++) {
      按键集合[ks[i]] = false;
      屏幕按键[ks[i]] = false;
    }
  }

  function 取消自动走路() {
    路径队列 = [];
    短走矢量 = null;
    待坐家具 = "";
  }

  function 显示气泡(文字, 毫秒) {
    var 泡 = 取元素("像素角色气泡");
    if (!泡) return;
    泡.textContent = 文字;
    泡.hidden = false;
    泡剩余毫秒 = 毫秒 || 1800;
    同步气泡位置();
  }

  function 隐藏气泡() {
    泡剩余毫秒 = 0;
    var 泡 = 取元素("像素角色气泡");
    if (泡) 泡.hidden = true;
  }

  function 取家具台词(家) {
    var 库 = (家 && 家.台词) || ["坐下歇一会儿～"];
    var i = (家具话序号[家.键] || 0) % 库.length;
    家具话序号[家.键] = i + 1;
    return 库[i];
  }

  // 从家具上起身回到它跟前的地面落脚点（上下床位 在行走区域内，保证之后寻路/碰撞正常）
  function 起身落地() {
    if (!坐着的家具) return;
    var 数据 = window.像素小窝数据;
    var 家 = 数据 && 数据.找可坐家具按键 ? 数据.找可坐家具按键(坐着的家具) : null;
    坐着的家具 = "";
    隐藏气泡();
    if (家 && 家.上下床位) {
      var p = 夹位置(家.上下床位.x - 角色宽 / 2, 家.上下床位.y - 脚底偏移Y);
      位置.x = p.x;
      位置.y = p.y;
    }
    正在走 = false;
    走路步 = 0;
    走路计时 = 0;
    循环步 = 0;
    循环计时 = 0;
    应用朝向();
    同步位置到DOM();
    if (数据) 设角色帧(数据, 数据.找动作("stand").序列[0], "站立");
  }

  // 规划到指定脚底落点的路径队列（纯计算，不改输入状态）
  function 算路径队列到(脚x, 脚y) {
    var 数据 = window.像素小窝数据;
    var 目标 = 数据.夹到行走区(脚x, 脚y);
    var 途经 = 数据.规划路径(位置.x + 角色宽 / 2, 位置.y + 脚底偏移Y, 目标.x, 目标.y);
    var 队列 = [];
    for (var i = 0; i < 途经.length; i++) {
      var p = 夹位置(途经[i].x - 角色宽 / 2, 途经[i].y - 脚底偏移Y);
      队列.push({ x: p.x, y: p.y });
    }
    if (队列.length) {
      var 末 = 队列[队列.length - 1];
      if (Math.sqrt(Math.pow(末.x - 位置.x, 2) + Math.pow(末.y - 位置.y, 2)) < 到达阈值) 队列 = [];
    }
    return { 目标: 目标, 队列: 队列 };
  }

  // 落座到家具体面（坐姿帧，位置用家具专属 坐下位置，不受地面行走多边形限制）
  function 落座(家具键) {
    var 数据 = window.像素小窝数据;
    var 家 = 数据 && 数据.找可坐家具按键 ? 数据.找可坐家具按键(家具键) : null;
    待坐家具 = "";
    路径队列 = [];
    短走矢量 = null;
    回应 = null;
    if (!家) return;
    正在走 = false;
    走路步 = 0;
    走路计时 = 0;
    循环步 = 0;
    循环计时 = 0;
    位置.x = 家.坐下位置.x;
    位置.y = 家.坐下位置.y;
    坐着的家具 = 家具键;
    应用朝向();
    同步位置到DOM();
    设角色帧(数据, 数据.找动作("sit").序列[0], "坐着");
    显示气泡(取家具台词(家), 2400);
    启动循环();
  }

  // 点床 / 点凳子：先沿地面走到家具跟前，到了自动坐下；已经坐着则回一句舒服的话
  function 去坐家具(家具键) {
    var 数据 = window.像素小窝数据;
    if (!数据 || !数据.找可坐家具按键) return false;
    var 家 = 数据.找可坐家具按键(家具键);
    if (!家) return false;
    取消自动走路();
    if (回应) 结束回应(false);

    if (坐着的家具 === 家具键) {
      显示气泡(取家具台词(家), 1800);
      启动循环();
      return true;
    }
    if (坐着的家具) 起身落地();

    var 算 = 算路径队列到(家.上下床位.x, 家.上下床位.y);
    if (!算.队列.length) {
      落座(家具键);   // 已经在它跟前，直接坐下
    } else {
      路径队列 = 算.队列;
      待坐家具 = 家具键;
      启动循环();
    }
    return true;
  }

  function 按方向走(dx, dy, dt秒) {
    var 长 = Math.sqrt(dx * dx + dy * dy);
    if (长 <= 1e-6 || dt秒 <= 0) return false;
    if (dx > 0.05) 朝右镜像 = true;
    else if (dx < -0.05) 朝右镜像 = false;
    var 旧x = 位置.x, 旧y = 位置.y;
    移动(dx / 长 * 行走速度 * dt秒, dy / 长 * 行走速度 * dt秒);
    // 顶着边界完全走不动时不原地踏步
    return Math.abs(位置.x - 旧x) + Math.abs(位置.y - 旧y) > 0.05;
  }

  // 沿点地寻路的途经点队列走，一帧内可用预算连续跨过已到达的小途经点，转角不顿挫
  function 沿路径走(dt秒) {
    var 剩余预算 = 行走速度 * dt秒;
    var 走过了 = false;
    var 保护 = 0;
    while (剩余预算 > 0 && 路径队列.length && 保护 < 20) {
      保护++;
      var 目 = 路径队列[0];
      var tx = 目.x - 位置.x, ty = 目.y - 位置.y;
      var 距离 = Math.sqrt(tx * tx + ty * ty);
      if (距离 <= 到达阈值) {
        位置.x = 目.x;
        位置.y = 目.y;
        同步位置到DOM();
        路径队列.shift();
        走过了 = true;
        continue;
      }
      if (tx > 0.5) 朝右镜像 = true;
      else if (tx < -0.5) 朝右镜像 = false;
      var 步 = Math.min(剩余预算, 距离);
      位置.x += tx / 距离 * 步;
      位置.y += ty / 距离 * 步;
      同步位置到DOM();
      剩余预算 -= 步;
      走过了 = true;
    }
    return 走过了;
  }

  function 主循环帧(时间戳) {
    帧循环句柄 = requestAnimationFrame(主循环帧);
    var 数据 = window.像素小窝数据;
    if (!数据 || !面板可见() || !取元素("像素角色")) {
      上次时间戳 = 时间戳;
      清空方向输入();
      取消自动走路();
      正在走 = false;
      return;
    }

    var dt毫秒 = 上次时间戳 ? (时间戳 - 上次时间戳) : 16;
    上次时间戳 = 时间戳;
    if (dt毫秒 < 0) dt毫秒 = 0;
    if (dt毫秒 > 50) dt毫秒 = 50;   // 切后台/卡顿回来不瞬移
    var dt秒 = dt毫秒 / 1000;

    // 气泡到时自动收起
    if (泡剩余毫秒 > 0) {
      泡剩余毫秒 -= dt毫秒;
      if (泡剩余毫秒 <= 0) 隐藏气泡();
    }

    // 1. 键盘 / 屏幕方向键按住移动（优先级最高；坐在家具上时先自动起身落地）
    var dx = (按键集合.右 || 屏幕按键.右 ? 1 : 0) - (按键集合.左 || 屏幕按键.左 ? 1 : 0);
    var dy = (按键集合.下 || 屏幕按键.下 ? 1 : 0) - (按键集合.上 || 屏幕按键.上 ? 1 : 0);
    var 在走 = false;
    if (dx !== 0 || dy !== 0) {
      取消自动走路();
      if (坐着的家具) 起身落地();
      if (回应) 结束回应(false);
      在走 = 按方向走(dx, dy, dt秒);
    } else if (路径队列.length) {
      if (回应) 结束回应(false);
      在走 = 沿路径走(dt秒);
    } else if (短走矢量 && 短走矢量.剩余秒 > 0) {
      if (坐着的家具) 起身落地();
      var 本段秒 = Math.min(dt秒, 短走矢量.剩余秒);
      短走矢量.剩余秒 -= dt秒;
      在走 = 按方向走(短走矢量.x, 短走矢量.y, 本段秒);
      if (短走矢量.剩余秒 <= 0) 短走矢量 = null;
    }

    // 已经走到目标家具跟前的地面点：执行落座
    if (!在走 && 待坐家具 && !路径队列.length) {
      var 去坐 = 待坐家具;
      落座(去坐);
      在走 = false;
    }

    // 2. 走路中：循环播放走路帧
    if (在走) {
      if (!正在走) {
        正在走 = true;
        走路步 = 0;
        走路计时 = 0;
      } else {
        走路计时 += dt毫秒;
        var 走间 = 数据.走路动画.间隔;
        while (走路计时 >= 走间) {
          走路计时 -= 走间;
          走路步 = (走路步 + 1) % 数据.走路动画.序列.length;
        }
      }
      应用朝向();
      设角色帧(数据, 数据.走路动画.序列[走路步], "走路中");
      return;
    }

    // 非走路状态（站立/回应/循环动作）一律恢复默认未翻转正面
    正在走 = false;
    走路步 = 0;
    走路计时 = 0;
    应用朝向();

    // 坐在床/凳子上：保持坐姿帧不动，不被下拉循环或站立回应顶成悬空站姿
    if (坐着的家具) {
      设角色帧(数据, 数据.找动作("sit").序列[0], "坐着");
      同步气泡位置();
      return;
    }

    // 3. 点人物的一次性回应动画（微笑或挥手）
    if (回应) {
      回应.计时 += dt毫秒;
      var 间 = 回应.配置.间隔;
      while (回应 && 回应.计时 >= 间) {
        回应.计时 -= 间;
        回应.步 += 1;
        if (回应.步 >= 回应.配置.序列.length) {
          结束回应(true);
          break;
        }
      }
      if (回应) 设角色帧(数据, 回应.配置.序列[回应.步], 回应.配置.名);
      同步气泡位置();
      return;
    }

    // 4. 下拉框当前动作：站立 / 连贯挥手 / 连贯微笑 / 坐姿
    var 动作 = 数据.找动作(当前动作键);
    var 序 = 动作.序列;
    if (序.length > 1) {
      循环计时 += dt毫秒;
      while (循环计时 >= 动作.间隔) {
        循环计时 -= 动作.间隔;
        循环步 = (循环步 + 1) % 序.length;
      }
    } else {
      循环步 = 0;
    }
    设角色帧(数据, 数据.取序列帧(序, 循环步), 动作.名);
  }

  // ---------- 渲染 ----------

  function 渲染2D小窝() {
    var 区 = 取元素("像素小窝区");
    if (!区) return;

    // 非会员：锁 + 开通按钮
    if (!是会员()) {
      清空方向输入();
      取消自动走路();
      回应 = null;
      区.innerHTML =
        '<div class="像素锁">' +
        '<p class="像素锁文">🔒 2D 像素小窝是会员专属</p>' +
        '<p class="像素锁说明">开通会员可拥有的 2D 像素房间（整屋像素场景，绿发女孩连贯走路、挥手回应，点一下她会微笑或挥手）。</p>' +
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

    var 数据 = window.像素小窝数据;
    if (!数据) return;

    // 重绘前接住旧下拉框的值（旧版数字序号不沿用，统一回落到完整动作）
    var 旧角色选 = 取元素("像素小窝角色");
    if (旧角色选 && 数据.找角色(旧角色选.value)) 当前角色键 = 旧角色选.value;
    if (!数据.找角色(当前角色键)) 当前角色键 = "green";
    var 旧动作选 = 取元素("像素小窝动作");
    if (旧动作选 && 旧动作选.value) 当前动作键 = 数据.找动作(旧动作选.value).键;
    当前动作键 = 数据.找动作(当前动作键).键;

    var 主题选 = 取元素("像素小窝主题");
    var 主题键 = (主题选 && 数据.找主题(主题选.value)) ? 主题选.value : 数据.卧室主题[0].键;

    var 背景 = 数据.背景路径("caramel", "plain");
    var 摆位 = 数据.默认摆位();
    var pos = 夹位置(位置.x, 位置.y);
    位置.x = pos.x;
    位置.y = pos.y;

    var html =
      '<div class="像素房间外框" id="像素房间外框" style="width:' + 房间宽 + 'px;height:' + 房间高 + 'px;overflow:hidden;margin:0 auto;position:relative">' +
      '<div class="像素房间" id="像素房间">' +
      '<img class="像素房间背景" src="' + 背景 + '" alt="像素小窝背景" draggable="false" />';

    for (var i = 0; i < 摆位.length; i++) {
      var 件 = 摆位[i];
      var 种类 = 数据.找家具(件.键);
      if (!种类) continue;
      html +=
        '<img class="像素家具" src="' + 数据.卧室家具路径(主题键, 件.键) + '"' +
        ' alt="' + 种类.名 + '" draggable="false"' +
        ' style="left:' + 件.x + 'px;top:' + 件.y + 'px;' +
        'width:' + Math.round(种类.宽 * 数据.显示缩放) + 'px" />';
    }

    var 角色 = 数据.找角色(当前角色键);
    if (角色) {
      var 起始帧 = 坐着的家具 ? 数据.找动作("sit").序列[0] : 数据.找动作(当前动作键).序列[0];
      当前帧序号 = 起始帧;
      html +=
        '<img class="像素角色" id="像素角色" src="' + 数据.角色帧路径(当前角色键, 起始帧) + '"' +
        ' alt="' + 角色.名 + '" title="点我一下，我会回应你" draggable="false" ' +
        ' style="left:' + 位置.x + 'px;top:' + 位置.y + 'px" />' +
        '<div class="像素角色气泡" id="像素角色气泡" hidden></div>';
    }

    html += '</div></div>';

    // 控制条：卧室 / 角色 / 动作（动作只列完整连贯动作，走路留给人物移动本身）
    html += '<div class="像素控制">' +
      '<label class="像素控制项">卧室 ' +
      '<select id="像素小窝主题">' + 主题选项(数据, 主题键) + '</select></label>' +
      '<label class="像素控制项">角色 ' +
      '<select id="像素小窝角色">' + 角色选项(数据, 当前角色键) + '</select></label>' +
      '<label class="像素控制项">动作 ' +
      '<select id="像素小窝动作">' + 动作选项(数据, 当前动作键) + '</select></label>' +
      '</div>';

    // 移动控制（支持按住连走与轻点走一小步）
    html += '<div class="像素移动条">' +
      '<span class="像素移动注">方向键 / WASD 走路 · 点地面走过去 · 点床或凳子坐下</span>' +
      '<span class="像素方向键组">' +
      '<button type="button" class="像素方向键" id="键上" aria-label="上">↑</button>' +
      '<button type="button" class="像素方向键" id="键左" aria-label="左">←</button>' +
      '<button type="button" class="像素方向键" id="键右" aria-label="右">→</button>' +
      '<button type="button" class="像素方向键" id="键下" aria-label="下">↓</button>' +
      '</span>' +
      '</div>';

    区.innerHTML = html;
    当前帧序号 = -1;
    正在走 = false;
    走路计时 = 0;
    循环计时 = 0;
    循环步 = 0;
    朝右镜像 = false;
    应用朝向();

    var 主题新 = 取元素("像素小窝主题");
    var 角色新 = 取元素("像素小窝角色");
    var 动作新 = 取元素("像素小窝动作");
    if (主题新) 主题新.addEventListener("change", function () { 渲染2D小窝(); });
    if (角色新) 角色新.addEventListener("change", function () {
      当前角色键 = 数据.找角色(角色新.value) ? 角色新.value : "green";
      当前帧序号 = -1;
      渲染2D小窝();
    });
    if (动作新) 动作新.addEventListener("change", function () {
      当前动作键 = 数据.找动作(动作新.value).键;
      动作新.value = 当前动作键;
      取消自动走路();
      if (坐着的家具) 起身落地();
      结束回应(false);
      正在走 = false;
      走路步 = 0;
      走路计时 = 0;
      循环步 = 0;
      循环计时 = 0;
      var 动 = 数据.找动作(当前动作键);
      设角色帧(数据, 动.序列[0], 动.名);
      启动循环();
    });

    绑定方向键();
    绑定点击角色();
    绑定点击地面();
    挂键盘();
    预载角色帧();
    适应房间宽度();
    启动循环();
  }

  // 960×596 逻辑房间整体等比缩放，背景与绝对定位的角色始终同步不漂移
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

  if (typeof ResizeObserver !== "undefined") {
    var 容器观察器 = new ResizeObserver(function () { 适应房间宽度(); });
    var 小窝父框 = 取元素("像素小窝区");
    if (小窝父框) 容器观察器.observe(小窝父框);
  }

  // ---------- 移动与输入 ----------

  function 移动(dx, dy) {
    var p = 夹位置(位置.x + dx, 位置.y + dy);
    位置.x = p.x;
    位置.y = p.y;
    同步位置到DOM();
  }

  function 现在毫秒() {
    return (window.performance && performance.now) ? performance.now() : Date.now();
  }

  // 屏幕方向键：按住持续走，松开即停；轻点一下也走一小段（连贯走路帧）
  function 绑定方向键() {
    var 映射 = [
      ["键上", "上", 0, -1],
      ["键下", "下", 0, 1],
      ["键左", "左", -1, 0],
      ["键右", "右", 1, 0]
    ];
    for (var i = 0; i < 映射.length; i++) {
      (function (id, 向, dx, dy) {
        var b = 取元素(id);
        if (!b) return;
        b.addEventListener("pointerdown", function (事件) {
          if (事件.button !== undefined && 事件.button !== 0) return;
          事件.preventDefault();
          try { b.setPointerCapture(事件.pointerId); } catch (e) {}
          屏幕按键[向] = true;
          屏幕按下时刻[向] = 现在毫秒();
          取消自动走路();
          启动循环();
        });
        function 松开(事件) {
          if (!屏幕按键[向]) return;
          屏幕按键[向] = false;
          var 按了多久 = 现在毫秒() - 屏幕按下时刻[向];
          if (事件.type !== "pointercancel" && 按了多久 < 180) {
            短走矢量 = { x: dx, y: dy, 剩余秒: 点按最短走秒 };
          }
          启动循环();
        }
        b.addEventListener("pointerup", 松开);
        b.addEventListener("pointercancel", 松开);
        b.addEventListener("lostpointercapture", function () {
          屏幕按键[向] = false;
        });
        // 键盘 Tab 聚焦后按回车/空格触发 click（detail=0）也给一小步
        b.addEventListener("click", function (事件) {
          if (事件.detail === 0) {
            取消自动走路();
            短走矢量 = { x: dx, y: dy, 剩余秒: 点按最短走秒 };
            启动循环();
          }
        });
        b.addEventListener("dragstart", function (事件) { 事件.preventDefault(); });
      })(映射[i][0], 映射[i][1], 映射[i][2], 映射[i][3]);
    }
  }

  function 键名转方向(键) {
    if (键 === "ArrowUp" || 键 === "w" || 键 === "W") return "上";
    if (键 === "ArrowDown" || 键 === "s" || 键 === "S") return "下";
    if (键 === "ArrowLeft" || 键 === "a" || 键 === "A") return "左";
    if (键 === "ArrowRight" || 键 === "d" || 键 === "D") return "右";
    return "";
  }

  // 键盘方向键 / WASD：keydown 标记按住，keyup 清除按住（按住期间由主循环连贯位移+播走路帧）
  function 挂键盘() {
    if (按键监听已挂) return;
    按键监听已挂 = true;
    document.addEventListener("keydown", function (事件) {
      var t = 事件.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" ||
                t.tagName === "SELECT" || t.isContentEditable)) return;
      if (!面板可见()) return;
      var 向 = 键名转方向(事件.key);
      if (!向) return;
      事件.preventDefault();
      按键集合[向] = true;
      启动循环();
    });
    document.addEventListener("keyup", function (事件) {
      var 向 = 键名转方向(事件.key);
      if (!向) return;
      // 无论焦点在哪都要清掉按住标记，避免松键后还在走
      按键集合[向] = false;
    });
    window.addEventListener("blur", function () {
      清空方向输入();
      取消自动走路();
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        清空方向输入();
        取消自动走路();
      }
    });
  }

  // ---------- 点地面寻路 + 点人物回应 ----------

  // 在点击处放一个渐隐小圆圈作落点反馈（pointer-events:none，不影响后续点击）
  function 画落点圈(房, lx, ly) {
    var 圈 = document.createElement("div");
    圈.className = "像素落点圈";
    圈.style.left = lx + "px";
    圈.style.top = ly + "px";
    房.appendChild(圈);
    setTimeout(function () {
      if (圈.parentNode) 圈.parentNode.removeChild(圈);
    }, 650);
  }

  function 绑定点击地面() {
    var 房 = 取元素("像素房间");
    if (!房) return;
    房.addEventListener("dragstart", function (事件) { 事件.preventDefault(); });
    房.addEventListener("click", function (事件) {
      if (事件.target && 事件.target.closest && 事件.target.closest("#像素角色")) return;
      var 数据 = window.像素小窝数据;
      if (!数据 || !数据.规划路径) return;
      var rect = 房.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      // 房间经过整体 scale 缩放，这里按真实显示矩形换算回 960×596 逻辑坐标
      var lx = (事件.clientX - rect.left) * (房间宽 / rect.width);
      var ly = (事件.clientY - rect.top) * (房间高 / rect.height);
      // 优先判断是不是点在了床 / 凳子上：是则走过去坐下，而不是往家具脚底走
      if (数据.找可坐家具) {
        var 家 = 数据.找可坐家具(lx, ly);
        if (家) {
          画落点圈(房, lx, ly);
          去坐家具(家.键);
          return;
        }
      }
      var 目标 = 走到脚点(lx, ly);
      画落点圈(房, 目标.x, 目标.y);
    });
  }

  // 走到指定「脚底落点」（先限制在黄线区域内，再绕开床脚等凹角寻路；若坐在家具上先起身落地）
  function 走到脚点(脚x, 脚y) {
    var 数据 = window.像素小窝数据;
    if (!数据 || !数据.规划路径) return { x: 位置.x + 角色宽 / 2, y: 位置.y + 脚底偏移Y };
    if (坐着的家具) 起身落地();
    取消自动走路();
    var 算 = 算路径队列到(脚x, 脚y);
    路径队列 = 算.队列;
    短走矢量 = null;
    if (回应) 结束回应(false);
    启动循环();
    return 算.目标;
  }

  // 找带「笑」字的帧（保留小工具，回应主用数据层的连贯回应序列）
  function 找笑帧(数据, 角色键) {
    var r = 数据.找角色(角色键 || 当前角色键);
    if (!r) return -1;
    for (var i = 0; i < r.帧.length; i++) {
      if (r.帧[i].名.indexOf("笑") !== -1) return i;
    }
    return 0;
  }

  function 绑定点击角色() {
    var 图 = 取元素("像素角色");
    if (!图) return;
    图.style.pointerEvents = "auto";
    图.style.cursor = "pointer";
    图.draggable = false;
    图.addEventListener("dragstart", function (事件) { 事件.preventDefault(); });
    图.addEventListener("click", function (事件) {
      // 阻止冒泡：点人物是让她回应，不是让她往自己脚下走
      事件.stopPropagation();
      事件.preventDefault();
      点角色回应();
    });
  }

  // 点一下人物：交替播「挥手回应」或「微笑回应」连贯动画 + 一句短台词，播完自动回待机动作
  function 点角色回应() {
    var 数据 = window.像素小窝数据;
    if (!数据 || !数据.回应动作) return;
    // 坐在床/凳子上被点：保持坐姿不动，说句话回应即可
    if (坐着的家具) {
      var 句 = 数据.坐着闲聊[台词序号.sit % 数据.坐着闲聊.length];
      台词序号.sit = (台词序号.sit + 1) % 数据.坐着闲聊.length;
      显示气泡(句, 1600);
      启动循环();
      return;
    }
    var 类型 = 下次挥手 ? "wave" : "smile";
    下次挥手 = !下次挥手;
    var 配置 = 数据.回应动作[类型];
    回应 = { 类型: 类型, 配置: 配置, 步: 0, 计时: 0 };
    取消自动走路();
    正在走 = false;
    走路步 = 0;
    走路计时 = 0;
    循环步 = 0;
    循环计时 = 0;

    设角色帧(数据, 配置.序列[0], 配置.名);
    var 库 = 配置.台词 || [];
    if (库.length) {
      var 句 = 库[台词序号[类型] % 库.length];
      台词序号[类型] = (台词序号[类型] + 1) % 库.length;
      显示气泡(句, 配置.序列.length * 配置.间隔 + 200);
    }
    启动循环();
  }

  function 结束回应(立即画待机) {
    回应 = null;
    循环步 = 0;
    循环计时 = 0;
    隐藏气泡();
    if (立即画待机) {
      var 数据 = window.像素小窝数据;
      if (数据) {
        var 动 = 数据.找动作(当前动作键);
        设角色帧(数据, 动.序列[0], 动.名);
      }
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

  function 角色选项(数据, 选中) {
    var html = "";
    for (var i = 0; i < 数据.角色.length; i++) {
      var r = 数据.角色[i];
      html += '<option value="' + r.键 + '"' + (r.键 === 选中 ? " selected" : "") + '>' +
        r.名 + '</option>';
    }
    return html;
  }

  // 动作下拉只放完整动作（站立 / 挥手 / 微笑 / 坐姿），不列「走路1/挥手A」等中间帧
  function 动作选项(数据, 选中键) {
    var html = "";
    for (var i = 0; i < 数据.动作列表.length; i++) {
      var a = 数据.动作列表[i];
      html += '<option value="' + a.键 + '"' + (a.键 === 选中键 ? " selected" : "") + '>' +
        a.名 + '</option>';
    }
    return html;
  }

  // 只读状态快照（便于自动化验证与排查）
  function 当前状态() {
    return {
      x: Math.round(位置.x * 10) / 10,
      y: Math.round(位置.y * 10) / 10,
      脚x: Math.round((位置.x + 角色宽 / 2) * 10) / 10,
      脚y: Math.round((位置.y + 脚底偏移Y) * 10) / 10,
      帧: 当前帧序号,
      正在走: 正在走,
      动作键: 当前动作键,
      回应: 回应 ? 回应.类型 : "",
      路径数: 路径队列.length,
      坐着: 坐着的家具,
      待坐: 待坐家具
    };
  }

  window.像素小窝反馈 = {
    渲染2D小窝: 渲染2D小窝,
    移动: 移动,
    夹位置: 夹位置,
    适应房间宽度: 适应房间宽度,
    走到脚点: 走到脚点,
    点角色回应: 点角色回应,
    去坐家具: 去坐家具,
    当前状态: 当前状态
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
