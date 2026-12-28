const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
(async () => {
 const browser = await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']});
 try {
  const page = await browser.newPage({viewport:{width:1440,height:940}});
  const errors=[]; page.on('pageerror', e=>errors.push(e.message));
  page.setDefaultTimeout(12000);
  // Synthetic fixtures only; never touch the user's saved data.
  await page.addInitScript(() => {
   localStorage.setItem('食谱搭配-会员状态',JSON.stringify({会员:true,到期:'2099-01-01',方案:'月付'}));
  });
  const open = file=>page.goto(pathToFileURL(path.join(root,file+'.html')).href);
  await open('计划');
  await page.locator('#周期30按钮').click();
  await page.locator('#生成计划按钮').click();
  await page.locator('#快捷年龄').fill('25');
  await page.locator('#快捷身高').fill('170');
  await page.locator('#快捷体重').fill('65');
  await page.locator('#快捷计划目标表 button[type=submit]').click();
  await page.waitForFunction(()=>document.querySelectorAll('.计划日').length===30);
  assert.equal(await page.locator('.计划日').count(),30);
  await page.locator('[data-周="5"]').click();
  assert.equal(await page.locator('.计划日').count(),2);
  await page.reload();
  await page.locator('[data-周="全部"]').click();
  assert.equal(await page.locator('.计划日').count(),30);
  console.log('PASS 30-day plan: no-goal dialog, persistence and fifth week');
  await open('养成');
  await page.locator('[data-领养="兔"]').first().click();
  await page.locator('[data-动="喂食"]').first().click();
  assert.match(await page.locator('.宠物气泡文').first().innerText(),/咔嚓/);
  for(let i=0;i<8;i++){
   await page.locator('[data-说话="1"]').first().click();
   assert.doesNotMatch(await page.locator('.宠物气泡文').first().innerText(),/喵呜|喵～|汪汪/);
  }
  console.log('PASS rabbit feeding and chat');
  await page.evaluate(()=>{
   const key='食谱搭配-养成存档', save=JSON.parse(localStorage.getItem(key));
   save.金币=999; save.宠物.名字='"><b id="fixture-injected">测试</b>';
   localStorage.setItem(key,JSON.stringify(save));
  });
  await page.reload();
  assert.equal(await page.locator('#fixture-injected').count(),0);
  assert.equal(await page.locator('.宠物名').first().inputValue(),'"><b id="fixture-injected">测试</b>');
  console.log('PASS imported pet name remains plain text');
  await page.locator('#切2D按钮').click();
  const cards=page.locator('[data-场景卡]');
  assert.equal(await cards.count(),4);
  for (let i=0;i<4;i++) {
   const button=cards.nth(i).locator('button');
   if(await button.isEnabled()) await button.click();
   const room=page.locator('#像素房间外框');
   await room.waitFor();
   assert.equal(await room.evaluate(e=>getComputedStyle(e).isolation),'isolate');
   const overlap=await page.evaluate(()=>{
    const sprite=document.querySelector('#像素角色'), header=document.querySelector('.页面顶栏');
    const r=sprite.getBoundingClientRect(), h=header.getBoundingClientRect();
    const y=(h.top+h.bottom)/2;
    window.scrollBy({top:r.top+r.height/2-y,behavior:"instant"});
    const s=sprite.getBoundingClientRect(), h2=header.getBoundingClientRect();
    const x=s.left+s.width/2, cy=s.top+s.height/2;
    return {intersects:cy>=h2.top&&cy<=h2.bottom, header:!!document.elementFromPoint(x,cy)?.closest('.页面顶栏')};
   });
   assert(overlap.intersects,'sprite must overlap header in regression setup');
   assert(overlap.header,'sticky header must remain above sprite');
   await page.locator('#像素角色').evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
   await page.locator('#像素角色').click();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS four scenes: sticky header, character click; no page errors');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

