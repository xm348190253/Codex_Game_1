// Appended to game.js only by tests/preview.cjs. Hold the same simulated
// moment across windows, so layout and model changes can be compared.
Object.assign(state,{muted:true,started:true,firstChoice:true,wood:9,stone:24,gold:536,staff:true,held:5})
while(state.stage<4)give(task()[3]-state.paid)
Object.assign(siege,{wait:9,wave:10,wall:3,gate:[112,84],towers:[3,3,2,2],types:[0,1,2,0]})
$('hint').style.opacity=0
time=5
if(location.search==='?mines')show('mines')
else if(location.search==='?field')pos.set(-13,0,3.6)
else{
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
 graphics.blast(0,8.7,'shell',2.6,time-.16)
}
sync();firstView=true;view(.5)
const controls=[...document.querySelectorAll('#game button,#wood,#gold,#pad,#target,#guide')].filter(el=>el.offsetWidth)
const problems=[]
for(const [i,el] of controls.entries()){
 const a=el.getBoundingClientRect()
 if(el.id!=='guide'&&(a.left<0||a.right>innerWidth||a.top<0||a.bottom>innerHeight))problems.push(el.id+' 越界')
 for(const other of controls.slice(i+1)){
  const b=other.getBoundingClientRect()
  if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)
   problems.push(el.id+' / '+other.id)
 }
}
if(page&&$('content').scrollWidth>$('content').clientWidth+1)problems.push('菜单过宽')
parent.postMessage(problems.join('、')||'控件无重叠',location.origin)
