const {chromium}=require('playwright'),{pathToFileURL}=require('url'),断言=require('assert')
;(async()=>{
const 浏览器=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const 页=await 浏览器.newPage()
 页.setDefaultTimeout(3500)
 页.on('console',项=>{if(项.type()==='error')console.log(项.text().slice(0,140))});页.on('pageerror',错=>console.log(错.message))
 const 到=名=>页.goto(pathToFileURL(process.cwd()+'/'+名+'.html').href)
 for(const 宽 of [1366,375]){
 await 页.setViewportSize({width:宽,height:820})
 for(const 名 of ['index','食谱','计划','记录','训练','目标','养成']){
 if(宽>400&&名!=='index')continue
 await 到(名)
 console.log(名,await 页.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]))
 if(名==='index'){
 await 页.waitForSelector('#打开管理')
 await 页.screenshot({path:'../../预览'+宽+'.png'})
 await 页.evaluate(()=>window.食谱搭配.添加记录(window.食谱数据[0],'午',0.5))
 await 页.click('.搭配栏 [data-做="0"]')
  await 页.fill('#食材','雞胸肉')
  await 页.selectOption('#时长','999')
  await 页.selectOption('#份量','0.5')
  await 页.click('[data-做^="记"]')
  await 页.click('.搭配栏 [data-做="1"]')
  断言.equal(await 页.locator('.周条').count(),7)
  await 页.screenshot({path:'../../周报'+宽+'.png'})
  await 页.click('[data-做="关"]')
  await 页.click('#摸摸')
  await 页.click('#喝水')
  if(宽===1366)await 页.click('#运动')
  断言(await 页.isDisabled('#运动'))
  await 页.click('#打开管理')
 const 下载=页.waitForEvent('download');await 页.click('#导出餐单')
 const 路径=await (await 下载).path()
 页.once('dialog',弹=>弹.accept())
 await Promise.all([页.waitForEvent('load'),页.setInputFiles('#恢复餐单',路径)])
 }
 if(名==='记录')断言.equal(await 页.evaluate(()=>JSON.parse(localStorage.getItem('食谱搭配-今日记录'))[0].卡路里),160);if(名==='养成'){await 页.waitForSelector('#遮罩[data-隐="1"]',{state:'attached',timeout:25000})}
 }
 }
}finally{await 浏览器.close()}
})()



