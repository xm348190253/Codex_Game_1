const fs=require('node:fs'),esbuild=require('esbuild')
const setup=`
const nodes=new Map()
function stub(){
 return {style:{},firstChild:{style:{}},classList:{toggle(){}},append(){},remove(){},getContext(){return {fillRect(){},createRadialGradient(){return {addColorStop(){}}}}}}
}
const document={createElement:stub,getElementById(id){if(!nodes.has(id))nodes.set(id,stub());return nodes.get(id)},addEventListener(){}}
globalThis.document=document
const innerWidth=1440,innerHeight=800,devicePixelRatio=1,addEventListener=()=>{},requestAnimationFrame=()=>{},setTimeout=()=>{}
`
const test=`
import {newSiege} from './siege'
function advance(seconds){for(let f=0;f<seconds*fps&&!page;f++)stepGame(1/fps)}
function verify(v,why){if(!v)throw new Error(why+JSON.stringify({state,pos,page}))}
function campaign(){
mission();advance(5)
verify(state.wood===6,'First tree')
mission();advance(4)
verify(state.stage===1&&state.gold===16,'First delivery')
advance(32)
verify(state.paid===9,'Worker stock limit')
show('defense')
const pausedAt=siege.wait
stepGame(20)
verify(siege.wait===pausedAt,'menu pause')
show('')
advance(18)
verify(!siege.active&&siege.wait<1.1,'grace period')
advance(2)
verify(siege.active&&incoming(siege).length===1,'first attack')
advance(26)
verify(siege.failed&&siege.fire===0&&page==='lost','unprotected loss')
show('')
verify(page==='lost','cannot bypass loss')
retry(siege);show('')
verify(state.stage===1&&state.paid===9&&siege.wait===45,'preserve village')
verify(!fortify(siege,0,state),'no free tower')
function gather(n){
 for(let i=0;i<4&&state.wood<n;i++){go(nearest(pos),'tree');advance(6)}
 return state.wood
}
let pack=gather(6)
verify(fortify(siege,0,state)&&state.wood===pack-6,'pay 6 wood')
pack=gather(4)
verify(fortify(siege,2,state)&&state.wood===pack-4,'pay 4 wood')
startWave(siege);advance(9)
verify(siege.gate[0]<65&&siege.fire===100,'north gate intercept')
verify(drum(siege,combatEvent)&&!drum(siege,combatEvent),'drum cooldown')
advance(16)
verify(siege.wave===2&&siege.kills===2&&siege.fire===100,'tower holds')
gather(3)
verify(fortify(siege,3,state)&&siege.gate[0]===65,'repair')
startWave(siege);advance(1)
intercept();advance(5)
verify(siege.enemies[0].hp===0,'player melee')
advance(20)
verify(siege.wave===3&&!siege.active,'south wave')
console.log('Combat, pause, retry, structures, player and rewards OK')
const pair=newSiege();pair.wave=3;pair.towers=[2,2];pair.wall=2;pair.gate.fill(130)
startWave(pair)
verify(pair.enemies.some(b=>b.side>0)&&pair.enemies.some(b=>b.side<0)&&pair.enemies[3].boss,'dual front and boss')
for(let i=0;i<157;i++)tick(pair,1/30,()=>{})
const restored=JSON.parse(JSON.stringify(pair))
for(let i=0;i<900;i++){
 tick(pair,1/30,()=>{});tick(restored,1/30,()=>{})
}
verify(pair.wave===4&&JSON.stringify(pair)===JSON.stringify(restored),'save and restore')
siege.towers=[3,3];siege.wall=3;siege.gate.fill(195)
state.axe=2
for(let i=0;i<28&&!page;i++){
 console.log(time.toFixed(1),task()[0],state.paid,state.wood)
 mission();advance(8)
}
verify(stageDone()&&page==='win','Final beacon')
show('')
for(let i=0;i<12&&!state.feasts;i++){mission();advance(7)}
verify(state.feasts===1,'Feast')
verify(mapX===23.6&&mapZ===21.5&&gateZ===7.5,'doubled map and camp')
function reachable(goal){
 const p={x:0,z:2}
 walk(p,route(p,goal,.46),100)
 return dist(p,goal)<.5
}
for(const sign of [-1,1]){
 verify(blocked(sign*(mapX+.01),0)&&blocked(0,sign*(mapZ+.01)),'bounded map')
 verify(reachable({x:0,z:sign*mapZ})&&[0,2,4].some(z=>reachable({x:sign*mapX,z})),'walk to snowfield edge')
}
const entrances=houses.filter(h=>h.door)
verify(entrances.length===4&&entrances.every(h=>reachable(h.door)),'reachable cabin and tent doors')
console.log('OK',state)
}
function features(){
 verify(state.hp===100&&state.weapon===0&&state.resting===null,'healthy start with axe')
 state.hp=20
 select(...project(home.x,1,home.z));advance(2)
 verify(state.resting===0&&!hero.root.visible&&state.hp>20,'click cottage and walk inside')
 const beforePause=state.hp
 show('pause');stepGame(3);show('')
 verify(state.hp===beforePause,'paused healing')
 advance(1)
 verify(Math.abs(state.hp-beforePause-20)<=1,'20 hp per second')
 $('shelter').onclick()
 const outside=state.hp
 advance(1)
 verify(hero.root.visible&&state.resting===null&&state.hp===outside,'no healing outdoors')
 keys.add('KeyW');advance(.2);keys.clear()
 verify(state.resting===0,'walk through front door')
 keys.add('KeyS');advance(.2);keys.clear()
 verify(state.resting===null,'walk back outside')
 $('shelter').onclick();advance(6)
 verify(state.resting===0&&state.hp===100,'return button and healing cap')
 $('shelter').onclick()

 Object.assign(siege,{wall:1,gate:[65,65]});startWave(siege)
 const bear=siege.enemies[0]
 verify(bear.distance===20.6,'doubled bear approach')
 bear.distance=gateZ+.96;pos.set(bear.x,0,-gateZ+.25)
 advance(1.4)
 verify(bear.hp===bear.max&&state.hp===100&&siege.gate[0]<65,'barricade blocks melee both ways')
 pos.set(bear.x+1.6,0,bearZ(bear));advance(.8)
 verify(!prey&&bear.hp===bear.max-20&&state.hp===89,'automatic axe hits and bear swipe without clicking')
 verify(!$('heroBar').hidden&&$('lifeFill').style.width==='89%','player health display')
 $('drum').onclick()
 pos.set(bear.x+1.6,0,bearZ(bear));advance(.9)
 verify(bear.stun>0&&state.hp===89,'stunned bear cannot swipe')

 function buy(){
  $('weapon').onclick()
  verify(page==='shop','weapon menu')
  $('content').onclick({target:{closest:()=>({dataset:{cmd:'weapon'}})}})
  show('')
 }
 for(const [level,price,power] of [[1,6,16],[2,8,23],[3,10,32]]){
  state.wood=price-1;buy()
  verify(state.weapon===level-1&&state.wood===price-1,'reject underpayment')
  state.wood=10;buy()
  verify(state.weapon===level&&state.wood===10-price,'pay wood and equip weapon')
  Object.assign(siege,newSiege());startWave(siege)
  const enemy=siege.enemies[0]
  pos.set(0,0,2);advance(1) // Previous attack cooldown expires out of reach.
  pos.set(enemy.x+1.6,0,bearZ(enemy));advance(.1)
  verify(enemy.hp===enemy.max-power,'equipped weapon damage')
 }
 Object.assign(siege,newSiege())
 pos.set(0,0,3);go(nearest(pos),'tree');advance(5)
 verify(state.weapon===3&&state.wood===6,'logging still works after weapon upgrades')
 state.wood=10;buy()
 verify(state.weapon===3&&state.wood===10,'no purchase beyond max level')
 Object.assign(siege,newSiege(),{wave:3});startWave(siege)
 const boss=siege.enemies.find(b=>b.boss)
 boss.delay=0;state.hp=1;pos.set(boss.x+1.6,0,bearZ(boss));advance(.8)
 verify(state.resting===0&&!hero.root.visible&&state.hp<5,'knockout sends player home')
 const distance=boss.distance
 advance(1)
 verify(siege.active&&boss.distance<distance&&state.hp>=20&&state.hp<25,'siege continues during recovery')
 save()
}
function resume(){
 verify(state.weapon===3&&state.wood===10&&state.hp>=20&&state.hp<25,'saved gear, resources and health')
 verify(state.resting===0&&!hero.root.visible&&siege.active,'restored in shelter during battle')
 advance(1)
 verify(state.hp>=40&&state.hp<45,'resume healing')
 leaveHouse()
 combatEvent('wound',siege.enemies[0],maxHp)
 verify(state.resting===0&&state.hp===0,'lethal hit enters the cabin')
 $('shelter').onclick()
 verify(state.resting===null&&state.hp>0,'leaving immediately after rescue is safe')
}
function legacy(){
 verify(state.stage===1&&state.hp===100&&state.weapon===0,'legacy save defaults')
 const [atGate,atSpawn]=siege.enemies
 verify(atGate.distance===gateZ+.96&&atGate.speed===2.32&&atSpawn.distance===20.6,'legacy wave positions and speed')
 verify(JSON.stringify(restoreSiege(siege))===JSON.stringify(siege),'migration only runs once')
 const v=workers[0].pos,plot=site()
 v.set(plot.x,0,plot.z)
 give(task()[3]-state.paid)
 verify(!blocked(v.x,v.z),'worker can leave a completed building')
 advance(2)
 verify(dist(v,plot)>2,'worker resumes gathering')
}
;({campaign,features,resume,legacy})[scenario]()
`
const source=fs.readFileSync('game.js','utf8').replace(/new T.WebGLRenderer\(.*?\)\}/,'{shadowMap:{},setSize(){},setPixelRatio(){},render(){}}}')
const result=esbuild.buildSync({stdin:{contents:setup+source+test,resolveDir:__dirname},platform:'node',bundle:true,write:false})
const simulate=new Function('require','localStorage','scenario','fps',result.outputFiles[0].text)
const fps=Number(process.argv[2]||30)
function run(scenario){simulate(require,storage,scenario,fps)}
const saves=new Map(),storage={getItem:key=>saves.get(key),setItem:(key,value)=>saves.set(key,value)}
run('campaign')
saves.clear()
run('features')
run('resume')
saves.set('cedar-camp-v1',JSON.stringify({stage:1,siege:{wall:1,gate:[65,65],enemies:[
 {side:-1,distance:4.71,speed:1.16},{side:-1,distance:10.3,speed:1.16}
]}}))
run('legacy')
console.log('Map, weapons, health, recovery and save migration OK at',fps,'fps')
