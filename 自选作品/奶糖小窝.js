// 奶糖小窝 · 坐标以地毯中心为原点，Y 轴向上。静态家具只建一次。
window.启动小窝=function({染色}){
 const canvas=document.getElementById('画布'),gl=canvas.getContext('webgl2',{antialias:true,alpha:true})
 if(!gl)return 小窝失败('NO_WEBGL2')
 const program=gl.createProgram()
 function shader(type,code){
  const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\n'+code);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  gl.attachShader(program,s)
 }
 shader(gl.VERTEX_SHADER,`
 layout(location=0) in vec3 point;
 layout(location=1) in vec3 color;
 uniform vec4 view; uniform vec4 lens;
 out vec3 tint;out vec3 world;
 void main(){
  float d=dot(point.xz,view.yx);
  float y=point.y-lens.z;
  gl_Position=vec4(dot(point.xz,vec2(view.x,-view.y))*lens.x,(y*view.z-d*view.w)*lens.y+lens.w,-(d*view.z+y*view.w)/16.,1.);
  tint=color;world=point;
 }`)
 shader(gl.FRAGMENT_SHADER,`
 precision highp float;in vec3 tint;in vec3 world;out vec4 pixel;
 uniform vec2 feet; uniform float bedroom;
 float shade(vec2 center,vec2 radii){
  vec2 q=(world.xz-center)/radii;
  return 1.-smoothstep(.55,1.15,dot(q,q));
 }
 void main(){
  vec3 c=tint;
  if(world.y<.11){
   float shadow=shade(feet,vec2(.78,.65))*.24;
   shadow+=shade(vec2(-2.49,.64),vec2(1.21,2.21))*.18;
   shadow+=shade(vec2(-1.,2.74),vec2(.98,.77))*.18;
   shadow+=shade(vec2(-1.1,-2.77),vec2(2.4,1.))*.23;
   shadow+=shade(vec2(1.93,-2.54),vec2(1.72,1.14))*.16;
   shadow+=shade(vec2(2.88,2.68),vec2(.71,.65))*.16*(1.-bedroom);
   c*=1.-vec3(.61,.91,1.)*shadow;
  }
  float corner=min(world.x,world.z)+3.5;
  c*=1.-vec3(.05,.09,.12)*exp(-max(0.,corner+abs(world.y))*1.9);
  pixel=vec4(c,1.);}`)
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program);gl.enable(gl.DEPTH_TEST)
 const feet=gl.getUniformLocation(program,'feet'),roomId=gl.getUniformLocation(program,'bedroom')
 const view=gl.getUniformLocation(program,'view'),lens=gl.getUniformLocation(program,'lens')
 const {cos:C,sin:S,PI:P,max,min,abs}=Math,clamp=(x,a,b)=>min(b,max(a,x))
 let vertices=[],origin=[0,0,0,0]
 function group(x,y,z,a,draw){
  const old=origin,[u,v,w,t]=old
  origin=[u+C(t)*x+S(t)*z,v+y,w-S(t)*x+C(t)*z,t+a];draw();origin=old
 }
 const colors={}
 function rgb(c){return colors[c]??=c.replace('#','').match(/../g).map(v=>parseInt(v,16)/255)}
 // 圆角立方体与椭球共享六面网格，按圆角曲面法线计算暖光。
 function shape(x,y,z,w,h,d,c,r,roll=0,n=4){
  const [ox,oy,oz,a]=origin,ca=C(a),sa=S(a),cr=C(roll),sr=S(roll),sizes=[w/2,h/2,d/2],col=rgb(c)
  const X=ox+ca*x+sa*z,Y=oy+y,Z=oz-sa*x+ca*z
  const round=r===-1
  if(!round){r=min(r,...sizes);n=r?3:1}
  for(let k=0;k<3;k++)for(const sign of [-1,1]){
   let grid=[]
   for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    let p=[0,0,0];p[k]=sign;p[(k+1)%3]=2*i/n-1;p[(k+2)%3]=2*j/n-1
    const len=Math.hypot(...p)
    let normal=round?p.map((v,m)=>v/sizes[m]):p.map((q,m)=>m===k?q:Math.max(0,Math.abs(q)*1.5-.5)*Math.sign(q))
    const L=Math.hypot(...normal)
    let [u,v,b]=p.map((q,m)=>round?q*sizes[m]/len:Math.sign(q)*(sizes[m]-r)+r*q/len)
    let [nx,ny,nz]=normal.map(q=>q/L)
    const rx=u*cr-v*sr,ry=u*sr+v*cr,dx=nx*cr-ny*sr,dy=nx*sr+ny*cr
    const light=.88+.13*dy+.075*(dx*ca+nz*sa)+.05*(nz*ca-dx*sa)+.035*ry/sizes[1]
    grid.push([X+ca*rx+sa*b,Y+ry,Z-sa*rx+ca*b,...col.map((f,m)=>f*light+.025*(1-dy)*(m===0?1:.6))])
    if(i&&j){let l=grid.length-1,A=grid[l-n-2],B=grid[l-n-1],D=grid[l-1],E=grid[l];vertices.push(...A,...B,...E,...A,...E,...D)}
   }
  }
 }
 const box=(x,y,z,w,h,d,c,r=.035,a=0)=>shape(x,y,z,w,h,d,c,r,a)
 const ball=(x,y,z,w,h,d,c,a=0,n=4)=>shape(x,y,z,w,h,d,c,-1,a,n)
 function line(x,y,X,Y,z,r,c){box((x+X)/2,(y+Y)/2,z,Math.hypot(X-x,Y-y)+r,r,r,c,r/2,Math.atan2(Y-y,X-x))}
 const wood='ab6540',oak='d99256',dark='643c32',milk='fff1d1',sage='93b66a',rose='f37561',gold='ffbd50'
 function plant(x,y,z,s){
  box(x,y+s*.23,z,s*.62,s*.46,s*.62,'e28456',s*.1)
  box(x,y+s*.45,z,s*.73,s*.12,s*.73,milk)
  for(let i=0;i<7;i++)group(x,y+s*.5,z,i*2.4,()=>ball(.22*s,.22*s,0,.33*s,.72*s,.26*s,[sage,'548e57','bfce67'][i%3],-.75))
 }
 function books(x,y,z){
  for(let i=0;i<5;i++){let h=.31+i%3*.07;box(x+i*.115,y+h/2,z,.105,h,.26,[rose,sage,gold,'69a9ae',milk][i]);box(x+i*.115,y+.09,z+.13,.09,.026,.012,milk,0)}
 }
 // 软木底座、错缝木地板和同心编织纹
 box(0,-.215,0,7.2,.34,7.2,wood,.13)
 for(let i=0;i<16;i++)for(let j=0;j<3;j++){
  let ends=[-3.5,-1.8+i%3*.63,.55+i%3*.63,3.5]
  box((ends[j]+ends[j+1])/2,-.05,(i-7.5)*.4375,ends[j+1]-ends[j]-.008,.1,.432,['e6ab72','edb77c','dfa16d','efba87'][(i+j*3)%4],.014)
 }
 for(let i=0;i<15;i++){
  let w=3.94-i*.247
  ball(.15,.009+i*.005,.24,w,.035,w,['c08350','fff0c7','e8ab78','ffdfaa','f9c88c'][i%5],0,12)
 }
 for(let i=0;i<72;i++)group(.15,.032,.24,i*P/36,()=>box(0,0,1.925,.065,.024,.18,milk,.01))
 // 两面墙分别在局部坐标中绘制
 for(let side=0;side<2;side++)group(0,0,0,side*P/2,()=>{
  box(0,1.91,-3.55,7.24,3.94,.17,'ffdcb7',.06)
  for(let i=-11;i<=11;i++)box(i*.303,1.92,-3.46,.13,3.8,.012,'ffdfbe',0)
  for(const y of [.14,3.86])box(0,y,-3.46,7.25,.18,.23,oak)
  box(side?-3.48:3.48,1.94,-3.46,.19,3.9,.21,wood)
  const X=side?-.4:.46
  group(X,2.05,-3.41,0,()=>{
   box(0,0,0,1.72,1.98,.12,wood)
   box(0,0,.08,1.54,1.8,.07,'a9e0ef')
   ball(.32,.49,.126,.39,.39,.025,'fff3a4')
   for(let i=0;i<6;i++)ball(-.61+.241*i,-.77,.13,.34,.45+.28*S(i*2),.03,i%2?sage:'82baa0')
   box(0,0,.16,.07,1.8,.08,milk);box(0,0,.16,1.55,.075,.08,milk)
   box(0,-1,.12,2.07,.14,.37,oak)
   box(0,1,.25,2.24,.075,.075,wood)
   for(let s of [-1,1]){
    for(let i=0;i<4;i++){
     let x=s*(.62+i*.095)
     ball(x,.38,.26,.23,1.45,.22,i%2?'ffe7bd':'fff6de',s*.18)
     ball(x,-.61,.26,.22,.79,.22,i%2?'ffe7bd':'fff6de',-s*.24)
    }
    box(s*.77,-.27,.29,.43,.13,.25,gold)
   }
  })
  const B=side?2.13:-2.15
  if(!side){
  box(B,2.27,-3.23,1.85,.115,.48,wood)
  plant(B+.48,2.33,-3.2,.52);books(B-.68,2.33,-3.18)
  for(let i=0;i<3;i++){
   let x=B+.59*(i-1),y=1.78+.16*(i%2)
   box(x,y,-3.38,.46,.52,.09,wood);box(x,y,-3.32,.38,.44,.04,milk)
   ball(x,y,-3.29,.26,.26,.04,[sage,gold,rose][i])
   ball(x+.05,y+.13,-3.27,.13,.078,.04,'578344',.54)
  }
  }
  for(let i=0;i<24;i++){
   let x=-3.45+i*.2875,f=t=>3.76-.39*S(t*P/12)**2
   line(x,f(i),x+.2875,f(i+1),-3.13,.027,dark)
   if(i%2===1){
    box(x,f(i)-.055,-3.13,.071,.13,.07,wood)
    ball(x,f(i)-.15,-3.13,.147,.175,.147,'ffbe50')
    ball(x,f(i)-.15,-3.09,.125,.145,.125,'fffbd5')
   }else if(i%6!==0)box(x,f(i)-.115,-3.15,.19,.19,.06,[sage,rose,gold][i/2%3],.02,P/4)
  }
 })

 // 卧室与客厅共用房间外壳和地毯。
 for(let j=0;j<3;j++){
  let u=1.36+j*.47,v=2.52-.33*(j%2)
  box(u,v,-3.37,.398,.46,.093,wood)
  box(u,v,-3.31,.334,.39,.04,milk)
  ball(u,v,-3.264,.184,.22,.067,[sage,gold,rose][j])
 }
 let shell=vertices.slice()
 group(-2.53,0,.93,P/2,()=>{
  box(0,.37,0,3.2,.38,1.64,wood,.11)
  for(let s of [-1,1]){
   let h=s===1?.96:1.45
   box(s*1.57,h/2,0,.125,h,1.72,oak,.06)
   for(let j of [-1,1]){
    box(s*1.57,h/2,j*.8,.14,h+.16,.14,wood)
    ball(s*1.57,h+.1,j*.8,.18,.18,.18,oak)
   }
  }
  box(0,.634,0,3,.35,1.55,milk,.155)
  box(-1.05,.88,0,.75,.28,1.16,'fff9e3',.139)
  box(.46,.767,0,1.99,.32,1.66,'ffc585',.144)
  for(let j=0;j<6;j++)box(-.39+j*.334,.775,0,.057,.327,1.667,'ffe3b4',.025)
  box(-.47,.846,0,.44,.25,1.686,'fff1cf',.119)
 })
 group(-2.84,0,-2.05,P/2,()=>{
  box(0,1.18,0,1.84,2.36,.96,wood,.07)
  for(let s of [-1,1]){
   box(.428*s,1.44,.5,.824,1.67,.09,oak)
   box(.428*s,1.44,.55,.675,1.51,.04,'ce834a')
   ball(.108*s,1.34,.614,.09,.163,.119,gold)
   box(.654*s,.11,.37,.142,.22,.15,dark)
  }
  box(0,.34,.51,1.71,.39,.08,oak)
  for(let s of [-1,1])ball(s*.51,.34,.58,.093,.093,.074,dark)
  box(0,2.41,0,1.97,.156,1.05,oak);plant(-.41,2.48,0,.53)
 })
 group(-1.46,0,-2.9,0,()=>{
  box(0,1.26,0,1.44,2.52,.74,wood)
  for(let i=0;i<4;i++){
   let y=.44+i*.504
   box(0,y+.24,.365,1.246,.48,.046,dark)
   box(0,y,.4,1.39,.064,.15,oak)
   books(i%2?-.57:.036,y+.035,.44)
   if(i%2)books(.036,y+.035,.44)
   else plant(-.29,y+.032,.4,.33)
  }
  box(0,.23,.411,1.24,.33,.08,oak);ball(0,.23,.48,.12,.12,.09,gold)
  box(0,2.53,0,1.56,.13,.86,oak);plant(.19,2.6,0,.49)
 })
 group(1.54,0,-2.75,0,()=>{
  for(let i of [-1,1])for(let j of [-1,1])box(i*.94,.51,j*.41,.117,1.02,.117,wood)
  box(0,.99,0,2.24,.153,1.11,oak)
  box(0,.804,.408,1.85,.245,.169,wood)
  for(let i of [-1,1])ball(i*.412,.805,.52,.082,.082,.082,gold)
  books(-.88,1.066,-.19)
  box(.68,1.38,0,.066,.64,.066,wood)
  ball(.68,1.12,0,.35,.105,.35,gold);ball(.68,1.65,0,.53,.47,.53,'ffdc85')
  ball(.68,1.54,0,.57,.197,.57,milk)
  box(0,1.078,.15,.59,.036,.4,milk)
  box(0,.53,.91,.78,.136,.73,oak)
  for(let i of [-1,1])for(let j of [-1,1])box(i*.3,.27,.91+j*.28,.095,.54,.095,wood)
  for(let i=-2;i<=2;i++)box(i*.154,.89,1.226,.074,.72,.08,wood)
  box(0,1.22,1.23,.8,.134,.116,oak)
 })
 plant(2.96,0,-2.53,.88)
 ball(2.86,2.84,-3.32,.72,.72,.12,wood);ball(2.86,2.84,-3.23,.64,.64,.087,milk)
 line(2.86,2.84,2.86,3.07,-3.166,.034,dark);line(2.86,2.84,3,2.73,-3.166,.034,dark)
 group(-1.01,0,2.82,0,()=>{
  box(0,.028,0,1.18,.056,1.14,'f6cc91')
  for(let i=-4;i<=4;i++)box(i*.122,.052,0,.044,.019,1.09,milk)
  box(-.025,.37,.091,.73,.724,.683,wood)
  box(-.025,.755,.091,.837,.095,.771,oak)
  box(0,1.02,0,.058,.46,.058,dark)
  ball(0,1.24,0,.504,.499,.504,'ffe397')
 })
 const bedroom=gl.createBuffer(),bedCount=upload(bedroom,gl.STATIC_DRAW)
 vertices=shell;shell=null

 // 沙发和缝线抱枕
 group(-2.55,0,.54,P/2,()=>{
  ball(0,.019,0,3.94,.025,1.78,'b47952')
  for(let x of [-1.44,1.44])for(let z of [-.46,.46])box(x,.18,z,.16,.36,.16,wood)
  box(0,.41,0,3.56,.4,1.35,'d99259',.14)
  box(0,.98,-.48,3.5,1.39,.45,'ffcc83',.2)
  for(let s of [-1,1]){
   box(s*1.59,.82,.075,.39,.88,1.32,'ffe0a2',.17)
   box(s*.7,.68,.13,1.38,.29,1.06,'ffebc3',.13)
   box(s*.7,1.21,-.33,1.38,.88,.43,'ffdd9a',.2)
  }
  for(let i=-1;i<=1;i++){
   box(i*.87,1.12,.06,.72,.72,.34,[rose,gold,sage][i+1],.15,-.21*i+.09)
   for(let j=-1;j<=1;j++)ball(i*.87+j*.16,1.12,.234,.068,.07,.04,milk)
  }
 })
 // 斜角砖炉
 group(-2.48,0,-2.48,P/4,()=>{
  box(0,.76,0,1.65,1.49,.67,'994433')
  for(let j=0;j<6;j++)for(let i=0;i<5;i++)box((i-2)*.34,j*.234+.15,.34,.327,.213,.12,(i+j)%3?'ca5940':'e77c51')
  box(0,.55,.43,1.02,1.06,.12,'582e30',.059)
  box(0,.07,.38,1.97,.14,.91,wood)
  for(let i=-1;i<=1;i++){
   ball(i*.22,.42,.55,.37,i?.48:.82,.17,'ff8734',-i*.23)
   ball(i*.22,.35,.64,.24,i?.29:.52,.12,'ffe66a')
  }
  box(0,.2,.69,.94,.14,.13,dark)
  box(0,1.5,.05,2.04,.2,.98,wood);box(0,1.62,.05,2.11,.085,1,oak)
  plant(-.64,1.66,.07,.47)
  box(0,1.98,.04,.58,.65,.11,dark);box(0,1.98,.11,.51,.58,.07,milk)
  for(let s of [-1,1])ball(s*.071,2,.16,.19,.3,.04,rose,-s*.61)
  box(.66,1.84,.12,.18,.38,.18,milk);ball(.66,2.11,.12,.11,.2,.11,gold)
 })
 group(-.65,0,-2.8,0,()=>{
  box(0,.53,0,1.35,.95,.73,wood)
  for(let j=0;j<2;j++){
   box(0,.29+j*.46,.38,1.18,.4,.03,dark)
   books(-.52,.11+j*.46,.44);books(.06,.11+j*.46,.44)
  }
  box(0,1.03,0,1.46,.12,.9,oak)
  box(0,1.36,0,.86,.55,.42,'b96236',.104)
  box(0,1.36,.21,.74,.43,.05,gold)
  ball(-.14,1.36,.24,.34,.34,.08,dark)
  for(let y of [1.26,1.46])ball(.21,y,.25,.116,.116,.09,milk)
  line(.26,1.59,-.1,2.02,0,.024,dark)
 })
 group(2.52,0,-2.68,0,()=>{
  box(0,.12,0,1.29,.19,1.12,oak)
  for(let s of [-1,1]){
   box(s*.39,.65,0,.15,1.21,.15,'edb777')
   box(s*.39,1+s*.24,0,.6,.12,.72,wood)
  }
  box(0,.91,-.28,.18,1.74,.18,oak)
  ball(0,1.74,-.15,1.26,.31,1.06,wood)
  ball(0,1.83,-.15,1.18,.24,1,milk)
  line(-.32,1.7,-.32,1.31,.21,.022,wood);ball(-.32,1.25,.21,.2,.2,.2,rose)
  ball(0,2.72,-.59,.82,.82,.13,wood);ball(0,2.72,-.51,.71,.71,.07,milk)
  line(0,2.72,0,2.98,-.45,.038,dark);line(0,2.72,.17,2.61,-.45,.038,dark)
 })
 group(1.08,0,-2.55,0,()=>{
  ball(0,.29,0,1.02,.6,.89,oak)
  for(let i=0;i<5;i++)ball(.29*C(i*1.26),.53,.22*S(i*1.26),.4,.4,.4,[rose,gold,'6db6cd',sage,'b58abc'][i])
  ball(0,.73,0,.44,.43,.44,'55aca4')
 })
 group(-2.64,0,2.73,0,()=>{
  box(0,.41,0,.86,.78,.78,wood);box(0,.83,0,1,.12,.92,oak)
  box(0,1.24,0,.085,.7,.085,dark);ball(0,.93,0,.42,.11,.42,gold)
  ball(0,1.57,0,.74,.74,.74,'ffdf8c');ball(0,1.44,0,.83,.37,.83,'fff2bd')
 })
 group(-1.02,0,2.68,0,()=>{
  box(0,.022,0,1.61,.042,1.37,milk)
  for(let i=0;i<3;i++)box(.45*C(i*2.094),.29,.45*S(i*2.094),.12,.57,.12,wood)
  ball(0,.57,0,1.53,.18,1.35,wood,0,9)
  ball(0,.63,0,1.51,.12,1.33,oak,0,9)
  box(.26,.84,0,.27,.33,.27,milk,.08);ball(.26,1.006,0,.205,.02,.2,dark)
  ball(.43,.86,0,.16,.17,.065,milk);plant(-.27,.68,-.08,.43)
 })
 plant(2.87,.01,2.7,1.12)
 function upload(buffer,usage){
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),usage)
  let count=vertices.length/6;vertices=[];return count
 }
 const room=gl.createBuffer(),actor=gl.createBuffer(),count=upload(room,gl.STATIC_DRAW)
 function draw(buffer,n){
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,12*i)}
  gl.drawArrays(gl.TRIANGLES,0,n)
 }
 // 奶糖小熊连帽衫，足部交替抬起，手臂绕肩和肘旋转
 let bed=true;document.getElementById("场景按钮").onclick=e=>{bed=!bed;e.currentTarget.textContent=bed?"去客厅":"回卧室";x=.6;z=.32;goal=null;smile=now()}
 let x=.6,z=.32,angle=P/4,pitch=.46,zoom=1,heading=angle,phase=0,wave=-5,smile=-5
 function doll(t,walking){
  const waving=t-wave<2.4,happy=waving||t-smile<3,step=walking?S(phase):0
  const shirt=染色.上衣||(bed?'fff7dc':'ffac46'),pants=染色.裤子||(bed?'809852':'559e98'),shoe=染色.鞋||'fff8df',skin='ffdab6',hair=bed?'98c289':'683d30'
  
  group(x,.1+abs(step)*.055,z,heading,()=>{
   for(let s of [-1,1]){
    const lift=max(0,s*step)*.126
    box(s*.195,.365+lift/2,s*step*.11,.312,.42,.32,pants,.095)
    box(s*.195,.146+lift,s*step*.24+.05,.35,.261,.49,shoe,.117)
    box(s*.195,.061+lift,s*step*.24+.05,.355,.088,.49,'d78b54')
   }
   box(0,.79,0,.83,.75,.58,shirt,.205)
   if(bed){box(0,.61,0,.934,.458,.692,pants,.136);for(let s of [-1,1])box(.26*s,.895,.269,.106,.437,.116,pants)}else box(0,.64,.286,.5,.221,.068,'fff0bb',.033)
   for(let s of [-1,1]){
    line(.07*s,1.088,.21*s,.94,.356,.092,bed?'36886e':'ee6651')
    const hi=s===1&&waving,turn=hi?1.79+.13*C(9*t):.29+.05*S(3*t)
    const ex=s*(.365+.315*S(turn)),ey=.94-.315*C(turn),ez=-step*s*.19
    const tilt=hi?2.62+.56*S((t-wave)*10):.27
    const hx=ex+s*.315*S(tilt),hy=ey-.315*C(tilt)
    line(.36*s,.94,ex,ey,ez*.5,.257,shirt)
    line(ex,ey,hx,hy,ez,.227,shirt);ball(hx,hy,ez+.025,.24,.257,.24,skin)
   }
   group(0,1.654+.022*S(t*3),0,.055*S(2*t),()=>{
    if(bed){
     ball(0,0,-.038,1.53,1.452,1.307,hair,0,9)
     for(let s of [-1,1])ball(.582*s,-.19,.357,.346,.823,.579,hair,s*.127)
     ball(.057,.76,0,.157,.308,.174,hair,-.65);ball(.203,.85,0,.287,.122,.151,sage,-.17)
    }else{
    ball(0,0,-.05,1.51,1.43,1.29,shirt,0,8)
    for(let s of [-1,1]){
     ball(s*.52,.52,-.04,.42,.43,.34,shirt)
     ball(s*.52,.52,.058,.257,.268,.217,'e78748')
    }
    }
    ball(0,-.049,.22,1.37,1.29,1.04,hair,0,8)
    ball(0,-.132,.346,1.254,1.08,.96,skin,0,9)
    for(let i=-2;i<=2;i++)ball(i*.226,.291-.03*i*i,.636-i*i*.034,.384,.34,.22,hair,i*.21+.33)
    for(let s of [-1,1]){
     ball(s*.375,-.245,.707,.186,.092,.058,'ff9281')
     const X=s*.238
     if(happy)for(let i=-2;i<3;i++)ball(X+i*.033,-.112-i*i*.009,.801,.051,.057,.046,'45282a')
     else{
      ball(X,-.135,.793,.117,t%4<.12?.025:.172,.077,'42292a')
      if(t%4>=.12)ball(X+.016,-.101,.828,.039,.043,.018,'ffffff')
     }
    }
    if(happy){ball(0,-.268,.813,.193,.174,.042,'7a3636');ball(0,-.308,.833,.123,.075,.017,rose)}
    else for(let i=-2;i<3;i++)ball(i*.027,-.269+i*i*.007,.815,.038,.033,.033,dark)
   })
  })
 }

 const keys=new Set(),pointers=new Map(),now=()=>performance.now()/1000
 let goal=null,last=0,scale=1,drag=false
 function fit(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return false
  const d=min(devicePixelRatio,1.8)
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
  scale=min(w/10.7,h/8.74)*zoom
  return true
 }
 const blocked=(a,b)=>abs(a)>3.07||abs(b)>3.07||a< -1.43||b< -1.79||(bed&&a>.79&&a<2.32&&b< -1.05)||a<.1&&b>1.72||a>2.1&&b>1.89
 function frame(ms){
  requestAnimationFrame(frame)
  if(document.hidden||ms-last<30||!fit())return
  const dt=min(.06,(ms-last)/1000),t=ms/1000;last=ms
  let A=C(angle),B=S(angle),H=C(pitch),V=S(pitch)
  const held=(a,b)=>Number(keys.has(a)||keys.has(b))
  let u=held('ArrowRight','KeyD')-held('ArrowLeft','KeyA'),v=held('ArrowDown','KeyS')-held('ArrowUp','KeyW')
  let dx=A*u+B*v,dz=-B*u+A*v
  if(goal){dx=goal[0]-x;dz=goal[1]-z}
  const distance=Math.hypot(dx,dz),f=min(1,dt*2.4/(distance||1)),X=x+dx*f,Z=z+dz*f
  let moving=false
  if(distance>.025){
   if(!blocked(X,z)&&abs(dx)>.001){x=X;moving=true}
   if(!blocked(x,Z)&&abs(dz)>.001){z=Z;moving=true}
  }
  if(!moving)goal=null
  if(moving)phase+=dt*12
  const yaw=(t-wave<2.4||t-smile<3||!moving)?angle:Math.atan2(dx,dz)
  heading+=Math.atan2(S(yaw-heading),C(yaw-heading))*min(1,dt*14)
  gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.uniform4f(view,A,B,H,V);gl.uniform4f(lens,2*scale/canvas.clientWidth,2*scale/canvas.clientHeight,1.59,.064)
  gl.uniform2f(feet,x,z);gl.uniform1f(roomId,bed?1:0)
  if(bed)draw(bedroom,bedCount);else draw(room,count);doll(t,moving);draw(actor,upload(actor,gl.DYNAMIC_DRAW))
 }
 function greet(){wave=now();goal=null}
 function grin(){smile=now();goal=null}
 function magnify(n){zoom=clamp(n,.78,2.55)}
 window.小窝操作={设色:v=>染色=v,挥手:greet,微笑:grin,缩放:n=>magnify(zoom-n*.28),复位(){angle=P/4;pitch=.46;zoom=1}}
 canvas.tabIndex=0;canvas.setAttribute('aria-label','三维小窝，方向键或 WASD 走路，空格挥手，M 微笑')
 canvas.onpointerdown=e=>{
  canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,[e.clientX,e.clientY]);drag=pointers.size>1
 }
 canvas.onpointermove=e=>{
  const p=pointers.get(e.pointerId);if(!p)return
  let dx=e.clientX-p[0],dy=e.clientY-p[1]
  if(!drag&&Math.hypot(dx,dy)<5)return
  drag=true
  if(pointers.size===2){
   const q=[...pointers.values()].find(v=>v!==p)
   magnify(zoom*Math.hypot(e.clientX-q[0],e.clientY-q[1])/max(1,Math.hypot(p[0]-q[0],p[1]-q[1])))
  }else{angle=clamp(angle-dx*.009,.035,P/2-.035);pitch=clamp(pitch+dy*.006,.26,.94)}
  pointers.set(e.pointerId,[e.clientX,e.clientY])
 }
 canvas.onpointercancel=e=>{pointers.delete(e.pointerId);drag=true}
 canvas.onpointerup=e=>{
  pointers.delete(e.pointerId);if(drag)return
  const rect=canvas.getBoundingClientRect(),u=(e.clientX-rect.left-rect.width/2)/scale,v=(e.clientY-rect.top-rect.height*.468)/scale
  const a=C(angle),b=S(angle),d=(v-1.59*C(pitch))/S(pitch)
  if(abs(u-(a*x-b*z))<.84&&abs(v-((1.59-1.38)*C(pitch)+(b*x+a*z)*S(pitch)))<1.23)return greet()
  goal=[a*u+b*d,-b*u+a*d]
 }
 canvas.addEventListener('wheel',e=>{e.preventDefault();magnify(zoom*Math.exp(-e.deltaY*.001))},{passive:false})
 window.addEventListener('keydown',e=>{
  if(!canvas.clientWidth||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,select,textarea,[contenteditable],dialog')||document.querySelector('[aria-modal=true]:not([hidden])')?.offsetWidth)return
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD'].includes(e.code)){
   e.preventDefault();goal=null;keys.add(e.code)
  }else if(e.target===canvas&&e.code==='Space'){e.preventDefault();greet()}
  else if(e.target===canvas&&e.code==='KeyM')grin()
 })
 window.addEventListener('keyup',e=>keys.delete(e.code))
 window.addEventListener('blur',()=>keys.clear())
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();canvas.style.visibility='hidden'})
 canvas.addEventListener('webglcontextrestored',()=>location.reload())
 requestAnimationFrame(frame);小窝就绪()
}
