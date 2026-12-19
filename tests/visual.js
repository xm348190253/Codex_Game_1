// Appended to game.js only by tests/preview.cjs. Hold the same simulated
// moment across windows, so layout and model changes can be compared.
const fixture=location.search.slice(1)
if(fixture!=='start'){
Object.assign(state,{muted:true,started:true,firstChoice:true,wood:9,stone:24,gold:536,staff:true,held:5})
while(state.stage<4)give(task()[3]-state.paid)
Object.assign(siege,{wait:9,wave:10,wall:3,gate:[112,84],towers:[3,3,2,2],types:[0,1,2,0],orders:[-1,1,0,0]})
$('hint').style.opacity=0
time=5
if(['mines','shop','defense','pause'].includes(fixture))show(fixture)
else if(fixture==='lost'){
 Object.assign(state,{rescueWave:2,saved:1,kit:true})
 Object.assign(siege,{wave:2,fire:0,failed:true,wait:0,wall:1,gate:[65,0],towers:[1,0,0,0],orders:[-1,0,0,0]})
 Object.assign(siege.stats,{kills:2,elapsed:28.9,fireLoss:100,gateLoss:65,byTower:[191,0,0,0]})
 show('lost')
 $('content').querySelector('details').open=true
}
else if(fixture==='harvest'){state.wood=0;pos.set(-3,0,5)}
else if(fixture==='field')pos.set(-13,0,3.6)
else if(fixture==='atlas'){
 pos.set(4,0,4);goMine(mines[4]);show('atlas')
}else if(fixture==='escort'){
 state.carrying=true;pos.set(sledPoint.x,0,sledPoint.z)
 $('rescue').onclick();show('atlas')
}else if(fixture==='route'){
 pos.set(11,0,1);siege.wait=6;goMine(mines[2])
}else if(fixture==='guard'){
 post=1;show('tower')
}else if(fixture==='crew'){
 state.reserveFirst=true;workers[0].wood=2;show('plans')
}else if(fixture==='ledger'){
 state.result=26
 Object.assign(siege.stats,{kills:8,drums:2,elapsed:23.6,wounds:54,gateLoss:194,byTower:[108,235,41,66],byHero:149,byDrum:60})
 show('result')
 $('content').querySelector('details').open=true
}else if(fixture==='wealth'){
 Object.assign(state,{bag:3,wood:28,stone:1234,gold:128944,forged:32})
 siege.wave=105;siege.wait=24
}else{
 startWave(siege)
 pos.set(-1.3,0,-1.5)
 const boss=catIn(siege)
 Object.assign(boss,{distance:7.9,cast:1.1})
 for(const b of siege.enemies){
  if(b.ram)Object.assign(b,{delay:0,distance:11.5,rush:b.side<0?1.15:.47,target:'rush'})
  else if(!b.cat)b.delay=2
 }
 siege.enemies[1].delay=0;siege.enemies[1].distance=8.7
 battleZoom=1
 if(fixture==='contact')pos.set(.4,0,-10.1)
 if(fixture==='warning'){
  pos.set(7,0,-9.8)
  toast('橘色小猫召唤了橘焰卫士！南门注意')
 }
 graphics.blast(0,8.7,'shell',2.6,time-.16)
}
}
sync();firstView=true;view(.5)
function inspectLayout(){
 const controls=[...document.querySelectorAll('#game button,#wood,#gold,#pad,#target,#guide,#hint,#toast')].filter(el=>el.offsetWidth&&el.style.opacity!=='0')
 const problems=[]
 function overlap(a,b){
  return Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1
 }
 for(const [i,el] of controls.entries()){
  const a=el.getBoundingClientRect()
  if(a.left<0||a.right>innerWidth||a.top<0||a.bottom>innerHeight)problems.push(el.id+' 越界')
  if(el.scrollWidth>el.clientWidth+3&&!el.querySelector('svg')&&el.id!=='pad')problems.push(el.id+' 文字溢出')
  for(const other of controls.slice(i+1))if(overlap(a,other.getBoundingClientRect()))problems.push(el.id+' / '+other.id)
 }
 if(page){
  const content=$('content')
  const box=content.parentElement.getBoundingClientRect()
  const heading=content.querySelector('h2')
  if(!heading||heading.id!=='menuTitle'||document.activeElement!==content.parentElement)problems.push('菜单标题或焦点')
  if(box.left<0||box.top<0||box.right>innerWidth+1||box.bottom>innerHeight+1)problems.push('菜单越界')
  if(page==='atlas'&&innerWidth>innerHeight&&innerWidth>=541&&content.parentElement.scrollHeight>content.parentElement.clientHeight+1)problems.push('横屏地图需要滚动')
  if(content.scrollWidth>content.clientWidth+1||content.parentElement.scrollWidth>content.parentElement.clientWidth+1)problems.push('菜单过宽')
  const pins=Array.from(content.querySelectorAll('.deposit'))
  if(fixture==='escort'&&(!content.innerText.includes('先护送旅人回营')||pins.length!==6||pins.some(b=>!b.disabled)))problems.push('护送时的地图提示或矿点状态有误')
  if(fixture==='lost'&&(!content.innerText.includes('今天的旅人已获救')||content.innerText.includes('西桥外有人求救')||!content.innerText.includes('收起明细')||!$('close').hidden))problems.push('重试界面状态错误')
  for(const [i,pin] of pins.entries()){
   const a=pin.getBoundingClientRect(),chart=pin.parentElement.getBoundingClientRect()
   if(a.left<chart.left||a.right>chart.right||a.top<chart.top||a.bottom>chart.bottom)problems.push('矿点越界')
   if(pins.slice(i+1).some(q=>overlap(a,q.getBoundingClientRect())))problems.push('矿点按钮重叠')
  }
 }
 return [...new Set(problems)].join('、')
}
if(window.name==='matrix'){
 addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==parent||e.data!=='measure')return
  resize();firstView=true;view(0)
  parent.postMessage({issue:inspectLayout(),w:innerWidth,h:innerHeight},location.origin)
 })
 parent.postMessage('ready',location.origin)
}else parent.postMessage(inspectLayout()||'控件无重叠',location.origin)
