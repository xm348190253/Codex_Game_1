import {newSiege} from './siege'
let nowMs=0
frame(nowMs)
function advance(seconds,stop=()=>!!page){
 // Start from the current timestamp even if the previous input reset the clock.
 frame(nowMs)
 const from=nowMs
 for(let f=1;f<=Math.ceil(seconds*fps)&&!stop();f++){
  nowMs=from+1000*Math.min(seconds,f/fps)
  frame(nowMs)
 }
}
function verify(v,why){if(!v)throw new Error(scenario+' / '+why+' '+JSON.stringify({state,pos,page,time}))}
function cmd(id){$('content').onclick({target:{closest:()=>({dataset:{cmd:id}})}})}
function key(code,down=true){dispatch(down?'keydown':'keyup',{code})}
function visibility(hidden){document.hidden=hidden;dispatch('visibilitychange')}
function tap(clientX,clientY){
 const event={clientX,clientY,button:0,pointerId:1,pointerType:'touch'}
 canvas.onpointerdown(event);canvas.onpointerup(event)
}
function gather(n){
 for(let i=0;i<4&&state.wood<n;i++){go(nearest(pos),'tree');advance(6)}
 return state.wood
}
function firstTree(){
 mission();advance(5)
 verify(state.wood===6&&state.gold===6&&page==='choice','first tree opens a choice with six wood')
}
function campaign(){
 advance(12)
 verify(!state.started&&siege.wait===60&&dayPhase(siege).id==='dawn','no countdown before input')
 firstTree()
 const atChoice=siege.wait
 advance(3,()=>false)
 verify(siege.wait===atChoice,'choice pauses clock')
 cmd('go');advance(4)
 verify(state.stage===1&&state.gold===16&&state.wood===0,'first delivery')
 advance(32)
 verify(state.paid===9&&state.gold===16,'worker stock limit and no gold from worker')
 verify(dayPhase(siege).id==='day','daylight during preparation')
 show('defense')
 const pausedAt=siege.wait
 advance(20,()=>false)
 verify(siege.wait===pausedAt,'menu pause')
 show('')
 visibility(true);advance(20,()=>false);visibility(false)
 verify(siege.wait===pausedAt,'hidden tab pause')
 advance(siege.wait-1)
 verify(!siege.active&&Math.abs(siege.wait-1)<.02&&dayPhase(siege).id==='dusk','grace period')
 advance(2)
 verify(siege.active&&incoming(siege).length===1&&dayPhase(siege).id==='night','first attack')
 advance(26)
 verify(siege.failed&&siege.fire===0&&page==='lost'&&siege.stats.fireLoss===100,'unprotected loss')
 show('')
 verify(page==='lost','cannot bypass loss')
 checkpoint.gold=state.gold
}
function retryCampaign(){
 verify(page==='lost'&&siege.failed&&state.gold===checkpoint.gold,'reload preserves defeat without reward')
 cmd('retry')
 verify(!page&&state.stage===1&&state.paid===9&&siege.wait===45&&siege.fire===100,'preserve village')
 verify(!buyDefense(state,0),'no free tower')
 let pack=gather(6)
 startSurvey(0);advance(5)
 verify(page==='tower'&&state.wood===pack,'reach the tower without paying')
 cmd('build0')
 verify(siege.towers[0]===1&&state.wood===pack-6,'pay 6 wood')
 pack=gather(4)
 verify(buyDefense(state,2)&&state.wood===pack-4,'pay 4 wood')
 // The player may continue logging between tower shots, at one coin per wood.
 const before=state.gold-state.wood
 startWave(siege);advance(9)
 verify(siege.gate[0]<65&&siege.fire===100,'north gate intercept')
 verify(drum(siege,combatEvent)&&!drum(siege,combatEvent),'drum cooldown')
 advance(16)
 verify(siege.wave===2&&siege.kills===2&&siege.fire===100,'tower holds')
 verify(page==='result'&&state.result===10&&state.gold-state.wood===before+10,'victory credits exactly once')
 verify(siege.stats.drums===1&&siege.stats.kills===2&&siege.stats.gateLoss===65-siege.gate[0],'report metrics')
 checkpoint.gold=state.gold
}
function report(){
 verify(page==='result'&&state.result===10&&state.gold===checkpoint.gold,'reload report without repeat payout')
 show('')
 verify(!state.result&&!page,'dismiss result')
}
function finishCampaign(){
 verify(!page&&!state.result&&state.gold===checkpoint.gold,'acknowledged result remains closed after reload')
 gather(3)
 verify(buyDefense(state,3)&&siege.gate[0]===65,'repair')
 startWave(siege);advance(1)
 intercept();advance(7)
 verify(siege.enemies[0].hp===0,'player melee')
 advance(20)
 verify(siege.wave===3&&!siege.active&&page==='result','south wave')
 show('')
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
 for(let i=0;i<32&&!page;i++){
  mission();advance(8)
  if(page==='result')show('')
  if(page==='talents'){cmd('talent3');verify(siege.talent===3,'third night talent')}
  if(!page&&ready(siege)&&state.wood>=3)buyDefense(state,3)
 }
 verify(stageDone()&&page==='win','Final beacon')
 verify(state.rescueNight>=6&&state.rescueNight>=siege.wave,'lighthouse schedules a future finish')
 show('')
 for(let i=0;i<12&&!state.feasts;i++){
  mission();advance(7)
  if(page==='result')show('')
  if(!page&&siege.active&&ready(siege)&&state.wood>=3)buyDefense(state,3)
 }
 verify(state.feasts===1,'Feast')
 verify(mapX===34&&mapZ===31&&gateZ===7.5,'expanded snowfield around legacy camp')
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
 console.log('Beacon, feast, map boundaries and four entrances OK')
}
function buildTower(){
 $('mission').onclick();advance(5)
 verify(page==='choice','guided mission opens choice')
 cmd('survey0')
 verify(!page&&state.wood===6&&destination?.kind==='survey'&&!siege.towers[0],'accepting a task cannot build')
 verify(!buildTowerAt(state,0,0,pos)&&!buyDefense(state,0),'cannot purchase remotely')
 advance(3)
 verify(page==='tower'&&atPad(pos,0)&&!siege.towers[0],'choose tower on arrival')
 cmd('build0')
 verify(!page&&state.firstChoice&&state.wood===0&&siege.towers[0]===1,'choose west tower')
 $('mission').onclick();advance(6)
 verify(state.wood>=4&&!page,'tower prompts gathering for the wall')
 $('mission').onclick()
 verify(page==='defense','guided defense action')
 cmd('fort2')
 verify(!page&&siege.wall===1,'wall from defense menu')
}
function pathfinding(){
 const ms=[],visited=[]
 for(let i=0;i<120;i++){
  const p={x:.1,z:2.92},goal={x:0,z:0},metrics={}
  const t=performance.now(),path=route(p,goal,.28,metrics)
  ms.push(performance.now()-t)
  visited.push(metrics.visited)
  walk(p,path,100)
  verify(dist(p,goal)>=1.08&&dist(p,goal)<=1.48&&metrics.visited<100,'campfire stops on the walkable rim')
 }
 ms.sort((a,b)=>a-b)
 console.log('Campfire path: visited',Math.max(...visited),'cells, p95',ms[113].toFixed(3),'ms over 120 runs')
 const p={x:-22,z:20},goal={x:22,z:-20},metrics={}
 walk(p,route(p,goal,1.5,metrics),100)
 verify(dist(p,goal)<=1.5,'long route can cross the snowfield')
}
function economy(){
 const durations=[]
 for(let level=0;level<4;level++){
  state.axe=level;state.wood=state.gold=0;state.firstChoice=true
  pos.set(.1,0,2.92)
  const tree=trees[0]
  tree.hp=6;tree.respawn=tree.fall=0;felled.delete(tree);invalidate();swing=0;swingTree=null
  const start=time
  go(tree,'tree')
  advance(5,()=>state.wood>=6)
  durations.push((time-start).toFixed(2))
  verify(state.wood===6&&state.gold===6&&tree.hp===0,'full tree yields 6 gold at every axe level')
 }
 verify(Number(durations[3])<Number(durations[2]),'final upgrade shortens logging time')
 console.log('First-tree times, Lv.1-4:',durations.join(' / '),'s')
}
function warning(){
 begin()
 siege.wait=10.1;advance(.2)
 verify(dayPhase(siege).id==='dusk'&&$('mission').innerHTML.includes('北侧 2 只'),'direction at dusk')
 $('mission').onclick()
 verify(destination?.v.z<-gateZ,'rally beyond north gate')
 advance(10.5)
 verify(siege.active&&page===''&&dayPhase(siege).id==='night','rally does not skip the countdown')
}
function westBridge(){
 begin()
 verify(!rescueOpen(state),'no first day expedition')
 Object.assign(siege,{wave:2,wait:42,prepDuration:42})
 const eta=rescueETA(state,pos)
 $('rescue').onclick()
 const started=time
 verify(destination.path.some(p=>Math.abs(p.x-riverX(bridgeZ))<.4&&Math.abs(p.z-bridgeZ)<.4),'route passes bridge centre')
 advance(8,()=>state.carrying)
 verify(state.carrying&&dist(pos,sledPoint)<1.05&&!state.kit,'traveller on sled')
 checkpoint.out=time-started;checkpoint.eta=eta
 $('shelter').onclick()
 verify(!inside&&!destination,'cannot abandon sled via home button')
 visibility(true)
}
function rescueReturn(){
 verify(state.carrying&&!state.saved&&dist(pos,sledPoint)<1.05,'reload expedition in progress')
 $('rescue').onclick()
 advance(10,()=>!!state.saved)
 verify(state.saved===1&&state.kit&&!state.carrying&&!rescueOpen(state),'rescue reward only once')
 verify(Math.abs(time+checkpoint.out-checkpoint.eta)<1.6,'real trip near stated estimate')
 verify(!buyDefense(state,5)&&state.kit,'save kit when undamaged')
 siege.fire=35
 $('defend').onclick();cmd('fort5')
 verify(!state.kit&&siege.fire===75&&!buyDefense(state,5),'single free repair')
 save()
}
function rescueTimeout(){
 verify(state.saved===1&&!state.kit&&!rescueOpen(state),'reload cannot reclaim kit')
 siege.wave=3;siege.wait=6
 $('rescue').onclick();advance(5)
 verify(state.carrying,'late departure picks up passenger')
 $('rescue').onclick();advance(1.2)
 verify(siege.active&&!state.carrying&&!state.kit&&state.saved===1&&!destination,'unreturned sled expires at night')
 verify(!$('north').hidden&&!$('south').hidden,'both front buttons visible')
 $('south').onclick()
 verify(destination?.v.z>gateZ,'rally before the southern group enters')
 advance(.8)
 $('south').onclick()
 verify(prey?.side===1,'south pursuit')
 $('north').onclick()
 verify(prey?.side===-1,'north pursuit')
}
function siegeBreak(){
 begin()
 Object.assign(siege,{wave:3,towers:[1,1],wall:1,gate:[65,65]})
 enterHouse(houses[0])
 startWave(siege)
 advance(12,()=>siege.enemies.some(b=>b.target==='rush'))
 verify(siege.enemies.some(b=>b.target==='rush')&&$('north').innerHTML.includes('冲撞'),'charge warning')
 save()
}
function breakResume(){
 verify(siege.active&&siege.enemies.some(b=>b.target==='rush'),'reload during charge')
 advance(.6)
 $('mission').onclick()
 verify(siege.stats.stops===1&&siege.drum===12,'mission interrupts rush')
 advance(48)
 verify(page==='result'&&siege.wave===4&&siege.fire===10,'timely drum saves first boss night')
 cmd('back')
 verify(page==='talents','prompt at third dawn')
 cmd('talent2')
 verify(!page&&siege.talent===2,'drum specialisation')
 state.wood=10
 startWave(siege);advance(.1);$('drum').onclick()
 verify(siege.drum===9,'specialisation reduces cooldown')
 siege.fire=20
 verify(buyDefense(state,3)&&!buyDefense(state,3)&&state.wood===7,'nightly wood limit')
}
function finishRescue(){
 begin()
 while(!stageDone())give(task()[3]-state.paid)
 verify(page==='win'&&state.rescueNight===6,'no early finish before sixth night')
 cmd('back')
 Object.assign(siege,{wave:6,towers:[3,3],wall:3,gate:[195,195]})
 enterHouse(houses[0]);startWave(siege)
 advance(35)
 verify(siege.failed&&page==='lost'&&!state.finishNight&&!state.saved,'passive defense loses final night')
 cmd('retry')
 startWave(siege)
 advance(10,()=>siege.enemies.some(b=>b.target==='rush'&&b.rush>.6))
 $('drum').onclick();advance(45)
 verify(page==='result'&&state.finishNight===6&&state.saved===3&&$('content').innerHTML.includes('无尽守营'),'rescue finale and endless option')
 checkpoint.gold=state.gold
}
function endless(){
 verify(page==='result'&&state.saved===3&&state.gold===checkpoint.gold&&state.lowFire===0,'final report and rewards persist')
 cmd('back')
 verify(!page&&siege.wave===7&&state.finishNight===6,'continues after rescue')
 startWave(siege)
 for(const b of siege.enemies)b.hp=0
 advance(.3)
 verify(page==='result'&&state.saved===3&&!$('content').innerHTML.includes('无尽守营'),'no duplicate rescue in endless play')
}
function changeGear(){
 begin();state.weapon=3
 show('shop');cmd('equip2')
 verify(wield(state)===2&&state.weapon===3&&!nextWeapon(),'switch back to spear without losing axe')
 cmd('equip3');cmd('back')
 verify(wield(state)===3,'switch to frost axe')
 state.held=2;siege.wave=3;siege.drum=8
 startWave(siege)
 const ram=siege.enemies.find(b=>b.ram)
 Object.assign(ram,{delay:0,target:'rush',rush:.1,distance:5})
 pos.set(ram.x,0,-2.2)
 intercept(ram);advance(.5)
 verify(siege.stats.stops===1&&ram.rushed,'spear user steps closer to interrupt a charging bear')
}
function brokenSave(){
 verify(page==='storage'&&storageIssue==='corrupt'&&hasBackup,'broken save offers backup')
 show('');save()
 verify(page==='storage'&&localStorage.getItem(storage)==='{','closing warning never overwrites broken save')
 cmd('eraseCorrupt')
 verify(page==='eraseCorrupt','reset requires explicit confirmation')
 cmd('pause');cmd('recover')
 verify(resetting&&location.reloaded&&JSON.parse(localStorage.getItem(storage)).gold===88,'recovery reloads a valid backup')
}
function staleSave(){
 begin();advance(1)
 const other=JSON.stringify({gold:42,weapon:1,_rev:'other'})
 localStorage.setItem(storage,other)
 dispatch('storage',{key:storage})
 verify(page==='storage'&&storageIssue==='conflict','runtime conflict forces reload prompt')
 show('');dispatch('pagehide')
 verify(page==='storage'&&localStorage.getItem(storage)===other,'stale close preserves newer save')
}
function makeSword(){
 firstTree();cmd('weapon')
 verify(!page&&state.firstChoice&&state.wood===0&&state.weapon===1,'choose sword')
 $('mission').onclick()
 verify(page==='defense','sword prompts preparation')
 cmd('intercept')
 verify(!page&&siege.active&&prey===siege.enemies[0],'early attack starts pursuit')
}
function skipChoice(){
 firstTree();cmd('back')
 verify(state.wood===6&&state.firstChoice&&!page,'keep first wood')
}
function fullPack(){
 verify(!page&&state.firstChoice&&state.wood===6,'reload preserves choice dismissal')
 gather(10)
 verify(state.wood===10&&state.gold===10&&!page,'only collected wood yields coins')
 const tree=trees[1]
 tap(...project(tree.x,1.58*tree.s,tree.z))
 verify(page==='full'&&state.wood===10&&!destination,'full pack tree tap preserves wood')
 $('close').onclick()
 const plot=site()
 pos.set(plot.x-3,0,plot.z)
 go({x:plot.x+3,z:plot.z})
 advance(1.4)
 verify(pos.x>plot.x+2&&state.wood===10&&state.paid===0,'automatic path through site keeps wood')
 key('KeyA');advance(1.1);key('KeyA',false)
 verify(pos.x<plot.x-2&&state.wood===10&&state.paid===0,'manual walk through site keeps wood')
 key('KeyD');advance(.55);key('KeyD',false)
 advance(.45)
 verify(dist(pos,plot)<1.72&&state.wood===10,'brief stop at site keeps wood')
 advance(.15)
 verify(state.wood===9&&state.paid===1,'holding position at the site delivers wood')
}
function controls(){
 state.hp=10
 key('KeyA');advance(.1);$('shelter').onclick()
 dispatch('keydown',{code:'KeyA',repeat:true});advance(.1);key('KeyA',false);advance(2)
 verify(inside&&state.hp>10,'return button supersedes held movement and key repeat')
 key('KeyH')
 pos.set(0,0,3)
 key('KeyH');advance(.1)
 verify(destination?.kind==='shelter','keyboard orders return')
 const from=pos.x,touch={clientX:120,clientY:700,button:0,pointerId:1,pointerType:'touch'}
 canvas.onpointerdown(touch);advance(.3);canvas.onpointerup(touch)
 verify(!destination&&!pointer&&!inside&&pos.x>from+1,'touch stick cancels shelter route')
 startWave(siege)
 const b=siege.enemies[0]
 b.distance=5.8
 $('shelter').onclick();advance(.1)
 tap(...project(b.x,.92,bearZ(b)))
 verify(!destination&&prey===b,'bear tap replaces shelter order')
 advance(.1)
 verify(destination?.kind==='bear'&&!inside,'pursuit after touch')
 key('Space')
 verify(siege.stats.drums===1&&b.stun===2,'keyboard drum')
}
function premium(){
 begin()
 state.wood=10
 startSurvey(0);advance(3);cmd('build0')
 verify(siege.towers[0]===1&&buyDefense(state,2)&&state.wood===0,'initial defense costs')
 state.wood=10
 verify(!advanceTower(state,0)&&!buyDefense(state,2)&&state.wood===10,'tier two locked before tent')
 give(6);give(12)
 verify(state.stage===2&&advanceTower(state,0)&&state.wood===2,'tent unlocks second tower tier')
 state.wood=10
 verify(buyDefense(state,2)&&state.wood===3,'tent unlocks second wall tier')
 state.wood=10
 verify(!advanceTower(state,0)&&!buyDefense(state,2)&&state.wood===10,'tier three locked before lookout')
 siege.fire=40;siege.gate=[15,130]
 verify(!buyDefense(state,4)&&state.gold>=20,'no gold repair without workshop')
 give(20)
 state.gold=19
 verify(!buyDefense(state,4)&&state.gold===19,'no discount on emergency repair')
 state.gold=40
 $('defend').onclick()
 verify($('content').innerHTML.includes('北门 15/130')&&$('content').innerHTML.includes('南门 130/130'),'show durability on each front')
 cmd('fort4')
 verify(!page&&state.gold===20&&state.wood===10&&siege.fire===80&&siege.gate[0]===80,'pay 20 coins for repairs')
 verify(!buyDefense(state,4)&&state.gold===20,'one paid repair per wave')
 siege.wave++
 verify(buyDefense(state,4)&&state.gold===0&&siege.fire===100&&siege.gate[0]===130,'repair allowance resets')
 give(30)
 verify(state.stage===4&&advanceTower(state,0)&&state.wood===0,'lookout unlocks third tower tier')
 state.wood=10
 verify(buyDefense(state,2)&&state.wood===0,'lookout unlocks third wall tier')
 state.paid=workerLimit()
 state.wood=9;state.gold=72
 $('shop').onclick();cmd('axe');cmd('axe');cmd('axe');cmd('back')
 verify(state.axe===3&&state.gold===0,'buy all logging upgrades')
 const t=trees[0]
 pos.set(t.x-1,0,t.z);advance(.2)
 verify(state.wood===10&&state.gold===2&&t.hp===5,'top axe speed and payout capped by actual free space')
}
function workerSave(){
 firstTree();cmd('go')
 advance(18,()=>page||workers[0]?.wood===3)
 verify(workers[0]?.wood===3&&trees.some(t=>!t.hp&&t.respawn>time),'worker carrying wood before tree regrows')
 checkpoint.world=captureWorld()
 checkpoint.forest=trees.map(t=>[t.x,t.z])
 visibility(true)
}
function workerResume(){
 verify(JSON.stringify(trees.map(t=>[t.x,t.z]))===JSON.stringify(checkpoint.forest),'tree IDs and coordinates stable')
 verify(JSON.stringify(captureWorld())===JSON.stringify(checkpoint.world),'resume positions, worker cargo and tree timers')
 const stump=trees.find(t=>!t.hp)
 verify(!stump.g.visible&&stump.respawn>0,'restored stump hidden')
 advance(8)
 verify(state.paid>=3,'worker delivers restored cargo')
}
function combatSave(){
 begin();startWave(siege)
 const b=siege.enemies[0]
 b.distance=5;pos.set(b.x+1.6,0,bearZ(b));intercept(b)
 advance(.85)
 verify(state.hp===89&&siege.stats.wounds===11&&attackClock>0&&b.hit>0,'in combat after taking damage')
 checkpoint.world=captureWorld()
 checkpoint.combat=JSON.stringify(siege)
 dispatch('pagehide')
}
function combatResume(){
 const b=siege.enemies[0]
 verify(prey===b&&JSON.stringify(captureWorld())===JSON.stringify(checkpoint.world),'resume position, pursuit and cooldown')
 verify(state.hp===89&&JSON.stringify(siege)===checkpoint.combat,'resume enemy timers, health and combat stats')
 const hp=b.hp
 advance(.15)
 verify(b.hp===hp&&state.hp===89,'no extra attack immediately after reload')
 advance(.65)
 verify(b.hp===hp-10,'resume attacking when cooldown ends')
}
function features(){
 verify(state.hp===100&&state.weapon===0&&state.resting===null,'healthy start with axe')
 state.hp=20
 select(...project(home.x,1,home.z));advance(2)
 verify(state.resting===0&&!hero.root.visible&&state.hp>20,'click cottage and walk inside')
 const beforePause=state.hp
 show('pause');advance(3,()=>false);show('')
 verify(state.hp===beforePause,'paused healing')
 advance(1)
 verify(Math.abs(state.hp-beforePause-20)<=1,'20 hp per second')
 $('shelter').onclick()
 const outside=state.hp
 advance(1)
 verify(hero.root.visible&&state.resting===null&&state.hp===outside,'no healing outdoors')
 key('KeyW');advance(.2);key('KeyW',false)
 verify(state.resting===0,'walk through front door')
 key('KeyS');advance(.2);key('KeyS',false)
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
  cmd('weapon')
  show('')
 }
 for(const [level,price,power] of [[1,6,16],[2,8,23],[3,10,32]]){
  if(level>1){
   state.wood=10;buy()
   verify(state.weapon===level-1&&state.wood===10,'reject locked weapon despite funds')
   if(level===2){
    while(state.stage<3)give(task()[3]-state.paid)
    state.paid=workerLimit()
   }else siege.wave=4
  }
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
 const gold=state.gold
 pos.set(0,0,3);go(nearest(pos),'tree');advance(5)
 verify(state.weapon===3&&state.wood===6&&state.gold===gold+12,'logging yields double gold after workshop')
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
 const old=restoreSiege({version:2,wave:5,towers:[3,2],cool:[.5,.32]})
 verify(old.towers.join()==='3,2,0,0'&&old.cool.join()==='0.5,0.32,0,0'&&old.types.every(t=>t===0),'1.0 ballistas and cooldowns preserved')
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
function stockWorkers(){
 firstTree();cmd('go')
 advance(50,()=>stocked(state))
 verify(state.paid===9&&state.reserve===3&&state.stage===1,'workers set aside wood only after construction quota')
 verify(state.wood===0&&state.gold===16,'stored wood gives no money and leaves the backpack untouched')
 const total=state.total
 advance(2)
 verify(state.total===total&&state.reserve===3,'full stock stops work')
 save()
}
function stockBattle(){
 verify(stocked(state)&&state.wood===0&&state.paid===9,'reserve persists')
 startWave(siege);advance(.25)
 verify($('mend').hidden,'no repair at full health')
 siege.fire=35;state.wood=3;state.kit=true
 advance(.25)
 verify(!$('mend').hidden&&$('mend').innerHTML.includes('库存'),'stock cost visible')
 key('KeyR')
 verify(siege.fire===75&&!state.reserve&&state.wood===3&&state.kit,'stock used first')
 $('mend').onclick()
 verify(siege.stats.repairs===1&&siege.fire===75&&$('mend').hidden,'regular repair limit also covers stock')
 save()
}
function stockResume(){
 verify(!state.reserve&&siege.fire===75&&state.wood===3&&!canMend(state),'reload preserves nightly limit')
 siege.talent=3;advance(.25)
 verify(!$('mend').hidden&&$('mend').innerHTML.includes('背包'),'artisan second repair advertised')
 $('mend').onclick()
 verify(siege.fire===100&&siege.stats.repairs===2&&state.wood===0&&state.kit,'second repair via touch')
}
function repairFirst(){
 begin();state.wood=3
 Object.assign(siege,{wave:3,fire:55});startWave(siege)
 for(const b of siege.enemies)b.hp=0
 advance(.2)
 verify(page==='result'&&state.talentDue,'third-night report')
 cmd('defense')
 verify(page==='defense'&&!state.result&&state.talentDue,'go to repairs before choosing a talent')
 cmd('fort3')
 verify(page==='talents'&&siege.fire===95&&!state.wood,'talents offered after repair')
 save()
}
function talentResume(){
 verify(page==='talents'&&!siege.talent,'reload pending talent')
 cmd('talent1')
 verify(siege.talent===1&&!state.talentDue&&!page,'choose once')
 show('pause');cmd('back')
 verify(!page,'do not reopen dismissed talent')
}
function guardFire(){
 begin()
 while(!stageDone())give(task()[3]-state.paid)
 cmd('back')
 state.wood=10;siege.wave=6;pos.set(0,0,2.2)
 startWave(siege);combatEvent('start')
 key('KeyW');advance(.13);key('KeyW',false);advance(1.7)
 verify(dist(pos,site())<1.72&&state.wood===10,'guarding the fire cannot start a feast')
 tap(...project(0,0,0))
 advance(.8)
 verify(state.wood===10,'tapping hidden plot does not spend repair wood')
 show('pause')
 verify($('content').innerHTML.includes('v1.2.0</small>')&&$('content').innerHTML.includes('按 M')&&$('content').innerHTML.includes('维修木'),'visible release version and map controls')
 cmd('medals')
 verify(page==='medals'&&$('content').innerHTML.includes('西桥救援 0 人'),'medals panel')
 state.saved=3;state.finishNight=6;show('medals')
 verify($('content').innerHTML.includes('西桥救援 0 人'),'finale passengers do not count as escort')
 cmd('back')
}
const scenarios={
 mapTrip,mapBack,mapGuard,mapRescue,rescueRetry,timeToTurn,reselectMine,mapAtRest,idleRendering,routeEstimates,
 towerOrders,towerOrderReload,gateIncursion,incomingGuard,archerPriorities,battleLedger,ledgerReload,
 workerPriority,workerDay,workerNight,crewQuota,crewSwitch,
 discardOrders,deviceLoss,passengerDetour,woodRoute,woodWork,woodFinish,returnToBed,wakeAtHome,fullBagClaim,cancelSurvey,
 archerBlock,dualRush,splitVolley,departMine,mineInProgress,resumeMining,checkYield,
 shareForest,surveyTrip,resumeSurvey,escortTrip,resumeEscort,
 mineBudget,resumeHome,returnControls,
 battleSignals,touchCancel,
 fieldTrip,returnTrip,towerPaths,towerReload,frostFight,frostReload,santaRaid,gingerRaid,gingerReload,
   stockWorkers,stockBattle,stockResume,repairFirst,talentResume,guardFire,
 campaign,retryCampaign,report,finishCampaign,buildTower,makeSword,skipChoice,fullPack,controls,
   premium,workerSave,workerResume,combatSave,combatResume,features,resume,legacy,
   warning,economy,pathfinding,brokenSave,staleSave,westBridge,rescueReturn,rescueTimeout,
   siegeBreak,breakResume,finishRescue,endless,changeGear,playCampaign
}
const location={reload(){this.reloaded=true}}
scenarios[scenario]()
if(!['brokenSave','staleSave'].includes(scenario))verify(!storageIssue&&$('saveAlert').hidden!==false,'no save errors')
