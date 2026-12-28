importScripts('./资源.js')
const 名='食谱本机-v31-2'
self.addEventListener('install',事件=>事件.waitUntil((async()=>{
 const 库=await caches.open(名)
 for(let 序=0;序<资源.length;序+=6)await 库.addAll(资源.slice(序,序+6).map(路=>encodeURI(路)))
 await self.skipWaiting()
})()))
self.addEventListener('activate',事件=>事件.waitUntil(self.clients.claim()))
self.addEventListener('fetch',事件=>{
 const 请求=事件.request,址=new URL(请求.url)
 if(请求.method!=='GET'||址.origin!==location.origin)return
 事件.respondWith((async()=>{
  const 库=await caches.open(名),键=址.pathname==='/'?'./index.html':请求
  const 命中=await 库.match(键,{ignoreSearch:true})
  if(命中&&址.pathname.startsWith('/%E6%95%B0%E6%8D%AE/'))return 命中
  try{const 结果=await fetch(请求);if(命中&&结果.ok)await 库.put(键,结果.clone());return 结果}
  catch{ return 命中||Response.error() }
 })())
})
