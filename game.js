import * as T from 'three'
import {group,log,cyl,rock,soft,bake,pine,landscape,firepit,rnd,riverX} from './art'
import {lumberjack,construction,building} from './actors'
import {icon} from './icons'
import {newSiege,fronts,count,towerDamage,towerAt,gateZ,bearZ,incoming,costs,fortify,startWave,retry,damage,drum,tick} from './siege'
import {guardScene} from './guards'
const $=id=>document.getElementById(id),clamp=(a,min,max)=>Math.max(min,Math.min(a,max))
const storage='cedar-camp-v1'
const state={stage:0,paid:0,wood:0,gold:0,axe:0,bag:0,boot:0,muted:false,total:0,feasts:0}
try{Object.assign(state,JSON.parse(localStorage.getItem(storage)||'{}'))}catch{}
const siege=state.siege={...newSiege(),...state.siege}
let resetting=false
function save(){if(!resetting)try{localStorage.setItem(storage,JSON.stringify(state))}catch{}}
const tasks=[
 ['伐木场',3.7,-1.05,6,'伐木工自动采集和运送木材'],
 ['保暖帐篷',-3.6,5.85,12,'一位新伙伴加入伐木队'],
 ['工匠小屋',3.64,5.94,20,'每次伐木多赚 1 枚金币'],
 ['瞭望塔',-3.44,-6.75,30,'全队伐木速度提升 25%'],
 ['雪原灯塔',3.51,-6.78,42,'点亮雪原，解锁篝火庆典'],
 ['篝火庆典',0,0,30,'每次庆典奖励 40 枚金币']
]
const task=()=>tasks[state.stage],capacity=()=>10+state.bag*6
const upgrades=[['axe','伐木斧','每次多收 1 根木材',12],['bag','背包','容量增加 6 根木材',9],['boot','雪地靴','移动速度提升 20%',8]]
const cost=([id,,,n])=>n*(state[id]+1)
const stageDone=()=>state.stage===5
const workerLimit=()=>task()[3]-3
let time=0,page='',destination=null,guideTree=null,aimTree=null,toastTime=0,delivery=0,stepTime=0,hits=0,ac
const keys=new Set()
let pointer=null,stick={x:0,z:0}
function audioStart(){
 if(state.muted)return
 try{ac??=new AudioContext();if(ac.state==='suspended')ac.resume()}catch{}
}
function beep(f,d=.1,type='sine',vol=.075,delay=0,end=f){
 if(!ac||state.muted)return
 const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+delay
 o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+d)
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d)
 o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+d)
}
function chime(){[523,659,784,1047].forEach((n,i)=>beep(n,.42,'triangle',.14,.105*i))}
function toast(s){$('toast').textContent=s;$('toast').style.opacity=1;toastTime=time+2.45}
function fly(x,z,msg){
 const d=document.createElement('div');d.className='fly';d.innerHTML=msg;$('world').append(d)
 place(d,x,2.05,z);setTimeout(()=>d.remove(),1050)
}
function sync(){
 $('wood').innerHTML=icon('wood')+state.wood+'<small>/ '+capacity()+'</small>'
 $('gold').innerHTML=icon('gold')+state.gold
 $('level').textContent='Lv.'+(state.stage+1)
 $('progress').innerHTML=Array.from({length:6},(_,i)=>'<i class="'+(state.stage>=i?'on':'')+'"></i>').join('')
 const need=task()[3]-state.paid
 const label=stageDone()?'举办篝火庆典':'建造'+task()[0]
 const tip=state.wood>=need?'木材已备好，点击前往交付':state.wood===capacity()?'背包已满，点击前往交付':state.wood?'靠近工地自动交付 · '+state.paid+' / '+task()[3]:need<=3?'亲自交付最后 '+need+' 根，点击伐木':'靠近松树自动砍伐'
 $('mission').innerHTML=icon('quest')+'<span>'+label+'<small>'+tip+'</small></span>'
 $('target').innerHTML='<span class="marker">'+icon('hammer')+'</span><div>'+icon('wood')+state.paid+' / '+task()[3]+'</div>'
 $('shop').classList.toggle('ready',upgrades.some(u=>state[u[0]]<3&&state.gold>=cost(u)))
 $('sound').innerHTML=icon(state.muted?'mute':'sound')
 const [,x,z]=task();plot.root.position.set(x,0,z);plot.root.visible=!stageDone()
 plot.stack.forEach((m,i)=>m.visible=i<Math.ceil(state.paid/task()[3]*6))
 save()
}
function show(name){
 if(siege.failed)name='lost'
 page=name;keys.clear();release();$('overlay').hidden=!page
 $('close').hidden=page==='lost'
 $('content').className=page==='defense'?'defense':''
 if(!page)return
 const action=(cmd,s,cls='',disabled=false)=>`<button class="action ${cls}" data-cmd="${cmd}" ${disabled?'disabled':''}>${s}</button>`
 let s=''
 if(page==='defense'){
  const prices=costs(siege)
  const rows=['西弩塔','东弩塔','南北拒马','修复营地'].map((label,i)=>{
   const lv=i<2?siege.towers[i]:siege.wall,price=prices[i]
   const next=lv>0&&lv<3?'升级后':''
   const hint=i<2?next+'每发 '+towerDamage(Math.min(lv+1,3))+' 伤害':i===2?next+'每侧 '+Math.min(3,lv+1)*65+' 耐久':'篝火 +40 · 拒马各 +65'
   return '<div class="row">'+icon(['tower','tower','wall','hammer'][i])+'<div>'+label+(i<3&&lv?' Lv.'+lv:'')+'<small>'+hint+'</small></div>'+action('fort'+i,price==null?(i===3?'完好':'满级'):(i===3?'修复':lv?'升级':'建造')+icon('wood')+price,'',price==null||price>state.wood)+'</div>'
  }).join('')
  s='<h2>营地防御</h2><p id="defenseInfo">背包木材 '+state.wood+'　·　篝火 '+siege.fire+'/100</p>'+rows+
   '<p>第 '+siege.wave+' 波 · '+fronts(siege)+' · '+count(siege)+' 只北极熊'+(siege.wave%3===0?'（含头熊）':'')+'<br>点击熊追击，靠近自动挥斧。战鼓能击退熊群。<br>弩塔自动射击，拒马拦住熊群，损坏后可修复。</p>'+
   action('lumber','去伐木','secondary')+action('intercept',siege.active?'迎击熊群':'提前迎战')
 }else if(page==='lost'){
  s='<div style="font-size:74px">'+icon('bear')+'</div><h2>篝火熄灭了</h2><p>第 '+siege.wave+' 波突破了防线。基地和物资已保留。<br>重燃篝火后，拒马恢复，另有 45 秒备战。</p>'+action('retry','重燃篝火')
 }else if(page==='plans'){
  s='<h2>营地建设</h2>'+tasks.slice(0,stageDone()?6:5).map(([name,,,n,bonus],i)=>`<div class="row">${icon(i<state.stage?'crest':'hammer')}<div>${name}<small>${bonus}</small></div><strong>${i<state.stage?'已完成':i===state.stage?state.paid+' / '+n:n+' 木材'}</strong></div>`).join('')+'<p>工人会协助备料，最后 3 根木材由你交付。</p>'+action('go',state.wood?'前往交付':'前往伐木')
 }else if(page==='shop'){
  s='<h2>装备升级</h2><p>可用金币　'+icon('gold')+' '+state.gold+'　·　伐木和建造可获得金币</p>'+upgrades.map(u=>{
   const [id,label,benefit]=u,n=cost(u),max=state[id]===3
   return `<div class="row">${icon(id)}<div>${label}　Lv.${state[id]+1}<small>${benefit}</small></div>${action(id,max?'已满级':icon('gold')+n,'',max||state.gold<n)}</div>`
  }).join('')+'<p>装备升级对你的角色生效</p>'+action('back','返回营地')
 }else if(page==='win'){
  s='<div style="font-size:80px">'+icon('crest')+'</div><h2>雪原灯塔已点亮！</h2><p>5 座建筑全部建成，两位伐木工已入驻。<br>你们共收集了 '+state.total+' 根木材。<br>继续向篝火运送木材，就能举办庆典。</p>'+action('back','继续经营')
 }else if(page==='reset'){
  s='<h2>重新开局？</h2><p>将清除本机的营地、木材和装备进度。</p>'+action('pause','取消','secondary')+action('erase','确认重新开始')
 }else{
  s='<h2>游戏暂停</h2><p>点击目标自动前往，或用摇杆、WASD、方向键移动。<br>停在树边自动砍伐，靠近工地自动交付。<br>点击防御，用背包木材建造弩塔、拒马。<br>点击熊追击，按空格或敲战鼓震退熊群。</p><p>已守住 '+(siege.wave-1)+' 波　·　击退 '+siege.kills+' 只北极熊<br>累计采集 '+state.total+' 根木材　·　庆典 '+state.feasts+' 次</p>'+action('reset','重新开局','secondary')+action('back','继续游戏')
 }
 $('content').innerHTML=s
}
$('content').onclick=e=>{
 const cmd=e.target.closest('button')?.dataset.cmd;if(!cmd)return
 if(cmd==='erase'){resetting=true;try{localStorage.removeItem(storage)}catch{}location.reload();return}
 if(cmd==='reset'||cmd==='pause')return show(cmd)
 if(cmd==='retry'){retry(siege);sync();show('');chime();return}
 if(cmd.startsWith('fort')){
  const i=Number(cmd.slice(-1))
  if(fortify(siege,i,state)){
   const v=i<2?towerAt(i):{x:0,z:0}
   if(i===2||i===3&&siege.wall){
    for(const b of siege.enemies)if(b.hp&&b.distance<gateZ+1.2){b.distance=gateZ+1.2;b.windup=0}
   }
   sync();show('');burst(v.x,v.z,18);chime()
   toast(['西弩塔就绪','东弩塔就绪','南北拒马就绪','营地已修复'][i])
  }
  return
 }
 if(cmd==='lumber'){show('');if(state.wood===capacity())toast('木材已满，可直接建造防御设施');else go(nearest(pos),'tree');return}
 if(cmd==='intercept'){
  show('')
  if(!siege.active){startWave(siege);combatEvent('start')}
  intercept();return
 }
 const u=upgrades.find(a=>a[0]===cmd)
 if(u){
  if(state[cmd]<3&&state.gold>=cost(u)){state.gold-=cost(u);state[cmd]++;chime();sync();show('shop')}
  return
 }
 show('');if(cmd==='go')mission()
}
$('overlay').onclick=e=>{if(e.target===$('overlay'))show('')}
$('close').onclick=()=>show('')
$('shop').onclick=()=>show('shop')
$('defend').onclick=()=>show('defense')
$('defend').innerHTML=icon('shield')+'防御'
$('bearIcon').innerHTML=icon('bear')
$('raid').onclick=()=>siege.active?intercept():show('defense')
$('drum').onclick=()=>drum(siege,combatEvent)
$('plans').onclick=$('camp').onclick=()=>show('plans')
$('pause').onclick=()=>show('pause')
$('sound').onclick=()=>{state.muted=!state.muted;audioStart();beep(662);sync()}
$('crest').innerHTML=icon('crest');$('pause').innerHTML=icon('pause')
$('plans').innerHTML=icon('plans')+'建设';$('shop').innerHTML=icon('shop')+'升级'
const canvas=$('scene')
let renderer
try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})}
catch(e){document.body.innerHTML='<p style="color:#173554;text-align:center">需要支持 WebGL 2 的浏览器。请开启硬件加速后，用 Chrome 或 Edge 打开游戏。</p>';throw e}
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
const scene=new T.Scene(),cam=new T.OrthographicCamera(-10,10,6,-6,.1,100)
scene.background=new T.Color(0xd1e6ff)
scene.add(new T.HemisphereLight(0xcdeaff,0xb0ccff,1.82))
const sun=new T.DirectionalLight(0xfff1dd,2.24)
sun.position.set(-8,13,6);sun.castShadow=true
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:.1,far:48})
sun.shadow.normalBias=.022;sun.shadow.bias=-.00022;scene.add(sun)
const tilt=.813,sin=Math.sin(tilt),cos=Math.cos(tilt)
let width,height,viewH,unit,cx=0,cz=.59,battleZoom=0
function resize(){
 width=innerWidth;height=innerHeight
 viewH=Math.min(18,Math.max(11.85,Math.min(17,20.9*height/width)))
 unit=height/viewH
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.8,2100/Math.max(width,height)));renderer.setSize(width,height)
 cam.left=-width/unit/2;cam.right=-cam.left;cam.top=viewH/2;cam.bottom=-cam.top;cam.updateProjectionMatrix()
}
addEventListener('resize',resize);resize()
function project(x,y,z){return [width/2+(x-cx)*unit,height/2+((z-cz)*sin-y*cos)*unit]}
function place(el,x,y,z,limit=false){
 let [a,b]=project(x,y,z)
 if(limit){a=clamp(a,52,width-52);b=clamp(b,135,height-112)}
 el.style.transform='translate('+a+'px,'+b+'px) translate(-50%,-100%)'
}
landscape(scene)
const campfire=group(scene),fire=firepit(campfire),plot=construction(scene),houses=[],chimneys=[]
function build(id,x,z,animate=false){
 const g=group(scene,x,0,z)
 g.rotation.y=id===0?.25:id%2?-.23:.17
 building(g,id)
 const scale=g.scale.x
 houses.push({g,id,x,z,scale,birth:animate?time:-10})
 if([0,1,3].includes(id))chimneys.push(new T.Vector3(-.97,3.49,-.49).applyAxisAngle(new T.Vector3(0,1,0),g.rotation.y).add(g.position))
}
build(0,-3.58,-1.41)
for(let j=0;j<state.stage;j++)build(j+1,tasks[j][1],tasks[j][2])
const trees=[],stumps=group(scene)
function addTree(x,z,s){
 if(Math.abs(x)<1.97&&Math.abs(z)>4)x=Math.sign(x)*1.93
 const g=pine(scene,x,z,s,Math.floor(rnd()*6))
 const stump=group(stumps,x,0,z)
 cyl(stump,0x693723,0,.175,0,.235,.35,.89,8);cyl(stump,0xf7b265,0,.355,0,.181,.02,1,8)
 soft(scene,x,z,.99*s,.86*s,0x3a5684,.45)
 trees.push({x,z,g,s,hp:6,respawn:0,fall:0,shake:0})
}
for(const a of [[-2.68,3.48,.96],[-5.39,2.36,1.07],[-5.97,-.66,.78],[3.13,3.49,.93],[5.37,2.31,1.08],[6.62,.26,1.12],[-1.28,-4.84,1.08],[1.04,-5.48,.85],[-5.91,-4.93,.97],[5.85,-4.62,1.17],[-1.55,6.42,.83],[1.68,6.81,.99]])addTree(...a)
for(let i=0;i<420;i++){
 const x=rnd()*28-14,z=rnd()*26-13
 if(Math.hypot(x,z)>13.4||Math.abs(riverX(z)-x)<1.64||Math.abs(x)<1.95||(Math.abs(x)<6.46&&Math.abs(z)<8.3)||trees.some(t=>Math.hypot(t.x-x,t.z-z)<1.43))continue
 addTree(x,z,.69+rnd()*.72)
}
bake(stumps)
const hero=lumberjack(scene),pos=hero.root.position;pos.set(.1,0,2.92);hero.turn.rotation.y=-.27
const drawGuards=guardScene(scene,$('world'))
const workers=[]
function hire(){
 const model=lumberjack(scene,true)
 model.root.position.set(workers.length?-2:2,0,1)
 workers.push({model,pos:model.root.position,wood:0,tree:null,swing:0})
}
if(state.stage>=1)hire();if(state.stage>=2)hire()
const particles=[],tracks=[],tosses=[]
const parcel=group(null)
log(parcel,0,0,0,.84,.145);bake(parcel)
function toss(v){
 const m=parcel.clone();scene.add(m)
 tosses.push({m,x:v.x,z:v.z,target:site(),start:time})
}
function puff(x,y,z,c,vx,vy,vz,size,life,gravity=0){
 const m=rock(scene,c,x,y,z,size);m.castShadow=false
 particles.push({m,vx,vy,vz,life,max:life,size,gravity})
}
function burst(x,z,count,wood=false){
 for(let i=0;i<count;i++){
  const a=rnd()*6.283,f=1+rnd()*2.6
  puff(x,.7,z,wood?(rnd()>.5?0xffb960:0xae6332):(rnd()>.5?0xffffff:0xffc532),Math.cos(a)*f,2+rnd()*4,Math.sin(a)*f,.04+rnd()*.1,.6+rnd()*.5,9)
 }
}
const flakes=new Float32Array(310*3)
for(let j=0;j<flakes.length;j+=3){flakes[j]=rnd()*38-19;flakes[j+1]=rnd()*9;flakes[j+2]=rnd()*38-19}
const snowGeo=new T.BufferGeometry();snowGeo.setAttribute('position',new T.BufferAttribute(flakes,3))
const snowfall=new T.Points(snowGeo,new T.PointsMaterial({color:0xffffff,size:3,transparent:true,opacity:.82,depthWrite:false}));snowfall.frustumCulled=false;scene.add(snowfall)
function effects(dt){
 fire(time)
 campfire.visible=!siege.failed
 for(let i=tosses.length-1;i>=0;i--){
  const {m,x,z,target,start}=tosses[i],u=Math.min(1,(time-start)*3.6)
  m.position.set(x+(target.x-x)*u,1.12+Math.sin(u*Math.PI)*.79-u*.91,z+(target.z-z)*u)
  m.rotation.y=u*Math.PI
  if(u===1){scene.remove(m);tosses.splice(i,1)}
 }
 for(let i=0;i<flakes.length;i+=3){
  flakes[i]+=.33*dt;flakes[i+1]-=dt*(.62+i%7*.12)
  if(flakes[i+1]<0){flakes[i+1]=9;flakes[i]=rnd()*38-19}
 }
 snowGeo.attributes.position.needsUpdate=true
 if(rnd()<dt*11)puff(rnd()*.8-.4,1.26,rnd()*.66-.33,0xffbd24,.19,1.59,.12,.042,.45+rnd()*.74)
 for(const v of chimneys)if(rnd()<dt*3.8)puff(v.x,v.y,v.z,0xf2f8ff,.5+rnd()*.29,1,.09,.18+rnd()*.12,1.7)
 for(let i=particles.length-1;i>=0;i--){
  const a=particles[i],v=a.m.position
  a.life-=dt;a.vy-=dt*a.gravity;v.x+=dt*a.vx;v.y+=dt*a.vy;v.z+=dt*a.vz
  a.m.scale.setScalar(a.size*Math.min(1,2*a.life/a.max))
  if(a.life<0||v.y<0){scene.remove(a.m);particles.splice(i,1)}
 }
 for(const f of tracks)f.scale.setScalar(Math.min(1,Math.max(0,f.userData.until-time)))
 while(tracks.length&&tracks[0].userData.until<time)scene.remove(tracks.shift())
 for(const {g,birth,scale,x,z} of houses){
  const t=clamp((time-birth)*1.7,0,1)
  const shrink=Math.abs(pos.x-x)<1.96&&pos.z<z-.5&&pos.z>z-4.9
  g.scale.y+=((shrink?.28:1)*scale*(1-Math.pow(1-t,3)*Math.cos(7*t))-g.scale.y)*Math.min(1,dt*13)
 }
 for(const t of trees){
  if(t.fall){
   const a=(time-t.fall)*2.6
   t.g.rotation.z=-Math.min(1,a*a)*1.52
   t.g.scale.setScalar(t.s*Math.min(1,Math.max(0,2-1.6*a)))
   if(a>=1.25){t.fall=0;t.g.visible=false;t.g.rotation.z=0}
  }else if(t.respawn){
   if(time>=t.respawn&&Math.hypot(pos.x-t.x,pos.z-t.z)>1.25){t.g.visible=true;t.hp=6;t.respawn=0;t.g.scale.setScalar(.04)}
  }else{
   t.g.rotation.z=t.shake>time?.094*Math.sin((t.shake-time)*36):0
   const shrink=Math.abs(pos.x-t.x)<.82*t.s&&pos.z<t.z-.24&&pos.z>t.z-t.s*3.1 ||
    siege.active&&Math.abs(t.x)<2.1&&Math.abs(t.z)>3.2
   const s=t.s*(shrink?.38:1)
   if(Math.abs(t.g.scale.x-s)>.002)t.g.scale.setScalar(T.MathUtils.lerp(t.g.scale.x,s,Math.min(1,dt*9)))
  }
 }
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function nearest(v,max=Infinity,exclude=null){
 let choice=null
 for(const t of trees){
  if(!t.hp||t===exclude)continue
  const d=dist(v,t)
  if(d<max){choice=t;max=d}
 }
 return choice
}
function blocked(x,z){
 if(Math.abs(x)>11.8||Math.abs(z)>10.75||Math.hypot(x,z)<1.08)return true
 if(houses.some(h=>Math.abs(h.x-x)<(h.id>=4?1.15:1.62)&&Math.abs(h.z-z)<1.31))return true
 return trees.some(t=>t.hp&&(x-t.x)**2+(z-t.z)**2<.26)
}
// Search a compact grid only when a new destination is picked.
function route(v,goal,reach){
 const step=.39,start={x:v.x,z:v.z,i:0,j:0,d:dist(v,goal),n:0}
 let best=start
 const q=[start],seen=new Set([0])
 while(q.length){
  const p=q.pop()
  if(p.d<best.d)best=p
  if(p.d<=reach)break
  for(const [i,j] of [[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]){
   const a=p.i+i,b=p.j+j,key=a*256+b
   if(seen.has(key))continue
   seen.add(key)
   const next={x:v.x+a*step,z:v.z+b*step,i:a,j:b,prev:p,n:p.n+Math.hypot(i,j)}
   if(blocked(next.x,next.z))continue
   next.d=dist(next,goal);next.rank=next.d+next.n*step*.86
   let k=q.length
   while(k&&q[k-1].rank<next.rank)k--
   q.splice(k,0,next)
  }
 }
 const path=[]
 while(best.prev){path.push(best);best=best.prev}
 return path
}
function walk(v,plan,delta){
 while(plan.length&&delta>0){
  const n=plan.at(-1),d=dist(v,n)
  if(d<=delta){v.x=n.x;v.z=n.z;plan.pop();delta-=d}
  else{v.x+=(n.x-v.x)*delta/d;v.z+=(n.z-v.z)*delta/d;break}
 }
}
function site(){return {x:task()[1],z:task()[2]}}
const ring=new T.Mesh(new T.RingGeometry(.36,.425,36),new T.MeshBasicMaterial({color:0xff9d20,side:T.DoubleSide}))
ring.rotation.x=-Math.PI/2;scene.add(ring)
function begin(){$('hint').style.opacity=0;audioStart()}
function go(v,kind='ground'){
 if(!v)return
 begin()
 if(kind!=='bear')prey=null
 if(kind==='tree'&&state.wood===capacity()){toast('背包已满，去工地交付木材吧');go(site(),'site');return}
 destination={v,kind,path:route(pos,v,kind==='tree'?1.18:kind==='site'?1.42:kind==='bear'?1.52:.26)}
 if(kind==='tree')aimTree=v
 if(kind!=='bear')beep(423,.11,'sine',.04,0,610)
}
function mission(){
 if(state.wood)go(site(),'site')
 else go(guideTree||nearest(pos),'tree')
}
$('target').onclick=()=>go(site(),'site')
$('mission').onclick=mission
$('guide').onclick=()=>go(guideTree,'tree')
function give(n){
 if(!n)return
 state.paid+=n
 beep(340+state.paid%6*60,.16,'triangle',.125,0,740)
 if(state.paid>=task()[3]){
  const [label,x,z]=task()
  state.paid=0
  if(stageDone()){
   state.feasts++;state.gold+=40;toast('庆典开始！  金币 +40')
  }else{
   state.stage++;build(state.stage,x,z,true);houses.at(-1).g.scale.y=.001
   const reward=6+state.stage*4
   state.gold+=reward
   if(state.stage<=2)hire()
   toast(label+'建成！  金币 +'+reward)
   if(Math.abs(pos.x-x)<1.69&&Math.abs(pos.z-z)<1.37)pos.z=z+1.57
   if(stageDone())show('win')
  }
  for(const w of workers){w.path=null;w.target=null}
  burst(x,z,52);chime();destination=null
 }
 sync()
}
function fell(t,count,player){
 const amount=Math.min(count,t.hp)
 t.hp-=amount;t.shake=time+.24
 state.total+=amount
 if(player){
  state.wood+=amount;state.gold+=state.stage>=3?2:1
  burst(t.x,t.z,7,true);fly(pos.x+.53,pos.z,'+'+amount+icon('wood'))
  beep(190,.128,'triangle',.27,0,56);beep(752,.15,'sine',.045,.11,1020)
 if(state.wood>=capacity())toast('背包已满，可建防御或去工地交付')
  sync()
 }
 if(!t.hp){
  t.fall=time;t.respawn=time+14;burst(t.x,t.z,12)
  if(player)beep(141,.39,'sawtooth',.036,.08,36)
 }
 return amount
}
function face(model,x,z,dt){
 const a=model.turn.rotation.y,b=Math.atan2(x,z)-a
 model.turn.rotation.y+=Math.atan2(Math.sin(b),Math.cos(b))*Math.min(1,dt*18)
}
let prey=null,nextRoute=0,axeClock=0,flashUntil=0,previousHud='',savedAt=0
function bearPoint(b){return {x:b.x,z:bearZ(b)}}
function intercept(b){
 prey=b||incoming(siege).sort((a,b)=>a.distance-b.distance)[0]||null
 if(!prey){toast('留意'+fronts(siege)+'，下一只熊即将出现');return}
 aimTree=null;destination=null;nextRoute=0
 begin()
}
function combatEvent(event,b,n){
 switch(event){
  case 'hit':
   fly(b.x,bearZ(b),'<span style="color:#ffdd80">−'+n+'</span>')
   beep(156,.085,'triangle',.13,0,52)
   break
  case 'repel':burst(b.x,bearZ(b),12);break
  case 'shoot':beep(986,.17,'triangle',.055,0,104);break
  case 'gate':
   burst(0,b.side*gateZ,6,true);beep(109,.23,'square',.048,0,40)
   if(!siege.gate[b.side<0?0:1])toast((b.side<0?'北':'南')+'侧拒马已破，快去修复！')
   break
  case 'fire':
   flashUntil=time+.24;burst(0,0,6);beep(88,.34,'sawtooth',.094,0,25)
   fly(0,0,'<span style="color:#ff7342">篝火 −'+n+'</span>')
   break
  case 'drum':
   for(let j=0;j<3;j++)beep(151,.42,'triangle',.36,j*.16,31)
   toast('战鼓震退熊群！眩晕 2 秒')
   break
  case 'warn':
   toast('还有 10 秒！北极熊将从'+fronts(siege)+'袭来')
   beep(436,.66,'triangle',.2,0,213);break
  case 'start':
   toast('北极熊来袭！点熊迎击，敲战鼓击退')
   beep(170,.89,'sawtooth',.074,0,62);break
  case 'clear':
   state.gold+=n;toast('守住第 '+(siege.wave-1)+' 波！ 金币 +'+n);chime()
   prey=null;if(destination?.kind==='bear')destination=null
   sync();break
  case 'lost':
   prey=null;destination=null;show('lost');beep(160,1,'triangle',.25,0,38);break
 }
 if(['lost','start','drum'].includes(event))save()
}
function hud(){
 const n=Math.ceil(siege.wait),left=siege.enemies.filter(b=>b.hp).length
 const cd=Math.ceil(siege.drum),danger=siege.active||n<=10
 const text=[n,left,siege.wave,siege.fire,cd,state.wood,siege.active,siege.failed,...siege.gate,...siege.towers].join()
 $('shade').classList.toggle('strike',time<flashUntil)
 if(text===previousHud)return
 previousHud=text
 $('raid').classList.toggle('danger',danger)
 $('shade').classList.toggle('danger',danger)
 const clock=Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
 $('alertText').innerHTML=(siege.active?'第 '+siege.wave+' 波':'北极熊')+'<b>'+(siege.active?'剩 '+left+' 只':clock)+'</b><small>篝火 '+siege.fire+' · '+(siege.active?'点击迎击':'建防御')+'</small><i><em style="width:'+siege.fire+'%;'+(siege.fire<=35?'background:#ff5b40':'')+'"></em></i>'
 $('drum').hidden=!siege.active
 $('drum').disabled=!!cd
 $('drum').innerHTML=icon('drum')+(cd?cd+' 秒':'战鼓')
 $('defend').classList.toggle('ready',costs(siege).some(n=>n!=null&&n<=state.wood))
}
function pursue(dt){
 axeClock=Math.max(0,axeClock-dt)
 if(!prey)return
 if(!prey.hp||!siege.active){
  prey=null
  if(destination?.kind==='bear')destination=null
  return
 }
 const p=bearPoint(prey)
 if(dist(pos,p)<=1.88){destination=null;return}
 if(time>=nextRoute){
  go(p,'bear');nextRoute=time+.28
 }
}
function melee(dt,moving){
 const close=b=>b.hp&&dist(pos,bearPoint(b))<2.08
 const foe=prey&&close(prey)?prey:incoming(siege).filter(close).sort((a,b)=>a.distance-b.distance)[0]
 if(!foe)return false
 face(hero,foe.x-pos.x,bearZ(foe)-pos.z,dt)
 if(!axeClock){
  axeClock=.71
  damage(siege,foe,10+state.axe*4,combatEvent)
 }
 hero.pose(time,moving,Math.min(1,(.71-axeClock)*2.1),Math.min(state.wood,8))
 return true
}
let swing=0,swingTree=null
function control(dt){
 pursue(dt)
 const dx=stick.x+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))
 const dz=stick.z+Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'))
 const len=Math.hypot(dx,dz),speed=dt*4.46*(1+state.boot*.2)
 const x=pos.x,z=pos.z
 if(len>.08){
  destination=null;aimTree=null;prey=null
  const s=speed/Math.max(1,len)
  if(!blocked(x+dx*s,z))pos.x+=dx*s
  if(!blocked(pos.x,z+dz*s))pos.z+=dz*s
 }else if(destination){
  walk(pos,destination.path,speed)
  if(!destination.path.length)destination=null
 }
 const moving=Math.hypot(x-pos.x,z-pos.z)>.0005
 pos.y=Math.abs(riverX(pos.z)-pos.x)<1.6&&Math.abs(pos.z-2.3)<.9?.26:.02
 if(moving){
  face(hero,pos.x-x,pos.z-z,dt)
  if(time>stepTime){
   stepTime=time+.155
   const f=group(scene,pos.x,.053,pos.z);f.rotation.y=hero.turn.rotation.y;f.userData.until=time+4.5
   rock(f,0x94b5cf,(hits++%2?1:-1)*.14,0,0,.075,.014,.137).castShadow=false;tracks.push(f)
   if(hits%2===0)beep(114,.08,'triangle',.024,0,60)
  }
 }
 const at=dist(pos,site())<1.72
 if(siege.active&&melee(dt,moving)){
  swing=0;swingTree=null;$('playerbar').hidden=true;return
 }
 if(at&&state.wood&&time>=delivery&&!prey){
  toss(pos);state.wood--;delivery=time+.093;give(1)
 }
 let tree=null
 if(!moving&&!destination&&(!at||aimTree?.hp)&&state.wood<capacity()){
  tree=aimTree?.hp&&dist(pos,aimTree)<1.76?aimTree:nearest(pos,1.67)
 }
 if(tree!==swingTree){swing=0;swingTree=tree}
 if(tree){
  face(hero,tree.x-pos.x,tree.z-pos.z,dt)
  const prev=swing
  swing+=dt*(state.stage>=4?2.62:2.1)
  if(swing>=.69&&prev<.69)fell(tree,Math.min(state.axe+1,capacity()-state.wood),true)
  if(swing>=1)swing-=1
 }
 hero.pose(time,moving,swing,Math.min(state.wood,8))
 $('playerbar').hidden=!tree
 if(tree)$('playerbar').firstChild.style.width=(tree.hp/6*100)+'%'
}
function work(w,dt){
 const v=w.pos,x=v.x,z=v.z
 if(state.paid>=workerLimit()){
  w.tree=null;w.path=null;w.model.pose(time,false,0,w.wood)
  return
 }
 if(!w.wood&&(!w.tree?.hp||w.tree===swingTree)){
  w.tree=nearest(v,Infinity,swingTree);w.target=null
 }
 if(w.wood&&(!w.tree?.hp||w.tree===swingTree||w.wood>=3))w.tree=null
 if(!w.tree&&!w.wood)return
 const target=w.tree||site()
 if(w.target?.x!==target.x||w.target?.z!==target.z||!w.path){
  w.path=route(v,target,w.tree?1.26:1.42);w.target=target
 }
 walk(v,w.path,dt*2.24)
 const moving=dist(v,{x,z})>.001
 if(moving)face(w.model,v.x-x,v.z-z,dt)
 else{
  face(w.model,target.x-v.x,target.z-v.z,dt)
  if(w.tree&&dist(v,w.tree)<1.8){
   w.swing+=dt*(state.stage>=4?1.11:.89)
   if(w.swing>=1){w.swing=0;w.wood+=fell(w.tree,1,false)}
  }else if(w.wood){
   const n=Math.min(w.wood,workerLimit()-state.paid)
   toss(v);w.wood-=n;give(n)
  }else w.tree=null
 }
 w.model.pose(time,moving,moving?0:w.swing,w.wood)
}
function view(dt){
 const follow=(v,pad)=>Math.sign(v)*Math.max(0,Math.abs(v)-pad)
 let tx=follow(pos.x,Math.max(.2,cam.right-8.5)),tz=.59+follow(pos.z-1.6,1.56)
 const k=1-Math.exp(-6.7*dt)
 // Frame both approaches when possible, keeping the player in view.
 battleZoom+=((siege.active?1:0)-battleZoom)*Math.min(1,dt*3.9)
 const span=viewH+Math.max(0,16.3-viewH)*battleZoom
 if(Math.abs(span-cam.top*2)>.002){
  unit=height/span;cam.left=-width/unit/2;cam.right=-cam.left;cam.top=span/2;cam.bottom=-cam.top;cam.updateProjectionMatrix()
 }
 if(siege.active){
  const anchor=siege.wave===1?-2:siege.wave===2?1.55:-.83
  tx=follow(pos.x,Math.max(.7,cam.right-1.44))
  tz=anchor+follow(pos.z-anchor,Math.max(3.1,cam.top/sin-3.55))
 }
 cx+=(tx-cx)*k;cz+=(tz-cz)*k
 cam.position.set(cx,sin*34,cz+cos*34);cam.lookAt(cx,0,cz)
 place($('target'),task()[1],stageDone()?1.96:.21,task()[2]+.24,true)
 $('target').hidden=stageDone()&&siege.active
 hud();drawGuards(siege,time,place,prey)
 guideTree=nearest(pos)
 const showGuide=!siege.active&&guideTree&&!swingTree&&!destination&&!state.wood&&dist(pos,guideTree)>1.9
 $('guide').hidden=!showGuide
 if(showGuide){
  const [gx,gy]=project(guideTree.x,guideTree.s*3.31,guideTree.z),[hx,hy]=project(pos.x,1,pos.z)
  $('guide').hidden=Math.abs(gx-hx)<unit*.88&&Math.abs(gy-hy-30)<unit
  place($('guide'),guideTree.x,guideTree.s*3.31,guideTree.z)
 }
 if(swingTree)place($('playerbar'),swingTree.x,swingTree.s*3.6,swingTree.z)
 ring.visible=!!destination
 if(destination){
  ring.position.set(destination.v.x,.124,destination.v.z)
  ring.scale.setScalar((destination.kind==='tree'?2.57:1)+.11*Math.sin(time*8))
 }
 if(time>toastTime)$('toast').style.opacity=0
 renderer.render(scene,cam)
}
function select(x,y){
 let candidate=null,best=Infinity
 for(const b of incoming(siege)){
  const [px,py]=project(b.x,.92,bearZ(b))
  const d=Math.hypot(x-px,(y-py)*.61)
  if(d<unit*(b.boss?1.02:.81)&&d<best){candidate=b;best=d}
 }
 if(candidate){intercept(candidate);return}
 for(const t of trees){
  if(!t.hp)continue
  const [a,b]=project(t.x,1.58*t.s,t.z),r=unit*t.s
  const d=((x-a)/(.99*r))**2+((y-b)/(1.32*r))**2
  if(d<=1&&d<best){best=d;candidate=t}
 }
 const v={x:cx+(x-width/2)/unit,z:cz+(y-height/2)/(unit*sin)}
 if(dist(v,site())<1.72)go(site(),'site')
 else if(candidate)go(candidate,'tree')
 else go({x:clamp(v.x,-11.75,11.75),z:clamp(v.z,-10.7,10.7)})
}
function release(){
 pointer=null;stick.x=stick.z=0
 $('pad').style.cssText='';$('pad').firstChild.style.transform=''
}
canvas.onpointerdown=e=>{
 if(page||pointer||e.button!==0)return
 begin();canvas.setPointerCapture(e.pointerId)
 const rect=$('pad').getBoundingClientRect(),mx=rect.left+rect.width/2,my=rect.top+rect.height/2
 const onPad=Math.hypot(e.clientX-mx,e.clientY-my)<rect.width*.62
 pointer={id:e.pointerId,x:onPad?mx:e.clientX,y:onPad?my:e.clientY,drag:onPad,r:rect.width}
 if(onPad)drag(e)
}
function drag(e){
 if(pointer?.id!==e.pointerId)return
 const dx=e.clientX-pointer.x,dz=e.clientY-pointer.y,d=Math.hypot(dx,dz)
 if(d>8&&!pointer.drag){
  pointer.drag=true
  $('pad').style.cssText='left:'+(pointer.x-pointer.r/2)+'px;top:'+(pointer.y-pointer.r/2)+'px'
 }
 if(!pointer.drag)return
 const r=pointer.r*.29
 stick.x=dx/Math.max(r,d);stick.z=dz/Math.max(r,d)
 $('pad').firstChild.style.transform='translate('+stick.x*r+'px,'+stick.z*r+'px)'
}
canvas.onpointermove=drag
canvas.onpointerup=e=>{
 if(pointer?.id!==e.pointerId)return
 if(!pointer.drag)select(e.clientX,e.clientY)
 release()
}
canvas.onpointercancel=release
addEventListener('keydown',e=>{
 if(e.code==='Escape'&&!e.repeat){show(page?'':'pause');return}
 if(!page&&e.code==='Space'&&siege.active){
  e.preventDefault();if(!e.repeat){audioStart();drum(siege,combatEvent)}
  return
 }
 if(page||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD'].includes(e.code))return
 e.preventDefault();begin();keys.add(e.code)
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>{keys.clear();release()})
document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();release();save()}})
document.addEventListener('pointerdown',audioStart,{passive:true})
$('guide').innerHTML='<span class="marker">'+icon('axe')+'</span>'
sync()
let last=performance.now()
function stepGame(dt){
 if(page||document.hidden)return
 time+=dt;tick(siege,dt,combatEvent)
 if(!page)control(dt)
 for(const w of workers)if(!page)work(w,dt)
 if(time-savedAt>=(siege.active?1:3)){savedAt=time;save()}
 effects(dt);view(dt)
}
function frame(now){
 const dt=Math.min(.075,Math.max(0,(now-last)/1000));last=now
 stepGame(dt)
 requestAnimationFrame(frame)
}
addEventListener('pagehide',save)
if(siege.failed){effects(0);view(0);show('lost')}
frame(last)
