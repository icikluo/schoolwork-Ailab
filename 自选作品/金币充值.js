/* 食谱搭配 —— 金币钱包与模拟充值系统（全站通用）
 *
 * 用途：
 *   1. 在 7 个页面的左侧栏注入「🪙 我的金币」钱包卡（充值 + 一键领999测试币）。
 *   2. 弹出自建 #金币充值弹窗：支持免费领 999 测试金币（可叠加）、4 档模拟充值套餐、自定义金额模拟支付。
 *   3. 首次在本机打开自动发放 999 启动测试金币（只发一次，刷新即到账，方便直接买场景测试）。
 *
 * 存储约定（与场景商店、打卡、宠物完全共用一份金币）：
 *   · 只读写 localStorage 的「食谱搭配-养成存档」（或 window.养成反馈.键.存档）里的「金币」字段；
 *   · 已购、经验、宠物、形象等其他字段原样保留，绝不覆盖或创建残缺的宠物对象；
 *   · 写完后同步派发 window 的 StorageEvent("storage", { key: 存档键 })，让 养成.html 内存存档、
 *     顶栏金币、侧栏经验块和场景商店金币胶囊在同一 tick 内重读刷新（不会被旧内存覆盖）。
 *
 * 模拟支付：纯前端定时模拟（约 650ms），不发生任何真实扣款；弹窗状态区持久显示充值回执与模拟订单号。
 *
 * 对外暴露：window.金币充值
 */

