(()=>{
 const 栏=document.querySelector('.本机栏'),状态=document.createElement('small'),安装=document.createElement('button')
 栏.append(状态,安装);安装.textContent='安装应用'
 let 邀请
 addEventListener('beforeinstallprompt',事件=>{事件.preventDefault();邀请=事件})
 安装.onclick=async()=>{
  if(邀请){await 邀请.prompt();邀请=null}
  else alert(location.protocol==='file:'?'请双击版本目录中的「启动预览.cmd」，再从浏览器菜单安装。':'请等待离线准备完成，然后使用 Edge 或 Chrome 菜单中的安装应用选项。已安装时可从开始菜单打开。')
 }
 if(location.protocol==='file:'){状态.textContent='文件版';return}
 if(!window.isSecureContext||!navigator.serviceWorker){状态.textContent='局域网预览';安装.hidden=true;return}
 状态.textContent='正在准备离线资源…'
 navigator.serviceWorker.register('离线.js').then(注册=>{
  const 工人=注册.installing
  工人?.addEventListener('statechange',()=>{if(工人.state==='redundant')状态.textContent='缓存失败，请检查空间并刷新'})
  return navigator.serviceWorker.ready
 }).then(()=>状态.textContent='离线已就绪').catch(()=>状态.textContent='离线缓存不可用')
})()
