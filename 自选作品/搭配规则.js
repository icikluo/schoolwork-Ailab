window.伙伴规则={
 推荐(菜谱,输入,分钟,偏好){
  const 词=[...new Set(输入.trim().replaceAll('雞','鸡').replaceAll('飯','饭').replaceAll('麵','面').replaceAll('蘿蔔','萝卜').replaceAll('蝦','虾').replaceAll('魚','鱼').replaceAll('馬鈴薯','土豆').replaceAll('番茄','西红柿').split(/[、，,\s]+/).filter(Boolean))]
  return 菜谱.map(菜=>{
   const 命中=词.filter(词条=>(菜.食材+菜.名称).replaceAll("番茄","西红柿").includes(词条))
   const 用时=菜.步骤.length*3+菜.步骤.reduce((和,步)=>和+Math.max(0,...Array.from(步.matchAll(/(\d+)\s*分钟/g),项=>+项[1])),0)
   return {菜,命中,用时,分:命中.length*10+Number(菜.人群.includes(偏好))*3}
  }).filter(项=>(!词.length||项.命中.length)&&项.用时<=分钟).sort((甲,乙)=>乙.分-甲.分||甲.用时-乙.用时)
 },
 汇总(日期,历史,运动){
  return 日期.map(日=>{
   const 餐=历史[日]||[]
   const 行={日,餐数:餐.length,运动:运动[日]||0}
   for(const 项 of ['卡路里','蛋白质','脂肪','碳水'])行[项]=Math.round(餐.reduce((和,菜)=>和+Number(菜[项]||0),0))
   return 行
  })
 },
}
