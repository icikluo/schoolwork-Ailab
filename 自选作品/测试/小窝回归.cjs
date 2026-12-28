const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage({viewport:{width:1440,height:940}}),errors=[]
 page.setDefaultTimeout(8000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(/模型|\.glb/.test(decodeURI(r.url())))errors.push(r.url())})
 await page.addInitScript(()=>{
  const original=WebGL2RenderingContext.prototype.uniform2f
  WebGL2RenderingContext.prototype.uniform2f=function(location,x,z){window.pos=[x,z];return original.call(this,location,x,z)}
 })
 await page.goto(require('url').pathToFileURL(process.cwd()+'/养成.html').href)
 let stage=page.locator('#舞台'),shot=async name=>{await page.waitForTimeout(370);await stage.screenshot({path:'../../'+name+'.png'})}
 await page.waitForFunction(()=>window.pos)
 await shot('小窝')
 await page.click('#挥手按钮');await shot('挥手')
 let pos=()=>page.evaluate(()=>window.pos),start=await pos()
 await page.keyboard.down('d');await page.waitForTimeout(540);await page.keyboard.up('d')
 let moved=await pos();console.log(start,moved);assert(moved[0]>start[0]&&moved[1]<start[1])
 await page.click('#场景按钮');await shot('客厅')
 const r=await stage.boundingBox()
 await page.mouse.click(r.x+r.width*.35,r.y+r.height*.67)
 await page.waitForTimeout(850);console.log('tap',await pos());assert((await pos())[0]<.25)
 await page.click('#笑脸按钮');await shot('微笑')
 await page.click('#拉近按钮');await page.click('#复位按钮')
 await page.click('#切2D按钮');assert(!await stage.isVisible())
 await page.click('#切3D按钮');assert(await stage.isVisible())
 await page.click('#场景按钮')
 await page.setViewportSize({width:390,height:830});await shot('手机')
 assert.deepEqual(errors,[]);console.log('3D OK')
 }finally{await browser.close()}
})()
