/* 食谱搭配 —— 会员系统（v2.0 商业化）
 *
 * 本文件是 v2.0 新增的「付费会员」机制，属于**规则层**：
 * 只做计算与状态判断，不碰 DOM（UI 由 会员反馈.js 负责）。
 *
 * ⚠️ 重要说明（如实标注）：
 *   · 这是**本地模拟**的会员系统，没有服务器、没有真实支付。
 *   · 会员状态存在浏览器 localStorage，换设备不会同步。
 *   · 「激活码」是本地可验证的字符串（算法公开），不是真实授权。
 *   · 真实收费需要接支付通道 + 后端，本次不做（见 PRD 六之二 Issue #4）。
 *
 * 对外暴露：window.会员系统
 */

(function () {
  "use strict";

  var 会员存储键 = "食谱搭配-会员状态";

  // 会员方案（价格仅作展示；无真实扣款）
  var 方案 = {
    月付: { 天数: 30, 价格: 12 },
    年付: { 天数: 365, 价格: 98 }
  };

  // 激活码的前缀与长度（本地可验证）
  var 码前缀 = "SPVIP-";
  var 码长度 = 12;

  // ---------- 会员状态 ----------

  function 默认状态() {
    return { 会员: false, 到期: "", 方案: "", 激活码: "" };
  }

  function 读状态() {
    try {
      var 原文 = localStorage.getItem(会员存储键);
      if (!原文) return 默认状态();
      var 值 = JSON.parse(原文);
      return {
        会员: !!值.会员,
        到期: 值.到期 || "",
        方案: 值.方案 || "",
        激活码: 值.激活码 || ""
      };
    } catch (e) {
      return 默认状态();
    }
  }

  function 写状态(状态) {
    try {
      localStorage.setItem(会员存储键, JSON.stringify(状态));
    } catch (e) { /* 隐私模式忽略 */ }
  }

  // ---------- 激活码：本地生成 + 本地验证 ----------

  // 把一个字符串哈希成固定 8 位十六进制（简单 FNV-1a，不是密码学安全，仅本地校验用）
  // 注意：toString(16) 结果可能不足 8 位，必须左补零，否则激活码长度会忽长忽短。
  function 哈希(文本) {
    var h = 2166136261;
    for (var i = 0; i < 文本.length; i++) {
      h ^= 文本.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    var 串 = (h >>> 0).toString(16).toUpperCase();
    while (串.length < 8) 串 = "0" + 串;
    return 串;
  }

  // 由「方案 + 天数」生成激活码：SPVIP-<方案码>-<校验码>
  function 生成激活码(方案名) {
    var 信息 = 方案[方案名];
    if (!信息) return "";
    var 种子 = 方案名 + ":" + 信息.天数;
    var 校验 = 哈希(种子).slice(0, 8);
    return 码前缀 + 校验;
  }

  // 校验激活码：必须与「月付」或「年付」的生成结果一致
  function 校验激活码(码) {
    if (typeof 码 !== "string") return null;
    码 = 码.trim().toUpperCase();
    for (var 名 in 方案) {
      if (方案.hasOwnProperty(名)) {
        if (码 === 生成激活码(名).toUpperCase()) {
          return 名;
        }
      }
    }
    return null;
  }

  // ---------- 激活 / 到期判断 ----------

  function 今天日期串(今天) {
    var d = 今天 || new Date();
    return d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  }

  // 激活：返回 { 成功, 方案, 到期 }。失败时 成功=false 并给出原因
  function 激活(码, 今天) {
    var 名 = 校验激活码(码);
    if (!名) return { 成功: false, 原因: "激活码无效" };
    var 信息 = 方案[名];
    var 起点 = 今天 ? new Date(今天) : new Date();
    var 到期 = new Date(起点.getTime() + 信息.天数 * 24 * 3600 * 1000);
    var 状态 = {
      会员: true,
      到期: 今天日期串(到期),
      方案: 名,
      激活码: 码.trim().toUpperCase()
    };
    写状态(状态);
    return { 成功: true, 方案: 名, 到期: 状态.到期 };
  }

  // 取消会员（撤销本地状态）
  function 取消会员() {
    写状态(默认状态());
    return true;
  }

  // 判断当前是不是有效会员；有效 = 会员 且 到期日 >= 今天
  function 是否会员(今天) {
    var 状态 = 读状态();
    if (!状态.会员) return false;
    if (!状态.到期) return false;
    return 状态.到期 >= 今天日期串(今天);
  }

  // 当前状态摘要（给 UI 用）
  function 摘要(今天) {
    var 状态 = 读状态();
    return {
      有到期: !!状态.到期,
      到期: 状态.到期,
      方案: 状态.方案,
      有效: 是否会员(今天)
    };
  }

  // ---------- 会员权益 ----------

  // 历史记录保留天数：免费 7 天，会员不限（用 36500 表示「约等于无限」）
  function 历史天数(今天) {
    return 是否会员(今天) ? 36500 : 7;
  }

  // 是否可以做某件事（供 UI 判断）
  function 可以(功能, 今天) {
    if (!是否会员(今天)) return false;
    var 会员功能 = ["无限历史", "数据可视化", "30天计划", "月度报告"];
    return 会员功能.indexOf(功能) !== -1;
  }

  window.会员系统 = {
    方案: 方案,
    码前缀: 码前缀,
    默认状态: 默认状态,
    读状态: 读状态,
    写状态: 写状态,
    生成激活码: 生成激活码,
    校验激活码: 校验激活码,
    激活: 激活,
    取消会员: 取消会员,
    是否会员: 是否会员,
    摘要: 摘要,
    历史天数: 历史天数,
    可以: 可以,
    今天日期串: 今天日期串
  };
})();