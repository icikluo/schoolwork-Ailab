/* 食谱搭配 —— 主逻辑
 * 数据源：window.食谱数据（见 数据/食谱.js）
 * 记录存储：localStorage，键名 "食谱搭配-今日记录"，值为 [{ id, 名称, ... }]
 */

(function () {
  "use strict";

  // ============ 第 13 周重构：计算逻辑已抽到 饮食计算.js ============
  // 本文件保留视图层（读输入 / 渲染 / 事件），纯计算一律调规则层。
  // 这样改界面不会误伤公式，改公式也不用在一千多行里找。
  var 计算 = window.饮食计算;
  var 保留一位小数 = 计算.保留一位小数;
  var 折算份量 = 计算.折算份量;
  var 按偏移取段 = 计算.按偏移取段;
  var 计算基础代谢 = 计算.计算基础代谢;
  var 计算每日消耗 = 计算.计算每日消耗;
  var 计算目标卡路里 = 计算.计算目标卡路里;
  var 计算宏量目标 = 计算.计算宏量目标;
  var 判定餐次 = 计算.判定餐次;
  var 汇总营养 = 计算.汇总营养;
  var 最低目标 = 计算.最低目标;
  var 取整步长 = 计算.取整步长;
  var 人群系数 = 计算.人群系数;
  var 营养字段 = 计算.营养字段;

  // ============ 固定参数（见 PRD.md） ============
  var 记录存储键 = "食谱搭配-今日记录";
  var 目标存储键 = "食谱搭配-今日目标";
  var 推荐数量 = 3;            // 每次推荐 3 道
  var 推荐优先级 = {
    减脂: "蛋白高、脂肪低",
    增肌: "蛋白高、碳水足",
    控糖: "碳水低、纤维高",
    均衡: "营养均衡"
  };

  // 功能增强（v0.4.1）
  var 食谱分区键 = "食谱搭配-食谱分区";   // 专区上次选择的分区
  var 历史存储键 = "食谱搭配-历史记录";   // 近 7 天记录（纯文字回看）
  var 记录日期键 = "食谱搭配-记录日期";   // 今日记录对应的日期戳
  var 历史保留天数 = 7;
  var 推荐偏移 = 0;             // 「换一批」在排序候选里的起点
  var 当前搜索词 = "";          // 食谱专区搜索
  var 当前排序 = "默认";        // 食谱专区排序

  // 版式优化（v0.4.5）：左栏只显示一个面板，避免三张卡堆叠把内容顶出视口
  var 左栏面板键 = "食谱搭配-左栏面板";
  var 左栏面板集 = ["记录卡片", "设置卡片", "历史卡片"];

  // 纯函数：左栏初始面板的取舍（抽出来便于逻辑复算.py 复算，不依赖 DOM）
  function 初始左栏面板(已存值, 有目标) {
    return 左栏面板集.indexOf(已存值) !== -1
      ? 已存值
      : (有目标 ? "记录卡片" : "设置卡片");
  }


  // ============ 工具 ============
  // 六个页面共用一份脚本，但每页只有本页的 DOM。
  // 找不到的元素返回一个离屏「哑元素」：赋值 / 绑定 / 渲染都静默落到它身上，
  // 不用为每个页面复制一遍逻辑，也不会因 null 抛错。
  var 哑元素 = null;
  function 取元素(id) {
    var 元素 = document.getElementById(id);
    if (元素) return 元素;
    if (!哑元素) {
      哑元素 = document.createElement("div");
      哑元素.setAttribute("data-哑元素", "本页无此区块");
    }
    return 哑元素;
  }


  // ============ 记录读写 ============
  function 读记录() {
    try {
      var 原文 = localStorage.getItem(记录存储键);
      return 原文 ? JSON.parse(原文) : [];
    } catch (e) {
      return [];
    }
  }

  function 写记录(记录) {
    const 之前条数=读记录().length;
    localStorage.setItem(记录存储键, JSON.stringify(记录));
    queueMicrotask(()=>window.dispatchEvent(new CustomEvent("餐单变化",{detail:记录.length>之前条数})));
  }

  function 读目标() {
    try {
      var 原文 = localStorage.getItem(目标存储键);
      return 原文 ? JSON.parse(原文) : null;
    } catch (e) {
      return null;
    }
  }

  function 写目标(数据) {
    localStorage.setItem(目标存储键, JSON.stringify(数据));
  }

  // ============ 推荐逻辑 ============
  // 规则：
  //   1) 只从当前人群标签中挑选
  //   2) 根据剩余卡路里额度，优先选择接近额度一半的（早中晚各一道）
  //   3) 已记录过的今天不再重复推荐
  //   4) 额度不足时提示，不再硬推
  //   5) 偏移用于「换一批」：同一排序里往后翻 3 道，到尾回绕
  function 生成推荐(人群, 剩余卡路里, 已记录ids, 偏移) {
    var 候选 = window.食谱数据.filter(function (菜) {
      return 菜.人群.indexOf(人群) !== -1 && 已记录ids.indexOf(菜.id) === -1;
    });

    if (剩余卡路里 <= 100) {
      return { 列表: [], 说明: "今日已达目标额度，明天再吃吧。", 候选数: 0 };
    }

    // 每餐预算 ≈ 剩余 / 3，在预算 60%~140% 之间优先
    var 餐预算 = 剩余卡路里 / 3;
    var 计算得分 = function (菜) {
      var 差 = Math.abs(菜.卡路里 - 餐预算) / (餐预算 || 1);
      var 得分 = 差;
      // 同人群的加分项：减脂看蛋白/脂肪比，增肌看蛋白，控糖看碳水低 + 纤维高
      if (人群 === "减脂") 得分 -= (菜.蛋白质 / Math.max(菜.脂肪, 1)) * 0.02;
      if (人群 === "增肌") 得分 -= 菜.蛋白质 / 100;
      if (人群 === "控糖") 得分 -= 菜.膳食纤维 / 20 + (30 / Math.max(菜.碳水, 1)) * 0.1;
      if (人群 === "均衡") 得分 -= 菜.膳食纤维 / 40;
      return 得分;
    };

    候选.sort(function (a, b) {
      return 计算得分(a) - 计算得分(b);
    });

    var 列表 = 按偏移取段(候选, 偏移 || 0, 推荐数量);
    var 说明 = "按「" + 人群 + "」优先" + 推荐优先级[人群] + "，结合剩余 " +
      剩余卡路里 + " kcal 挑出以下 " + 列表.length + " 道。";
    if (候选.length === 0) {
      说明 = "今天的食谱都记录过了，明天可以换个吃法。";
    }
    return { 列表: 列表, 说明: 说明, 候选数: 候选.length };
  }

  // ============ 渲染 ============
  function 创建菜单项(菜, 按钮区) {
    var li = document.createElement("li");
    li.className = "食谱项";

    var 菜名盒 = document.createElement("div");
    菜名盒.className = "菜名";

    // 今日已记录列表：显示该条属于哪一餐（早 / 午 / 晚 / 加餐）
    if (按钮区 === "移除" && 菜.餐次) {
      var 餐次标记 = document.createElement("span");
      餐次标记.className = "记录餐次";
      餐次标记.textContent = 菜.餐次;
      菜名盒.appendChild(餐次标记);
    }

    var 名字 = document.createElement("div");
    名字.className = "名字";
    // 半份记录在菜名后标注，直观看出这不是整份的营养
    名字.textContent = 菜.名称 + (菜.份量 === 0.5 ? "（半份）" : "");
    菜名盒.appendChild(名字);

    var 标签行 = document.createElement("div");
    菜.人群.forEach(function (人群名) {
      var 标签 = document.createElement("span");
      标签.className = "人群标签";
      标签.textContent = 人群名;
      标签行.appendChild(标签);
    });
    菜名盒.appendChild(标签行);

    var 明细 = document.createElement("div");
    明细.className = "营养明细";
    明细.textContent = "碳水 " + 菜.碳水.toFixed(1) + "g · 脂肪 " + 菜.脂肪.toFixed(1) +
      "g · 膳食纤维 " + 菜.膳食纤维.toFixed(1) + "g · 蛋白质 " + 菜.蛋白质.toFixed(1) + "g";
    菜名盒.appendChild(明细);
    li.appendChild(菜名盒);

    var 热量盒 = document.createElement("div");
    热量盒.className = "热量";
    热量盒.innerHTML = "<b>" + 菜.卡路里 + "</b> <small>kcal</small>";
    li.appendChild(热量盒);

    if (按钮区 === "加入") {
      // 份量选择：整份 / 半份，记录时按比例折算营养
      var 份量选择 = 创建份量选择(菜.名称);
      li.appendChild(份量选择);

      var 加入 = document.createElement("button");
      加入.type = "button";
      加入.className = "加入按钮";
      加入.textContent = "记录";
      加入.addEventListener("click", function () {
        添加记录(菜, null, Number(份量选择.value));
      });
      li.appendChild(加入);
    } else if (按钮区 === "移除") {
      var 移除 = document.createElement("button");
      移除.type = "button";
      移除.className = "移除按钮";
      移除.textContent = "移除";
      移除.addEventListener("click", function () {
        移除记录(菜);
      });
      li.appendChild(移除);
    }
    return li;
  }

  function 渲染列表(容器id, 列表, 按钮区) {
    var 容器 = 取元素(容器id);
    容器.innerHTML = "";
    列表.forEach(function (菜) {
      容器.appendChild(创建菜单项(菜, 按钮区));
    });
  }

  // 整份 / 半份下拉（搜索结果与推荐行共用）
  function 创建份量选择(菜名) {
    var 选择 = document.createElement("select");
    选择.className = "份量选择";
    选择.setAttribute("aria-label", 菜名 + " 份量");
    [["1", "整份"], ["0.5", "半份"]].forEach(function (项) {
      var 选项 = document.createElement("option");
      选项.value = 项[0];
      选项.textContent = 项[1];
      选择.appendChild(选项);
    });
    return 选择;
  }

  // ============ 食谱专区：按人群分区 + 搜索 + 排序 ============
  var 当前分区 = "全部";
  var 合法分区 = ["全部", "减脂", "增肌", "控糖", "均衡"];

  function 分区列表() {
    var 分区 = ["全部"].concat(Object.keys(人群系数));
    return 分区.map(function (名称) {
      var 数量 = 名称 === "全部"
        ? window.食谱数据.length
        : window.食谱数据.filter(function (菜) {
            return 菜.人群.indexOf(名称) !== -1;
          }).length;
      return { 名称: 名称, 数量: 数量 };
    });
  }

  // 创建带图片位的食谱卡（图片暂缺时用占位块，见 PRD 功能进度表）
  function 创建食谱卡(菜) {
    var 卡 = document.createElement("div");
    卡.className = "食谱卡";

    var 图区 = document.createElement("div");
    图区.className = "食谱图";
    if (菜.图片) {
      var img = document.createElement("img");
      img.decoding="async";
      img.loading="lazy";
      img.src = 菜.图片;
      img.alt = 菜.名称;
      img.loading = "lazy";
      img.addEventListener("error", function () {
        图区.innerHTML = "";
        图区.appendChild(创建占位图(菜.名称));
      });
      图区.appendChild(img);
    } else {
      图区.appendChild(创建占位图(菜.名称));
    }
    卡.appendChild(图区);

    var 内容 = document.createElement("div");
    内容.className = "食谱卡内容";

    var 名字 = document.createElement("div");
    名字.className = "名字";
    名字.textContent = 菜.名称;
    内容.appendChild(名字);

    var 标签行 = document.createElement("div");
    菜.人群.forEach(function (人群名) {
      var 标签 = document.createElement("span");
      标签.className = "人群标签";
      标签.textContent = 人群名;
      标签行.appendChild(标签);
    });
    内容.appendChild(标签行);

    var 明细 = document.createElement("div");
    明细.className = "营养明细";
    明细.textContent = "碳水 " + 菜.碳水.toFixed(1) + "g · 脂肪 " + 菜.脂肪.toFixed(1) +
      "g · 膳食纤维 " + 菜.膳食纤维.toFixed(1) + "g · 蛋白质 " + 菜.蛋白质.toFixed(1) + "g";
    内容.appendChild(明细);

    // 食材与做法详情（默认收起，点「做法」展开）
    var 详情 = document.createElement("div");
    详情.className = "食谱详情";
    详情.hidden = true;
    if (菜.食材) {
      var 食材行 = document.createElement("p");
      食材行.className = "详情食材";
      食材行.textContent = "食材：" + 菜.食材;
      详情.appendChild(食材行);
    }
    if (菜.步骤 && 菜.步骤.length) {
      var 步骤表 = document.createElement("ol");
      步骤表.className = "详情步骤";
      菜.步骤.forEach(function (一步) {
        var li = document.createElement("li");
        li.textContent = 一步;
        步骤表.appendChild(li);
      });
      详情.appendChild(步骤表);
    }
    内容.appendChild(详情);

    var 底部 = document.createElement("div");
    底部.className = "食谱卡底部";

    var 热量盒 = document.createElement("div");
    热量盒.className = "热量";
    热量盒.innerHTML = "<b>" + 菜.卡路里 + "</b> <small>kcal</small>";
    底部.appendChild(热量盒);

    var 按钮组 = document.createElement("div");
    按钮组.className = "卡按钮组";

    // 展开「食材与做法」（数据来自食谱字段 食材 / 步骤）
    if (菜.食材 || (菜.步骤 && 菜.步骤.length)) {
      var 做法按钮 = document.createElement("button");
      做法按钮.type = "button";
      做法按钮.className = "做法按钮";
      做法按钮.textContent = "做法";
      做法按钮.setAttribute("aria-expanded", "false");
      做法按钮.addEventListener("click", function () {
        详情.hidden = !详情.hidden;
        做法按钮.classList.toggle("展开", !详情.hidden);
        做法按钮.setAttribute("aria-expanded", 详情.hidden ? "false" : "true");
      });
      按钮组.appendChild(做法按钮);
    }

    var 份量选择 = 创建份量选择(菜.名称);
    按钮组.appendChild(份量选择);

    var 按钮 = document.createElement("button");
    按钮.type = "button";
    按钮.className = "加入按钮";
    按钮.textContent = "记录";
    按钮.addEventListener("click", function () {
      添加记录(菜, null, Number(份量选择.value));
    });
    按钮组.appendChild(按钮);

    底部.appendChild(按钮组);

    内容.appendChild(底部);
    卡.appendChild(内容);
    return 卡;
  }

  function 创建占位图(菜名) {
    var 占位 = document.createElement("div");
    占位.className = "占位";
    // 占位块只显示 🍽 图标，菜名已在卡片标题显示，避免重复
    var 图标 = document.createElement("span");
    图标.textContent = "🍽";
    图标.style.cssText = "font-size:28px;opacity:0.55";
    占位.appendChild(图标);
    占位.setAttribute("aria-label", 菜名 + " 暂无图片");
    return 占位;
  }

  function 渲染专区() {
    var 导航 = 取元素("分区导航");
    导航.innerHTML = "";

    分区列表().forEach(function (项) {
      var 按钮 = document.createElement("button");
      按钮.type = "button";
      按钮.className = "分区按钮" + (项.名称 === 当前分区 ? " 选中" : "");
      按钮.setAttribute("role", "tab");
      按钮.setAttribute("aria-selected", 项.名称 === 当前分区 ? "true" : "false");
      按钮.innerHTML = 项.名称 + '<span class="计数">' + 项.数量 + "</span>";
      按钮.addEventListener("click", function () {
        当前分区 = 项.名称;
        try {
          localStorage.setItem(食谱分区键, 项.名称);   // 记住上次分区
        } catch (e) { /* 隐私模式忽略 */ }
        渲染专区();
      });
      导航.appendChild(按钮);
    });

    var 内容 = 取元素("分区内容");
    内容.innerHTML = "";

    var 待显示 = 当前分区 === "全部"
      ? window.食谱数据.slice()
      : window.食谱数据.filter(function (菜) {
          return 菜.人群.indexOf(当前分区) !== -1;
        });

    // 关键词过滤（按菜名包含匹配）
    if (当前搜索词) {
      待显示 = 待显示.filter(function (菜) {
        return 菜.名称.indexOf(当前搜索词) !== -1;
      });
    }

    // 排序：默认按 id；热量升 / 降按卡路里，同热量按 id 稳定排序
    if (当前排序 === "热量升") {
      待显示.sort(function (a, b) {
        return a.卡路里 - b.卡路里 || a.id.localeCompare(b.id);
      });
    } else if (当前排序 === "热量降") {
      待显示.sort(function (a, b) {
        return b.卡路里 - a.卡路里 || a.id.localeCompare(b.id);
      });
    } else {
      待显示.sort(function (a, b) {
        return a.id.localeCompare(b.id);
      });
    }

    if (待显示.length === 0) {
      var 空 = document.createElement("p");
      空.className = "空分区";
      空.textContent = 当前搜索词
        ? "没有找到「" + 当前搜索词 + "」相关的菜，换个关键词或分区试试。"
        : "这个分类下暂时还没有食谱。";
      内容.appendChild(空);
      取元素("专区显示说明").textContent = "共 0 道";
      return;
    }

    // 用户要求：不再限量，默认直接展示全部匹配菜品（全部 40 道）。
    var 有筛选 = Boolean(当前搜索词) || 当前排序 !== "默认";

    var 网格 = document.createElement("div");
    网格.className = "食谱网格";
    待显示.forEach(function (菜) {
      网格.appendChild(创建食谱卡(菜));
    });
    内容.appendChild(网格);
    更新专区显示行(待显示.length, 有筛选);
  }

  function 更新专区显示行(总数, 有筛选) {
    取元素("专区显示说明").textContent =
      有筛选 ? "共 " + 总数 + " 道（当前搜索 / 排序结果）" : "共 " + 总数 + " 道";
  }

  // ============ 食谱计划（免费 7 天 / 会员 30 天） ============
  // v2.0：三不原则第 3 条（不做 30 天）已通过范围变更放开——30 天是**会员专属**。
  // 免费版仍固定 7 天（计划天数 常量不动，测试 A1 锁定它）。
  // 约束优先级（不可颠倒）：
  //   1) 每天合计绝不超过目标 —— 硬约束
  //   2) 每天尽量吃够目标（≥85%）—— 排得太少等于没吃
  //   3) 尽量少重复 —— 多样性，权重最低
  var 计划存储键 = "食谱搭配-一周计划";
  var 计划天数 = 7;          // 免费版固定 7 天；会员可扩到 30 天（见 计划长度()）
  var 每日餐次 = ["早", "午", "晚"];
  var 计划周期存储键 = "食谱搭配-计划周期偏好";
  var 当前周期选择 = null;     // 会员周期视图偏好：7 或 30（null=未读存储，会员默认 30）
  var 当前周筛选 = "全部";     // 30 天视图下按周筛选："全部" 或 1~5
  var 展开的日期 = { 1: true }; // 记录展开的日卡片序号，换菜/刷新重绘后不折叠回去

  // v2.0：会员专属 30 天计划。
  // 返回「会员权益允许的最长计划天数」：会员 30，免费 7。
  // 注意：不修改 计划天数 常量（A1 边界测试锁定它为 7）。
  function 计划长度() {
    if (window.会员系统 && window.会员系统.可以 &&
        window.会员系统.可以("30天计划")) {
      return 30;
    }
    return 计划天数;
  }

  function 是会员计划() {
    return !!(window.会员系统 && window.会员系统.可以 &&
              window.会员系统.可以("30天计划"));
  }

  // 当前界面选定 / 要展示的天数：非会员恒为 7；会员默认 30，也可切到 7 天视图看前 7 天
  function 当前计划天数() {
    if (!是会员计划()) return 计划天数;
    if (当前周期选择 === null) {
      var 存 = null;
      try { 存 = localStorage.getItem(计划周期存储键); } catch (e) { /* 忽略 */ }
      当前周期选择 = (存 === "7") ? 7 : 30;
    }
    return 当前周期选择 === 计划天数 ? 计划天数 : 30;
  }

  function 读计划() {
    try {
      var 原文 = localStorage.getItem(计划存储键);
      return 原文 ? JSON.parse(原文) : null;
    } catch (e) {
      return null;
    }
  }

  function 写计划(计划) {
    if (计划 === null) {
      localStorage.removeItem(计划存储键);
    } else {
      localStorage.setItem(计划存储键, JSON.stringify(计划));
    }
  }

  // 生成某一天的三餐（从 生成一周计划() 抽出，供整周生成与单天刷新复用）。
  // 使用次数 / 上次出现天 由调用方传入并在函数内累计；避开ids 是本次尽量不选的菜。
  function 生成一天(本群体菜, 每日目标, 使用次数, 上次出现天, d, 避开ids) {
    var 当日餐 = [];
    var 当日已用ids = [];
    var 当日卡路里 = 0;
    var 避开 = 避开ids || [];

    // 三餐目标分配：早 35% / 午 35% / 晚 30%。
    // 早期用 30/40/30，但增肌人群没有小份菜（最低 260 kcal），
    // 早餐配额 360 时午餐、晚餐都排不出，导致部分天只有 2 餐。
    var 餐份量 = [0.35, 0.35, 0.3];
    // 先按份量比例算出每餐的目标卡路里，再统一挑菜，
    // 避免"逐餐贪心"导致前面的餐把额度吃光、后面排不出。
    var 餐配额 = [];
    for (var q = 0; q < 每日餐次.length; q++) {
      餐配额.push(每日目标 * 餐份量[q]);
    }

    for (var m = 0; m < 每日餐次.length; m++) {
      var 剩余额度 = 每日目标 - 当日卡路里;
      if (剩余额度 <= 0) break;

      // 目标卡路里：本餐配额 + 把前面没吃够的余量分摊给后面几餐。
      // 这样即使早餐选了轻菜，午餐/晚餐会自动补上，全天不容易吃不够。
      var 剩余餐数 = 每日餐次.length - m;
      var 前面欠的 = Math.max(餐配额.slice(0, m).reduce(function (s, x) {
        return s + x;
      }, 0) - 当日卡路里, 0);
      var 目标卡 = Math.min(餐配额[m] + 前面欠的 * 0.6, 剩余额度);

      // 单餐硬上限：不得超过日额度的 45%，且必须给后面每餐留出至少 200 kcal。
      // 否则早餐吃 580 后午餐吃 590，晚餐就完全排不出来（实测第 4 天仅 2 餐）。
      var 后续餐数 = 每日餐次.length - m - 1;
      var 单餐上限 = Math.min(每日目标 * 0.45, 剩余额度 - 后续餐数 * 200);

      var 候选 = 本群体菜.filter(function (菜) {
        return 当日已用ids.indexOf(菜.id) === -1 &&
               避开.indexOf(菜.id) === -1 &&
               菜.卡路里 <= 单餐上限;
      });

      // 避开集合导致无候选时，退回不避开（宁可换不动或当天重复，也不能少排一餐）。
      if (候选.length === 0 && 避开.length > 0) {
        候选 = 本群体菜.filter(function (菜) {
          return 当日已用ids.indexOf(菜.id) === -1 && 菜.卡路里 <= 单餐上限;
        });
      }
      // 本题材下没有未用过的合适菜时，允许同一天重复同一道菜
      // （增肌 13 道菜没有小份菜，严格禁止当日重复会导致排不满三餐）。
      // 排满三餐、吃得够，优先于"当天不重样"。
      if (候选.length === 0) {
        候选 = 本群体菜.filter(function (菜) {
          return 菜.卡路里 <= 单餐上限;
        });
      }
      // 仍无合适菜时退回到只受剩余额度约束，宁可当天重复也不能少排一餐
      if (候选.length === 0) {
        候选 = 本群体菜.filter(function (菜) {
          return 菜.卡路里 <= 剩余额度;
        });
      }
      if (候选.length === 0) break;

      // 打分：分数越低越优先
      //  卡差   ：与目标卡路里的相对偏差，决定"吃得够不够"
      //  重复罚 ：本周已用过几次，权重需足够大才能压过重复
      //  间隔奖 ：距上次出现越久越优先，避免相邻两天雷同
      候选.sort(function (a, b) {
        var 分 = function (菜) {
          var 卡差 = Math.abs(菜.卡路里 - 目标卡) / 每日目标;      // 0~1
          var 重复罚 = (使用次数[菜.id] || 0) * 0.20;
          var 间隔奖 = 上次出现天[菜.id] === undefined
            ? 0 : Math.max(0, Math.min(d - 上次出现天[菜.id], 3)) * 0.05;
          return 卡差 + 重复罚 - 间隔奖;
        };
        return 分(a) - 分(b);
      });

      var 选中 = 候选[0];
      当日餐.push({
        餐次: 每日餐次[m],
        id: 选中.id,
        名称: 选中.名称,
        卡路里: 选中.卡路里
      });
      当日已用ids.push(选中.id);
      使用次数[选中.id] = (使用次数[选中.id] || 0) + 1;
      上次出现天[选中.id] = d;
      当日卡路里 += 选中.卡路里;
    }

    return {
      序号: d + 1,
      名称: "第 " + (d + 1) + " 天",
      餐: 当日餐,
      卡路里合计: Math.round(当日卡路里)
    };
  }

  // 生成计划：逐日排三餐，计划内尽量不重复推荐
  // 两条硬约束：
  //   1) 同一天内不重复同一道菜
  //   2) 单餐卡路里不得超过当日剩余额度（否则会出现"预算 40 却推 160 的菜"）
  // 可选第三参 天数上限：不传时按会员上限（会员 30 / 免费 7），传了则取两者较小值。
  function 生成一周计划(人群, 每日目标, 天数上限) {
    var 使用次数 = {};           // 每道菜本计划已出现次数
    var 上次出现天 = {};          // 每道菜最近出现的第几天
    var 天数 = [];
    var 本群体菜 = window.食谱数据.filter(function (菜) {
      return 菜.人群.indexOf(人群) !== -1;
    });
    // v2.0：会员 30 天 / 免费 7 天（计划长度() 负责判定，不改 计划天数 常量）
    var 要生成 = 计划长度();
    if (typeof 天数上限 === "number" && 天数上限 > 0) {
      要生成 = Math.min(要生成, 天数上限);
    }

    for (var d = 0; d < 要生成; d++) {
      天数.push(生成一天(本群体菜, 每日目标, 使用次数, 上次出现天, d));
    }

    return {
      人群: 人群,
      每日目标: 每日目标,
      天数: 天数
    };
  }

  // 统计「除指定序号外」其他天各菜的出现次数与最近出现天，供刷新单天时避免撞菜。
  function 统计使用情况(天数, 排除序号) {
    var 使用次数 = {};
    var 上次出现天 = {};
    天数.forEach(function (日) {
      if (日.序号 === 排除序号) return;
      日.餐.forEach(function (餐) {
        使用次数[餐.id] = (使用次数[餐.id] || 0) + 1;
        上次出现天[餐.id] = 日.序号 - 1;
      });
    });
    return { 使用次数: 使用次数, 上次出现天: 上次出现天 };
  }

  // 刷新某一天：尽量避开该天现有的菜，重排当天三餐（其他天不变）。
  // 该天的「已吃」标记随菜谱一起失效，避免标着已吃的菜已经换了。
  function 刷新一天(计划, 序号) {
    var 日 = 计划.天数[序号 - 1];
    if (!日) return 计划;
    var 本群体菜 = window.食谱数据.filter(function (菜) {
      return 菜.人群.indexOf(计划.人群) !== -1;
    });
    var 避开 = 日.餐.map(function (餐) { return 餐.id; });
    var 统计 = 统计使用情况(计划.天数, 序号);
    计划.天数[序号 - 1] = 生成一天(
      本群体菜, 计划.每日目标, 统计.使用次数, 统计.上次出现天, 序号 - 1, 避开
    );
    if (计划.已吃 && 计划.已吃.length) {
      计划.已吃 = 计划.已吃.filter(function (键) {
        return 键.indexOf(序号 + "-") !== 0;
      });
    }
    return 计划;
  }

  // 把已有的短计划（如免费 7 天）往后补排到 目标天数：
  // 原有序号的天与「已吃」标记完全不动；新补的天累计已有菜使用次数来减少重复。
  function 续排计划天数(计划, 目标天数) {
    if (!计划 || !计划.天数 || 计划.天数.length >= 目标天数) return 计划;
    var 本群体菜 = window.食谱数据.filter(function (菜) {
      return 菜.人群.indexOf(计划.人群) !== -1;
    });
    var 统计 = 统计使用情况(计划.天数, -1); // 排除不存在的 -1 → 统计全部已有天
    for (var d = 计划.天数.length; d < 目标天数; d++) {
      计划.天数.push(生成一天(
        本群体菜, 计划.每日目标, 统计.使用次数, 统计.上次出现天, d
      ));
    }
    return 计划;
  }

  // 刷新整周：逐天各自避开现有菜重排。
  // 可选 最多刷新天数：会员切到 7 天视图或非会员保留 30 天底档时，只刷新当前可见的前 N 天。
  function 刷新整周(计划, 最多刷新天数) {
    var 上限 = (typeof 最多刷新天数 === "number")
      ? Math.min(计划.天数.length, 最多刷新天数)
      : 计划.天数.length;
    for (var i = 0; i < 上限; i++) {
      刷新一天(计划, i + 1);
    }
    return 计划;
  }

  // 刷新一餐：只换指定那一道菜，当天其余两餐不动。
  // 硬约束不变：当天合计不得超过每日目标（找不到合适替代菜时原样返回，宁可换不动也不破额度）。
  // 连续点刷新时按候选排序轮转（轮次记在 计划.刷新轮），避免只在两道菜之间来回跳。
  function 刷新一餐(计划, 天序号, 餐下标) {
    var 日 = 计划 && 计划.天数[天序号 - 1];
    if (!日 || !日.餐 || 餐下标 < 0 || 餐下标 >= 日.餐.length) return 计划;
    var 当前 = 日.餐[餐下标];
    var 本群体菜 = window.食谱数据.filter(function (菜) {
      return 菜.人群.indexOf(计划.人群) !== -1;
    });

    // 当天其余餐占用的额度与菜 id
    var 其余卡路里 = 0;
    var 同日其他ids = [];
    日.餐.forEach(function (餐, i) {
      if (i === 餐下标) return;
      其余卡路里 += 餐.卡路里;
      同日其他ids.push(餐.id);
    });
    var 可用额度 = 计划.每日目标 - 其余卡路里;
    if (可用额度 <= 0) return 计划;

    // 与生成计划一致的三餐配额：早 35% / 午 35% / 晚 30%
    var 餐份量 = [0.35, 0.35, 0.3];
    var 目标卡 = 计划.每日目标 * 餐份量[餐下标] || 可用额度 / 2;

    // 本周其他天各菜用过几次：用得越多越不优先
    var 周使用 = {};
    计划.天数.forEach(function (其他日) {
      if (其他日.序号 === 天序号) return;
      其他日.餐.forEach(function (餐) {
        周使用[餐.id] = (周使用[餐.id] || 0) + 1;
      });
    });

    var 可选 = 本群体菜.filter(function (菜) {
      return 菜.id !== 当前.id &&
             同日其他ids.indexOf(菜.id) === -1 &&
             菜.卡路里 <= 可用额度;
    });
    // 菜池不够时放宽「同一天不重复」，但绝不放宽额度上限
    if (可选.length === 0) {
      可选 = 本群体菜.filter(function (菜) {
        return 菜.id !== 当前.id && 菜.卡路里 <= 可用额度;
      });
    }
    if (可选.length === 0) return 计划;

    可选.sort(function (a, b) {
      var 分 = function (菜) {
        var 卡差 = Math.abs(菜.卡路里 - 目标卡) / 计划.每日目标;
        var 重复罚 = (周使用[菜.id] || 0) * 0.20;
        return 卡差 + 重复罚;
      };
      return 分(a) - 分(b);
    });

    var 轮键 = 天序号 + "-" + 当前.餐次;
    计划.刷新轮 = 计划.刷新轮 || {};
    var 轮 = 计划.刷新轮[轮键] || 0;
    var 新菜 = 可选[轮 % 可选.length];
    计划.刷新轮[轮键] = 轮 + 1;

    日.餐[餐下标] = {
      餐次: 当前.餐次,
      id: 新菜.id,
      名称: 新菜.名称,
      卡路里: 新菜.卡路里
    };
    日.卡路里合计 = Math.round(日.餐.reduce(function (和, 餐) {
      return 和 + 餐.卡路里;
    }, 0));

    // 这一餐的「已吃」标记随换菜一起失效
    var 已吃键值 = 已吃键(天序号, 当前.餐次);
    if (计划.已吃 && 计划.已吃.length) {
      计划.已吃 = 计划.已吃.filter(function (键) {
        return 键 !== 已吃键值;
      });
    }
    return 计划;
  }

  // 渲染 30 天视图的「周筛选 + 展开/收起」工具条
  function 渲染周工具(可见天数, 计划总天数, 天) {
    var 周工具 = 取元素("计划周工具");
    周工具.hidden = false;
    var 周数 = Math.ceil(Math.min(计划总天数, 天) / 7);
    var html = '<div class="周筛选组" role="group" aria-label="按周筛选">' +
      '<button type="button" class="周筛选钮' + (当前周筛选 === "全部" ? " 选中" : "") +
      '" data-周="全部">全部</button>';
    for (var w = 1; w <= 周数; w++) {
      var 起 = (w - 1) * 7 + 1;
      var 止 = Math.min(w * 7, 天);
      html += '<button type="button" class="周筛选钮' +
        (当前周筛选 === w ? " 选中" : "") + '" data-周="' + w + '">第 ' + w +
        ' 周 <small>' + 起 + '–' + 止 + '</small></button>';
    }
    html += '</div><div class="周展开组">' +
      '<button type="button" class="周小钮" data-全展开="1">展开全部</button>' +
      '<button type="button" class="周小钮" data-全展开="0">收起全部</button></div>';
    周工具.innerHTML = html;

    var 周钮们 = 周工具.querySelectorAll("[data-周]");
    for (var i = 0; i < 周钮们.length; i++) {
      周钮们[i].addEventListener("click", function (事件) {
        var 值 = 事件.currentTarget.getAttribute("data-周");
        当前周筛选 = (值 === "全部") ? "全部" : parseInt(值, 10);
        // 选中某一周时顺手展开该周第一天，省得再点一次
        if (当前周筛选 !== "全部") 展开的日期[(当前周筛选 - 1) * 7 + 1] = true;
        渲染计划();
      });
    }
    var 展开钮们 = 周工具.querySelectorAll("[data-全展开]");
    for (var j = 0; j < 展开钮们.length; j++) {
      展开钮们[j].addEventListener("click", function (事件) {
        var 全开 = 事件.currentTarget.getAttribute("data-全展开") === "1";
        可见天数.forEach(function (日) { 展开的日期[日.序号] = 全开; });
        渲染计划();
      });
    }
  }

  function 渲染计划() {
    var 容器 = 取元素("计划结果");
    var 说明 = 取元素("计划说明");
    var 范围说明 = 取元素("计划范围说明");
    var 周工具 = 取元素("计划周工具");
    容器.innerHTML = "";
    周工具.hidden = true;
    周工具.innerHTML = "";

    // 会员可切 7 / 30 天视图，免费版恒为 7 天；A6 边界说明保留
    var 会员 = 是会员计划();
    var 天 = 当前计划天数();
    if (!会员 && 天 > 计划天数) 天 = 计划天数;

    取元素("计划页副标题").textContent = 会员
      ? "已解锁会员 30 天三餐计划（也可切回 7 天视图），今天的可一键标记已吃"
      : "免费版排好连续 7 天三餐；开通会员即可解锁 30 天完整计划";
    var 徽章 = 取元素("计划模式徽章");
    徽章.textContent = 会员 ? "会员 · 30 天已解锁" : "免费版 · 7 天";
    徽章.classList.toggle("会员徽章亮", 会员);

    var 钮7 = 取元素("周期7按钮");
    var 钮30 = 取元素("周期30按钮");
    钮7.classList.toggle("选中", 天 === 计划天数);
    钮30.classList.toggle("选中", 天 > 计划天数);
    取元素("周期30锁").textContent = 会员 ? "" : "🔒";
    取元素("周期切换提示").textContent = 会员
      ? (天 === 计划天数 ? "正在看前 7 天（完整 30 天已保留，点「30 天」切回）" : "30 天已解锁：可按第 1～5 周快速筛选")
      : "30 天计划为会员专属，点「30 天」或下方解锁按钮开通";

    取元素("生成计划按钮").textContent = 天 > 计划天数 ? "生成 30 天计划" : "生成一周计划";
    取元素("刷新整周按钮").textContent = 天 > 计划天数 ? "刷新全部天数" : "刷新整周";
    取元素("解锁计划按钮").style.display = 会员 ? "none" : "";

    if (天 > 计划天数) {
      范围说明.textContent = "会员版：" + 天 + " 天计划（免费版为 " + 计划天数 + " 天）。" +
        "「标记已吃」只对今天（第 1 天）有效；后面几天请在侧栏的「记录与回看」按实际吃的记录。";
    } else {
      范围说明.textContent = "免费版固定 " + 计划天数 + " 天，开通会员即可解锁 30 天计划。" +
        "「标记已吃」只对今天（第 1 天）有效；后面几天请在侧栏的「记录与回看」按实际吃的记录。";
    }
    取元素("计划规则天数").textContent =
      "免费版 7 天、会员版 30 天（当前为" + (会员 ? "会员版" : "免费版") +
      "），每天最多早 / 午 / 晚三餐；每餐预算 = 当日剩余额度 ÷ 剩余餐数。";

    var 目标 = 读目标();
    if (!目标) {
      说明.textContent = "设置每日目标后，可生成连续 " + 天 + " 天的食谱安排。";
      取元素("生成计划按钮").disabled = false;
      说明.textContent = "点击生成按钮，先设置每日目标，再自动生成 " + 天 + " 天计划。";
      取元素("刷新整周按钮").disabled = true;
      return;
    }
    取元素("生成计划按钮").disabled = false;

    var 计划 = 读计划();
    if (!计划 || !计划.天数) {
      说明.textContent = "点击「" + (天 > 计划天数 ? "生成 30 天计划" : "生成一周计划") +
        "」，按「" + 目标.人群 + "」为你排出 " + 天 + " 天三餐。";
      取元素("偏差说明").hidden = true;
      取元素("刷新整周按钮").disabled = true;
      return;
    }
    取元素("刷新整周按钮").disabled = false;

    // 先排了 7 天后开通会员：自动在原计划后补满第 8~30 天，原天数与「已吃」标记原样保留
    var 续排说明 = "";
    if (天 > 计划天数 && 计划.天数.length < 天) {
      var 原长 = 计划.天数.length;
      续排计划天数(计划, 天);
      if (计划.天数.length > 原长) {
        写计划(计划);
        续排说明 = " 已把原 " + 原长 + " 天计划自动续排到 " + 计划.天数.length +
          " 天（原有天数与「已吃」标记已保留）。";
      }
    }

    // 免费版 / 会员 7 天视图 / 周筛选只裁「显示」，不删存档：完整 30 天始终留在本机
    var 可见天数 = 计划.天数.slice(0, 天);
    if (天 > 计划天数 && 当前周筛选 !== "全部") {
      可见天数 = 可见天数.filter(function (日) {
        return Math.ceil(日.序号 / 7) === 当前周筛选;
      });
    }

    var 显示说明 = "按「" + 计划.人群 + "」生成，每日目标 " + 计划.每日目标 + " kcal。";
    if (计划.天数.length > 天) {
      显示说明 += "当前显示前 " + 天 + " 天（已生成的 " + 计划.天数.length +
        " 天完整保留在本机，开通会员并切到 30 天即可继续查看）。";
    } else if (当前周筛选 !== "全部" && 天 > 计划天数) {
      显示说明 += "当前筛选第 " + 当前周筛选 + " 周（显示 " + 可见天数.length + " 天）。";
    }
    说明.textContent = 显示说明 + 续排说明;

    if (天 > 计划天数 && 计划.天数.length > 计划天数) {
      渲染周工具(可见天数, 计划.天数.length, 天);
    }

    var 表 = document.createElement("div");
    表.className = "计划表";

    可见天数.forEach(function (日) {
      var 是今天 = 日.序号 === 1;
      var 展开 = 展开的日期[日.序号] !== undefined ? !!展开的日期[日.序号] : 是今天;
      var 日块 = document.createElement("div");
      // 今天（第 1 天）默认展开并高亮；展开状态跨刷新保留
      日块.className = "计划日" + (是今天 ? " 今天" : "") + (展开 ? "" : " 收起");
      日块.setAttribute("data-天序号", String(日.序号));

      var 头 = document.createElement("div");
      头.className = "计划日头";
      头.addEventListener("click", function () {
        日块.classList.toggle("收起");
        展开的日期[日.序号] = !日块.classList.contains("收起");
      });

      var 名 = document.createElement("div");
      名.className = "计划日名";
      名.textContent = 是今天 ? "今天（第 1 天）" : 日.名称;

      var 统计 = document.createElement("div");
      统计.className = "计划日统计" + (日.卡路里合计 > 计划.每日目标 ? " 超额度" : "");
      统计.textContent = 日.卡路里合计 + " / " + 计划.每日目标 + " kcal";

      // 每天一个「刷新」：只重排这一天，其他天不变；避免点刷新时误触发折叠。
      var 刷新按钮 = document.createElement("button");
      刷新按钮.type = "button";
      刷新按钮.className = "计划刷新按钮";
      刷新按钮.textContent = "刷新";
      刷新按钮.title = "重新排这一天的三餐";
      刷新按钮.addEventListener("click", function (事件) {
        事件.stopPropagation();
        var 最新 = 读计划();
        if (!最新) return;
        刷新一天(最新, 日.序号);
        写计划(最新);
        渲染计划();
      });

      头.appendChild(名);
      头.appendChild(统计);
      头.appendChild(刷新按钮);
      日块.appendChild(头);

      if (日.餐.length === 0) {
        var 空 = document.createElement("p");
        空.className = "提示";
        空.textContent = "该人群食谱不足，无法排出三餐。";
        日块.appendChild(空);
      } else {
        日.餐.forEach(function (餐, 餐下标) {
          var 行 = document.createElement("div");
          行.className = "计划餐";

          var 标签 = document.createElement("span");
          标签.className = "餐次标签";
          标签.textContent = 餐.餐次;

          var 菜名 = document.createElement("span");
          菜名.className = "菜名";
          菜名.textContent = 餐.名称;

          var 热量 = document.createElement("span");
          热量.className = "热量";
          热量.textContent = 餐.卡路里 + " kcal";

          行.appendChild(标签);
          行.appendChild(菜名);
          行.appendChild(热量);

          // 第 1 天视为今天：可一键「标记已吃」转入今日记录
          if (日.序号 === 1) {
            var 已吃 = 计划.已吃 || [];
            if (已吃.indexOf(已吃键(日.序号, 餐.餐次)) !== -1) {
              // A6 · Issue #3：给整行加类名，配合 CSS 降低透明度，让「已吃」一目了然
              行.classList.add("已吃行");
              var 徽章 = document.createElement("span");
              徽章.className = "已吃徽章";
              徽章.textContent = "已吃 ✓";
              行.appendChild(徽章);
            } else {
              var 标记按钮 = document.createElement("button");
              标记按钮.type = "button";
              标记按钮.className = "标记已吃按钮";
              标记按钮.textContent = "标记已吃";
              标记按钮.addEventListener("click", function () {
                标记计划已吃(日.序号, 餐);
              });
              行.appendChild(标记按钮);
            }
          }

          // 每道菜单独的「刷新」：只换这一道，当天其余两餐不动
          var 换菜按钮 = document.createElement("button");
          换菜按钮.type = "button";
          换菜按钮.className = "计划刷新按钮 餐刷新按钮";
          换菜按钮.textContent = "刷新";
          换菜按钮.title = "换一道菜（当天合计不超目标）";
          换菜按钮.addEventListener("click", function (事件) {
            事件.stopPropagation();
            var 最新 = 读计划();
            if (!最新) return;
            刷新一餐(最新, 日.序号, 餐下标);
            写计划(最新);
            渲染计划();
          });
          行.appendChild(换菜按钮);

          日块.appendChild(行);
        });
      }
      表.appendChild(日块);
    });

    容器.appendChild(表);

    // 计划 vs 实际：第 1 天视为今天，用一句话文字说明偏差（不做图表，见三不原则第 2 条）
    var 偏差说明 = 取元素("偏差说明");
    偏差说明.hidden = false;
    var 首日 = 计划.天数[0];
    var 实际 = 汇总营养(读记录()).卡路里;
    var 偏差文本 = "今天（第 1 天）计划合计 " + 首日.卡路里合计 + " kcal，实际已记录 " + 实际 + " kcal";
    if (实际 === 0) {
      偏差文本 += "，还没开始记录。";
    } else {
      var 差值 = 实际 - 首日.卡路里合计;
      if (差值 > 0) 偏差文本 += "，比计划多约 " + 差值 + " kcal。";
      else if (差值 < 0) 偏差文本 += "，比计划少约 " + (-差值) + " kcal。";
      else 偏差文本 += "，与计划一致。";
    }
    偏差说明.textContent = 偏差文本;
  }

  function 补全计划目标() {
    var 窗 = document.createElement("dialog");
    窗.setAttribute("aria-labelledby","快捷标题");
    窗.style.cssText="margin:auto;padding:22px;width:min(480px,92vw);box-sizing:border-box;max-height:88vh;color:#54331c;background:#fff8e9;border:2px solid #92613e;border-radius:18px";
    窗.innerHTML = `<button type="button" class="次按钮" style="float:right">取消</button>
      <h2 id="快捷标题">设置每日目标</h2>
      <p style="margin:14px 0">生成食谱前，请先填写目标所需的数据。仅保存在本机。</p>
      <form id="快捷计划目标表" class="表单网格">
            <label>性别
              <select id="快捷性别">
                <option value="男">男</option>
                <option value="女">女</option>
              </select>
            </label>
            <label>年龄（岁）
              <input id="快捷年龄" type="number" min="10" max="100" required>
            </label>
            <label>身高（cm）
              <input id="快捷身高" type="number" min="100" max="250" step="0.1" required>
            </label>
            <label>体重（kg）
              <input id="快捷体重" type="number" min="25" max="200" step="0.1" required>
            </label>
            <label>活动量
              <select id="快捷活动量">
                <option value="1.2">久坐（几乎不运动）</option>
                <option value="1.375">轻度（每周1–3次）</option>
                <option value="1.55">中度（每周3–5次）</option>
                <option value="1.725">高度（每周6–7次）</option>
              </select>
            </label>
            <label>人群
              <select id="快捷人群">
                <option value="减脂">减脂</option>
                <option value="增肌">增肌</option>
                <option value="控糖">控糖</option>
                <option value="均衡" selected>均衡</option>
              </select>
            </label>
            <button type="submit" class="主按钮">保存并生成计划</button>
          </form>`;
    document.body.appendChild(窗);
    窗.querySelector("button").onclick = function(){ 窗.close(); };
    窗.onclose = function(){ 窗.remove(); };
    窗.querySelector("form").onsubmit = function(事件){
      事件.preventDefault();
      function 值(名){ return 窗.querySelector("#快捷"+名).value; }
      var 数据 = {性别:值("性别"),年龄:+值("年龄"),身高:+值("身高"),体重:+值("体重"),活动量:+值("活动量"),人群:值("人群")};
      数据.目标 = 计算目标卡路里(数据.性别,数据.体重,数据.身高,数据.年龄,数据.活动量,数据.人群).目标;
      try { 写目标(数据); } catch(错){ alert("无法保存目标，请检查浏览器存储权限。"); return; }
      窗.close();
      生成计划();
    };
    窗.showModal();
  }

  function 生成计划() {
    var 目标 = 读目标();
    if (!目标 || !Number.isFinite(目标.目标) || 目标.目标 <= 0) { 补全计划目标(); return; }
    var 计划 = 生成一周计划(目标.人群, 目标.目标, 当前计划天数());
    计划.已吃 = [];   // 已吃标记，键为 "天序号-餐次"
    当前周筛选 = "全部";
    展开的日期 = { 1: true };
    try { 写计划(计划); } catch(错){ alert("计划未保存，请检查浏览器存储空间。"); return; }
    渲染当前页();
    var 提示 = 取元素("计划说明");
    提示.setAttribute("role","status");
    提示.textContent = "已生成并保存 " + 计划.天数.length + " 天计划 · " + 目标.人群 + " · 每日目标 " + 目标.目标 + " kcal";
    提示.scrollIntoView({block:"center"});
  }

  function 刷新整周计划() {
    var 计划 = 读计划();
    if (!计划) return;
    刷新整周(计划, 当前计划天数());
    写计划(计划);
    渲染计划();
  }

  function 清除计划() {
    写计划(null);
    渲染计划();
  }

  // 打开会员中心并直接预选月付、填好激活码（模拟支付，点「确认激活」即开通）
  function 打开30天解锁() {
    if (window.会员反馈 && window.会员反馈.打开开通弹窗) {
      window.会员反馈.打开开通弹窗("月付");
      return;
    }
    var 侧栏开通 = document.getElementById("会员开通按钮");
    if (侧栏开通 && 侧栏开通.click) 侧栏开通.click();
  }

  // 切换 7 天 / 30 天视图：非会员点「30 天」只打开会员解锁弹窗，绝不直接给 30 天
  function 切换计划周期(天数) {
    if (天数 > 计划天数 && !是会员计划()) {
      打开30天解锁();
      return;
    }
    当前周期选择 = (天数 === 计划天数) ? 计划天数 : 30;
    try { localStorage.setItem(计划周期存储键, String(当前周期选择)); } catch (e) { /* 忽略 */ }
    当前周筛选 = "全部";
    渲染计划();
  }

  // 「标记已吃」：把计划中的一餐转入今日记录（借鉴 CookHero 的 计划 → 记录 闭环）
  function 已吃键(天序号, 餐次) {
    return 天序号 + "-" + 餐次;
  }

  // 按菜品 id 查完整菜谱对象（标记计划已吃时要把菜的营养字段写进今日记录）
  function 按id查找(id) {
    var 列表 = window.食谱数据 || [];
    for (var i = 0; i < 列表.length; i++) {
      if (列表[i].id === id) return 列表[i];
    }
    return null;
  }

  function 标记计划已吃(天序号, 餐) {
    var 计划 = 读计划();
    if (!计划) return;
    var 菜 = 按id查找(餐.id);
    if (!菜) return;
    添加记录(菜, 餐.餐次);
    计划.已吃 = 计划.已吃 || [];
    var 键 = 已吃键(天序号, 餐.餐次);
    if (计划.已吃.indexOf(键) === -1) 计划.已吃.push(键);
    写计划(计划);
    渲染计划();
  }

  function 渲染记录() {
    var 记录 = 读记录();
    渲染列表("记录列表", 记录, "移除");
    取元素("记录空提示").hidden = 记录.length > 0;
    取元素("左栏记录数").textContent = 记录.length;
  }

  function 渲染进度() {
    var 记录 = 读记录();
    var 合计 = 汇总营养(记录);
    var 目标 = 读目标();
    var 目标值 = 目标 ? 目标.目标 : null;

    取元素("已摄入").textContent = 合计.卡路里;

    // 顶栏与左侧导航常驻目标值，换页后仍然看得见自己的额度
    var 目标文本 = 目标值 === null ? "—" : 目标值;
    取元素("顶栏目标").textContent = 目标文本;
    取元素("侧栏目标").textContent = 目标文本;
    // 侧栏常驻今日计数：在食谱页 / 推荐页点「记录」也能立刻看到变化
    取元素("侧栏今日").textContent = "今日 " + 记录.length + " 道 · " + 合计.卡路里 + " kcal";

    // 直接按 id 取，不再依赖 nextElementSibling 的 DOM 顺序。
    // 结构一改就崩，这正是第 5 周要讲的"隐式契约"问题。
    取元素("目标对照").textContent = "/ 目标 " + 目标文本;

    var 填充 = 取元素("进度填充");
    if (目标值 === null) {
      填充.style.width = "0%";
      填充.classList.remove("超出");
    } else {
      var 比例 = 合计.卡路里 / 目标值;
      填充.style.width = Math.min(比例, 1) * 100 + "%";
      填充.classList.toggle("超出", 合计.卡路里 > 目标值);
    }

    取元素("总碳水").textContent = 合计.碳水.toFixed(1);
    取元素("总脂肪").textContent = 合计.脂肪.toFixed(1);
    取元素("总纤维").textContent = 合计.膳食纤维.toFixed(1);
    取元素("总蛋白质").textContent = 合计.蛋白质.toFixed(1);

    // 宏量营养目标（按人群换算），无目标时只显示单位
    var 宏量 = 目标值 === null ? null : 计算宏量目标(目标值, 目标.人群);
    取元素("碳水目标").textContent = 宏量 ? "g / 目标 " + 宏量.碳水 : "g";
    取元素("脂肪目标").textContent = 宏量 ? "g / 目标 " + 宏量.脂肪 : "g";
    取元素("蛋白目标").textContent = 宏量 ? "g / 目标 " + 宏量.蛋白质 : "g";

    // 空状态引导：没设目标时给一句去哪设置的指引
    取元素("今日引导").hidden = 目标值 !== null;

    return { 合计: 合计, 目标值: 目标值 };
  }

  function 渲染推荐() {
    var 目标 = 读目标();
    var 记录 = 读记录();
    var 说明 = 取元素("推荐说明");

    if (!目标) {
      说明.textContent = "设置目标后开始推荐";
      取元素("推荐列表").innerHTML = "";
      取元素("换一批按钮").disabled = true;
      return;
    }

    var 营养 = 汇总营养(记录);
    var 剩余 = Math.max(目标.目标 - 营养.卡路里, 0);
    var 已记录ids = 记录.map(function (菜) { return 菜.id; });
    var 结果 = 生成推荐(目标.人群, 剩余, 已记录ids, 推荐偏移);

    说明.textContent = 结果.说明;
    // 候选不够 3 道时「换一批」翻不出新内容，直接禁用
    取元素("换一批按钮").disabled = 结果.候选数 <= 推荐数量;
    渲染列表("推荐列表", 结果.列表, "加入");
  }

  function 刷新所有() {
    推荐偏移 = 0;   // 记录或目标变了，推荐从头排
    渲染当前页();
  }

  // ============ 事件 ============
  // 添加记录：份量（整份 1 / 半份 0.5）按比例折算营养；
  // 记录id 为每条记录的唯一键，同一道菜记两次也能分别移除。
  function 添加记录(菜, 指定餐次, 份量) {
    var 记录 = 读记录();
    var 营养 = 折算份量(菜, 份量);
    var 餐次 = 指定餐次 || 判定餐次();
    记录.push({
      记录id: Date.now() + "-" + Math.floor(Math.random() * 10000),
      id: 菜.id,
      名称: 菜.名称,
      人群: 菜.人群.slice(),
      卡路里: 营养.卡路里,
      碳水: 营养.碳水,
      脂肪: 营养.脂肪,
      膳食纤维: 营养.膳食纤维,
      蛋白质: 营养.蛋白质,
      份量: 份量 === 0.5 ? 0.5 : 1,
      餐次: 餐次
    });
    写记录(记录);

    // === 养成系统：全站唯一挂载点（M1） ===
    // 记录是主链路，养成是附加反馈：放在写记录之后、刷新之前，用 try/catch 兜住。
    // 养成系统任何异常都不能让「记一道菜」失败，也不能吞掉已经写好的记录。
    try {
      if (window.养成反馈) 养成反馈.餐后结算(餐次, !!指定餐次);
    } catch (e) { /* 静默：反馈层坏了不影响记账 */ }

    刷新所有();
  }

  // 移除记录：优先按唯一键 记录id 删单条；旧存档没有 记录id 时回退按菜品 id 删
  function 移除记录(条目) {
    var 记录 = 读记录();
    if (条目.记录id) {
      记录 = 记录.filter(function (t) { return t.记录id !== 条目.记录id; });
    } else {
      记录 = 记录.filter(function (t) { return t.id !== 条目.id; });
    }
    写记录(记录);
    刷新所有();
  }

  // ============ 近 7 天记录（纯文字回看，不做图表） ============
  function 今日日期串() {
    var d = new Date();
    return d.getFullYear() + "-" +
      ("0" + (d.getMonth() + 1)).slice(-2) + "-" +
      ("0" + d.getDate()).slice(-2);
  }

  function 读历史() {
    try {
      var 原文 = localStorage.getItem(历史存储键);
      var 历史 = 原文 ? JSON.parse(原文) : {};
      return 历史 && typeof 历史 === "object" ? 历史 : {};
    } catch (e) {
      return {};
    }
  }

  function 写历史(历史) {
    localStorage.setItem(历史存储键, JSON.stringify(历史));
  }

  // 只保留最近 N 天（日期字符串排序即时间序）
  function 截断历史(历史, 天数) {
    var 键集 = Object.keys(历史).sort();
    while (键集.length > 天数) {
      delete 历史[键集.shift()];
    }
    return 历史;
  }

  // 换天结转：上次记录的日期不是今天 → 把当时的今日记录存入历史并清空
  function 结转历史() {
    var 今日 = 今日日期串();
    var 存日期 = null;
    try {
      存日期 = localStorage.getItem(记录日期键);
    } catch (e) { /* 忽略 */ }

    if (!存日期) {
      // 旧版本存档没有日期戳：视为今天的记录，不结转，只补日期
      try { localStorage.setItem(记录日期键, 今日); } catch (e) { /* 忽略 */ }
      return;
    }
    if (存日期 === 今日) return;

    var 记录 = 读记录();
    if (记录.length > 0) {
      var 历史 = 读历史();
      历史[存日期] = 记录;
      // v2.0 商业化：免费版历史保留 7 天，会员版不限
      // 会员系统没加载时（比如旧存档/测试）退回原来的固定 7 天
      var 天数 = (window.会员系统 && window.会员系统.历史天数)
        ? window.会员系统.历史天数()
        : 历史保留天数;
      写历史(截断历史(历史, 天数));
    }
    写记录([]);
    try { localStorage.setItem(记录日期键, 今日); } catch (e) { /* 忽略 */ }
  }

  function 渲染历史() {
    var 容器 = 取元素("历史内容");
    容器.innerHTML = "";
    var 历史 = 读历史();
    var 日期集 = Object.keys(历史).sort().reverse();   // 最近在前

    取元素("历史空提示").hidden = 日期集.length > 0;

    日期集.forEach(function (日期) {
      var 条目 = 历史[日期];
      var 合计 = 汇总营养(条目);
      var 部 = 日期.split("-");

      var 日块 = document.createElement("div");
      日块.className = "历史日 收起";

      var 头 = document.createElement("div");
      头.className = "历史日头";
      头.addEventListener("click", function () {
        日块.classList.toggle("收起");
      });

      var 名 = document.createElement("span");
      名.className = "历史日名";
      名.textContent = Number(部[1]) + " 月 " + Number(部[2]) + " 日";

      var 统计 = document.createElement("span");
      统计.className = "历史日统计";
      统计.textContent = 条目.length + " 条 · " + 合计.卡路里 + " kcal";

      头.appendChild(名);
      头.appendChild(统计);
      日块.appendChild(头);

      条目.forEach(function (条) {
        var 行 = document.createElement("div");
        行.className = "历史条目";

        var 餐次 = document.createElement("span");
        餐次.className = "餐次标签";
        餐次.textContent = 条.餐次 || "·";

        var 菜名 = document.createElement("span");
        菜名.className = "菜名";
        菜名.textContent = 条.名称 + (条.份量 === 0.5 ? "（半份）" : "");

        var 热量 = document.createElement("span");
        热量.className = "热量";
        热量.textContent = 条.卡路里 + " kcal";

        行.appendChild(餐次);
        行.appendChild(菜名);
        行.appendChild(热量);
        日块.appendChild(行);
      });

      容器.appendChild(日块);
    });
  }

  // 设置卡片：折叠交互（目标设好后收起表单，只留摘要，低频操作不占首屏）
  function 更新设置摘要(目标) {
    取元素("设置摘要").textContent = 目标
      ? 目标.人群 + " · 目标 " + 目标.目标 + " kcal · "
        + (目标.性别 === "男" ? "男" : "女") + " " + 目标.年龄 + " 岁"
      : "先填身体数据，算出每日目标。";
  }

  function 折叠设置(收起) {
    取元素("设置主体").hidden = 收起;
    取元素("设置开关").textContent = 收起 ? "修改" : "收起";
  }

  function 设置目标(事件) {
    事件.preventDefault();

    var 性别 = 取元素("性别").value;
    var 年龄 = Number(取元素("年龄").value);
    var 身高 = Number(取元素("身高").value);
    var 体重 = Number(取元素("体重").value);
    var 活动系数 = Number(取元素("活动量").value);
    var 人群 = 取元素("人群").value;

    var 结果 = 计算目标卡路里(性别, 体重, 身高, 年龄, 活动系数, 人群);
    写目标({
      性别: 性别,
      年龄: 年龄,
      身高: 身高,
      体重: 体重,
      活动量: 活动系数,
      人群: 人群,
      目标: 结果.目标
    });

    显示目标结果(结果);
    更新设置摘要(读目标());
    折叠设置(true);
    刷新所有();
    // 目标变了，计划区需要刷新：解锁「生成计划」按钮并更新提示。
    // 否则设置目标后按钮仍处于 disabled 状态，用户点不动。
    渲染计划();
  }

  function 显示目标结果(结果) {
    var 盒子 = 取元素("目标结果");
    盒子.hidden = false;
    取元素("目标值").textContent = 结果.目标;

    var 文本 = "基础代谢 " + 结果.基础代谢 + " kcal → 每日消耗 " +
      结果.每日消耗 + " kcal → 调整后 " + 结果.调整后 + " kcal";
    if (结果.是否上调) {
      文本 += "；低于安全下限，已上调至 " + 最低目标 + " kcal";
    }
    取元素("目标提示").textContent = 文本;
  }

  function 回填目标表单(目标) {
    if (!目标) return;
    取元素("性别").value = 目标.性别;
    取元素("年龄").value = 目标.年龄;
    取元素("身高").value = 目标.身高;
    取元素("体重").value = 目标.体重;
    取元素("活动量").value = String(目标.活动量);
    取元素("人群").value = 目标.人群;
  }

  // ============ 健身动作教程（按部位分区） ============
  var 动作部位 = ["全部", "上肢", "下肢", "核心", "全身"];
  var 当前部位 = "全部";

  function 部位列表() {
    return 动作部位.map(function (名称) {
      var 数量 = 名称 === "全部"
        ? window.动作数据.length
        : window.动作数据.filter(function (a) {
            return a.部位 === 名称;
          }).length;
      return { 名称: 名称, 数量: 数量 };
    });
  }

  // 无图动作的 SVG 简笔示意图（用姿态剪影区分部位）
  function 画示意图(动作) {
    var 图 = {
      上肢: '<circle cx="60" cy="26" r="8"/><line x1="60" y1="34" x2="60" y2="62"/><line x1="60" y1="42" x2="34" y2="52"/><line x1="60" y1="42" x2="86" y2="52"/><line x1="60" y1="62" x2="48" y2="86"/><line x1="60" y1="62" x2="72" y2="86"/>',
      下肢: '<circle cx="60" cy="24" r="8"/><line x1="60" y1="32" x2="60" y2="56"/><line x1="60" y1="40" x2="44" y2="50"/><line x1="60" y1="40" x2="76" y2="50"/><line x1="60" y1="56" x2="42" y2="80"/><line x1="42" y1="80" x2="42" y2="90"/><line x1="60" y1="56" x2="78" y2="80"/><line x1="78" y1="80" x2="78" y2="90"/>',
      核心: '<circle cx="34" cy="60" r="7"/><line x1="41" y1="60" x2="72" y2="44"/><line x1="72" y1="44" x2="92" y2="76"/><line x1="92" y1="76" x2="104" y2="78"/><line x1="55" y1="52" x2="52" y2="76"/><line x1="52" y1="76" x2="64" y2="80"/>',
      全身: '<circle cx="60" cy="22" r="8"/><line x1="60" y1="30" x2="60" y2="58"/><line x1="60" y1="36" x2="36" y2="26"/><line x1="60" y1="36" x2="84" y2="26"/><line x1="60" y1="58" x2="44" y2="86"/><line x1="60" y1="58" x2="76" y2="86"/>'
    };
    var 路径 = 图[动作.部位] || 图.全身;
    var svg = '<svg viewBox="0 0 120 100" width="150" height="125" ' +
      'fill="none" stroke="#3B6D11" stroke-width="3.2" stroke-linecap="round" ' +
      'aria-label="' + 动作.名称 + ' 示意图" role="img">' + 路径 + '</svg>';

    var 盒 = document.createElement("div");
    盒.className = "示意";
    盒.innerHTML = svg;
    return 盒;
  }

  function 创建动作卡(动作) {
    var 卡 = document.createElement("div");
    卡.className = "动作卡";

    var 图区 = document.createElement("div");
    图区.className = "动作图";
    if (动作.图片) {
      var img = document.createElement("img");
      img.decoding="async";
      img.loading="lazy";
      img.src = 动作.图片;
      img.alt = 动作.名称;
      img.loading = "lazy";
      img.addEventListener("error", function () {
        图区.innerHTML = "";
        图区.appendChild(画示意图(动作));
      });
      图区.appendChild(img);
    } else {
      图区.appendChild(画示意图(动作));
    }
    卡.appendChild(图区);

    var 内容 = document.createElement("div");
    内容.className = "动作内容";

    var 头 = document.createElement("div");
    头.className = "动作头";
    var 名 = document.createElement("span");
    名.className = "动作名";
    名.textContent = 动作.名称;
    var 器械 = document.createElement("span");
    器械.className = "动作器械";
    器械.textContent = 动作.器械 || "自重";
    var 建议 = document.createElement("span");
    建议.className = "动作建议";
    建议.textContent = 动作.建议;
    头.appendChild(名);
    头.appendChild(器械);
    头.appendChild(建议);
    内容.appendChild(头);

    var 肌群 = document.createElement("div");
    肌群.className = "动作肌群";
    肌群.textContent = "目标： " + 动作.目标肌群;
    内容.appendChild(肌群);

    var 要点标题 = document.createElement("div");
    要点标题.className = "动作小节标题";
    要点标题.textContent = "动作要点";
    内容.appendChild(要点标题);

    var 要点 = document.createElement("ul");
    要点.className = "动作要点";
    动作.要点.forEach(function (条) {
      var li = document.createElement("li");
      li.textContent = 条;
      要点.appendChild(li);
    });
    内容.appendChild(要点);

    if (动作.常见错误 && 动作.常见错误.length) {
      var 错标题 = document.createElement("div");
      错标题.className = "动作小节标题";
      错标题.textContent = "常见错误";
      内容.appendChild(错标题);

      var 错误 = document.createElement("ul");
      错误.className = "动作错误";
      动作.常见错误.forEach(function (条) {
        var li = document.createElement("li");
        li.textContent = 条;
        错误.appendChild(li);
      });
      内容.appendChild(错误);
    }

    卡.appendChild(内容);
    return 卡;
  }

  function 渲染动作() {
    if (typeof window.动作数据 === "undefined") return;

    var 导航 = 取元素("部位导航");
    导航.innerHTML = "";

    部位列表().forEach(function (项) {
      var 按钮 = document.createElement("button");
      按钮.type = "button";
      按钮.className = "分区按钮" + (项.名称 === 当前部位 ? " 选中" : "");
      按钮.setAttribute("role", "tab");
      按钮.innerHTML = 项.名称 + '<span class="计数">' + 项.数量 + "</span>";
      按钮.addEventListener("click", function () {
        当前部位 = 项.名称;
        渲染动作();
      });
      导航.appendChild(按钮);
    });

    var 内容 = 取元素("动作内容");
    内容.innerHTML = "";

    var 待显示 = 当前部位 === "全部"
      ? window.动作数据.slice()
      : window.动作数据.filter(function (a) {
          return a.部位 === 当前部位;
        });

    if (待显示.length === 0) {
      var 空 = document.createElement("p");
      空.className = "空分区";
      空.textContent = "这个部位暂时还没有动作。";
      内容.appendChild(空);
      return;
    }

    var 网格 = document.createElement("div");
    网格.className = "动作网格";
    待显示.forEach(function (动作) {
      网格.appendChild(创建动作卡(动作));
    });
    内容.appendChild(网格);
  }

  // ============ 多页面：一页一功能区 ============
  // 每个 HTML 用 <body data-页面="…"> 标明身份；六个页面共用本脚本、
  // 同一份样式与同一份 localStorage，换页后目标 / 记录 / 计划都还在。
  // 单页时代的「顶栏分区切换 / 左栏标签 / 区块快速跳转」已由侧边导航取代。
  var 本页 = "总览";

  function 高亮导航() {
    var 项 = document.querySelectorAll(".导航项");
    for (var i = 0; i < 项.length; i++) {
      var 是 = 项[i].getAttribute("data-页") === 本页;
      项[i].classList.toggle("选中", 是);
      if (是) 项[i].setAttribute("aria-current", "page");
      else 项[i].removeAttribute("aria-current");
    }
  }

  function 渲染当前页() {
    渲染进度();   // 每页都刷新顶栏 / 侧栏目标；本页没有进度卡时落到哑元素
    if (本页 === "总览") {
      渲染记录();
      渲染推荐();
    } else if (本页 === "目标") {
      更新设置摘要(读目标());
    } else if (本页 === "食谱") {
      渲染专区();
    } else if (本页 === "计划") {
      渲染计划();
    } else if (本页 === "记录") {
      渲染记录();
      渲染历史();
    } else if (本页 === "训练") {
      渲染动作();
    }
  }

  function 初始化() {
    // 自检：数据文件缺失时给出明确提示，避免页面"看起来正常但完全不可用"。
    // 见 作业/A1/A1-运行证据.md 实验 C。
    if (typeof window.食谱数据 === "undefined") {
      var 提示 = document.createElement("p");
      提示.style.cssText = "padding:48px 24px;text-align:center;font-size:16px;color:#d64545";
      提示.textContent = "数据文件未加载，请确认 数据/食谱.js 存在。";
      document.body.innerHTML = "";
      document.body.appendChild(提示);
      return;
    }

    本页 = document.body.getAttribute("data-页面") || "总览";
    高亮导航();

    var 目标 = 读目标();
    if (本页 === "目标") 回填目标表单(目标);

    // 换天结转是全站逻辑：从哪一页打开都要先把昨天的记录归档
    结转历史();

    if (目标) {
      // 用当前系数重新计算并回写，保证顶栏目标与今日摄入用的是同一个值。
      var 结果 = 计算目标卡路里(
        目标.性别, 目标.体重, 目标.身高, 目标.年龄, 目标.活动量, 目标.人群
      );
      if (结果.目标 !== 目标.目标) {
        目标.目标 = 结果.目标;
        写目标(目标);
      }
      if (本页 === "目标") 显示目标结果(结果);
    }

    if (本页 === "总览") {
      var 今 = new Date();
      取元素("今日日期").textContent =
        (今.getMonth() + 1) + " 月 " + 今.getDate() + " 日 · 周" +
        "日一二三四五六".charAt(今.getDay());
      取元素("换一批按钮").addEventListener("click", function () {
        推荐偏移 += 推荐数量;
        渲染推荐();
      });
    }

    if (本页 === "目标") {
      更新设置摘要(目标);
      折叠设置(false);   // 设置页默认摊开表单，提交后才折叠成摘要
      取元素("设置开关").addEventListener("click", function () {
        折叠设置(!取元素("设置主体").hidden);
      });
      取元素("设置表单").addEventListener("submit", 设置目标);
    }

    if (本页 === "记录") {
      取元素("清空按钮").addEventListener("click", function () {
        写记录([]);
        刷新所有();
      });
    }

    if (本页 === "食谱") {
      取元素("搜索输入").addEventListener("input", function () {
        当前搜索词 = this.value.trim();
        渲染专区();
      });
      取元素("排序选择").addEventListener("change", function () {
        当前排序 = this.value;
        渲染专区();
      });
      try {
        if (localStorage.getItem(食谱分区键) !== null) {
          var 存分区 = localStorage.getItem(食谱分区键);
          if (合法分区.indexOf(存分区) !== -1) 当前分区 = 存分区;
        }
      } catch (e) { /* 忽略 */ }
    }

    if (本页 === "计划") {
      取元素("生成计划按钮").addEventListener("click", 生成计划);
      取元素("刷新整周按钮").addEventListener("click", 刷新整周计划);
      取元素("清空计划按钮").addEventListener("click", 清除计划);
      取元素("解锁计划按钮").addEventListener("click", 打开30天解锁);
      取元素("周期7按钮").addEventListener("click", function () { 切换计划周期(计划天数); });
      取元素("周期30按钮").addEventListener("click", function () { 切换计划周期(30); });
    }

    渲染当前页();

    // 同一浏览器开着多个页面时，另一页改了记录 / 目标，本页跟着刷新
    window.addEventListener("storage", function (事件) {
      if (!事件.key || 事件.key === 计划周期存储键) 当前周期选择 = null;
      if (!事件.key || 事件.key.indexOf("食谱搭配-") === 0) 渲染当前页();
    });
  }

  // 会员激活 / 取消后，会员反馈.js 会调用本钩子：同标签页立即按新会员身份重画计划与可视化
  // （养成.html 不加载本脚本，它自己定义的同名钩子不受影响）
  window.刷新会员相关 = function () {
    if (window.可视化反馈 && window.可视化反馈.渲染可视化) {
      window.可视化反馈.渲染可视化();
    }
    渲染当前页();
  };

  document.addEventListener("DOMContentLoaded", 初始化);

  // 暴露给测试脚本（第 10 周回归测试会用）
  window.食谱搭配 = {
    读记录, 读历史, 今日日期串, 添加记录,
    计算基础代谢: 计算基础代谢,
    计算目标卡路里: 计算目标卡路里,
    计算宏量目标: 计算宏量目标,
    判定餐次: 判定餐次,
    汇总营养: 汇总营养,
    生成推荐: 生成推荐,
    按偏移取段: 按偏移取段,
    初始左栏面板: 初始左栏面板,
    折算份量: 折算份量,
    截断历史: 截断历史,
    生成一周计划: 生成一周计划,
    生成一天: 生成一天,
    刷新一天: 刷新一天,
    刷新整周: 刷新整周,
    刷新一餐: 刷新一餐,
    计划天数: 计划天数,
    计划长度: 计划长度,
    当前计划天数: 当前计划天数,
    续排计划天数: 续排计划天数,
    动作部位: 动作部位
  };
})();