/* 食谱搭配 —— 2D 像素小窝 · 视图层（v2.0 会员专属）
 *
 * 把 像素小窝数据.js 里的素材拼成一间 2D 像素房间：
 *   · 背景 = room_<配色>_<墙纸>.png（960×768，8 倍像素）
 *   · 家具按坐标绝对定位叠在背景上
 *   · 会员专属：非会员看到「开通会员解锁 2D 小窝」的提示
 *
 * 素材全部是 PNG，用 <img src> 加载（file:// 下可用，不用 fetch）。
 * 图片统一 image-rendering: pixelated（保持硬边像素风）。
 *
 * 对外暴露：window.像素小窝反馈
 */

(function () {
  "use strict";

  function 取元素(id) {
    return document.getElementById(id);
  }

  // 会员门槛判断（规则层在 会员.js）
  function 是会员() {
    return !!(window.会员系统 && window.会员系统.是否会员());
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
        '<p class="像素锁说明">开通会员可拥有的 2D 像素房间（15 种家具 × 5 种配色）。</p>' +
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
    var 配色 = 取元素("像素小窝配色");
    var 配色键 = (配色 && 配色.value) || "caramel";
    var 墙纸 = 取元素("像素小窝墙纸");
    var 墙纸键 = (墙纸 && 墙纸.value) || "plain";
    var 角色选 = 取元素("像素小窝角色");
    var 角色键 = (角色选 && 角色选.value) || "brown";
    var 动作选 = 取元素("像素小窝动作");
    var 动作序号 = 动作选 ? parseInt(动作选.value, 10) : 0;
    if (isNaN(动作序号) || 动作序号 < 0 || 动作序号 > 9) 动作序号 = 0;

    var 背景 = 数据.背景路径(配色键, 墙纸键);
    var 摆位 = 数据.默认摆位();

    var html =
      '<div class="像素房间">' +
      '<img class="像素房间背景" src="' + 背景 + '" alt="像素小窝背景" />';

    // 家具叠在背景上
    for (var i = 0; i < 摆位.length; i++) {
      var 件 = 摆位[i];
      var 种类 = 数据.找家具(件.键);
      if (!种类) continue;
      html +=
        '<img class="像素家具" src="' + 数据.家具路径(配色键, 件.键) + '"' +
        ' alt="' + 种类.名 + '"' +
        ' style="left:' + 件.x + 'px;top:' + 件.y + 'px" />';
    }

    // 角色（站在房间地面中间偏右，脚底对齐）
    var 角色 = 数据.找角色(角色键);
    if (角色) {
      var 帧 = 角色.帧[动作序号] || 角色.帧[0];
      html +=
        '<img class="像素角色" src="' + 数据.角色帧路径(角色键, 动作序号) + '"' +
        ' alt="' + 角色.名 + ' · ' + 帧.名 + '"' +
        ' style="left:470px;top:420px" />';
    }

    html += '</div>';

    // 配色 / 墙纸 / 角色 / 动作 切换
    html += '<div class="像素控制">' +
      '<label class="像素控制项">配色 ' +
      '<select id="像素小窝配色">' + 配色选项(数据, 配色键) + '</select></label>' +
      '<label class="像素控制项">墙纸 ' +
      '<select id="像素小窝墙纸">' + 墙纸选项(数据, 墙纸键) + '</select></label>' +
      '<label class="像素控制项">角色 ' +
      '<select id="像素小窝角色">' + 角色选项(数据, 角色键) + '</select></label>' +
      '<label class="像素控制项">动作 ' +
      '<select id="像素小窝动作">' + 动作选项(数据, 角色键, 动作序号) + '</select></label>' +
      '</div>';

    区.innerHTML = html;

    // 重新绑定选择器
    var 配色新 = 取元素("像素小窝配色");
    var 墙纸新 = 取元素("像素小窝墙纸");
    var 角色新 = 取元素("像素小窝角色");
    var 动作新 = 取元素("像素小窝动作");
    if (配色新) 配色新.addEventListener("change", 渲染2D小窝);
    if (墙纸新) 墙纸新.addEventListener("change", 渲染2D小窝);
    if (角色新) 角色新.addEventListener("change", 渲染2D小窝);
    if (动作新) 动作新.addEventListener("change", 渲染2D小窝);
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
    渲染2D小窝: 渲染2D小窝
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