/* 食谱搭配 —— 数据可视化的视图层（v2.0 会员专属）
 *
 * 用**手写 SVG** 画图，不引任何第三方图表库（零依赖约束）。
 * 只画给会员看；免费用户看到的是「开通会员解锁」的提示。
 *
 * 图表：
 *   1. 近 7 天卡路里趋势（折线）
 *   2. 营养构成（横向条形，纯 CSS 条形）
 *
 * 数据一律来自 window.可视化数据（规则层），本文件不自己算统计。
 *
 * 对外暴露：window.可视化反馈
 */

(function () {
  "use strict";

  function 取元素(id) {
    return document.getElementById(id);
  }

  // 画一条折线（SVG 手写）：点 = [{ x, y }]，范围自动算
  function 画折线(点, 宽, 高, 内边距) {
    if (!点.length) return "";
    var 最小 = Number.MAX_VALUE, 最大 = -Number.MAX_VALUE;
    for (var i = 0; i < 点.length; i++) {
      if (点[i].y < 最小) 最小 = 点[i].y;
      if (点[i].y > 最大) 最大 = 点[i].y;
    }
    if (最大 === 最小) { 最大 = 最小 + 1; }  // 避免除零

    var 左 = 内边距, 右 = 宽 - 内边距, 上 = 内边距, 下 = 高 - 内边距;
    var 横距 = 点.length > 1 ? (右 - 左) / (点.length - 1) : 0;

    var 坐标 = [];
    for (var j = 0; j < 点.length; j++) {
      var x = 左 + 横距 * j;
      var y = 下 - ((点[j].y - 最小) / (最大 - 最小)) * (下 - 上);
      坐标.push({ x: x, y: y, 值: 点[j].y, 标签: 点[j].标签 || "" });
    }

    var 折线 = "";
    for (var k = 0; k < 坐标.length; k++) {
      折线 += (k === 0 ? "M" : "L") + 坐标[k].x.toFixed(1) + " " + 坐标[k].y.toFixed(1);
    }

    var 圆点 = "";
    for (var m = 0; m < 坐标.length; m++) {
      圆点 += '<circle cx="' + 坐标[m].x.toFixed(1) + '" cy="' + 坐标[m].y.toFixed(1) +
        '" r="3.5" fill="var(--绿-主)"></circle>';
    }

    // Y 轴参考线（最大 / 最小）
    var 参考 = '<line x1="' + 左 + '" y1="' + 上 + '" x2="' + 右 + '" y2="' + 上 +
      '" stroke="var(--边框)" stroke-dasharray="3 3"></line>' +
      '<line x1="' + 左 + '" y1="' + 下 + '" x2="' + 右 + '" y2="' + 下 +
      '" stroke="var(--边框)" stroke-dasharray="3 3"></line>' +
      '<text x="' + (左 - 4) + '" y="' + (上 + 4) + '" font-size="10" fill="var(--文字-淡)"' +
      ' text-anchor="end">' + 最大.toFixed(0) + '</text>' +
      '<text x="' + (左 - 4) + '" y="' + (下 + 4) + '" font-size="10" fill="var(--文字-淡)"' +
      ' text-anchor="end">' + 最小.toFixed(0) + '</text>';

    // X 轴日期（只显示首尾，避免挤）
    var 轴标签 = "";
    if (坐标.length) {
      轴标签 += '<text x="' + 坐标[0].x.toFixed(1) + '" y="' + (高 - 2) +
        '" font-size="9" fill="var(--文字-淡)" text-anchor="middle">' +
        坐标[0].标签.slice(5) + '</text>';
      if (坐标.length > 1) {
        var 末 = 坐标[坐标.length - 1];
        轴标签 += '<text x="' + 末.x.toFixed(1) + '" y="' + (高 - 2) +
          '" font-size="9" fill="var(--文字-淡)" text-anchor="middle">' +
          末.标签.slice(5) + '</text>';
      }
    }

    return '<svg width="' + 宽 + '" height="' + 高 + '" viewBox="0 0 ' + 宽 + ' ' + 高 + '"' +
      ' role="img" aria-label="近 7 天卡路里趋势">' + 参考 +
      '<path d="' + 折线 + '" fill="none" stroke="var(--绿-主)" stroke-width="2"' +
      ' stroke-linejoin="round" stroke-linecap="round"></path>' +
      圆点 + 轴标签 + '</svg>';
  }

  // 画营养构成横向条（纯 CSS 条，符合「不做花哨图表」的原意——这是可读的数据条）
  function 画营养条(汇总) {
    var 项 = [
      { 名: "碳水", 值: 汇总.碳水, 色: "var(--绿-主)" },
      { 名: "脂肪", 值: 汇总.脂肪, 色: "var(--金)" },
      { 名: "蛋白质", 值: 汇总.蛋白质, 色: "var(--绿-中)" },
      { 名: "膳食纤维", 值: 汇总.膳食纤维, 色: "var(--绿-浅)" }
    ];
    var 最大 = 0;
    for (var i = 0; i < 项.length; i++) {
      if (项[i].值 > 最大) 最大 = 项[i].值;
    }
    if (最大 === 0) 最大 = 1;

    var html = "";
    for (var j = 0; j < 项.length; j++) {
      var 百分比 = Math.max(2, (项[j].值 / 最大) * 100).toFixed(0);
      html += '<div class="营养条行">' +
        '<span class="营养条名">' + 项[j].名 + '</span>' +
        '<span class="营养条槽"><i style="width:' + 百分比 + '%;background:' + 项[j].色 + '"></i></span>' +
        '<span class="营养条值">' + 项[j].值 + ' g</span>' +
        '</div>';
    }
    return html;
  }

  // 渲染整个可视化区（记录页）
  function 渲染可视化() {
    var 区 = 取元素("可视化区");
    if (!区) return;

    // 会员门槛：非会员只显示提示
    if (!(window.会员系统 && window.会员系统.是否会员())) {
      区.innerHTML =
        '<div class="可视化锁">' +
        '<p class="可视化锁文">🔒 数据可视化是会员专属功能</p>' +
        '<p class="可视化锁说明">开通会员可查看「近 7 天卡路里趋势」与「营养构成」。</p>' +
        '<button type="button" class="会员开通按钮" id="可视化开通按钮">开通会员</button>' +
        '</div>';
      var 按钮 = 取元素("可视化开通按钮");
      if (按钮) {
        按钮.addEventListener("click", function () {
          if (window.会员反馈 && window.会员反馈.打开开通弹窗) {
            window.会员反馈.打开开通弹窗();
          }
        });
      }
      return;
    }

    // 会员：画图
    var 历史 = {};
    try {
      var 原文 = localStorage.getItem("食谱搭配-历史记录");
      历史 = 原文 ? JSON.parse(原文) : {};
    } catch (e) { 历史 = {}; }

    var 序列 = window.可视化数据.每日序列(历史, 7);
    var 点 = [];
    for (var i = 0; i < 序列.length; i++) {
      if (序列[i].有记录) {
        点.push({ y: 序列[i].卡路里, 标签: 序列[i].日期 });
      }
    }

    if (!点.length) {
      区.innerHTML = '<p class="提示">还没有 7 天内的历史记录，多记几天就能看到趋势。</p>';
      return;
    }

    var 统计 = window.可视化数据.统计(序列, "卡路里");

    // 营养汇总（把有记录的天加起来）
    var 汇总 = { 碳水: 0, 脂肪: 0, 蛋白质: 0, 膳食纤维: 0 };
    for (var k = 0; k < 序列.length; k++) {
      汇总.碳水 += 序列[k].碳水;
      汇总.脂肪 += 序列[k].脂肪;
      汇总.蛋白质 += 序列[k].蛋白质;
      汇总.膳食纤维 += 序列[k].膳食纤维;
    }
    汇总.碳水 = Math.round(汇总.碳水 * 10) / 10;
    汇总.脂肪 = Math.round(汇总.脂肪 * 10) / 10;
    汇总.蛋白质 = Math.round(汇总.蛋白质 * 10) / 10;
    汇总.膳食纤维 = Math.round(汇总.膳食纤维 * 10) / 10;

    区.innerHTML =
      '<h3 class="可视化小标题">近 7 天卡路里趋势</h3>' +
      画折线(点, 460, 150, 28) +
      '<div class="可视化统计">' +
      '<span>最高 ' + 统计.最大 + ' kcal</span>' +
      '<span>平均 ' + 统计.平均 + ' kcal</span>' +
      '<span>有记录 ' + 统计.有记录天数 + ' / 7 天</span>' +
      '</div>' +
      '<h3 class="可视化小标题">近 7 天营养构成</h3>' +
      画营养条(汇总);
  }

  window.可视化反馈 = {
    渲染可视化: 渲染可视化,
    画折线: 画折线,
    画营养条: 画营养条
  };

  // 初始化（DOM 就绪后）
  function 初始化() {
    渲染可视化();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", 初始化);
  } else {
    初始化();
  }
})();