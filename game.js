import * as T from 'three'
import {group,log,cyl,rock,soft,bake,pine,landscape,firepit,rnd,riverX} from './art'
import {lumberjack,construction,building} from './actors'
import {icon} from './icons'
import {restoreSiege,fronts,count,towerDamage,towerAt,gateZ,wallMax,bearZ,incoming,costs,startWave,retry,drum,tick,canReach,ready,repairsLeft,ramNotice} from './siege'
import {guardScene} from './guards'
import {mapX,mapZ,home,plots,bridgeZ} from './world'
import {fixedClock} from './clock'
import {openStorage} from './storage'
import {createDaylight} from './daylight'
import {firstNight,nextEnemy,choicePanel,reportPanel,talentPanel,gateLabel} from './journey'
import {tasks,upgrades,weapons,weaponLock,defenseLock,affordable,buyDefense,canHireRepair,repairGold,dayPhase,strike,talents,wield} from './progression'
import {signal,completeNight,rescueOpen,rescueETA,sledPoint,refuge,hauling,pathOverBridge,collect} from './rescue'
import {expeditionScene,strikeScene} from './expedition-art'
const $=id=>document.getElementById(id),clamp=(a,min,max)=>Math.max(min,Math.min(a,max))
const storage='cedar-camp-v1'
const maxHp=100,healRate=20
let storageIssue='',hasBackup=false,uiReady=false,resetting=false,inStep=false,pendingSave=false
const store=openStorage(storage,(type,backup)=>{
 if(type==='conflict'||type==='corrupt'){storageIssue=type;hasBackup=backup}
 else $('saveAlert').hidden=false
 if(uiReady&&storageIssue)show('storage')
})
const state={stage:0,paid:0,wood:0,gold:0,axe:0,bag:0,boot:0,muted:false,total:0,feasts:0,hp:maxHp,weapon:0,resting:null}
Object.assign(state,{lowFire:100,saved:0,rescueWave:0,rescueNight:0,finishNight:0,carrying:false,kit:false},store.data)
const siege=state.siege=restoreSiege(state.siege)
signal(state)
state.lowFire=Math.min(state.lowFire,siege.fire)
if(!rescueOpen(state))state.carrying=false
state.started??=!!(state.total||state.stage||state.resting!=null||siege.active||siege.wave>1||siege.wait<60)
state.firstChoice??=!!(state.stage||state.weapon||siege.towers.some(Boolean)||siege.wave>1)
if(!Number.isSafeInteger(state.result)||state.result<1||siege.active||siege.failed)state.result=0
const equipped=()=>weapons[wield(state)],nextWeapon=()=>weapons[state.weapon+1]
const canUpgrade=()=>!!nextWeapon()&&!weaponLock(state)&&state.wood>=nextWeapon().price
function upgradeWeapon(){
 if(!canUpgrade())return
 state.wood-=nextWeapon().price
 state.weapon++
 delete state.held
 chime();sync();show(page==='choice'?'':'shop')
}
function save(){
 if(resetting||storageIssue||!uiReady)return
 // Finish the whole tick before persisting a delivery, a kill or a falling tree.
 if(inStep){pendingSave=true;return}
 pendingSave=false
 state.world=captureWorld()
 if(store.save(state))$('saveAlert').hidden=true
}
const task=()=>tasks[state.stage],capacity=()=>10+state.bag*6
const cost=([id,,,n])=>n*(state[id]+1)
const stageDone=()=>state.stage===5
const workerLimit=()=>task()[3]-3
let time=0,page='',destination=null,guideTree=null,aimTree=null,toastTime=0,delivery=0,stepTime=0,hits=0,ac
let deliveryIntent='',stationary=0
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
function offerChoice(){
 return !state.firstChoice&&!state.stage&&!state.paid&&!state.weapon&&!siege.towers.some(Boolean)&&
  siege.wave===1&&!siege.active&&!siege.failed&&state.wood>=6
}
function updateMission(){
 const guide=firstNight(state)
 const need=task()[3]-state.paid
 const label=stageDone()?'举办篝火庆典':'建造'+task()[0]
 const tip=state.wood>=need?'木材已备好，点击交付':state.wood===capacity()?'背包已满，点击交付':state.wood?'点击送木材 · '+state.paid+' / '+task()[3]:need<=3?'还差 '+need+' 根，点击伐木':'点击前往伐木'
 $('mission').innerHTML=icon(siege.active?'shield':'quest')+'<span>'+(guide?.[0]??label)+'<small>'+(guide?.[1]??tip)+'</small></span>'
}
function sync(){
 $('wood').innerHTML=icon('wood')+state.wood+'<small>/ '+capacity()+'</small>'
 $('gold').innerHTML=icon('gold')+state.gold
 $('level').textContent='Lv.'+(state.stage+1)
 $('progress').innerHTML=Array.from({length:6},(_,i)=>'<i class="'+(state.stage>=i?'on':'')+'"></i>').join('')
 updateMission()
 $('target').innerHTML='<span class="marker">'+icon('hammer')+'</span><div>'+icon('wood')+state.paid+' / '+task()[3]+'</div>'
 const w=equipped()
 $('shop').classList.toggle('ready',canUpgrade()||siege.wave>=4&&!siege.talent||upgrades.some(u=>state[u[0]]<3&&state.gold>=cost(u)))
 $('defend').classList.toggle('ready',affordable(state))
 $('weapon').classList.toggle('ready',canUpgrade())
 $('weapon').innerHTML=icon(w.icon)+'<span>'+w.name+'<small>攻击 '+w.damage+'</small></span>'
 updateHealth()
 $('sound').innerHTML=icon(state.muted?'mute':'sound')
 const [,x,z]=task();plot.root.position.set(x,0,z);plot.root.visible=!stageDone()
 plot.stack.forEach((m,i)=>m.visible=i<Math.ceil(state.paid/task()[3]*6))
 save()
}
function show(name){
 if(storageIssue)name=name==='eraseCorrupt'&&storageIssue==='corrupt'?name:'storage'
 else if(siege.failed)name='lost'
 else if(page==='result'&&!name&&siege.wave===4&&!siege.talent)name='talents'
 const acknowledge=(page==='result'&&name!=='result'||page==='choice'&&name!=='choice')&&!storageIssue
 if(acknowledge){
  if(page==='result')state.result=0
  else state.firstChoice=true
 }
 page=name;keys.clear();release();clock.reset();$('overlay').hidden=!page
 $('game').inert=!!page
 $('close').hidden=page==='lost'||page==='storage'
 $('content').className=page
 if(acknowledge){save();if(storageIssue)return}
 if(!page)return
 const action=(cmd,s,cls='',disabled=false)=>`<button class="action ${cls}" data-cmd="${cmd}" ${disabled?'disabled':''}>${s}</button>`
 let s=''
 if(page==='storage'){
  s=storageIssue==='conflict'?'<h2>另一页正在使用存档</h2><p>本页已暂停保存。请先关闭其他游戏页，再载入最新进度。</p>'+action('reload','重新载入'):
   '<h2>存档无法读取</h2><p>原存档已保留。'+(hasBackup?'可恢复上一次有效进度。':'本机没有可用备份。')+'</p>'+
   (hasBackup?action('recover','恢复备份'):'')+action('eraseCorrupt','重新开局','secondary')
 }else if(page==='choice'){
  s=choicePanel(action)
 }else if(page==='talents'){
  s=talentPanel(siege,action)
 }else if(page==='full'){
  s='<div class="medal">'+icon('wood')+'</div><h2>背包已满</h2><p>已保留 '+state.wood+' 根木材。想把它们用在哪里？</p>'+
   action('shop','升级武器','secondary')+action('defense','防御','secondary')+action('go','交付')
 }else if(page==='defense'){
  const prices=costs(siege)
  const rows=['西弩塔','东弩塔','南北拒马','修复营地'].map((label,i)=>{
   const lv=i<2?siege.towers[i]:siege.wall,price=prices[i]
   const next=lv>0&&lv<3?'升级后':''
   const hint=i<2?next+'每发 '+towerDamage(Math.min(lv+1,3))+' 伤害':i===2?next+'每侧 '+Math.min(3,lv+1)*65+' 耐久':'篝火 +40 · 拒马各 +65'+(siege.active?'<br>今夜剩 '+repairsLeft(siege)+' 次':'')
   const lock=defenseLock(state,i)
   const done=i!==3?'满级':ready(siege)?'次数用尽':'完好'
   return '<div class="row">'+icon(['tower','tower','wall','hammer'][i])+'<div>'+label+(i<3&&lv?' Lv.'+lv:'')+'<small>'+(lock||hint)+'</small></div>'+action('fort'+i,price==null?done:(i===3?'修复':lv?'升级':'建造')+icon('wood')+price,'',!!lock||price==null||price>state.wood)+'</div>'
  }).join('')
  const hired=state.repairedWave===siege.wave
  const gates=siege.wall?'<br>北门 '+siege.gate[0]+'/'+wallMax(siege)+'　·　南门 '+siege.gate[1]+'/'+wallMax(siege):''
  s='<h2>营地防御</h2><p id="defenseInfo">木材 '+state.wood+'　·　金币 '+state.gold+'　·　篝火 '+siege.fire+'/100'+gates+'</p>'+rows+
   (state.stage>=3?'<div class="row">'+icon('gold')+'<div>工匠抢修<small>同等修复 · 每波一次</small></div>'+action('fort4',hired?'本波已用':!ready(siege)?'完好':'抢修'+icon('gold')+repairGold,'',!canHireRepair(state))+'</div>':'')+
   (state.kit?'<div class="row">'+icon('sled')+'<div>救援维修包<small>额外修复一次</small></div>'+action('fort5',ready(siege)?'免费维修':'完好','',!ready(siege))+'</div>':'')+
   '<p>第 '+siege.wave+' 波 · '+fronts(siege)+' · '+count(siege)+' 只北极熊'+(siege.wave%3===0?'（含头熊）':'')+'<br>'+
   (siege.wave>=3?ramNotice(siege)+' · 蓄力时敲鼓或贴身拦截':'点熊追击，近身自动攻击，回屋疗伤。')+'<br>夜间木材维修限 '+(siege.talent===3?2:1)+' 次，白天不限。</p>'+
   action('lumber','去伐木','secondary')+action('intercept',siege.active?'迎击熊群':'提前迎战')
 }else if(page==='lost'||page==='result'){
  s=reportPanel(state,action)
 }else if(page==='plans'){
  const goal=state.finishNight?'已完成接应 · 无尽守营':state.rescueNight?'灯塔已亮 · 守住第 '+state.rescueNight+' 夜接应救援队':'点亮灯塔，再守一夜 · 最早第 6 夜通关'
  s='<h2>营地建设</h2><p class="forecast">'+goal+'</p>'+tasks.slice(0,stageDone()?6:5).map(([name,,,n,bonus],i)=>`<div class="row">${icon(i<state.stage?'crest':'hammer')}<div>${name}<small>${bonus}</small></div><strong>${i<state.stage?'已完成':i===state.stage?state.paid+' / '+n:n+' 木材'}</strong></div>`).join('')+'<p>工人会协助备料，最后 3 根木材由你交付。<br>已救回 '+state.saved+' 人 · '+(state.kit?'维修包 1 / 1，可在防御菜单使用':'第 2 天起救回旅人可得维修包')+'</p>'+action('go',state.wood?'前往交付':'前往伐木')
 }else if(page==='shop'){
  const w=equipped(),next=nextWeapon()
  s='<h2>装备升级</h2><p class="wallet">'+icon('wood')+' '+state.wood+'　'+icon('gold')+' '+state.gold+'</p>'+
   '<div class="gear"><div class="row">'+icon(w.icon)+'<div>已装备 · '+w.name+'<small>攻击 '+w.damage+'　每 '+w.period+' 秒一击</small></div></div>'+
   (next?'<div class="row">'+icon(next.icon)+'<div>'+next.name+'<small>'+(weaponLock(state)||'攻击 '+w.damage+' → '+next.damage)+'</small></div>'+action('weapon','升级 '+icon('wood')+next.price,'',!canUpgrade())+'</div>':'<p>武器已满级</p>')+
   '<p>'+w.tip+'</p>'+
   (state.weapon>=2?'<div class="loadout">'+weapons.slice(1,state.weapon+1).map((gear,i)=>action('equip'+(i+1),icon(gear.icon)+['木剑','长矛','战斧'][i],wield(state)===i+1?'':'secondary')).join('')+'</div>':'')+'</div>'+
   (siege.wave>=4?'<div class="row">'+icon(talents[siege.talent-1]?.[0]||'crest')+'<div>专长 · '+(talents[siege.talent-1]?.[1]||'待选择')+'<small>'+(talents[siege.talent-1]?.[2]||'免费选择一项专长')+'</small></div>'+action('talents',siege.active?'白天更换':'选择','',siege.active)+'</div>':'')+
   upgrades.map(u=>{
   const [id,label,benefit]=u,n=cost(u),max=state[id]===3
   const detail=id==='axe'&&state.axe>=2?'每斧 4 木 · 挥斧提速 35%':benefit
   return `<div class="row">${icon(id)}<div>${label}　Lv.${state[id]+1}<small>${detail}</small></div>${action(id,max?'已满级':icon('gold')+n,'',max||state.gold<n)}</div>`
  }).join('')+action('back','返回营地')
 }else if(page==='win'){
  s='<div class="medal">'+icon('crest')+'</div><h2>雪原灯塔已点亮！</h2><p>5 座建筑全部建成，两位伐木工已入驻。<br>救援队正沿着灯光赶来。</p><p class="forecast">守住第 '+state.rescueNight+' 夜，接应最后 3 人</p><p>营地仍可举办篝火庆典，赚取抢修金币。</p>'+action('back','准备接应')
 }else if(page==='reset'||page==='eraseCorrupt'){
  s='<h2>重新开局？</h2><p>将清除本机的营地、木材和装备进度。</p>'+action('pause','取消','secondary')+action('erase','确认重新开始')
 }else{
  s='<h2>游戏暂停</h2><p>点目标自动前往，或用摇杆、WASD、方向键移动。<br>停在树边砍伐，点工地或走进工地停下交付。<br>点熊追击，近身自动攻击。按空格敲鼓，H 回屋。<br>屋内每秒恢复 '+healRate+' 点生命。倒下后回屋，战斗继续。</p>'+
   '<p>第 2 天起可去西桥救援，天黑前送回篝火。<br>第 3 夜起两面受敌，冲撞蓄力时敲鼓打断。<br>守过第 3 夜后，可在升级菜单选专长。</p>'+
   '<p class="forecast">'+(state.finishNight?'第 '+state.finishNight+' 夜完成救援 · 无尽守营':state.rescueNight?'接应救援队 · 守住第 '+state.rescueNight+' 夜':'建成灯塔，再守一夜 · 最早第 6 夜通关')+'</p>'+
   '<p>已守住 '+(siege.wave-1)+' 夜　·　击退 '+siege.kills+' 只熊　·　救回 '+state.saved+' 人<br>累计采集 '+state.total+' 木　·　庆典 '+state.feasts+' 次　·　最低火量 '+state.lowFire+'</p>'+
   action('reset','重新开局','secondary')+action('back','继续游戏')+'<small class="version">雪松营地 · v0.17</small>'
 }
 $('content').innerHTML=s
 $('content').parentElement?.scrollTo(0,0)
}
$('content').onclick=e=>{
 const cmd=e.target.closest('button')?.dataset.cmd;if(!cmd)return
 if(cmd==='erase'||cmd==='recover'||cmd==='reload'){
  if(cmd==='reload'||(cmd==='erase'?store.reset():store.recover())){
   resetting=true;store.release();location.reload()
  }else if(storageIssue!=='conflict')$('saveAlert').hidden=false
  return
 }
 if(['reset','pause','eraseCorrupt','defense','shop'].includes(cmd))return show(cmd)
 if(cmd==='talents'&&!siege.active&&siege.wave>=4)return show('talents')
 if(/^talent[123]$/.test(cmd)&&!siege.active&&siege.wave>=4){
  siege.talent=Number(cmd.at(-1));chime();sync();show('');toast('已选专长 · '+talents[siege.talent-1][1]);return
 }
 if(/^equip[123]$/.test(cmd)){
  const id=Number(cmd.at(-1))
  if(id<=state.weapon){state.held=id;sync();show('shop')}
  return
 }
 if(cmd==='retry'){
  retry(siege);state.hp=maxHp;attackClock=0
  leaveHouse();sync();show('');chime();toast('篝火重燃 · 45 秒后重试');return
 }
 if(cmd==='weapon')return upgradeWeapon()
 if(cmd.startsWith('fort')){
  const i=Number(cmd.slice(-1))
  if(buyDefense(state,i)){
   const v=i<2?towerAt(i):{x:0,z:0}
   sync();show('');burst(v.x,v.z,18);chime()
   toast(['西弩塔就绪','东弩塔就绪','南北拒马就绪','营地已修复','工匠完成抢修','维修包已使用'][i])
  }
  return
 }
 if(cmd==='lumber'){show('');go(nearest(pos),'tree');return}
 if(cmd==='intercept'){
  show('');begin()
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
$('shop').onclick=$('weapon').onclick=()=>show('shop')
$('shelter').onclick=toggleShelter
$('defend').onclick=()=>show('defense')
$('defend').innerHTML=icon('shield')+'防御'
$('raid').onclick=()=>siege.active?intercept():siege.wait<=10?rally():show('defense')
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
const skyLight=new T.HemisphereLight(0xcdeaff,0xb0ccff,1.82)
scene.add(skyLight)
const sun=new T.DirectionalLight(0xfff1dd,2.24)
sun.castShadow=true
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:.1,far:64})
sun.shadow.normalBias=.022;sun.shadow.bias=-.00022;scene.add(sun,sun.target)
const updateDaylight=createDaylight(scene,sun,skyLight)
const tilt=.813,sin=Math.sin(tilt),cos=Math.cos(tilt)
let width,height,viewH,unit,cx=0,cz=.59,battleZoom=0,slowFrames=0,lowDetail=false
function resize(){
 width=innerWidth;height=innerHeight
 viewH=clamp(24.5*height/width,13.6,18)
 unit=height/viewH
 renderer.setPixelRatio(Math.min(devicePixelRatio,lowDetail?1:1.8,(lowDetail?1300:2100)/Math.max(width,height)));renderer.setSize(width,height)
 cam.left=-width/unit/2;cam.right=-cam.left;cam.top=viewH/2;cam.bottom=-cam.top;cam.updateProjectionMatrix()
}
addEventListener('resize',()=>{
 resize()
 // Resizing clears the WebGL drawing buffer, even while the simulation is paused.
 if(page){firstView=true;view(0)}
})
resize()
function project(x,y,z){return [width/2+(x-cx)*unit,height/2+((z-cz)*sin-y*cos)*unit]}
function place(el,x,y,z,limit=false){
 let [a,b]=project(x,y,z)
 if(limit){
  a=clamp(a,53,width-53)
  const bottom=width<=575?(siege.active&&a>width-122?245:170):120
  b=clamp(b,Math.min(244,height*.44),height-bottom)
 }
 el.style.transform='translate('+a+'px,'+b+'px) translate(-50%,-100%)'
}
landscape(scene)
const campfire=group(scene),fire=firepit(campfire),plot=construction(scene),houses=[],chimneys=[]
function build(id,x,z,animate=false){
 const g=group(scene,x,0,z)
 g.rotation.y=id===0?.25:id%2?-.23:.17
 building(g,id)
 const scale=g.scale.x
 const door=id<=3?{x:x+Math.sin(g.rotation.y)*1.88,z:z+Math.cos(g.rotation.y)*1.88}:null
 houses.push({g,id,x,z,scale,door,birth:animate?time:-10})
 if([0,1,3].includes(id))chimneys.push(new T.Vector3(-.97,3.49,-.49).applyAxisAngle(new T.Vector3(0,1,0),g.rotation.y).add(g.position))
}
build(0,home.x,home.z)
for(let j=0;j<state.stage;j++)build(j+1,tasks[j][1],tasks[j][2])
const trees=[],stumps=group(scene),treeGrid=new Map()
// Keep forest IDs stable when buildings or cosmetic effects consume random numbers.
let forestSeed=13579
function forestRandom(){
 forestSeed=(Math.imul(1664525,forestSeed)+1013904223)>>>0
 return forestSeed/4294967296
}
const cell=(x,z)=>Math.floor(x)*128+Math.floor(z)
function addTree(x,z,s){
 const g=pine(scene,x,z,s,Math.floor(forestRandom()*6))
 const stump=group(stumps,x,0,z)
 cyl(stump,0x693723,0,.175,0,.235,.35,.89,8);cyl(stump,0xf7b265,0,.355,0,.181,.02,1,8)
 soft(scene,x,z,.99*s,.86*s,0x3a5684,.45)
 const tree={id:trees.length,x,z,g,s,hp:6,respawn:0,fall:0,shake:0}
 trees.push(tree)
 // Cache only the trunks that could block a given pathfinding cell.
 for(let i=Math.floor(x-.51);i<=x+.51;i++)for(let j=Math.floor(z-.51);j<=z+.51;j++){
  const key=cell(i,j)
  if(!treeGrid.has(key))treeGrid.set(key,[])
  treeGrid.get(key).push(tree)
 }
}
for(const a of [
 [2.96,4.57,.97],[-3.26,4.93,1.08],[-5.71,3.56,.83],[-7.52,4.9,1.25],[6.44,3.25,1.09],[7.92,4.62,.81],
 [-9.62,-2.87,1.15],[-10.39,-.98,.78],[9.88,-1.94,1.23],[9.44,.28,.86],
 [-3.04,-3.11,.94],[3.22,-3.61,1.02],[-7.97,-5.57,.92],[7.47,-5.69,1.18],
 [-2.78,-10.83,1.18],[3.16,-12.98,.91],[-3.62,10.14,.94],[3.91,9.66,1.09]
])addTree(...a)
for(let i=0;i<1250;i++){
 const x=(forestRandom()*2-1)*(mapX-.32),z=(forestRandom()*2-1)*(mapZ-.32)
 if(Math.abs(riverX(z)-x)<1.95||Math.abs(x)<2.2||(Math.abs(x)<12.35&&Math.abs(z)<8.65))continue
 if(plots.some(([px,pz])=>Math.abs(px-x)<2.78&&Math.abs(pz-z)<2.95))continue
 if(trees.some(t=>(t.x-x)**2+(t.z-z)**2<1.67**2))continue
 addTree(x,z,.69+forestRandom()*.72)
}
bake(stumps,false)
const hero=lumberjack(scene),pos=hero.root.position;pos.set(.1,0,2.92);hero.turn.rotation.y=-.27
let inside=houses.find(h=>h.id===state.resting&&h.door),healing=0,wasInside
if(inside){pos.copy(inside.g.position);hero.root.visible=false}
const drawGuards=guardScene(scene,$('world'))
const drawExpedition=expeditionScene(scene),weaponFlash=strikeScene(scene)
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
  if(flakes[i+1]<0){flakes[i+1]=9;flakes[i]=cx+rnd()*38-19}
  if(flakes[i]>cx+19)flakes[i]-=38
  if(flakes[i]<cx-19)flakes[i]+=38
  if(flakes[i+2]>cz+19)flakes[i+2]-=38
  if(flakes[i+2]<cz-19)flakes[i+2]+=38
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
  }else if(!t.respawn){
   t.g.rotation.z=t.shake>time?.094*Math.sin((t.shake-time)*36):0
   const shrink=Math.abs(pos.x-t.x)<1.05*t.s&&pos.z<t.z-.24&&pos.z>t.z-t.s*3.1
   const s=t.s*(shrink?.38:1)
   if(Math.abs(t.g.scale.x-s)>.002)t.g.scale.setScalar(T.MathUtils.lerp(t.g.scale.x,s,Math.min(1,dt*9)))
  }
 }
}
function regrow(){
 for(const t of trees){
  if(!t.respawn||time<t.respawn||dist(pos,t)<=1.25||workers.some(w=>dist(w.pos,t)<=.85))continue
  t.g.visible=true;t.hp=6;t.respawn=0;t.fall=0;t.g.scale.setScalar(.04)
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
 if(Math.abs(x)>mapX||Math.abs(z)>mapZ||Math.hypot(x,z)<1.08)return true
 if(houses.some(h=>Math.abs(h.x-x)<(h.id>=4?1.15:1.62)&&Math.abs(h.z-z)<1.31))return true
 return !!treeGrid.get(cell(x,z))?.some(t=>t.hp&&(x-t.x)**2+(z-t.z)**2<.26)
}
// Search a compact grid only when a new destination is picked.
function route(v,goal,reach,metrics){
 // The fire pit is solid. Stop on its rim even when the centre was selected.
 const radius=Math.hypot(goal.x,goal.z)
 if(radius<1.08)reach=Math.max(reach,1.48-radius)
 const step=.39,start={x:v.x,z:v.z,i:0,j:0,d:dist(v,goal),n:0}
 let best=start
 const q=[start],seen=new Set([0])
 while(q.length&&seen.size<2400){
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
 if(metrics)metrics.visited=seen.size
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
function begin(){
 if(!state.started){state.started=true;clock.reset()}
 $('hint').style.opacity=0;audioStart()
}
function updateHealth(){
 const ratio=state.hp/maxHp*100+'%'
 $('lifeFill').style.width=ratio
 $('lifeText').textContent=state.hp+' / '+maxHp
 $('heroBar').firstChild.style.width=ratio
 $('vitals').classList.toggle('critical',state.hp<=30&&!inside)
 $('vitals').classList.toggle('resting',!!inside)
 if(wasInside!==!!inside){
  wasInside=!!inside
  $('shelter').innerHTML=inside?icon('exit')+'出屋':icon('home')+'回屋'
 }
 $('restLabel').textContent=state.hp===maxHp?'已恢复满血':'屋内恢复 +'+healRate+' / 秒'
}
function enterHouse(h,down=false){
 inside=h;state.resting=h.id;healing=0
 deliveryIntent=''
 destination=prey=aimTree=swingTree=null;swing=0
 keys.clear();release()
 hero.root.visible=false;pos.copy(h.g.position)
 $('treebar').hidden=true
 updateHealth();save()
 if(down)toast('生命耗尽，已送回小屋休养')
 beep(392,.28,'sine',.08);beep(523,.34,'sine',.08,.12)
}
function leaveHouse(){
 if(!inside)return
 // A player may leave immediately after being rescued, before the first healing tick.
 state.hp=Math.max(1,state.hp)
 pos.set(inside.door.x,.02,inside.door.z+.66)
 inside=null;state.resting=null;hero.root.visible=true
 hero.turn.rotation.y=0
 updateHealth();save()
}
function toggleShelter(){
 if(state.carrying)return toast('正在护送，先把雪橇送回篝火旁')
 begin()
 if(inside)return leaveHouse()
 const nearestDoor=houses.filter(h=>h.door).sort((a,b)=>dist(pos,a.door)-dist(pos,b.door))[0].door
 go(nearestDoor,'shelter')
}
function recover(dt){
 if(state.hp>=maxHp)return
 healing+=dt*healRate
 const n=Math.floor(healing)
 if(!n)return
 healing-=n;state.hp=Math.min(maxHp,state.hp+n)
 updateHealth()
 if(state.hp===maxHp){save();chime()}
}
const approach={tree:1.18,site:1.42,bear:.69,shelter:.46,ground:.28}
function go(v,kind='ground'){
 if(!v)return
 if(state.carrying&&kind==='shelter')return toast('正在护送，先把雪橇送回篝火旁')
 if(kind!=='bear'){keys.clear();release();prey=null;begin()}
 deliveryIntent=kind==='site'?'site':''
 if(kind==='tree'&&state.wood>=capacity()){
  destination=aimTree=null;show('full');return
 }
 leaveHouse()
 destination={v,kind,path:kind==='sled'?pathOverBridge(pos,v,route):route(pos,v,approach[kind])}
 aimTree=kind==='tree'?v:null
 if(kind!=='bear')beep(423,.11,'sine',.04,0,610)
}
function mission(){
 if(state.wood)go(site(),'site')
 else go(nearest(pos),'tree')
}
$('target').onclick=()=>go(site(),'site')
function rally(side=siege.wave===2||siege.wave>=3&&pos.z>0?1:-1){
 go({x:0,z:side*(gateZ+1.2)})
 toast('前往'+(side<0?'北':'南')+'门 · '+fronts(siege)+'将有 '+count(siege)+' 只熊')
}
$('rescue').onclick=()=>{
 if(!rescueOpen(state))return
 go(state.carrying?refuge:sledPoint,'sled')
 toast(state.carrying?'护送回营 · 入夜前抵达篝火':'前往西桥 · 找到雪橇后再点护送回营')
}
for(const [id,side] of [['north',-1],['south',1]]){
 $(id).onclick=()=>{
  const enemy=nextEnemy({enemies:siege.enemies.filter(b=>b.side===side)})
  if(enemy)intercept(enemy)
  else rally(side)
 }
}
$('mission').onclick=()=>{
 const cmd=firstNight(state)?.[2]
 if(cmd==='tree')go(nearest(pos),'tree')
 else if(cmd==='rally')rally()
 else if(cmd==='intercept')intercept()
 else if(cmd==='drum')drum(siege,combatEvent)
 else if(cmd==='choice'||cmd==='defense')show(cmd)
 else mission()
}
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
   // The delivery zone becomes solid when the building is finished.
   for(const v of [pos,...workers.map(w=>w.pos)]){
    if(Math.abs(v.x-x)<1.69&&Math.abs(v.z-z)<1.37)v.z=z+1.72
   }
   if(stageDone()){signal(state);show('win')}
  }
  for(const w of workers){w.path=null;w.target=null}
  burst(x,z,52);chime();destination=null;deliveryIntent=''
 }
 sync()
}
function fell(t,count,player){
 const amount=Math.min(count,t.hp)
 t.hp-=amount;t.shake=time+.24
 state.total+=amount
 if(player){
  state.wood+=amount;state.gold+=amount*(state.stage>=3?2:1)
  burst(t.x,t.z,7,true);fly(pos.x+.53,pos.z,'+'+amount+icon('wood'))
  beep(190,.128,'triangle',.27,0,56);beep(752,.15,'sine',.045,.11,1020)
  if(!siege.active&&state.wood>=capacity())toast('背包已满，可升级武器、建防御或交付木材')
 }
 if(!t.hp){
  t.fall=time;t.respawn=time+14;burst(t.x,t.z,12)
  if(player)beep(141,.39,'sawtooth',.036,.08,36)
 }
 if(player){
  sync()
  if(offerChoice())show('choice')
 }
 return amount
}
function face(model,x,z,dt){
 const a=model.turn.rotation.y,b=Math.atan2(x,z)-a
 model.turn.rotation.y+=Math.atan2(Math.sin(b),Math.cos(b))*Math.min(1,dt*18)
}
let prey=null,nextRoute=0,attackClock=0,flashUntil=0,previousHud='',savedAt=0
function bearPoint(b){return {x:b.x,z:bearZ(b)}}
function intercept(b){
 const next=b||nextEnemy(siege)
 if(!next)return
 if(next.delay>0){
  go({x:0,z:next.side*(gateZ+1.2)})
  toast('正在赶往'+(next.side<0?'北':'南')+'门，下一只熊即将出现')
  return
 }
 prey=next
 keys.clear();release();deliveryIntent=''
 aimTree=null;destination=null;nextRoute=0
 begin();leaveHouse()
}
function combatEvent(event,b,n){
 switch(event){
  case 'wound':
   if(inside)return
   siege.stats.wounds+=Math.min(state.hp,n)
   state.hp=Math.max(0,state.hp-n)
   flashUntil=time+.25
   fly(pos.x+.46,pos.z,'<span style="color:#ff7b73">−'+n+'</span>')
   beep(133,.28,'sawtooth',.087,0,36)
   if(!state.hp)enterHouse(houses[0],true)
   else{
    updateHealth();save()
    if(state.hp<=30&&state.hp+n>30)toast('生命值低，点「回屋」恢复')
   }
   break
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
   state.lowFire=Math.min(state.lowFire,siege.fire)
   flashUntil=time+.24;burst(0,0,6);beep(88,.34,'sawtooth',.094,0,25)
   fly(0,0,'<span style="color:#ff7342">篝火 −'+n+'</span>')
   break
  case 'drum':
   for(let j=0;j<3;j++)beep(151,.42,'triangle',.36,j*.16,31)
   toast('战鼓震退熊群！眩晕 2 秒')
   break
  case 'rush':
   toast((b.side<0?'北':'南')+'门即将遭到冲撞！'+(siege.drum>0?'靠近拦截':'敲鼓打断'))
   beep(264,.36,'triangle',.22,0,490);break
  case 'stop':
   fly(b.x,bearZ(b),'<span style="color:#89ffef">冲撞打断</span>');break
  case 'warn':
   toast('还有 10 秒！北极熊将从'+fronts(siege)+'袭来')
   beep(436,.66,'triangle',.2,0,213);break
  case 'start':
   if(destination?.kind==='sled')destination=null
   toast(state.carrying?'天黑了，雪橇未抵达 · 明天再试':siege.wave>=3?ramNotice(siege)+' · 留战鼓打断冲撞':'北极熊来袭！点熊迎击，敲战鼓击退')
   state.carrying=false
   beep(170,.89,'sawtooth',.074,0,62);break
  case 'clear':
   state.gold+=n;state.result=n;completeNight(state);chime()
   prey=null;if(destination?.kind==='bear')destination=null
   sync();show('result');break
  case 'lost':
   prey=null;destination=null;show('lost');beep(160,1,'triangle',.25,0,38);break
 }
 if(['lost','start','drum'].includes(event))save()
}
function hud(){
 const n=Math.ceil(siege.wait),left=siege.enemies.filter(b=>b.hp).length
 const cd=Math.ceil(siege.drum),danger=siege.active||n<=10
 const phase=dayPhase(siege)
 const next=siege.active?nextEnemy(siege):null
 const direction=next?next.side*(next.delay>0?2:1):0
 const open=rescueOpen(state),eta=open?rescueETA(state,pos):0
 const rush=siege.enemies.map(b=>b.hp?(b.target==='rush'?2:1):0).join('')
 const text=[phase.id,n,left,siege.wave,siege.fire,cd,state.wood,direction,siege.active,siege.failed,...siege.gate,...siege.towers,rush,eta,state.carrying,state.kit].join()
 $('shade').classList.toggle('strike',time<flashUntil)
 if(text===previousHud)return
 previousHud=text
 updateMission()
 $('rescue').hidden=!open
 if(open){
  $('rescue').classList.toggle('urgent',eta+1>=siege.wait)
  $('rescue').innerHTML=icon('sled')+'<span>'+(state.carrying?'护送回营':'西桥求救')+'<small>'+(state.carrying?'回程':'往返')+'约'+eta+'秒'+(state.kit?' · 包已满':' · 维修包')+'</small></span>'
 }
 for(const [id,side] of [['north',-1],['south',1]]){
  const btn=$(id)
  btn.hidden=!siege.active||siege.wave<3
  if(!btn.hidden){
   const gate=gateLabel(siege,side)
   btn.innerHTML=gate.label;btn.classList.toggle('urgent',gate.rush)
  }
 }
 $('raid').classList.toggle('danger',danger)
 $('shade').classList.toggle('danger',danger)
 const clock=Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
 $('bearIcon').innerHTML=icon(phase.id)
 const info=siege.active?'点击迎击':danger?'前往布防':state.kit?'有维修包':'建防御'
 $('alertText').innerHTML='第 '+siege.wave+' 天 · '+phase.name+'<b>'+(siege.active?'剩 '+left+' 只':clock)+'</b><small>篝火 '+siege.fire+' · '+info+'</small><i><em style="width:'+siege.fire+'%;'+(siege.fire<=35?'background:#ff5b40':'')+'"></em></i>'
 $('drum').hidden=!siege.active
 $('drum').disabled=!!cd
 $('drum').innerHTML=icon('drum')+(cd?cd+' 秒':'战鼓')
 $('defend').classList.toggle('ready',affordable(state))
}
function pursue(dt){
 attackClock=Math.max(0,attackClock-dt)
 if(!prey)return
 if(!prey.hp||!siege.active){
  prey=null
  if(destination?.kind==='bear')destination=null
  return
 }
 const p=bearPoint(prey)
 // Step inside the bear's contact radius to stop a charge even with a long spear.
 if(canReach(prey,pos,prey.target==='rush'?1.9:equipped().reach,siege)){destination=null;return}
 if(time>=nextRoute){
  go(p,'bear');nextRoute=time+.28
 }
}
function melee(dt,moving){
 const w=equipped(),close=b=>canReach(b,pos,w.reach,siege)
 const foe=prey&&close(prey)?prey:incoming(siege).filter(close).sort((a,b)=>dist(pos,bearPoint(a))-dist(pos,bearPoint(b)))[0]
 if(!foe)return false
 face(hero,foe.x-pos.x,bearZ(foe)-pos.z,dt)
 if(!attackClock){
  attackClock=w.period
  weaponFlash.hit(pos,foe.x,bearZ(foe),wield(state),time)
  strike(siege,pos,foe,wield(state),combatEvent)
 }
 hero.pose(time,moving,attackPhase(),Math.min(state.wood,8),wield(state))
 return true
}
function attackPhase(){
 return attackClock>0?clamp(.18+(equipped().period-attackClock)*2.3,0,1):0
}
let swing=0,swingTree=null
function control(dt){
 pursue(dt)
 const dx=stick.x+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))
 const dz=stick.z+Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'))
 const len=Math.hypot(dx,dz),speed=dt*5.6*(1+state.boot*.2)*(state.carrying?hauling:1)
 if(inside){
  if(len<=.08){recover(dt);return}
  leaveHouse()
 }
 const x=pos.x,z=pos.z
 if(len>.08){
  destination=null;aimTree=null;prey=null
  deliveryIntent='manual';stationary=0
  const s=speed/Math.max(1,len)
  if(!blocked(x+dx*s,z))pos.x+=dx*s
  if(!blocked(pos.x,z+dz*s))pos.z+=dz*s
  if(dz<0&&!state.carrying){
   const h=houses.find(h=>h.door&&dist(pos,h.door)<.52)
   if(h)return enterHouse(h)
  }
 }else if(destination){
  walk(pos,destination.path,speed)
  if(destination.kind==='shelter'&&dist(pos,destination.v)<.55){
   return enterHouse(houses.find(h=>h.door===destination.v))
  }
  if(!destination.path.length)destination=null
 }
 const moving=Math.hypot(x-pos.x,z-pos.z)>.0005
 pos.y=Math.abs(riverX(bridgeZ)-pos.x)<1.6&&Math.abs(pos.z-bridgeZ)<.9?.26:.02
 if(rescueOpen(state)){
  if(!state.carrying&&dist(pos,sledPoint)<1.02){
   state.carrying=true;destination=aimTree=null;deliveryIntent=''
   toast('找到旅人！点「护送回营」，天黑前送回篝火')
   beep(660,.24);save()
  }else if(state.carrying&&dist(pos,{x:0,z:0})<3.22&&collect(state)){
   if(destination?.kind==='sled')destination=null
   burst(pos.x,pos.z,20);chime();sync()
   toast('旅人已获救 · 防御菜单可用维修包')
  }
 }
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
  swing=0;swingTree=null;$('treebar').hidden=true;return
 }
 if(!at&&len<=.08&&!destination)deliveryIntent=''
 if(at&&len<=.08&&!moving&&!destination&&!prey)stationary+=dt
 else stationary=0
 if(stationary>0&&state.wood&&time>=delivery&&(deliveryIntent==='site'||deliveryIntent==='manual'&&stationary>=.55)){
  toss(pos);state.wood--;delivery=time+.093;give(1)
 }
 let tree=null
 if(!moving&&!destination&&!state.carrying&&(!at||aimTree?.hp)&&state.wood<capacity()){
  tree=aimTree?.hp&&dist(pos,aimTree)<1.76?aimTree:nearest(pos,1.67)
 }
 if(tree!==swingTree){swing=0;swingTree=tree}
 if(tree){
  face(hero,tree.x-pos.x,tree.z-pos.z,dt)
  const prev=swing
  swing+=dt*(state.stage>=4?2.625:2.1)*(state.axe===3?1.35:1)
  if(swing>=.69&&prev<.69)fell(tree,Math.min(state.axe+1,capacity()-state.wood),true)
  if(swing>=1)swing-=1
 }
 hero.pose(time,moving,tree?swing:attackPhase(),Math.min(state.wood,8),tree?0:wield(state))
 $('treebar').hidden=!tree
 if(tree)$('treebar').firstChild.style.width=(tree.hp/6*100)+'%'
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
 walk(v,w.path,dt*3.2)
 const moving=dist(v,{x,z})>.001
 if(moving)face(w.model,v.x-x,v.z-z,dt)
 else{
  face(w.model,target.x-v.x,target.z-v.z,dt)
  if(w.tree&&dist(v,w.tree)<1.8){
   w.swing+=dt*(state.stage>=4?1.11:.89)
   if(w.swing>=1){w.swing=0;w.wood+=fell(w.tree,1,false)}
  }else if(!w.tree&&w.wood&&dist(v,target)<1.72){
   const n=Math.min(w.wood,workerLimit()-state.paid)
   toss(v);w.wood-=n;give(n)
  }else{w.tree=null;w.path=null}
 }
 w.model.pose(time,moving,moving?0:w.swing,w.wood)
}
function captureWorld(){
 return {
  v:1,x:pos.x,z:pos.z,attackClock,healing,prey:prey?.hp?prey.id:null,
  workers:workers.map(w=>({x:w.pos.x,z:w.pos.z,wood:w.wood,swing:w.swing,tree:w.tree?.id??null})),
  trees:trees.filter(t=>t.hp<6).map(t=>[t.id,t.hp,Math.max(0,t.respawn-time)])
 }
}
function restoreWorld(world){
 if(world?.v!==1)return
 for(const [id,hp,remaining] of world.trees){
  const t=trees[id]
  if(!t)continue
  t.hp=hp
  if(hp===0){t.g.visible=false;t.respawn=Math.max(1e-6,remaining)}
 }
 // Grid diagonals can pass a fraction of a cell inside an obstacle.
 function restorePosition(v,{x,z}){
  if(!blocked(x,z)){v.set(x,.02,z);return}
  for(let i=0;i<8;i++){
   const a=x+.39*Math.cos(i*Math.PI/4),b=z+.39*Math.sin(i*Math.PI/4)
   if(!blocked(a,b)){v.set(a,.02,b);return}
  }
 }
 if(!inside)restorePosition(pos,world)
 healing=world.healing;attackClock=world.attackClock
 const target=siege.enemies[world.prey]
 if(!inside&&siege.active&&target?.hp)prey=target
 for(const [i,w] of workers.entries()){
  const a=world.workers[i]
  restorePosition(w.pos,a)
  w.wood=a.wood;w.swing=a.swing
  w.tree=trees[a.tree]?.hp?trees[a.tree]:null
  w.model.pose(time,false,0,w.wood)
 }
}
let firstView=true
function view(dt){
 const follow=(v,pad)=>Math.sign(v)*Math.max(0,Math.abs(v)-pad)
 let tx=follow(pos.x,clamp(cam.right-10.7,.3,4)),tz=.59+follow(pos.z-1.6,1.56)
 const k=firstView?1:1-Math.exp(-6.7*dt)
 firstView=false
 // Frame both approaches when possible, keeping the player in view.
 battleZoom+=((siege.active?1:0)-battleZoom)*Math.min(1,dt*3.9)
 const span=viewH+Math.max(0,19.4-viewH)*battleZoom
 if(Math.abs(span-cam.top*2)>.002){
  unit=height/span;cam.left=-width/unit/2;cam.right=-cam.left;cam.top=span/2;cam.bottom=-cam.top;cam.updateProjectionMatrix()
 }
 if(siege.active){
  const anchor=siege.wave===1?-3:siege.wave===2?2.5:-.83
  tx=follow(pos.x,clamp(cam.right-3.2,.7,7))
  // Keep the player, a nearby opponent and both health bars below the HUD.
  const margin=width<=575 ? .13 : height<600 ? .17 : .25
  tz=anchor+follow(pos.z-anchor,cam.top/sin*margin)
 }
 if(inside&&width<=575){tx=pos.x;tz=pos.z}
 cx+=(tx-cx)*k;cz+=(tz-cz)*k
 // Keep a margin for trees whose shadows fall across the edge of the view.
 for(const t of trees)t.g.castShadow=Math.abs(t.x-cx)<cam.right+3&&Math.abs(t.z-cz)<cam.top/sin+3
 sun.target.position.set(cx,0,cz);sun.position.set(cx-14,22,cz+10.5)
 cam.position.set(cx,sin*34,cz+cos*34);cam.lookAt(cx,0,cz)
 const phase=dayPhase(siege)
 updateDaylight(phase.id,phase.progress,time,cam)
 place($('target'),task()[1],stageDone()?1.96:.21,task()[2]+.24,true)
 $('target').hidden=siege.active||(!state.firstChoice&&!state.stage&&!state.paid&&siege.wave===1)
 hud();drawGuards(siege,time,place,prey)
 drawExpedition(rescueOpen(state),state.carrying,pos,time,stageDone()?houses[5]:null)
 weaponFlash.draw(time)
 guideTree=nearest(pos)
 const showGuide=!inside&&!siege.active&&!state.carrying&&guideTree&&!swingTree&&!destination&&!state.wood&&dist(pos,guideTree)>1.9
 $('guide').hidden=!showGuide
 if(showGuide){
  const [gx,gy]=project(guideTree.x,guideTree.s*3.31,guideTree.z),[hx,hy]=project(pos.x,1,pos.z)
  $('guide').hidden=Math.abs(gx-hx)<unit*.88&&Math.abs(gy-hy-30)<unit
  place($('guide'),guideTree.x,guideTree.s*3.31,guideTree.z)
 }
 if(swingTree)place($('treebar'),swingTree.x,swingTree.s*3.6,swingTree.z)
 $('heroBar').hidden=!!inside||!siege.active
 if(!$('heroBar').hidden)place($('heroBar'),pos.x,pos.y+2.55,pos.z)
 $('rest').hidden=!inside
 if(inside){
  if(width<=575&&height>=600){
   const y=Math.max(siege.active?308:271,height*.38)
   $('rest').style.transform='translate('+width/2+'px,'+y+'px) translate(-50%,-100%)'
  }else place($('rest'),inside.x,inside.id===2?2.8:3.45,inside.z)
 }
 ring.visible=!!destination
 if(destination){
  ring.position.set(destination.v.x,.124,destination.v.z)
  ring.scale.setScalar((destination.kind==='tree'?2.57:1)+.11*Math.sin(time*8))
 }
 if(time>toastTime)$('toast').style.opacity=0
 renderer.render(scene,cam)
}
function select(x,y){
 if(rescueOpen(state)&&!state.carrying){
  const [sx,sy]=project(sledPoint.x,.7,sledPoint.z)
  if(Math.hypot(x-sx,y-sy)<unit*1.2)return $('rescue').onclick()
 }
 let candidate=null,best=Infinity
 for(const b of incoming(siege)){
  const [px,py]=project(b.x,.92,bearZ(b))
  const d=Math.hypot(x-px,(y-py)*.61)
  if(d<unit*(b.boss?1.02:.81)&&d<best){candidate=b;best=d}
 }
 if(candidate){intercept(candidate);return}
 for(const h of houses){
  if(!h.door)continue
  const [a,b]=project(h.x,1.25*h.g.scale.y,h.z)
  if(Math.abs(x-a)<unit*1.66&&Math.abs(y-b)<unit*(1+.95*h.g.scale.y)){
   if(h===inside)leaveHouse()
   else go(h.door,'shelter')
   return
  }
 }
 for(const t of trees){
  if(!t.hp)continue
  const [a,b]=project(t.x,1.58*t.s,t.z),r=unit*t.s
  const d=((x-a)/(.99*r))**2+((y-b)/(1.32*r))**2
  if(d<=1&&d<best){best=d;candidate=t}
 }
 const v={x:cx+(x-width/2)/unit,z:cz+(y-height/2)/(unit*sin)}
 if(dist(v,site())<1.72)go(site(),'site')
 else if(candidate)go(candidate,'tree')
 else go({x:clamp(v.x,-mapX,mapX),z:clamp(v.z,-mapZ,mapZ)})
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
 if(!page&&e.code==='KeyH'&&!e.repeat){toggleShelter();return}
 if(!page&&e.code==='Space'&&siege.active){
  e.preventDefault();if(!e.repeat){audioStart();drum(siege,combatEvent)}
  return
 }
 if(page||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD'].includes(e.code))return
 e.preventDefault()
 if(!e.repeat){begin();keys.add(e.code)}
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>{keys.clear();release()})
function suspend(){
 keys.clear();release();clock.reset()
 save();store.release()
}
function resumeGame(){clock.reset();store.check()}
document.addEventListener('visibilitychange',()=>document.hidden?suspend():resumeGame())
addEventListener('pagehide',suspend)
addEventListener('pageshow',resumeGame)
addEventListener('storage',e=>{
 if(!document.hidden&&(e.key===storage||e.key===null))store.check()
})
document.addEventListener('pointerdown',audioStart,{passive:true})
$('guide').innerHTML='<span class="marker">'+icon('axe')+'</span>'
$('heart').innerHTML=icon('heart')
$('restIcon').innerHTML=icon('home')
function stepGame(dt){
 if(page||document.hidden)return false
 time+=dt
 if(!state.started)return
 inStep=true
 tick(siege,dt,combatEvent,inside?null:pos)
 if(!page)control(dt)
 for(const w of workers)if(!page)work(w,dt)
 regrow()
 inStep=false
 if(pendingSave||time-savedAt>=(siege.active?1:3)){savedAt=time;save()}
 return !page
}
const clock=fixedClock(stepGame,dt=>{
 // Reduce GPU cost only after repeated slow frames, never for a single stall.
 slowFrames=dt>.09?slowFrames+1:Math.max(0,slowFrames-1)
 if(!lowDetail&&slowFrames>=6){
  lowDetail=true
  sun.shadow.mapSize.set(1024,1024)
  sun.shadow.map?.dispose();sun.shadow.map=null
  resize()
 }
 effects(dt);view(dt)
})
function frame(now){
 if(!page&&!document.hidden)clock.frame(now)
 requestAnimationFrame(frame)
}
restoreWorld(state.world)
if(state.started)$('hint').style.opacity=0
hero.pose(time,false,0,Math.min(state.wood,8),wield(state))
sync()
uiReady=true
effects(0);view(0)
if(storageIssue||siege.failed||state.result||offerChoice())show(state.result?'result':'choice')
requestAnimationFrame(frame)
