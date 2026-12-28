(()=>{
 const 主=window.食谱搭配,反馈=window.养成反馈,今日=主.今日日期串
 const 卡=document.createElement('section')
 卡.className='伙伴台'
 卡.innerHTML=`<div class="伙伴景"><button aria-label="摸摸小橘" id="摸摸"><img alt="小橘" id="小橘"></button></div>
 <div class="伙伴话"><strong id="等级"></strong><h2 aria-live="polite" id="问候"></h2><progress id="经验条"></progress><small id="经验数"></small></div>
 <div class="伙伴任务"><b id="进度"></b><div><a href="食谱.html" id="记餐"></a><button id="喝水"></button><button id="运动"></button></div></div>`
 document.querySelector('main').prepend(卡)
 const 找=名=>卡.querySelector('#'+名)
 let 日期=今日(),定时
 function 刷新(话,动作){
  const 快=反馈.快照(),级=快.等级,日=快.每日?.日期===今日()?快.每日:{},餐=主.读记录().length,水=日.喝水||0,动=日.运动||0
  const 已做=Number(餐>0)+Number(水>=6)+Number(动>0)
  找('等级').textContent='小橘　·　Lv. '+级.等级+'　　连续 '+(快.存档?.连续天数||0)+' 天'
  找('问候').textContent=话||(已做===3?'今天的任务全部完成啦！':餐?'下一餐也要好好吃饭呀。':'今天想吃点什么？')
  找('经验条').max=级.升级需要||1;找('经验条').value=级.是否满级?1:级.级内经验
  找('经验数').textContent=级.是否满级?'已满级':级.级内经验+' / '+级.升级需要+' XP'
  找('进度').textContent='每日任务　'+已做+' / 3'
  找('记餐').textContent=餐?'✓ 已记 '+餐+' 道':'＋ 记餐'
  找('喝水').textContent='喝水 '+水+'/6';找('喝水').disabled=水>=6
  找('运动').textContent=动?'✓ 已运动':'运动打卡';找('运动').disabled=!!动
  找('小橘').src='数据/像素小窝/场景商店/宠物/猫_'+(动作||(已做===3?'开心':'坐'))+'.png'
  clearTimeout(定时);if(话)定时=setTimeout(()=>刷新(),3000)
 }
 找('摸摸').onclick=()=>刷新('喵呜，摸摸头就很开心！','开心')
 for(const 项 of ['喝水','运动'])找(项).onclick=()=>{
  const 结果=反馈.结算(项)
  反馈.刷新经验块();反馈.刷新任务区()
  刷新(结果.得分?项+'完成！＋'+结果.获得.经验+' XP · ＋'+结果.获得.金币+' 金币':'今天已经打过卡啦',项==='运动'?'玩':'开心')
 }
 addEventListener('餐单变化',事件=>刷新(事件.detail?'记好啦！一起享用吧。':'记录已更新','开心'))
 addEventListener('storage',()=>刷新())
 function 换日(){if(日期!==今日())location.reload()}
 document.addEventListener('visibilitychange',换日);setInterval(换日,60000)
 刷新()
})()
