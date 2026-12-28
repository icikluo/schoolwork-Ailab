(()=>{
'use strict'
const 查=选择=>document.querySelector(选择),主=window.食谱搭配,规则=window.伙伴规则,菜谱=window.食谱数据
const 取=键=>{try{return localStorage.getItem(键)}catch{return null}}
const 存=(键,值)=>localStorage.setItem(键,值)
const 读=键=>{try{return JSON.parse(取(键))||{}}catch{return {}}}
const 日期=偏=>{const 天=new Date();天.setDate(天.getDate()+偏);return 天.toLocaleDateString('sv-SE')}
const 今日=()=>日期(0),周=()=>Array.from({length:7},(_,序)=>日期(序-6))
const 运动史=()=>读('伙伴运动'),每日=()=>window.养成反馈?.快照().每日||{}
function 同步(){
 const 天=每日()
 if(天.日期===今日()&&天.运动)存('伙伴运动',JSON.stringify({...运动史(),[今日()]:天.运动}))
}

addEventListener('任务更新',()=>queueMicrotask(同步))
同步()
const 窗=document.createElement('dialog')
窗.className='配菜窗'
窗.setAttribute('aria-label','本地饮食助手')
document.body.append(窗)
const 快捷=document.createElement('div')
快捷.className='搭配栏'
document.querySelector('.伙伴台').after(快捷)
const 按=(名,值)=>'<button type="button" data-做="'+值+'">'+名+'</button>'
const 标签=['冰箱配菜','成长周报','拍照记餐 · 模拟','小橘助手 · 模拟']
const 历史=()=>({...主.读历史(),[今日()]:主.读记录()})
const 七日=()=>规则.汇总(周(),历史(),运动史())

快捷.innerHTML=按('拍照记餐 · 模拟','2')+按('冰箱配菜','0')+按('成长周报','1')+按('小橘助手 · 模拟','3')
function 详情(编号){
 const 菜=菜谱.find(菜=>菜.id===编号)
 查('#菜详情').innerHTML=`<img alt="菜品示例" src="${菜.图片}"><h3>${菜.名称}</h3><p>${菜.食材}</p><ol>${菜.步骤.map(步=>'<li>'+步+'</li>').join('')}</ol><select id="份量" aria-label="份量"><option value="1">一份</option><option value="0.5">半份</option></select> <select id="餐次" aria-label="餐次">${['早','午','晚','加餐'].map(项=>'<option '+(主.判定餐次()===项?'selected':'')+'>'+项+'</option>').join('')}</select><p id="营养"></p>${按('确认记入今天','记'+编号)}`
 const 算=()=>{const 量=+查('#份量').value;查('#营养').textContent='估算 '+Math.round(菜.卡路里*量)+' kcal · '+['蛋白质','碳水','脂肪'].map(项=>项+' '+(菜[项]*量).toFixed(1)+'g').join(' · ')}
 查('#份量').onchange=算;算()
}
function 推荐(){
 const 列=规则.推荐(菜谱,查('#食材').value,+查('#时长').value,取('伙伴偏好')||'均衡')
 查('#选择').innerHTML=列.slice(0,5).map(({菜,用时,命中})=>按(菜.名称+' · 约 '+用时+' 分钟'+(命中.length?' · 命中 '+命中.length+' 项':''),'选'+菜.id)).join('')||'没有匹配结果，试试增加时间或减少条件。'
 查('#菜详情').innerHTML=''
 if(列.length)详情(列[0].菜.id)
}
function 拍照(内容){
 内容.innerHTML=`<p>本地演示，不分析图片，也不上传或保存照片。请选择实际菜品后再记餐。</p>
 <div class="拍摄区"><img id="照片预览" alt="所选照片" hidden><label>拍照或选择照片<input id="照片" type="file" accept="image/jpeg,image/png,image/webp"></label><button class="次" id="示例">使用示例照片</button></div>
 <p id="识别反馈" role="status">等待选择照片</p><div id="校正" hidden><label>核对菜品　<select id="菜名" aria-label="核对菜品"></select></label></div><div id="菜详情"></div>`
 const 图=查('#照片预览'),选=查('#菜名'),提示=查('#识别反馈'),区=查('#校正'),结果=查('#菜详情')
 选.add(new Option('请选择实际菜品',''))
 菜谱.forEach(菜=>选.add(new Option(菜.名称,菜.id)))
 选.onchange=()=>{if(选.value){提示.textContent='已选菜品：'+选.selectedOptions[0].text+' · 请核对份量';详情(选.value)}else{结果.replaceChildren();提示.textContent='模拟候选：'+菜谱[0].名称+'（固定示例）'}}
 let 地址=''
 function 释放(){if(地址)URL.revokeObjectURL(地址);地址=''}
 窗.addEventListener('close',释放,{once:true})
 function 显示(文件){
  释放();图.hidden=true;区.hidden=true;结果.replaceChildren()
  if(文件&&(!['image/jpeg','image/png','image/webp'].includes(文件.type)||文件.size>12582912)){
   提示.textContent='请选用 12 MB 以内的 JPG、PNG 或 WebP 图片。';return
  }
  提示.textContent='正在读取本地预览…'
  图.onerror=()=>{释放();提示.textContent='无法打开这张照片，请重新选择。'}
  图.onload=()=>{
   释放();图.hidden=false;区.hidden=false
   提示.textContent='模拟候选：'+菜谱[0].名称+'（固定示例）'
   选.value=文件?'':菜谱[0].id
   选.onchange()
  }
  图.src=文件?(地址=URL.createObjectURL(文件)):菜谱[0].图片
 }
 查('#照片').onchange=事件=>{const 文件=事件.target.files[0];if(文件)显示(文件)}
 查('#示例').onclick=()=>{查('#照片').value='';显示(null)}
}
function 助手(内容){
 const 行=七日(),今天=行[6],偏好=取('伙伴偏好')||读('食谱搭配-今日目标').人群||'均衡'
 const 已吃=new Set(主.读记录().map(菜=>菜.id))
 内容.innerHTML=`<p>根据本机记录和食谱回答，不连接 AI 服务。</p>
 <div class="气泡" role="status" id="答复"></div>
 <div class="提问"><button>今天吃了什么</button><button>推荐下一餐</button><button>本周进度</button></div>
 <form id="对话"><input aria-label="向小橘提问" placeholder="例如：鸡蛋 牛奶" maxlength="80" required><button>发送</button></form><div id="菜详情"></div>`
 function 回复(问题){
  const 答=查('#答复');查('#菜详情').replaceChildren()
  if(/今天|热量|熱量|吃了/.test(问题)){
   答.textContent=今天.餐数?'今天记录了 '+主.读记录().map(菜=>菜.名称).join('、')+'，合计约 '+今天.卡路里+' kcal，蛋白质约 '+今天.蛋白质+' g。':'今天还没有记录。可以试试拍照记餐的示例。';return
  }
  if(/本周|本週|进度|進度|运动|運動/.test(问题)){
   答.textContent='最近七天有 '+行.filter(天=>天.餐数).length+' 天记录了饮食，'+行.filter(天=>天.运动).length+' 天打卡运动。未记录的日期不计入统计。';return
  }
  const 词=/推荐|推薦|下一餐/.test(问题)?'':问题.trim()
  const 列=规则.推荐(菜谱,词,999,偏好)
  const 项=列.find(项=>!已吃.has(项.菜.id))||列[0]
  if(!项){答.textContent='没找到匹配的菜。可以输入食材名，用空格分开，或点击上面的常用问题。';return}
  答.textContent='按「'+偏好+'」偏好'+(词?'和食材匹配度':'')+'排序，建议试试 '+项.菜.名称+'。请核对配料。'
  详情(项.菜.id)
 }
 内容.querySelectorAll('.提问 button').forEach(钮=>钮.onclick=()=>回复(钮.textContent))
 查('#对话').onsubmit=事件=>{事件.preventDefault();回复(事件.target.querySelector('input').value)}
 回复('今天')
}

function 打开(序){
 窗.innerHTML='<div class="伙伴排"><h2>'+标签[序]+'</h2>'+按('关闭','关')+'</div><div id="伙伴内容"></div>'
 const 内容=查('#伙伴内容')
 if(序===0){
 内容.innerHTML=`<p>本地模拟助手 · 按食材与偏好排序，时间为粗估，请核对完整配料。</p><input id="食材" aria-label="现有食材" placeholder="鸡蛋、番茄、米饭"><select id="时长" aria-label="时间"><option value="20">20 分钟内</option><option value="10">10 分钟内</option><option value="40">40 分钟内</option><option value="999">不限时</option></select>${按('找食谱','找')}<div id="选择"></div><div id="菜详情"></div>`
 查('#食材').oninput=推荐;查('#时长').onchange=推荐;推荐()

 const 偏好=document.createElement('select')
 偏好.setAttribute('aria-label','饮食偏好')
 for(const 项 of ['均衡','增肌','减脂','控糖'])偏好.add(new Option(项,项))
 偏好.value=取('伙伴偏好')||'均衡'
 查('#时长').after(偏好)
 偏好.onchange=()=>{存('伙伴偏好',偏好.value);推荐()}
 推荐()
 }else if(序===2){
  拍照(内容)
 }else if(序===3){
  助手(内容)
 }else{
 const 表=七日(),峰=Math.max(1,...表.map(行=>行.卡路里)),天数=表.filter(行=>行.餐数).length,训练=表.filter(行=>行.运动).length
 内容.innerHTML=`<p>${表[0].日} 至 ${今日()} · 饮食记录 ${天数}/7 天 · 运动 ${训练}/7 天</p>
 ${表.map(行=>'<div class="周条">'+行.日.slice(5)+'<meter min="0" max="'+峰+'" value="'+行.卡路里+'"></meter>'+(行.餐数?行.卡路里+' kcal':'未记录')+'</div>').join('')}
 <h3>七日营养合计</h3>${['蛋白质','碳水','脂肪'].map(项=>项+' '+表.reduce((和,行)=>和+行[项],0)+'g').join('　')}
 <p>伙伴累计经验 ${window.养成反馈.快照().存档?.经验||0} XP · ${天数===7?'七天记录达成！':'按自己的节奏记录即可。'}</p><p>下周记录目标 · ${Math.min(7,天数+1)} 天。空白日期不代表没有进食。运动统计从启用新版起计算。</p>${按('打印 / 保存 PDF','打印')}`

 }
 if(!窗.open)窗.showModal()
 窗.scrollTop=0
}
function 操作(事件){
 const 做=事件.target.closest('[data-做]')?.dataset.做
 if(!做)return
 try{
 if(/^\d$/.test(做))打开(+做)
 else if(做==='关')窗.close()
 else if(做==='找')推荐()
 else if(做.startsWith('选'))详情(做.slice(1))
 else if(做.startsWith('记')){主.添加记录(菜谱.find(菜=>菜.id===做.slice(1)),查('#餐次').value,+查('#份量').value);窗.close();查('#问候').textContent='已记入今天 · '+菜谱.find(菜=>菜.id===做.slice(1)).名称}
 else if(做==='打印')window.print()

 }catch(错){console.error(错);alert('操作未完成，请检查浏览器存储权限。')}
}
快捷.onclick=窗.onclick=操作
})()


