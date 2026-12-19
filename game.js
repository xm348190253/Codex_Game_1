import {createGraphics} from '#graphics'
import {version} from './package.json'
import {treeLayout} from './tree-layout'
import {createNavigation} from './navigation'
import {travelPlanner} from './travel'
import {fitMarker} from './markers'
import {menuFocus} from './menus'
import {atlasPanel} from './atlas'
import {icon} from './icons'
import {restoreSiege,forecast,cats,catIn,gateZ,wallMax,bearZ,incoming,costs,startWave,retry,drum,tick,canReach,ready,repairsLeft,ramNotice,breached} from './siege'
import {mapX,mapZ,home,riverX,bridgeZ,inCamp,quarries,campfire,approach,walkSpeed,groundHeight,strideTime} from './world'
import {pads,towerName,survey,buildTowerAt,advanceTower,atPad,assignTower} from './towers'
import {arsenal,minePanel,towerRows,towerPanel,crewPanel} from './equipment'
import {fixedClock} from './clock'
import {openStorage} from './storage'
import {firstNight,nextEnemy,choicePanel,reportPanel,talentPanel,gateLabel,medalPanel} from './journey'
import {tasks,upgrades,weapons,weaponLock,craftRanged,forge,owns,evolved,powerOf,inRange,rangedTargets,rangedFocus,shoot,castSkill,defenseLock,affordable,buyDefense,canMend,crewJob,stocked,canHireRepair,repairGold,dayPhase,strike,talents,wield} from './progression'
import {signal,completeNight,rescueOpen,rescueETA,sledPoint,refuge,hauling,pathOverBridge,collect} from './rescue'
const $=id=>document.getElementById(id),clamp=(a,min,max)=>Math.max(min,Math.min(a,max))
const storage='cedar-camp-v1'
const focusMenu=menuFocus($('content'))
const maxHp=100,healRate=20
let storageIssue='',hasBackup=false,uiReady=false,resetting=false,inStep=false,pendingSave=false
const store=openStorage(storage,(type,backup)=>{
 if(type==='conflict'||type==='corrupt'){storageIssue=type;hasBackup=backup}
 else $('saveAlert').hidden=false
 if(uiReady&&storageIssue)show('storage')
})
const state={stage:0,paid:0,wood:0,stone:0,gold:0,bow:false,staff:false,forged:0,axe:0,bag:0,boot:0,muted:false,total:0,feasts:0,hp:maxHp,weapon:0,resting:null}
Object.assign(state,{lowFire:100,reserve:0,reserveFirst:false,saved:0,rescueWave:0,rescueNight:0,finishNight:0,carrying:false,kit:false},store.data)
const siege=state.siege=restoreSiege(state.siege)
signal(state)
state.lowFire=Math.min(state.lowFire,siege.fire)
if(!rescueOpen(state))state.carrying=false
state.started??=!!(state.stone||state.total||state.stage||state.resting!=null||siege.active||siege.wave>1||siege.wait<60)
state.firstChoice??=!!(state.stage||state.weapon||siege.towers.some(Boolean)||siege.wave>1)
if(!Number.isSafeInteger(state.result)||state.result<1||siege.active||siege.failed)state.result=0
state.talentDue=!!(siege.wave===4&&!siege.talent&&!siege.active&&(state.talentDue||state.result))
const equipped=()=>weapons[wield(state)],nextWeapon=()=>state.weapon<3?weapons[state.weapon+1]:null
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
let post=0,mine=null,mining=0,surveyArmed=false
const mines=quarries.map(q=>({...q,wait:0}))
let deliveryIntent='',stationary=0
const keys=new Set()
let pointer=null,stick={x:0,z:0}
function audioStart(){
 if(state.muted||typeof AudioContext==='undefined')return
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
function toast(s){$('toast').textContent=s;$('toast').style.opacity='1';toastTime=time+2.45;markerBounds=null}
function fly(x,z,msg){
 const d=document.createElement('div');d.className='fly';d.innerHTML=msg;$('world').append(d)
 place(d,x,2.05,z);setTimeout(()=>d.remove(),1050)
}
function offerChoice(){
 return !state.firstChoice&&!state.stage&&!state.paid&&!state.weapon&&siege.survey<0&&!siege.towers.some(Boolean)&&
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
 $('stone').innerHTML=icon('stone')+state.stone+'<small>采石</small>'
 $('gold').innerHTML=icon('gold')+state.gold
 $('level').textContent='Lv.'+(state.stage+1)
 $('progress').innerHTML=Array.from({length:6},(_,i)=>'<i class="'+(state.stage>=i?'on':'')+'"></i>').join('')
 updateMission()
 $('target').innerHTML='<span class="marker">'+icon('hammer')+'</span><span class="cost">'+icon('wood')+state.paid+' / '+task()[3]+'</span>'
 $('target').ariaLabel='前往'+task()[0]+'交付木材，进度 '+state.paid+' / '+task()[3]
 const w=equipped()
 $('shop').classList.toggle('ready',canUpgrade()||siege.wave>=4&&!siege.talent||upgrades.some(u=>state[u[0]]<3&&state.gold>=cost(u)))
 $('defend').classList.toggle('ready',affordable(state))
 $('weapon').classList.toggle('ready',canUpgrade())
 $('weapon').innerHTML=icon(w.icon)+'<span>'+w.name+(evolved(state,wield(state))?'★':'')+'<small>攻击 '+powerOf(state,wield(state))+'</small></span>'
 updateHealth()
 $('sound').innerHTML=icon(state.muted?'mute':'sound')
 $('sound').ariaPressed=String(!state.muted)
 const [,x,z]=task();plot.root.position.set(x,0,z);plot.root.visible=!stageDone()
 plot.stack.forEach((m,i)=>m.visible=i<Math.ceil(state.paid/task()[3]*6))
 save()
}
function show(name){
 if(storageIssue)name=name==='eraseCorrupt'&&storageIssue==='corrupt'?name:'storage'
 else if(siege.failed)name='lost'
 else if(!name&&state.talentDue&&page!=='talents')name='talents'
 const dismissTalent=page==='talents'&&name!=='talents'&&state.talentDue
 if(dismissTalent)state.talentDue=false
 const acknowledge=(page==='result'&&name!=='result'||page==='choice'&&name!=='choice')&&!storageIssue
 if(acknowledge){
  if(page==='result')state.result=0
  else state.firstChoice=true
 }
 const previous=focusMenu.before(page,name)
 page=name;keys.clear();release();clock.reset();$('overlay').hidden=!page
 $('game').inert=!!page
 $('close').hidden=page==='lost'||page==='storage'
 $('content').className=page
 if(acknowledge||dismissTalent){save();if(storageIssue)return}
 if(!page)return focusMenu.after(page,previous)
 const action=(cmd,s,cls='',disabled=false,label='')=>`<button class="action ${cls}" data-cmd="${cmd}" ${label?'aria-label="'+label+'" ':''}${disabled?'disabled':''}>${s}</button>`
 let s=''
 if(page==='storage'){
  s=storageIssue==='conflict'?'<h2>另一页正在使用存档</h2><p>本页已暂停保存。请先关闭其他游戏页，再载入最新进度。</p>'+action('reload','重新载入'):
   '<h2>存档无法读取</h2><p>原存档已保留。'+(hasBackup?'可恢复上一次有效进度。':'本机没有可用备份。')+'</p>'+
   (hasBackup?action('recover','恢复备份'):'')+action('eraseCorrupt','重新开局','secondary')
 }else if(page==='choice'){
  s=choicePanel(action)
 }else if(page==='talents'){
  s=talentPanel(siege,action)
 }else if(page==='medals'){
  s=medalPanel(state,action)
 }else if(page==='full'){
  s='<div class="medal">'+icon('wood')+'</div><h2>背包已满</h2><p>已保留 '+state.wood+' 根木材。想把它们用在哪里？</p>'+
   action('shop','升级武器','secondary')+action('defense','防御','secondary')+action('go','交付')
 }else if(page==='tower'){
  s=towerPanel(state,post,pos,action)
 }else if(page==='atlas'){
  s=atlasPanel(state,{pos,trees,houses,site:site(),mines,workers,destination})
 }else if(page==='mines'){
  s=minePanel(state,mines,inside?exitPoint(inside):pos,action,route,mine,mining)
 }else if(page==='defense'){
  const prices=costs(siege)
  const rows=['南北拒马','修复营地'].map((label,j)=>{
   const i=j+2,lv=siege.wall,price=prices[i]
   const hint=j===0?(lv>0&&lv<3?'升级后':'')+'每侧 '+Math.min(3,lv+1)*65+' 耐久':'篝火 +40 · 拒马各 +65'+(siege.active?'<br>今夜剩 '+repairsLeft(siege)+' 次':'')
   const lock=defenseLock(state,i),inStock=j===1&&stocked(state)
   const done=j===0?'满级':ready(siege)?'次数用尽':'完好'
   return '<div class="row">'+icon(j?'hammer':'wall')+'<div>'+label+(!j&&lv?' Lv.'+lv:'')+'<small>'+(lock||hint)+'</small></div>'+action('fort'+i,price==null?done:inStock?'用库存':(j?'修复':lv?'升级':'建造')+icon('wood')+price,'',!!lock||price==null||!inStock&&price>state.wood)+'</div>'
  }).join('')
  const hired=state.repairedWave===siege.wave
  const gates=siege.wall?'<br>北门 '+siege.gate[0]+'/'+wallMax(siege)+'　·　南门 '+siege.gate[1]+'/'+wallMax(siege):''
  s='<h2>营地防御</h2><p id="defenseInfo">木材 '+state.wood+' · 石头 '+state.stone+' · 金币 '+state.gold+' · 篝火 '+siege.fire+'/100'+gates+'</p>'+
   (state.stage?'<div class="stockpile">'+icon('wood')+' 维修库 '+state.reserve+' / 3 · '+(stocked(state)?'下次木材维修优先用库存':siege.active?'天亮后补充':state.reserveFirst?'工人正在优先补充':'工地备料后由工人补充')+'</div>':'')+rows+
   (state.stage>=3?'<div class="row">'+icon('gold')+'<div>工匠抢修<small>同等修复 · 每波一次</small></div>'+action('fort4',hired?'本波已用':!ready(siege)?'完好':'抢修'+icon('gold')+repairGold,'',!canHireRepair(state))+'</div>':'')+
   (state.kit?'<div class="row">'+icon('sled')+'<div>救援维修包<small>额外修复一次</small></div>'+action('fort5',ready(siege)?'免费维修':'完好','',!ready(siege))+'</div>':'')+
   towerRows(state,action)+'<p>第 '+siege.wave+' 波 · '+forecast(siege)+'<br>'+
   (siege.wave>=3?ramNotice(siege)+' · 蓄力时敲鼓或贴身拦截':'点熊追击，近身自动攻击，回屋疗伤。')+'<br>夜间木材维修限 '+(siege.talent===3?2:1)+' 次，白天不限。</p>'+
   action('lumber','去伐木','secondary')+action('intercept',siege.active?'迎击敌人':'提前迎战')
 }else if(page==='lost'||page==='result'){
  s=reportPanel(state,action)
 }else if(page==='plans'){
  const goal=state.finishNight?'已完成接应 · 无尽守营':state.rescueNight?'灯塔已亮 · 守住第 '+state.rescueNight+' 夜接应救援队':'点亮灯塔，再守一夜 · 最早第 6 夜通关'
  s='<h2>营地建设</h2><p class="forecast">'+goal+'</p>'+crewPanel(state,workers)+
   tasks.slice(0,stageDone()?6:5).map(([name,,,n,bonus],i)=>`<div class="row">${icon(i<state.stage?'crest':'hammer')}<div>${name}<small>${bonus}</small></div><strong>${i<state.stage?'已完成':i===state.stage?state.paid+' / '+n:n+' 木材'}</strong></div>`).join('')+
   '<p>每座建筑的最后 3 木需要你亲自交付。<br>已救回 '+state.saved+' 人 · '+(state.kit?'维修包 1 / 1，可在防御菜单使用':'第 2 天起救回旅人可得维修包')+'</p>'+action('go',state.wood?'前往交付':'前往伐木')
 }else if(page==='shop'){
  s=arsenal(state,action,canUpgrade())+
   (siege.wave>=4?'<div class="row">'+icon(talents[siege.talent-1]?.[0]||'crest')+'<div>专长 · '+(talents[siege.talent-1]?.[1]||'待选择')+'<small>'+(talents[siege.talent-1]?.[2]||'免费选择一项专长')+'</small></div>'+action('talents',siege.active?'白天更换':'选择','',siege.active)+'</div>':'')+
   upgrades.map(u=>{
   const [id,label,benefit]=u,n=cost(u),max=state[id]===3
   const detail=id==='axe'&&state.axe>=2?'每斧 4 木 · 挥斧提速 35%':benefit
   const name=max?label+'已满级':'升级'+label+' · '+n+' 金币'
   return `<div class="row">${icon(id)}<div>${label}　Lv.${state[id]+1}<small>${detail}</small></div>${action(id,max?'已满级':icon('gold')+n,'',max||state.gold<n,name)}</div>`
  }).join('')+action('back','返回营地')
 }else if(page==='win'){
  s='<div class="medal">'+icon('crest')+'</div><h2>雪原灯塔已点亮！</h2><p>5 座建筑全部建成，两位伐木工已入驻。<br>救援队正沿着灯光赶来。</p><p class="forecast">守住第 '+state.rescueNight+' 夜，接应最后 3 人</p><p>营地仍可举办篝火庆典，赚取抢修金币。</p>'+action('back','准备接应')
 }else if(page==='reset'||page==='eraseCorrupt'){
  s='<h2>重新开局？</h2><p>将清除本机的营地、木材和装备进度。</p>'+action('pause','取消','secondary')+action('erase','确认重新开始')
 }else{
  s='<h2>游戏暂停</h2><p>点目标自动前往，或用摇杆、WASD、方向键移动。<br>停在树边砍伐，点工地交付。<br>点敌人追击，武器自动攻击。<br>空格敲鼓，Q 放技能，R 维修，H 回屋。<br>点石头采矿，点回营或按 F 返回篝火旁。<br>防御接勘察任务，到塔位选塔。<br>第 5、10 夜小猫首领会召唤卫士。<br>屋内每秒恢复 '+healRate+' 点生命。倒下后回屋，战斗继续。</p>'+
   '<p>按 M 或点指南针打开雪原地图，查看路线、采矿或调度防御塔。<br>点塔可选择优先守哪扇门，在「建设」里可让工人先备维修木。</p>'+
   '<p>第 2 天起可去西桥救援，天黑前送回篝火。<br>第 3 夜起两面受敌，冲撞蓄力时敲鼓打断。<br>守过第 3 夜后，可在升级菜单选专长。</p>'+
   '<p class="forecast">'+(state.finishNight?'第 '+state.finishNight+' 夜完成救援 · 无尽守营':state.rescueNight?'接应救援队 · 守住第 '+state.rescueNight+' 夜':'建成灯塔，再守一夜 · 最早第 6 夜通关')+'</p>'+
   '<p>已守住 '+(siege.wave-1)+' 夜　·　击退 '+siege.kills+' 个敌人　·　救回 '+state.saved+' 人<br>累计采集 '+state.total+' 木　·　庆典 '+state.feasts+' 次　·　最低火量 '+state.lowFire+'</p>'+
   action('medals',icon('crest')+'营地勋章','secondary')+action('back','继续游戏')+
   '<div class="pauseFoot"><button data-cmd="reset">重新开局</button><small>雪松营地 · v'+version+'</small></div>'
 }
 $('content').innerHTML=s
 focusMenu.after(page,previous)
}
$('content').onclick=e=>{
 const cmd=e.target.closest('button')?.dataset.cmd;if(!cmd)return
 if(cmd==='erase'||cmd==='recover'||cmd==='reload'){
  if(cmd==='reload'||(cmd==='erase'?store.reset():store.recover())){
   resetting=true;store.release();location.reload()
  }else if(storageIssue!=='conflict')$('saveAlert').hidden=false
  return
 }
 if(['reset','pause','eraseCorrupt','defense','shop','medals','mines'].includes(cmd))return show(cmd)
 if(page==='atlas'&&['mapHome','mapRescue','mapNorth','mapSouth'].includes(cmd)){
  show('')
  if(page)return
  if(cmd==='mapRescue'||cmd==='mapHome'&&state.carrying)return $('rescue').onclick()
  if(cmd==='mapHome')return go(campfire,'camp')
  return $(cmd==='mapNorth'?'north':'south').onclick()
 }
 if(page==='plans'&&workers.length&&(cmd==='planSite'||cmd==='planStock')){
  state.reserveFirst=cmd==='planStock'
  save();show('plans');beep(554)
  return
 }
 if(cmd==='talents'&&!siege.active&&siege.wave>=4)return show('talents')
 if(/^talent[123]$/.test(cmd)&&!siege.active&&siege.wave>=4){
  siege.talent=Number(cmd.at(-1));chime();sync();show('');toast('已选专长 · '+talents[siege.talent-1][1]);return
 }
 if(/^equip[0-5]$/.test(cmd)){
  if(equip(Number(cmd.at(-1))))show('shop')
  return
 }
 if(/^craft[45]$/.test(cmd)||cmd==='forge'){
  if(cmd==='forge'?forge(state,wield(state)):craftRanged(state,Number(cmd.at(-1)))){
   state.firstChoice=true;chime();sync();show('shop')
  }
  return
 }
 if(/^mine[0-5]$/.test(cmd))return goMine(mines[Number(cmd.at(-1))])
 if(/^survey[0-3]$/.test(cmd))return startSurvey(Number(cmd.at(-1)))
 if(/^post[0-3]$/.test(cmd)){
  post=Number(cmd.at(-1))
  if(siege.towers[post])show('tower')
  return
 }
 if(page==='tower'&&/^focus(N|S|Auto)$/.test(cmd)){
  if(assignTower(siege,post,cmd==='focusN'?-1:cmd==='focusS'?1:0)){
   save();show('tower');beep(659)
  }
  return
 }
 if(page==='tower'&&(/^(build[0-2]|raise|branch[12])$/.test(cmd))){
  const built=cmd.startsWith('build')
  if(built?buildTowerAt(state,post,Number(cmd.at(-1)),pos):advanceTower(state,post,cmd==='raise'?0:Number(cmd.at(-1)))){
   const pad=pads[post]
   chime();sync();show(built?'':'tower');burst(pad.x,pad.z,18)
   toast(pad.name+' · '+towerName(siege,post)+' 就绪')
  }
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
   sync();show('');burst(0,0,18);chime()
   toast(['南北拒马就绪','营地已修复','工匠完成抢修','维修包已使用'][i-2])
  }
  return
 }
 if(cmd==='lumber'){show('');go(nearest(pos),'tree');return}
 if(cmd==='intercept'){
  show('')
  if(page)return
  begin()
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
$('stone').onclick=()=>show('mines')
$('atlasBtn').innerHTML=icon('compass')+'<span>地图</span>'
$('atlasBtn').onclick=()=>show('atlas')
$('boss').onclick=()=>{const b=catIn(siege);if(b)intercept(b)}
$('skill').onclick=()=>{
 if(page||!siege.active||siege.skill||wield(state)<4)return
 if(!castSkill(state,inside?null:pos,combatEvent))return toast(inside?'先出屋再释放技能':'射程内暂无敌人')
 hud();save()
}
$('defend').innerHTML=icon('shield')+'防御'
$('raid').onclick=()=>siege.active?intercept():siege.wait<=10?rally():show('defense')
$('drum').onclick=()=>drum(siege,combatEvent)
$('mend').onclick=()=>{
 if(page||!siege.active||!canMend(state))return
 const fromStock=stocked(state)
 if(!buyDefense(state,3))return
 sync();hud();chime();burst(0,0,12)
 toast('营地已修复 · '+(fromStock?'库存':'背包')+' −3 木')
}
$('plans').onclick=$('camp').onclick=()=>show('plans')
$('pause').onclick=()=>show('pause')
$('sound').onclick=()=>{state.muted=!state.muted;audioStart();beep(662);sync()}
$('crest').innerHTML=icon('crest');$('pause').innerHTML=icon('pause')
$('plans').innerHTML=icon('plans')+'建设';$('shop').innerHTML=icon('shop')+'升级'
const canvas=$('scene')
let graphicsInterrupted=false
const trees=treeLayout(riverX),houses=[],felled=new Set()
const graphics=createGraphics(canvas,$('world'),siege,trees,houses,mines)
const {plot,weaponFlash,burst}=graphics
const toss=v=>graphics.toss(v,site(),time)
const tilt=.813,sin=Math.sin(tilt),cos=Math.cos(tilt),cam={}
let width,height,viewH,unit,cx=0,cz=.59,battleZoom=0,slowFrames=0,lowDetail=false
let markerBounds=null,viewDirty=true
function plotBounds(){
 if(!markerBounds){
  const ids=['camp','wood','stone','gold','pause','sound','atlasBtn','mission','raid','north','south','rescue','homebound','pad','vitals','defend','plans','shop','drum','skill','boss','mend']
  if(!state.started)ids.push('hint')
  const avoid=ids
   .map(id=>$(id).getBoundingClientRect()).filter(r=>r.width&&r.height)
  const toast=$('toast')
  if(toast.style.opacity==='1'){
   // On the smallest phones a boss, both gates and a return button
   // can fill a whole row. Wrap the text before covering a control.
   for(const limit of ['','168px','120px','92px']){
    toast.style.maxWidth=limit
    const r=toast.getBoundingClientRect()
    const x=r.left+r.width/2-(toast.dx||0),y=r.top+r.height-(toast.dy||0)
    const at=fitMarker(x,y,r.width,r.height,width,height,avoid,limit!=='92px')
    if(!at)continue
    const [a,b]=at
    toast.dx=a-x;toast.dy=b-y
    toast.style.translate=toast.dx+'px '+toast.dy+'px'
    avoid.push({left:a-r.width/2,right:a+r.width/2,top:b-r.height,bottom:b})
    break
   }
  }
  markerBounds={avoid}
 }
 return markerBounds
}
function resize(){
 markerBounds=null;viewDirty=true
 width=innerWidth;height=innerHeight
 viewH=clamp(24.5*height/width,13.6,18)
 unit=height/viewH
 graphics.resize(width,height,lowDetail)
 cam.right=width/unit/2;cam.top=viewH/2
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
  const bounds=plotBounds(),guide=el===$('guide')
  const {width:w,height:h}=bounds[el.id]??=el.getBoundingClientRect()
  // The guide bobs eight pixels above its anchor. Also reserve the moving
  // construction marker without forcing the browser to lay it out every frame.
  const avoid=guide&&bounds.plot?[...bounds.avoid,bounds.plot]:bounds.avoid
  const anchor=fitMarker(a,b,w,h+(guide?8:0),width,height,avoid)
  a=anchor[0];b=anchor[1]
  if(!guide)bounds.plot={left:a-w/2,right:a+w/2,top:b-h,bottom:b}
 }
 // The eased camera can keep moving by less than a pixel for hundreds of frames.
 a=Math.round(a*10)/10;b=Math.round(b*10)/10
 if(el.lastX===a&&el.lastY===b)return
 el.lastX=a;el.lastY=b
 el.style.transform='translate('+a+'px,'+b+'px) translate(-50%,-100%)'
}
function build(id,x,z,animate=false){
 const angle=id===0?.25:id%2?-.23:.17
 const g=graphics.house(id,x,z,angle)
 const scale=g.scale.x
 const door=id<=3?{x:x+Math.sin(angle)*1.88,z:z+Math.cos(angle)*1.88}:null
 houses.push({g,id,x,z,scale,door,birth:animate?time:-10})
}
build(0,home.x,home.z)
for(let j=0;j<state.stage;j++)build(j+1,tasks[j][1],tasks[j][2])
const navigation=createNavigation(trees,houses)
const {nearest,harvestTarget,blocked,clearStep,route}=navigation
const travel=travelPlanner(route)
function invalidate(){navigation.invalidate();travel.invalidate()}
const hero=graphics.actor(false),pos=hero.root.position;pos.set(.1,0,2.92);hero.turn.rotation.y=-.27
let inside=houses.find(h=>h.id===state.resting&&h.door),healing=0,wasInside
if(inside){pos.copy(inside.g.position);hero.root.visible=false}
const workers=[]
function hire(){
 const model=graphics.actor(true)
 model.root.position.set(workers.length?-2:2,0,1)
 workers.push({model,pos:model.root.position,wood:0,tree:null,swing:0})
}
if(state.stage>=1)hire();if(state.stage>=2)hire()
function regrow(){
 let changed=false
 for(const t of felled){
  if(time<t.respawn||dist(pos,t)<=1.25||workers.some(w=>dist(w.pos,t)<=.85))continue
  t.g.visible=true;t.hp=6;t.respawn=0;t.fall=0;t.g.scale.setScalar(.04)
  changed=true;felled.delete(t)
 }
 if(!changed)return
 invalidate()
 if(destination)destination.path=makePath(destination.v,destination.kind)
 for(const w of workers)w.path=null
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function walk(v,plan,delta){
 while(plan.length&&delta>0){
  const n=plan.at(-1),d=dist(v,n)
  if(d<=delta){v.x=n.x;v.z=n.z;plan.pop();delta-=d}
  else{v.x+=(n.x-v.x)*delta/d;v.z+=(n.z-v.z)*delta/d;break}
 }
}
function site(){return {x:task()[1],z:task()[2]}}
function begin(){
 if(!state.started){state.started=true;clock.reset();markerBounds=null}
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
 destination=prey=aimTree=swingTree=mine=null;swing=0
 keys.clear();release()
 hero.root.visible=false;pos.copy(h.g.position)
 $('treebar').hidden=true
 updateHealth();save()
 if(down)toast('生命耗尽，已送回小屋休养')
 beep(392,.28,'sine',.08);beep(523,.34,'sine',.08,.12)
}
function exitPoint(h){return {x:h.door.x,z:h.door.z+.66}}
function leaveHouse(){
 if(!inside)return
 // A player may leave immediately after being rescued, before the first healing tick.
 state.hp=Math.max(1,state.hp)
 const exit=exitPoint(inside)
 pos.set(exit.x,.02,exit.z)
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
function equip(id){
 if(!owns(state,id))return false
 state.held=id;sync();return true
}
function startSurvey(i){
 if(state.carrying)return toast('请先护送旅人回营')
 if(!survey(siege,i))return
 show('')
 if(page)return
 go(pads[i],'survey');surveyArmed=true;save()
 toast('勘察'+pads[i].name+' · 到达旗帜后选择塔型')
}
function goMine(q){
 if(q.wait||state.carrying)return
 show('')
 if(page)return
 if(mine===q)return
 go(q,'mine')
 toast('前往'+q.name+'矿脉 · 停下开采')
}
$('homebound').onclick=()=>{
 if(page||inside)return
 if(state.carrying)return $('rescue').onclick()
 if(!mine&&dist(pos,campfire)<=approach.camp||destination?.kind==='camp')return
 go(campfire,'camp')
 toast('返回篝火旁 · 保留背包物资')
}
function makePath(v,kind){
 return kind==='sled'?pathOverBridge(pos,v,route):route(pos,v,approach[kind])
}
function go(v,kind='ground'){
 if(!v)return
 if(state.carrying&&kind==='shelter')return toast('正在护送，先把雪橇送回篝火旁')
 if(kind!=='survey')surveyArmed=false
 if(kind!=='bear'){keys.clear();release();prey=null;begin();mining=0;mine=kind==='mine'?v:null}
 deliveryIntent=kind==='site'?'site':''
 if(kind==='tree'&&state.wood>=capacity()){
  destination=aimTree=null;show('full');return
 }
 leaveHouse()
 destination={v,kind,path:makePath(v,kind)}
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
 toast('前往'+(side<0?'北':'南')+'门 · '+forecast(siege))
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
 else if(cmd==='survey')startSurvey(siege.survey)
 else if(cmd==='rescue')$('rescue').onclick()
 else if(cmd==='rally')rally()
 else if(cmd==='intercept')intercept()
 else if(cmd==='drum')drum(siege,combatEvent)
 else if(cmd==='choice'||cmd==='defense'||cmd==='lost')show(cmd)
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
   state.stage++;build(state.stage,x,z,true);invalidate();houses.at(-1).g.scale.y=.001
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
  felled.add(t);invalidate()
  t.fall=time;t.respawn=inCamp(t)?Infinity:time+14;burst(t.x,t.z,12)
  if(player)beep(141,.39,'sawtooth',.036,.08,36)
 }
 if(player){
  if(!t.hp||state.wood>=capacity())aimTree=null
  sync()
  if(offerChoice())show('choice')
 }
 return amount
}
function face(model,x,z,dt){
 const a=model.turn.rotation.y,b=Math.atan2(x,z)-a
 model.turn.rotation.y+=Math.atan2(Math.sin(b),Math.cos(b))*Math.min(1,dt*18)
}
let prey=null,nextRoute=0,attackClock=0,flashUntil=0,previousHud=[],savedAt=0
function bearPoint(b){return {x:b.x,z:bearZ(b)}}
function intercept(b){
 const next=b||nextEnemy(siege)
 if(!next)return
 if(next.delay>0){
  go({x:0,z:next.side*(gateZ+1.2)})
  toast('正在赶往'+(next.side<0?'北':'南')+'门，下一名敌人即将出现')
  return
 }
 prey=next
 keys.clear();release();deliveryIntent=''
 aimTree=mine=null;destination=null;nextRoute=0;surveyArmed=false
 begin();leaveHouse()
}
function combatEvent(event,b,n,radius){
 switch(event){
  case 'wound':
   if(inside)return
   n=Math.min(state.hp,n)
   siege.stats.wounds+=n
   state.hp-=n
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
  case 'blast':
   graphics.blast(b.x,bearZ(b),n,radius,time)
   burst(b.x,bearZ(b),8);break
  case 'skill':
   if(n===5)graphics.blast(pos.x,pos.z,'ice',weapons[n].reach,time)
   toast(weapons[n].skill+'！'+(n===4?'齐射范围内敌人':'范围冻结'))
   for(const foe of incoming(siege))if(foe.frozen)burst(foe.x,bearZ(foe),7)
   beep(480,.6,'sine',.14,0,1240);break
  case 'summon':
   toast(cats[b.cat].name+'召唤了'+cats[b.cat].guard+'！'+(b.side>0?'南':'北')+'门注意')
   burst(b.x,bearZ(b),24);beep(590,.64,'triangle',.23,0,110);save();break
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
   toast('战鼓击退敌人！眩晕 2 秒')
   break
  case 'rush':
   toast((b.side<0?'北':'南')+'门即将遭到冲撞！'+(siege.drum>0?'靠近拦截':'敲鼓打断'))
   beep(264,.36,'triangle',.22,0,490);break
  case 'stop':
   fly(b.x,bearZ(b),'<span style="color:#89ffef">冲撞打断</span>');break
  case 'warn':
   toast('还有 10 秒！'+forecast(siege))
   beep(436,.66,'triangle',.2,0,213);break
  case 'start':
   if(deliveryIntent==='manual')deliveryIntent=''
   if(destination?.kind==='sled')destination=null
   toast(state.carrying?'天黑了，雪橇未抵达 · 明天再试':cats[siege.wave]?cats[siege.wave].name+'来袭！点击血条追踪首领':siege.wave>=3?ramNotice(siege)+' · 留战鼓打断冲撞':'北极熊来袭！点熊迎击，敲战鼓击退')
   state.carrying=false
   beep(170,.89,'sawtooth',.074,0,62);break
  case 'clear':
   state.gold+=n;state.result=n;completeNight(state);chime()
   if(siege.wave===4&&!siege.talent)state.talentDue=true
   prey=null;if(destination?.kind==='bear')destination=null
   sync();show('result');break
  case 'lost':
   prey=destination=aimTree=swingTree=mine=null
   deliveryIntent='';surveyArmed=false;stationary=delivery=swing=mining=0
   $('treebar').hidden=true
   show('lost');beep(160,1,'triangle',.25,0,38);break
 }
 if(['lost','start','drum'].includes(event))save()
}
// The compass and charge timers can change faster than the main HUD.
// Keep frequent updates local, without reparsing unrelated SVG icons.
function setLabel(el,html){
 if(el.lastLabel===html)return
 el.lastLabel=html;el.innerHTML=html
}
function tripHud(){
 const returning=destination?.kind==='camp'
 const radius=Math.hypot(pos.x,pos.z)
 const away=!inside&&!state.carrying&&(returning||!!mine||radius>=8)
 const btn=$('homebound')
 if(btn.hidden!==!away){markerBounds=null;btn.hidden=!away}
 if(!away)return
 const heading=Math.round(Math.atan2(-pos.x,pos.z)*8/Math.PI)
 const {seconds,spare}=travel.homeBudget(state,pos,destination,mine,mining,time)
 const urgent=!siege.active&&spare<=1
 const detail=mine&&!siege.active?'采完'+(spare<0?'晚':'余')+Math.abs(spare)+' 秒':
  Math.ceil(radius)+' 米 · '+seconds+' 秒'
 const html='<i style="transform:rotate('+(heading*22.5)+'deg)" aria-hidden="true"></i><span>'+
  (returning?'返程中':urgent?'立即回营':'回营')+'<small>'+detail+'</small></span>'
 btn.classList.toggle('urgent',urgent)
 if(btn.lastLabel!==html){setLabel(btn,html);markerBounds=null}
}
function gateHud(id,side){
 const btn=$(id)
 btn.hidden=!siege.active||siege.wave<3
 if(btn.hidden)return
 const gate=gateLabel(siege,side)
 setLabel(btn,gate.label)
 btn.classList.toggle('urgent',gate.rush)
 btn.classList.toggle('breached',gate.inside)
}
function hud(phase=dayPhase(siege)){
 tripHud()
 const n=Math.ceil(siege.wait)
 const cd=Math.ceil(siege.drum),danger=siege.active||n<=10
 const next=siege.active?nextEnemy(siege):null
 const direction=next?next.side*(next.delay>0?2:1):0
 const open=rescueOpen(state),eta=open?travel.rescueSeconds(state,inside?exitPoint(inside):pos,time):0
 const boss=catIn(siege),cast=Math.ceil(boss?.cast||0),skill=Math.ceil(siege.skill)
 const effect=boss?.frozen?'冻结':boss?.stun?'眩晕':''
 const canAim=equipped().skill&&!inside&&!skill
 let rush=0,left=0,targets=0,charging=false
 for(const b of siege.enemies)if(b.hp){
  left++
  if(b.target==='rush')charging=true
  if(canAim&&inRange(b,pos,wield(state)))targets++
  rush|=(b.target==='rush'?2:breached(b)?3:1)<<(2*b.id)
 }
 if(charging){gateHud('north',-1);gateHud('south',1)}
 const fields=[phase.id,n,left,siege.wave,siege.fire,cd,state.wood,direction,siege.active,siege.failed,
  boss?.hp,cast,wield(state),skill,!!inside,siege.survey,siege.towers[2],siege.towers[3],effect,targets,
  siege.gate[0],siege.gate[1],siege.towers[0],siege.towers[1],rush,eta,state.carrying,state.kit,state.reserve,siege.stats.repairs,siege.talent]
 $('shade').classList.toggle('strike',time<flashUntil)
 if(fields.every((value,i)=>value===previousHud[i]))return
 previousHud=fields
 markerBounds=null
 updateMission()
 $('boss').hidden=!boss
 if(boss){
  $('santa').hidden=boss.cat!==5;$('ginger').hidden=boss.cat!==10
  $('bossName').textContent=cats[boss.cat].name+'　'+boss.hp+' / '+boss.max
  $('bossLife').style.width=boss.hp/boss.max*100+'%'
  $('bossCast').textContent=cast?(effect?effect+'中 · 召唤暂停':'召唤'+cats[boss.cat].guard+' · '+cast+' 秒'):'卫士已出动 · 点击追踪'
 }
 $('skill').hidden=!siege.active||!equipped().skill
 if(!$('skill').hidden){
  $('skill').disabled=!!skill||!!inside
  const count=canAim?'<b>'+targets+' 只</b>':''
  $('skill').classList.toggle('inRange',targets>0)
  setLabel($('skill'),icon(equipped().icon)+(skill?skill+' 秒':equipped().skill)+count)
 }
 $('rescue').hidden=!open
 if(open){
  $('rescue').classList.toggle('urgent',eta+1>=siege.wait)
  $('rescue').innerHTML=icon('sled')+'<span>'+(state.carrying?'护送回营':'西桥求救')+'<small>'+(state.carrying?'回程':'往返')+'约'+eta+'秒'+(state.kit?' · 包已满':' · 维修包')+'</small></span>'
 }
 if(!charging){gateHud('north',-1);gateHud('south',1)}
 $('raid').classList.toggle('danger',danger)
 $('shade').classList.toggle('danger',danger)
 const clock=Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
 $('bearIcon').innerHTML=icon(phase.id)
 const info=siege.failed?'等待重燃':siege.active?'点击迎击':danger?'前往布防':state.kit?'有维修包':'建防御'
 const status=siege.failed?'已失守':siege.active?'剩 '+left+' 只':clock
 $('alertText').innerHTML='第 '+siege.wave+' 天 · '+phase.name+'<b>'+status+'</b><small>篝火 '+siege.fire+' · '+info+'</small><i><em style="width:'+siege.fire+'%;'+(siege.fire<=35?'background:#ff5b40':'')+'"></em></i>'
 $('mend').hidden=!siege.active||!canMend(state)
 if(!$('mend').hidden)$('mend').innerHTML=icon('hammer')+'<span>维修<small>'+(stocked(state)?'库存':'背包')+' 3 木</small></span>'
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
 // A charge needs physical contact on the same side of the barricade.
 const w=equipped(),blocking=prey.target==='rush'
 const reached=w.skill&&!blocking?dist(pos,p)<=w.reach:canReach(prey,pos,blocking?1.9:w.reach,siege)
 if(reached){destination=null;return}
 if(time>=nextRoute){
  go(p,'bear');nextRoute=time+.28
 }
}
function autoAttack(dt,moving){
 const id=wield(state),w=weapons[id],close=b=>canReach(b,pos,w.reach,siege)
 const targets=w.skill?rangedTargets(siege,pos,id):incoming(siege).filter(close).sort((a,b)=>dist(pos,bearPoint(a))-dist(pos,bearPoint(b)))
 const foe=targets.includes(prey)?prey:w.skill?rangedFocus(siege,targets):targets[0]
 if(!foe)return false
 face(hero,foe.x-pos.x,bearZ(foe)-pos.z,dt)
 if(!attackClock){
  attackClock=w.period
  if(w.skill){
   shoot(state,pos,foe,id);beep(id===4?920:1430,.19,'triangle',.05,0,240)
  }else{
   weaponFlash.hit(pos,foe.x,bearZ(foe),id,time)
   strike(siege,pos,foe,id,combatEvent,powerOf(state,id))
  }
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
 const len=Math.hypot(dx,dz),speed=dt*walkSpeed(state)*(state.carrying?hauling:1)
 if(inside){
  if(len<=.08){recover(dt);return}
  leaveHouse()
 }
 const x=pos.x,z=pos.z
 if(len>.08){
  destination=null;aimTree=mine=null;prey=null
  surveyArmed=false;mining=0
  deliveryIntent='manual';stationary=0
  const s=speed/Math.max(1,len)
  if(clearStep(x,z,x+dx*s,z))pos.x+=dx*s
  if(clearStep(pos.x,z,pos.x,z+dz*s))pos.z+=dz*s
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
 pos.y=groundHeight(pos.x,pos.z)
 if(rescueOpen(state)){
  const approaching=destination?.kind==='sled'||!destination&&!mine&&!aimTree&&!prey
  if(!state.carrying&&approaching&&dist(pos,sledPoint)<1.02){
   state.carrying=true;destination=aimTree=mine=null;deliveryIntent=''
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
   stepTime=time+strideTime
   graphics.track(pos,hero.turn.rotation.y,hits++%2?1:-1,time)
   if(hits%2===0)beep(114,.08,'triangle',.024,0,60)
  }
 }
 const at=dist(pos,site())<1.72
 if(siege.active&&autoAttack(dt,moving)){
  swing=0;swingTree=null;$('treebar').hidden=true;return
 }
 if(!moving&&!destination&&mine&&!state.carrying){
  if(mine.wait||dist(pos,mine)>1.35)mine=null
  else{
   swingTree=null;swing=0
   face(hero,mine.x-x,mine.z-z,dt)
   mining+=dt
   hero.pose(time,false,(mining*2)%1,Math.min(state.wood,8),6)
   $('treebar').hidden=false;$('treebar').firstChild.style.width=Math.min(100,mining*50)+'%'
   if(mining>=2){
    state.stone+=mine.yield;mine.wait=35
    fly(mine.x,mine.z,'+'+mine.yield+icon('stone'));burst(mine.x,mine.z,18)
    mine=null;mining=0;$('treebar').hidden=true;sync();chime()
   }
   return
  }
 }
 if(!at&&len<=.08&&!destination)deliveryIntent=''
 if(at&&len<=.08&&!moving&&!destination&&!prey)stationary+=dt
 else stationary=0
 if(stationary>0&&state.wood&&time>=delivery&&(deliveryIntent==='site'||deliveryIntent==='manual'&&!siege.active&&!stageDone()&&stationary>=.55)){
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
 const {stocking,quota,remaining}=crewJob(state)
 const partner=workers[0]===w?workers[1]:workers[0]
 // Include both packs before another swing. Either foreman order may change
 // while a log is travelling, so choose its final use only on arrival.
 const loaded=w.wood+(partner?.wood??0)>=remaining
 if(!quota||loaded&&!w.wood){
  w.tree=null;w.path=null;w.swing=0;w.model.pose(time,false,0,w.wood)
  return
 }
 const reserved=aimTree?.hp?aimTree:swingTree
 const claimed=partner?.wood<3?partner.tree:null
 if(!w.wood&&(!w.tree?.hp||w.tree===reserved||w.tree===claimed)){
  const next=harvestTarget(v,site(),Math.min(3,remaining-(partner?.wood??0)),reserved,claimed)
  if(next!==w.tree){w.tree=next;w.target=null;w.swing=0}
 }
 if(w.wood&&(loaded||!w.tree?.hp||w.tree===reserved||w.wood>=3)){w.tree=null;w.swing=0}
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
   const n=Math.min(w.wood,quota)
   toss(v);w.wood-=n
   if(stocking){
    state.reserve+=n
    if(stocked(state))toast('维修库已满 · 下次维修可用库存')
    sync()
   }else give(n)
  }else{w.tree=null;w.path=null}
 }
 w.model.pose(time,moving,moving?0:w.swing,w.wood)
}
// Persist only the destination and work already done. A path may be stale
// after trees regrow. Never infer a payment or delivery from a position.
function currentTrip(){
 if(mine)return {kind:'mine',id:mine.id,elapsed:mining}
 if(aimTree?.hp&&state.wood<capacity())return {kind:'tree',id:aimTree.id,swing:swingTree===aimTree?swing:0}
 if(destination?.kind==='shelter')return {kind:'shelter',id:houses.find(h=>h.door===destination.v).id}
 if(['sled','survey','camp'].includes(destination?.kind))return {kind:destination.kind}
 return null
}
function restoreTrip(trip){
 if(!trip||inside||prey||siege.failed||!state.started)return
 let v
 if(trip.kind==='mine'&&!state.carrying){
  v=mine=mines[trip.id]
  if(dist(pos,v)<=1.35)mining=trip.elapsed
 }else if(trip.kind==='tree'&&trees[trip.id]?.hp&&state.wood<capacity()&&!state.carrying){
  v=aimTree=trees[trip.id]
  if(trip.swing&&dist(pos,v)<1.76){swingTree=v;swing=trip.swing;return}
 }else if(trip.kind==='shelter'&&!state.carrying){
  v=houses[trip.id]?.door
 }else if(trip.kind==='sled'&&rescueOpen(state))v=state.carrying?refuge:sledPoint
 else if(trip.kind==='camp'&&!state.carrying)v=campfire
 else if(trip.kind==='survey'&&!state.carrying&&siege.survey>=0&&!siege.towers[siege.survey]){
  v=pads[siege.survey];surveyArmed=true
 }
 if(v&&!mining)destination={v,kind:trip.kind,path:makePath(v,trip.kind)}
}
function captureWorld(){
 return {
  v:2,mines:mines.map(q=>q.wait),trip:currentTrip(),x:pos.x,z:pos.z,attackClock,healing,prey:prey?.hp?prey.id:null,
  workers:workers.map(w=>({x:w.pos.x,z:w.pos.z,wood:w.wood,swing:w.swing,tree:w.tree?.id??null})),
  trees:trees.filter(t=>t.hp<6).map(t=>[t.id,t.hp,inCamp(t)?0:Math.max(0,t.respawn-time)])
 }
}
function restoreWorld(world){
 if(!world)return
 if(world.v===2)mines.forEach((q,i)=>q.wait=world.mines[i])
 for(const [id,hp,remaining] of world.trees){
  const t=trees[id]
  if(!t)continue
  t.hp=hp
  if(hp===0){felled.add(t);t.g.visible=false;t.respawn=inCamp(t)?Infinity:Math.max(1e-6,remaining)}
 }
 invalidate()
 // Older builds could save a position just inside a corner or a trunk.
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
 restoreTrip(world.trip)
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
 viewDirty=false
 const follow=(v,pad)=>Math.sign(v)*Math.max(0,Math.abs(v)-pad)
 let tx=follow(pos.x,clamp(cam.right-10.7,.3,4)),tz=.59+follow(pos.z-1.6,1.56)
 const k=firstView?1:1-Math.exp(-6.7*dt)
 firstView=false
 // Frame both approaches when possible, keeping the player in view.
 battleZoom+=((siege.active?1:0)-battleZoom)*Math.min(1,dt*3.9)
 const span=viewH+Math.max(0,19.4-viewH)*battleZoom
 if(Math.abs(span-cam.top*2)>.002){
  unit=height/span;cam.right=width/unit/2;cam.top=span/2
 }
 if(siege.active){
  const anchor=siege.wave===1?-3:siege.wave===2?2.5:-.83
  tx=follow(pos.x,clamp(cam.right-3.2,.7,7))
  // Keep the player, a nearby opponent and both health bars below the HUD.
  const margin=width<=575 ? .13 : height<600 ? .17 : .25
  tz=anchor+follow(pos.z-anchor,cam.top/sin*margin)
  const boss=catIn(siege)
  if(boss){
   // Give the north approach more room while keeping the player above the controls.
   const edge=cam.top/sin*(width<=575?.30:.51)
   tz=clamp((pos.z+bearZ(boss))*.5-1.6,pos.z-edge,pos.z+edge)
  }
 }
 if(inside&&width<=575){tx=pos.x;tz=pos.z}
 cx+=(tx-cx)*k;cz+=(tz-cz)*k
 const hidePlot=siege.active||(!state.firstChoice&&!state.stage&&!state.paid&&siege.wave===1)
 if($('target').hidden!==hidePlot){$('target').hidden=hidePlot;markerBounds=null}
 const phase=dayPhase(siege)
 hud(phase)
 if(time>toastTime&&$('toast').style.opacity==='1'){$('toast').style.opacity=0;markerBounds=null}
 if($('toast').style.opacity==='1')plotBounds()
 if(!$('target').hidden)place($('target'),task()[1],stageDone()?1.96:.21,task()[2]+.24,true)
 guideTree=!inside&&!siege.active&&!state.carrying&&!swingTree&&!mine&&!destination&&!state.wood?nearest(pos):null
 const showGuide=guideTree&&dist(pos,guideTree)>1.9
 $('guide').hidden=!showGuide
 if(showGuide){
  const [gx,gy]=project(guideTree.x,guideTree.s*3.31,guideTree.z),[hx,hy]=project(pos.x,1,pos.z)
  $('guide').hidden=Math.abs(gx-hx)<unit*.88&&Math.abs(gy-hy-30)<unit
  if(!$('guide').hidden)place($('guide'),guideTree.x,guideTree.s*3.31,guideTree.z,true)
 }
 if(swingTree)place($('treebar'),swingTree.x,swingTree.s*3.6,swingTree.z)
 if(mine&&mining)place($('treebar'),mine.x,2,mine.z)
 $('heroBar').hidden=!!inside||!siege.active
 if(!$('heroBar').hidden){
  const crowded=siege.enemies.some(b=>{
   const dz=bearZ(b)-pos.z,big=b.cat&&!b.mini
   return b.hp&&b.delay<=0&&Math.abs(b.x-pos.x)<(big?1.75:1.1)&&dz>-.5&&dz<(big?3.4:2)
  })
  $('heroBar').classList.toggle('crowded',crowded)
  place($('heroBar'),pos.x,pos.y+2.55,pos.z)
 }
 $('rest').hidden=!inside
 if(inside){
  if(width<=575&&height>=600){
   const y=Math.max(siege.active?308:271,height*.38)
   $('rest').lastX=null
   $('rest').style.transform='translate('+width/2+'px,'+y+'px) translate(-50%,-100%)'
  }else place($('rest'),inside.x,inside.id===2?2.8:3.45,inside.z)
 }
 graphics.draw(dt,time,cx,cz,cam.right,cam.top,phase,pos,place,prey,rescueOpen(state),state.carrying,destination)
}
function select(x,y){
 if(rescueOpen(state)&&!state.carrying){
  const [sx,sy]=project(sledPoint.x,.7,sledPoint.z)
  if(Math.hypot(x-sx,y-sy)<unit*1.2)return $('rescue').onclick()
 }
 let candidate=null,best=Infinity
 for(const b of incoming(siege)){
  const big=b.cat&&!b.mini
  const [px,py]=project(b.x,big?1.65:.92,bearZ(b))
  const d=Math.hypot(x-px,(y-py)*.61)
  if(d<unit*(big?1.38:b.boss?1.02:.81)&&d<best){candidate=b;best=d}
 }
 if(candidate){intercept(candidate);return}
 for(const q of mines){
  const [a,b]=project(q.x,.62,q.z)
  if(Math.hypot(x-a,y-b)<unit*.93){
   if(q.wait)return toast('矿脉还需 '+Math.ceil(q.wait)+' 秒恢复')
   return goMine(q)
  }
 }
 for(const [i,pad] of pads.entries()){
  const [a,b]=project(pad.x,siege.towers[i]?1.1:.46,pad.z)
  if(Math.hypot(x-a,y-b)<unit*.85){
   if(siege.towers[i]){post=i;show('tower')}
   else startSurvey(i)
   return
  }
 }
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
 if(!siege.active&&!$('target').hidden&&dist(v,site())<1.72)go(site(),'site')
 else if(candidate)go(candidate,'tree')
 else go({x:clamp(v.x,-mapX,mapX),z:clamp(v.z,-mapZ,mapZ)})
}
function release(){
 pointer=null;stick.x=stick.z=0
 $('pad').style.cssText='';$('pad').firstChild.style.transform=''
}
canvas.onpointerdown=e=>{
 if(page||graphicsInterrupted||pointer||e.button!==0)return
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
canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 if(pointer?.id===e.pointerId)release()
}
addEventListener('keydown',e=>{
 if(graphicsInterrupted||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return
 if(page&&e.code==='Tab')return focusMenu.cycle(e)
 if(e.code==='KeyM'&&!e.repeat&&(!page||page==='atlas'))return show(page?'':'atlas')
 if(!page&&!e.repeat){
  if(e.code==='KeyQ')return $('skill').onclick()
  if(e.code==='KeyF')return $('homebound').onclick()
  if(/^Digit[0-5]$/.test(e.code)&&equip(Number(e.code.at(-1))))return toast('已装备 · '+equipped().name)
 }
 if(e.code==='Escape'&&!e.repeat){show(page?'':'pause');return}
 if(!page&&e.code==='KeyR'&&!e.repeat){$('mend').onclick();return}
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
 for(const q of mines)q.wait=Math.max(0,q.wait-dt)
 if(!page&&surveyArmed&&siege.survey>=0&&!inside&&!state.carrying&&atPad(pos,siege.survey)){
  surveyArmed=false;post=siege.survey;destination=null;show('tower')
 }
 for(const w of workers)if(!page)work(w,dt)
 regrow()
 inStep=false
 if(pendingSave||time-savedAt>=(siege.active?1:3)){savedAt=time;save()}
 return !page
}
const clock=fixedClock(stepGame,dt=>{
 // Faster display callbacks may repeat the same simulation tick. Redraw
 // on invalidation, otherwise keep the existing frame and GPU buffers.
 if(!dt&&!viewDirty)return
 // Reduce GPU cost only after repeated slow frames, never for a single stall.
 slowFrames=dt>.09?slowFrames+1:Math.max(0,slowFrames-1)
 if(!lowDetail&&slowFrames>=6){
  lowDetail=true
  resize()
 }
 view(dt)
})
function frame(now){
 if(!page&&!document.hidden&&!graphicsInterrupted)clock.frame(now)
 requestAnimationFrame(frame)
}
// Three.js recreates its renderer first. Keep the raid paused until the
// player has seen the new frame, even when the driver was gone for minutes.
canvas.addEventListener('webglcontextlost',e=>{
 e.preventDefault()
 graphicsInterrupted=true
 keys.clear();release();clock.reset()
 $('game').inert=$('overlay').inert=true
 $('renderAlert').hidden=false
 save()
})
canvas.addEventListener('webglcontextrestored',()=>{
 if(!graphicsInterrupted)return
 graphicsInterrupted=false
 $('renderAlert').hidden=true;$('overlay').inert=false
 if(!page)show('pause')
 clock.reset();resize();firstView=true;view(0)
})
restoreWorld(state.world)
if(state.started)$('hint').style.opacity=0
hero.pose(time,false,0,Math.min(state.wood,8),wield(state))
sync()
uiReady=true
view(0)
if(storageIssue||siege.failed||state.result||offerChoice())show(state.result?'result':'choice')
else if(state.talentDue)show('talents')
requestAnimationFrame(frame)
