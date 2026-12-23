/* 食谱搭配 —— 数据可视化的规则层（v2.0 会员专属）
 *
 * 纯函数：把历史数据整理成画图表要用的序列，不碰 DOM。
 * 画图逻辑在 可视化反馈.js 里。
 *
 * 数据来源：历史 = { "2026-12-23": [ { 卡路里, 碳水, 脂肪, 膳食纤维, 蛋白质 }, ... ], ... }
 *
 * 对外暴露：window.可视化数据
 */

(function () {
  "use strict";

  // 取最近 N 天的日期串（含今天），按日期升序
  function 最近日期(N, 今天) {
    var 结果 = [];
    var 基 = 今天 ? new Date(今天) : new Date();
    for (var i = N - 1; i >= 0; i--) {
      var d = new Date(基.getTime() - i * 24 * 3600 * 1000);
      结果.push(
        d.getFullYear() + "-" +
        String(d.getMonth() + 1).padStart(2, "0") + "-" +
        String(d.getDate()).padStart(2, "0")
      );
    }
    return 结果;
  }

  // 把历史记录按天汇总成每天一个点的序列
  // 返回 [{ 日期, 卡路里, 碳水, 脂肪, 膳食纤维, 蛋白质, 有记录 }]
  function 每日序列(历史, N, 今天) {
    var 日期列 = 最近日期(N || 7, 今天);
    var 序列 = [];
    for (var i = 0; i < 日期列.length; i++) {
      var 日期 = 日期列[i];
      var 条目们 = 历史[日期] || [];
      var 合计 = { 卡路里: 0, 碳水: 0, 脂肪: 0, 膳食纤维: 0, 蛋白质: 0 };
      for (var j = 0; j < 条目们.length; j++) {
        var 条 = 条目们[j];
        合计.卡路里 += Number(条.卡路里) || 0;
        合计.碳水 += Number(条.碳水) || 0;
        合计.脂肪 += Number(条.脂肪) || 0;
        合计.膳食纤维 += Number(条.膳食纤维) || 0;
        合计.蛋白质 += Number(条.蛋白质) || 0;
      }
      序列.push({
        日期: 日期,
        卡路里: Math.round(合计.卡路里),
        碳水: Math.round(合计.碳水 * 10) / 10,
        脂肪: Math.round(合计.脂肪 * 10) / 10,
        膳食纤维: Math.round(合计.膳食纤维 * 10) / 10,
        蛋白质: Math.round(合计.蛋白质 * 10) / 10,
        有记录: 条目们.length > 0
      });
    }
    return 序列;
  }

  // 序列的统计：最大 / 最小 / 平均（只算有记录的天）
  function 统计(序列, 字段) {
    var 值 = [];
    for (var i = 0; i < 序列.length; i++) {
      if (序列[i].有记录) 值.push(序列[i][字段]);
    }
    if (!值.length) return { 最大: 0, 最小: 0, 平均: 0, 有记录天数: 0 };
    var 和 = 0, 大 = 值[0], 小 = 值[0];
    for (var k = 0; k < 值.length; k++) {
      if (值[k] > 大) 大 = 值[k];
      if (值[k] < 小) 小 = 值[k];
      和 += 值[k];
    }
    return {
      最大: 大,
      最小: 小,
      平均: Math.round((和 / 值.length) * 10) / 10,
      有记录天数: 值.length
    };
  }

  window.可视化数据 = {
    最近日期: 最近日期,
    每日序列: 每日序列,
    统计: 统计
  };
})();