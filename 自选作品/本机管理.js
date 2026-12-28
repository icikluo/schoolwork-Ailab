(()=>{
const 规则={ 验证(包,菜谱){
  if(包?.版本!==21||!Array.isArray(包.餐单)||包.餐单.length>10000)throw Error()
  return 包.餐单.map(([日期,编号,份量,餐次],序号)=>{
   const 菜=菜谱.find(项=>项.id===编号)
   if(!菜||![1,.5].includes(份量)||!['早','午','晚','加餐','早餐','午餐','晚餐'].includes(餐次)||!/^\d{4}-\d\d-\d\d$/.test(日期)||new Date(日期).toISOString().slice(0,10)!==日期)throw Error()
   const 条={记录id:'恢复-'+序号,id:编号,名称:菜.名称,人群:菜.人群,餐次,份量}
   for(const 项 of ['卡路里','蛋白质','脂肪','碳水','膳食纤维'])条[项]=Math.round(菜[项]*份量*10)/10
   条.卡路里=Math.round(条.卡路里)
   return [日期,条]
  })
 }
}

const 查=选择=>document.querySelector(选择),主=window.食谱搭配,菜谱=window.食谱数据
const 今日=主.今日日期串,历史=()=>({...主.读历史(),[今日()]:主.读记录()})
const 取=键=>localStorage.getItem(键),存=(键,值)=>localStorage.setItem(键,值)
const 栏=document.createElement('section')
栏.className='本机栏'
栏.innerHTML='<b>V3.1　·　本机存档</b><span id="存档说明"></span><button id="打开管理">管理与备份</button>'
查('main').prepend(栏)
const 提示=查('#存档说明')
提示.textContent=location.protocol==='file:'?'文件模式 · 建议定期备份':'本机模式 · 七页共享存档'
try{存('食谱搭配-检测','1');localStorage.removeItem('食谱搭配-检测')}catch{提示.textContent='浏览器禁止存储，记录可能丢失';return}
const 窗=document.createElement('dialog')
窗.className='存档窗'
窗.setAttribute('aria-label','本机存档管理')
窗.innerHTML=`<form method="dialog"><button>关闭</button></form><h2>本机存档</h2>
<p>餐单备份包含今天和历史饮食记录，不含目标、会员、金币及小窝。恢复前请先导出当前餐单。</p>
<button id="导出餐单">导出餐单 JSON</button><p><label>从备份恢复<input type="file" id="恢复餐单" accept=".json"></label></p>
<p>双击文件时部分浏览器可能分开保存各页数据。使用「启动预览」可统一地址，切换前请备份。</p>`
document.body.append(窗)
查('#打开管理').onclick=()=>窗.showModal()
查('#恢复餐单').onchange=恢复
addEventListener('pageshow',事件=>{if(事件.persisted)location.reload()})

async function 恢复(事件){
 const 文件=事件.target.files[0];if(!文件)return
 try{
 if(文件.size>3000000)throw Error()
 const 行=规则.验证(JSON.parse(await 文件.text()),菜谱),分组={}
 for(const [日,菜] of 行){if(日>今日())throw Error();(分组[日]??=[]).push(菜)}
 if(!confirm('用备份中的 '+行.length+' 道菜替换当前饮食记录？'))return
 const 今天=分组[今日()]||[];delete 分组[今日()]
 const 键组=['食谱搭配-今日记录','食谱搭配-历史记录','食谱搭配-记录日期'],旧=键组.map(取)
 try{[JSON.stringify(今天),JSON.stringify(分组),今日()].forEach((值,序)=>存(键组[序],值))}
 catch(错){旧.forEach((值,序)=>值===null?localStorage.removeItem(键组[序]):存(键组[序],值));throw 错}
 location.reload()
 }catch{alert('恢复失败，请检查备份格式、日期和浏览器空间。')}
}

查("#导出餐单").onclick=()=>{
 const 餐单=Object.entries(历史()).flatMap(([日,列])=>列.map(菜=>[日,菜.id,菜.份量||1,菜.餐次]))
 const 链=document.createElement('a');链.href=URL.createObjectURL(new Blob([JSON.stringify({版本:21,餐单})],{type:'application/json'}));链.download='餐单-'+今日()+'.json';链.click();setTimeout(()=>URL.revokeObjectURL(链.href),5000)
 }

})()