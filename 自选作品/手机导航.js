(()=>{
 const 栏=document.querySelector('.侧栏')
 if(!栏||!栏.querySelector('.侧栏品牌'))return
 const 按钮=document.createElement('button')
 按钮.className='账户折叠'
 按钮.textContent='金币与会员 ＋'
 按钮.setAttribute('aria-expanded','false')
 按钮.onclick=()=>{
  const 开=栏.classList.toggle('账户展开')
  按钮.textContent=开?'收起 －':'金币与会员 ＋'
  按钮.setAttribute('aria-expanded',String(开))
 }
 栏.querySelector('.侧栏品牌').append(按钮)
 const 选中=栏.querySelector('.导航项.选中')
 if(选中&&matchMedia('(max-width:900px)').matches)
  选中.parentElement.scrollLeft=Math.max(0,选中.offsetLeft-70)
})()