(function () {
  "use strict";

  var 启动金标记键 = "食谱搭配-测试启动金币999已发";
  var 启动金数额 = 999;

  // 套餐：币数、模拟价格（元）、赠送说明
  var 充值套餐 = [
    { 键: "p60", 金币: 60, 价格: 6, 赠送: "随身零花", 原价: 10 },
    { 键: "p330", 金币: 330, 价格: 30, 赠送: "多送 30 币", 原价: 40 },
    { 键: "p800", 金币: 800, 价格: 68, 赠送: "多送 120 币", 原价: 90 },
    { 键: "p1680", 金币: 1680, 价格: 128, 赠送: "多送 400 币", 原价: 180 }
  ];

  // ---------- 纯逻辑（不碰 DOM / localStorage / 时间，便于测试） ----------

  function 规范存档(原存档) {
    var 源 = (原存档 && typeof 原存档 === "object") ? 原存档 : {};
    var 新 = {};
    for (var k in 源) {
      if (Object.prototype.hasOwnProperty.call(源, k)) 新[k] = 源[k];
    }
    if (typeof 新.版本 !== "number") 新.版本 = 1;
    新.已购 = Array.isArray(源.已购) ? 源.已购.slice() : [];
    var 金 = Number(源.金币);
    if (!isFinite(金) || 金 < 0) 金 = 0;
    新.金币 = Math.floor(金);
    return 新;
  }

  // 增加金币：返回新存档对象，不改入参；保留 已购 / 宠物 / 经验 等所有原字段
  function 计算加金币后存档(原存档, 增量) {
    var 新 = 规范存档(原存档);
    var 加 = Number(增量);
    if (!isFinite(加) || 加 <= 0) 加 = 0;
    新.金币 += Math.floor(加);
    return 新;
  }

  // 补足到至少某数额（用于一次性启动测试金，已更多则不动）
  function 计算补足金币后存档(原存档, 目标最低) {
    var 新 = 规范存档(原存档);
    var 底 = Number(目标最低);
    if (isFinite(底) && 底 > 新.金币) 新.金币 = Math.floor(底);
    return 新;
  }

  // 自定义充值元数换算（1 元 = 10 金币）
  function 元转金币(元数) {
    var n = Number(元数);
    if (!isFinite(n) || n <= 0) return 0;
    return Math.floor(n * 10);
  }

  // ---------- 存储读写与同步广播 ----------

  function 取元素(id) {
    return document.getElementById(id);
  }

  function 存档键名() {
    return (window.养成反馈 && 养成反馈.键 && 养成反馈.键.存档) || "食谱搭配-养成存档";
  }

  function 读本地存档() {
    try {
      var 原 = localStorage.getItem(存档键名());
      var o = 原 ? JSON.parse(原) : {};
      return 规范存档(o);
    } catch (e) {
      return 规范存档({});
    }
  }

  function 写本地存档并广播(新存) {
    var 键 = 存档键名();
    try {
      localStorage.setItem(键, JSON.stringify(新存));
    } catch (e) {
      return false;
    }
    // 同标签页立即通知 养成.html（重读内存存档+刷新顶栏）、养成反馈.js、场景商店
    try {
      window.dispatchEvent(new StorageEvent("storage", { key: 键 }));
    } catch (e1) {
      try {
        var 事 = document.createEvent("Event");
        事.initEvent("storage", false, false);
        事.key = 键;
        window.dispatchEvent(事);
      } catch (e2) {}
    }
    return true;
  }

  function 当前金币() {
    return 读本地存档().金币;
  }

  // ---------- 视觉反馈：数值跳动、金币雨、清脆金币音 ----------

  var 音效上下文 = null;

  function 播放金币音效() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!音效上下文) 音效上下文 = new AC();
      if (音效上下文.state === "suspended") {
        var p = 音效上下文.resume();
        if (p && p.catch) p.catch(function () {});
      }
      var ctx = 音效上下文;
      var t0 = ctx.currentTime;
      function 音(f, 起, 长) {
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(f, t0 + 起);
        g.gain.setValueAtTime(0.0001, t0 + 起);
        g.gain.exponentialRampToValueAtTime(0.05, t0 + 起 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 起 + 长);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(t0 + 起);
        o.stop(t0 + 起 + 长 + 0.03);
      }
      音(988, 0, 0.09);
      音(1319, 0.07, 0.18);
    } catch (e) {}
  }

  function 跳动元素(el) {
    if (!el) return;
    el.classList.remove("金币数值跳动");
    void el.offsetWidth;
    el.classList.add("金币数值跳动");
  }

  function 撒金币雨(起点x, 起点y, 枚数) {
    try {
      var w = window.innerWidth || 1000;
      var h = window.innerHeight || 700;
      var x = (typeof 起点x === "number" && 起点x > 0) ? 起点x : w / 2;
      var y = (typeof 起点y === "number" && 起点y > 0) ? 起点y : h * 0.4;
      var n = 枚数 || 14;
      for (var i = 0; i < n; i++) {
        (function (idx) {
          var p = document.createElement("div");
          p.className = "金币雨粒子";
          p.textContent = "🪙";
          var 角 = (Math.PI * 2 * idx) / n - Math.PI / 2;
          var 半径 = 80 + (idx % 4) * 34;
          var dx = Math.cos(角) * 半径;
          var dy = 130 + Math.sin(角) * 60 + (idx % 3) * 30;
          p.style.left = (x - 10) + "px";
          p.style.top = (y - 10) + "px";
          p.style.setProperty("--dx", Math.round(dx) + "px");
          p.style.setProperty("--dy", Math.round(dy) + "px");
          document.body.appendChild(p);
          setTimeout(function () { if (p.parentNode) p.parentNode.removeChild(p); }, 1150);
        })(i);
      }
    } catch (e) {}
  }

  function 刷新金币显示(带动画) {
    var 币 = String(当前金币());
    var 侧币 = 取元素("侧栏金币数");
    if (侧币) {
      侧币.textContent = 币;
      if (带动画) 跳动元素(侧币);
    }
    var 弹币 = 取元素("充值当前金币");
    if (弹币) {
      弹币.textContent = 币;
      if (带动画) 跳动元素(弹币);
    }
  }

  // 对外核心加币方法（测试领币、模拟充值都走这里）
  function 加金币(增量, 起点事件) {
    var 当前存 = 读本地存档();
    var 新存 = 计算加金币后存档(当前存, 增量);
    if (!写本地存档并广播(新存)) return 当前金币();
    刷新金币显示(true);
    播放金币音效();
    if (起点事件 && typeof 起点事件.clientX === "number" && 起点事件.clientX > 0) {
      撒金币雨(起点事件.clientX, 起点事件.clientY, 12);
    } else {
      撒金币雨(0, 0, 14);
    }
    return 新存.金币;
  }

  // ---------- 首次启动测试金（本机只自动发一次，不覆盖后续消费） ----------

  function 发放启动测试金() {
    try {
      if (localStorage.getItem(启动金标记键)) return false;
      var 当前存 = 读本地存档();
      var 新存 = 计算补足金币后存档(当前存, 启动金数额);
      if (!写本地存档并广播(新存)) return false;
      localStorage.setItem(启动金标记键, "1");
      刷新金币显示(true);
      return true;
    } catch (e) {
      return false;
    }
  }

  function 显示启动金币提示() {
    if (取元素("启动金币提示条")) return;
    var 条 = document.createElement("div");
    条.className = "启动金币提示";
    条.id = "启动金币提示条";
    条.setAttribute("role", "status");
    条.innerHTML =
      '🎁 已放入 <b>' + 启动金数额 + '</b> 枚测试金币！<br>' +
      '<span style="font-size:12px;color:#8A7258">去场景商店随便买，金币不够随时点侧栏「领999」或「充值」。</span>' +
      '<button type="button" class="启动金币提示关闭" aria-label="关闭提示">×</button>';
    document.body.appendChild(条);
    var 关 = 条.querySelector(".启动金币提示关闭");
    function 收起() { if (条.parentNode) 条.parentNode.removeChild(条); }
    if (关) 关.addEventListener("click", 收起);
    setTimeout(收起, 7500);
  }

  // ---------- 侧栏钱包卡 ----------

  function 注入侧栏金币卡() {
    var 已有 = 取元素("侧栏金币卡");
    if (已有) { 刷新金币显示(false); return; }
    var 侧栏 = document.querySelector(".侧栏");
    if (!侧栏) return;

    var 卡 = document.createElement("div");
    卡.className = "侧栏金币卡";
    卡.id = "侧栏金币卡";
    卡.innerHTML =
      '<div class="侧栏金币上行">' +
      '<span class="侧栏金币名">🪙 我的金币</span>' +
      '<b class="侧栏金币数" id="侧栏金币数">' + 当前金币() + '</b>' +
      '</div>' +
      '<div class="侧栏金币按钮排">' +
      '<button type="button" class="侧栏金币充值钮" id="侧栏打开充值钮" title="打开金币充值弹窗（模拟充值）">充值</button>' +
      '<button type="button" class="侧栏金币测试钮" id="侧栏一键999钮" title="免费领 999 测试金币，不限次数">领999</button>' +
      '</div>';

    var 锚 = 侧栏.querySelector(".侧栏目标");
    if (锚 && 锚.parentNode) 锚.parentNode.insertBefore(卡, 锚.nextSibling);
    else {
      var 牌 = 侧栏.querySelector(".侧栏品牌");
      if (牌 && 牌.parentNode) 牌.parentNode.insertBefore(卡, 牌.nextSibling);
      else 侧栏.appendChild(卡);
    }

    取元素("侧栏打开充值钮").addEventListener("click", function (事件) {
      事件.stopPropagation();
      打开弹窗();
    });
    取元素("侧栏一键999钮").addEventListener("click", function (事件) {
      事件.stopPropagation();
      加金币(启动金数额, 事件);
    });
  }

  // ---------- 充值弹窗 ----------

  var 支付计时器 = null;

  function 套餐卡片HTML(p, 索引) {
    return '<button type="button" class="充值套餐卡" data-套餐索引="' + 索引 + '" aria-label="模拟充值 ' + p.价格 + ' 元得 ' + p.金币 + ' 金币">' +
      '<div class="套餐币数">🪙 ' + p.金币 + '<small> 金币</small></div>' +
      '<div class="套餐赠送签">' + p.赠送 + '</div>' +
      '<div class="套餐价格行"><span class="套餐模拟价">¥' + p.价格 + '</span><span class="套餐原价">¥' + p.原价 + '</span></div>' +
      '</button>';
  }

  function 确保弹窗() {
    var 已有 = 取元素("金币充值弹窗");
    if (已有) return 已有;

    var 弹窗 = document.createElement("div");
    弹窗.className = "充值弹窗";
    弹窗.id = "金币充值弹窗";
    弹窗.hidden = true;

    var 套餐html = "";
    for (var i = 0; i < 充值套餐.length; i++) 套餐html += 套餐卡片HTML(充值套餐[i], i);

    弹窗.innerHTML =
      '<div class="充值弹窗内容" role="dialog" aria-modal="true" aria-labelledby="充值弹窗标题">' +
        '<div class="充值弹窗头">' +
          '<h3 class="充值弹窗标题" id="充值弹窗标题">🪙 金币小铺 · 模拟充值</h3>' +
          '<button type="button" class="充值弹窗关闭" id="充值关闭按钮" aria-label="关闭">×</button>' +
        '</div>' +
        '<div class="充值余额卡">' +
          '<div><span>当前金币余额：</span><b id="充值当前金币">' + 当前金币() + '</b> <span>币</span></div>' +
          '<span class="充值模拟标">模拟充值 · 不扣真钱</span>' +
        '</div>' +
        '<div class="测试福利框">' +
          '<div class="测试福利文案"><b>🎁 测试福利：金币不够随便领</b>每次免费领取 999 币，可重复叠加、不限次数</div>' +
          '<button type="button" class="领999大按钮" id="领999测试金币按钮">免费领 999 金币</button>' +
        '</div>' +
        '<div class="充值小标题"><span>💳 模拟充值套餐</span><small>点卡片即模拟支付（1 元 = 10 币）</small></div>' +
        '<div class="充值套餐网格">' + 套餐html + '</div>' +
        '<div class="充值小标题" style="margin-bottom:6px"><span>🧩 自定义充值</span><small id="充值自定义换算">充 ¥10 得 100 金币</small></div>' +
        '<div class="充值自定义行">' +
          '<input type="number" class="充值自定义输入" id="充值自定义元输入" min="1" max="100000" step="1" value="10" aria-label="自定义充值元数（元）" />' +
          '<button type="button" class="充值自定义按钮" id="充值自定义确认按钮">模拟充值</button>' +
        '</div>' +
        '<div class="充值状态区" id="充值状态区">这里显示充值回执。模拟支付不会扣真钱，金币与打卡赚的金币完全互通，可直接用来买场景或给宠物买零食。</div>' +
        '<p class="充值警示">⚠️ 模拟充值说明：不发生任何真实扣款，金币仅保存在本机浏览器 localStorage 中，清空浏览器数据会重置。</p>' +
      '</div>';

    document.body.appendChild(弹窗);

    取元素("充值关闭按钮").addEventListener("click", 关闭弹窗);
    弹窗.addEventListener("click", function (事件) {
      if (事件.target === 弹窗) 关闭弹窗();
    });

    取元素("领999测试金币按钮").addEventListener("click", function (事件) {
      var 现 = 加金币(启动金数额, 事件);
      var 区 = 取元素("充值状态区");
      区.className = "充值状态区 成功";
      区.textContent = "🎁 免费领取成功！+999 测试金币已到账，当前共有 " + 现 + " 金币。可继续点击重复领取，不限次数！";
    });

    var 卡们 = 弹窗.querySelectorAll(".充值套餐卡");
    for (var k = 0; k < 卡们.length; k++) {
      (function (btn) {
        btn.addEventListener("click", function (事件) {
          var 下 = Number(btn.getAttribute("data-套餐索引"));
          var p = 充值套餐[下];
          if (!p) return;
          var 全卡 = 弹窗.querySelectorAll(".充值套餐卡");
          for (var j = 0; j < 全卡.length; j++) 全卡[j].classList.remove("已选中");
          btn.classList.add("已选中");
          执行模拟充值(p.金币, p.价格, btn, 事件);
        });
      })(卡们[k]);
    }

    var 元输入 = 取元素("充值自定义元输入");
    function 更新换算提示() {
      var 金币 = 元转金币(元输入.value);
      var 签 = 取元素("充值自定义换算");
      if (签) 签.textContent = 金币 > 0 ? ("充 ¥" + 元输入.value + " 得 " + 金币 + " 金币") : "请输入大于 0 的金额";
    }
    元输入.addEventListener("input", 更新换算提示);
    元输入.addEventListener("keydown", function (事件) {
      if (事件.key === "Enter") {
        事件.preventDefault();
        触发自定义充值(事件);
      }
    });
    取元素("充值自定义确认按钮").addEventListener("click", 触发自定义充值);

    return 弹窗;
  }

  function 触发自定义充值(事件) {
    var 输入 = 取元素("充值自定义元输入");
    var 币 = 元转金币(输入 ? 输入.value : 0);
    var 区 = 取元素("充值状态区");
    if (币 <= 0) {
      区.className = "充值状态区";
      区.textContent = "请输入大于 0 的充值金额（1 元 = 10 金币），例如输入 10 可得 100 金币。";
      return;
    }
    var 元 = Number(输入.value);
    执行模拟充值(币, 元, 取元素("充值自定义确认按钮"), 事件);
  }

  function 执行模拟充值(币数, 价格, 触发钮, 事件) {
    var 区 = 取元素("充值状态区");
    if (!区) return;
    var 原文字 = 触发钮 ? 触发钮.textContent : "";
    if (触发钮) {
      触发钮.disabled = true;
      触发钮.textContent = "支付中…";
    }
    // 清掉旧进度动画（若有）
    if (支付计时器) clearTimeout(支付计时器);

    var 订单号 = "SIM" + String(Date.now()).slice(-10) + String(Math.floor(Math.random() * 90 + 10));
    区.className = "充值状态区";
    区.innerHTML = "⏳ 正在模拟收银台支付 ¥" + 价格 + "（购买 " + 币数 + " 金币）… 订单号 " + 订单号 +
      '<div class="充值进度条"><i></i></div>';

    var 起点 = 事件 || {};
    支付计时器 = setTimeout(function () {
      支付计时器 = null;
      var 现 = 加金币(币数, 起点);
      if (触发钮) {
        触发钮.disabled = false;
        触发钮.textContent = 原文字;
      }
      var 当前区 = 取元素("充值状态区");
      if (当前区) {
        当前区.className = "充值状态区 成功";
        当前区.textContent = "✅ 模拟充值成功！+" + 币数 + " 金币已到账（模拟支付 ¥" + 价格 + "，未扣真钱）。当前余额 " + 现 +
          " 币，模拟订单号：" + 订单号;
      }
      刷新金币显示(true);
    }, 650);
  }

  function 打开弹窗() {
    var 弹窗 = 确保弹窗();
    刷新金币显示(false);
    弹窗.hidden = false;
  }

  function 关闭弹窗() {
    var 弹窗 = 取元素("金币充值弹窗");
    if (弹窗) 弹窗.hidden = true;
  }

  // ---------- 初始化与全局事件 ----------

  function 初始化() {
    注入侧栏金币卡();
    var 新发 = 发放启动测试金();
    刷新金币显示(false);
    if (新发) {
      // 稍等页面首屏渲染完再展示温和提示，不挡任何操作
      setTimeout(显示启动金币提示, 650);
    }

    // 点顶栏金币胶囊（#顶栏金币 每次刷新顶栏会重建，故用事件委托）
    document.addEventListener("click", function (事件) {
      var t = 事件.target && 事件.target.closest ? 事件.target.closest("#顶栏金币") : null;
      if (t) {
        事件.preventDefault();
        事件.stopPropagation();
        打开弹窗();
      }
    }, true);

    // Esc 关闭充值弹窗（只在充值弹窗打开时响应，不影响会员弹窗）
    document.addEventListener("keydown", function (事件) {
      if (事件.key === "Escape" || 事件.key === "Esc") {
        var 弹窗 = 取元素("金币充值弹窗");
        if (弹窗 && !弹窗.hidden) 关闭弹窗();
      }
    });

    // 其他标签页或页面改金币时同步侧栏金币数
    window.addEventListener("storage", function (事件) {
      if (事件.key === 存档键名()) 刷新金币显示(false);
    });
  }

  window.金币充值 = {
    充值套餐: 充值套餐,
    规范存档: 规范存档,
    计算加金币后存档: 计算加金币后存档,
    计算补足金币后存档: 计算补足金币后存档,
    元转金币: 元转金币,
    当前金币: 当前金币,
    加金币: 加金币,
    发放启动测试金: 发放启动测试金,
    打开弹窗: 打开弹窗,
    关闭弹窗: 关闭弹窗
  };

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", 初始化);
    } else {
      初始化();
    }
  }
})();
