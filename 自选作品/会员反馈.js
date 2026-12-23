/* 食谱搭配 —— 会员系统的界面（v2.0 商业化）
 *
 * 与 会员.js（规则层）配套：这里负责「显示会员状态 / 处理激活操作」。
 * 规则判断一律调 window.会员系统，本文件不自己算。
 *
 * 界面注入：在 7 个页面（含养成页）的侧栏底部加一个「会员」卡片，
 * 用户点开可以：看当前状态 / 复制激活码 / 输入激活码 / 取消会员。
 */

(function () {
  "use strict";

  function 取元素(id) {
    return document.getElementById(id);
  }

  // ---------- 渲染会员卡片 ----------

  function 渲染会员卡() {
    var 卡 = 取元素("会员卡");
    if (!卡) return;

    var 摘要 = window.会员系统.摘要();
    var 主体 = 取元素("会员卡主体");
    if (!主体) return;

    if (摘要.有效) {
      主体.innerHTML =
        '<div class="会员状态 有效">' +
        '<span class="会员徽章">★ 会员</span>' +
        '<span class="会员到期">到期：' + 摘要.到期 + '（' + 摘要.方案 + '）</span>' +
        '</div>' +
        '<p class="会员说明">已解锁：无限历史 · 数据可视化 · 30 天计划</p>' +
        '<button type="button" class="会员取消按钮" id="会员取消按钮">取消会员（模拟）</button>';
    } else {
      主体.innerHTML =
        '<div class="会员状态 未开通">' +
        '<span class="会员徽章">未开通</span>' +
        '<span class="会员提示">免费版：历史保留 7 天</span>' +
        '</div>' +
        '<p class="会员说明">会员解锁：无限历史 · 数据可视化 · 30 天计划</p>' +
        '<button type="button" class="会员开通按钮" id="会员开通按钮">开通会员（模拟支付）</button>';
    }

    绑定会员按钮();
  }

  // ---------- 绑定按钮 ----------

  function 绑定会员按钮() {
    var 开通 = 取元素("会员开通按钮");
    if (开通) {
      开通.addEventListener("click", 打开开通弹窗);
    }
    var 取消 = 取元素("会员取消按钮");
    if (取消) {
      取消.addEventListener("click", function () {
        if (window.confirm("确定取消会员吗？（模拟：本地状态会被清除，不影响你的食谱记录）")) {
          window.会员系统.取消会员();
          渲染会员卡();
          if (window.刷新会员相关) window.刷新会员相关();
        }
      });
    }
  }

  // ---------- 开通弹窗（模拟支付） ----------

  function 打开开通弹窗() {
    var 弹窗 = 取元素("会员弹窗");
    if (!弹窗) return;
    弹窗.hidden = false;
    渲染方案列表();
  }

  function 关闭开通弹窗() {
    var 弹窗 = 取元素("会员弹窗");
    if (弹窗) 弹窗.hidden = true;
  }

  function 渲染方案列表() {
    var 区 = 取元素("会员方案区");
    if (!区) return;
    var 方案 = window.会员系统.方案;
    var html = "";
    for (var 名 in 方案) {
      if (方案.hasOwnProperty(名)) {
        html +=
          '<div class="会员方案">' +
          '<span class="方案名">' + 名 + '</span>' +
          '<span class="方案价">¥' + 方案[名].价格 + '</span>' +
          '<span class="方案天数">' + 方案[名].天数 + ' 天</span>' +
          '<button type="button" class="方案选按钮" data-方案="' + 名 + '">选这个</button>' +
          '</div>';
      }
    }
    区.innerHTML = html;

    var 按钮们 = 区.querySelectorAll(".方案选按钮");
    for (var i = 0; i < 按钮们.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          var 名 = btn.getAttribute("data-方案");
          var 码 = window.会员系统.生成激活码(名);
          显示激活码(名, 码);
        });
      })(按钮们[i]);
    }
  }

  function 显示激活码(方案名, 码) {
    var 区 = 取元素("会员激活区");
    if (!区) return;
    区.innerHTML =
      '<div class="会员激活成功">' +
      '<p>已选择：<strong>' + 方案名 + '</strong></p>' +
      '<p class="激活码提示">这是模拟支付后生成的激活码：</p>' +
      '<input class="激活码输入框" id="会员激活码输入" readonly value="' + 码 + '" />' +
      '<button type="button" class="会员确认激活按钮" id="会员确认激活按钮">确认激活</button>' +
      '<p class="会员警示">⚠️ 模拟支付：未发生真实扣款，激活码仅在本地有效</p>' +
      '</div>';

    var 确认 = 取元素("会员确认激活按钮");
    if (确认) {
      确认.addEventListener("click", function () {
        var 输入 = 取元素("会员激活码输入");
        var 码 = 输入 ? 输入.value : "";
        var 结果 = window.会员系统.激活(码);
        if (结果.成功) {
          alert("激活成功！会员有效期到 " + 结果.到期);
          关闭开通弹窗();
          渲染会员卡();
          if (window.刷新会员相关) window.刷新会员相关();
        } else {
          alert("激活失败：" + (结果.原因 || "激活码无效"));
        }
      });
    }
  }

  // ---------- 手动输入激活码 ----------

  function 绑定手动激活() {
    var 按钮 = 取元素("会员手动激活按钮");
    if (!按钮) return;
    按钮.addEventListener("click", function () {
      var 输入 = 取元素("会员手动激活输入");
      var 码 = 输入 ? 输入.value : "";
      var 结果 = window.会员系统.激活(码);
      if (结果.成功) {
        alert("激活成功！会员有效期到 " + 结果.到期);
        渲染会员卡();
        if (window.刷新会员相关) window.刷新会员相关();
      } else {
        alert("激活失败：激活码无效");
      }
    });
  }

  // 绑定弹窗的关闭按钮（弹窗在页面 body 里，可能晚于本脚本执行）
  function 绑定关闭按钮() {
    var 按钮 = 取元素("会员关闭按钮");
    if (!按钮) return;
    按钮.addEventListener("click", function () {
      关闭开通弹窗();
    });
  }

  // ---------- 对外暴露 ----------

  window.会员反馈 = {
    渲染会员卡: 渲染会员卡,
    打开开通弹窗: 打开开通弹窗,
    关闭开通弹窗: 关闭开通弹窗
  };

  // 初始化：DOM 就绪后渲染
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      渲染会员卡();
      绑定手动激活();
      绑定关闭按钮();
    });
  } else {
    渲染会员卡();
    绑定手动激活();
    绑定关闭按钮();
  }
})();