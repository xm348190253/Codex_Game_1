// Run inside the same input, frame, save and Three.js harness as the base game.
import {damage} from './siege'
function fieldTrip(){
 firstTree();cmd('back')
 fell(trees[1],6,false)
 fell(trees[14],6,false)
 $('stone').onclick()
 verify(page==='mines'&&$('content').innerHTML.includes('北峰'),'six mine map')
 cmd('mine2');advance(10,()=>state.stone===12)
 verify(state.stone===12&&state.wood===6&&pos.x>24&&mines[2].wait>30,'outer mine, separate stone inventory')
 $('stone').onclick();cmd('mine2')
 verify(page==='mines'&&state.stone===12,'no duplicate harvest')
 cmd('back');advance(8)
 verify(trees[14].hp===6&&!trees[0].hp&&!trees[1].hp,'only the outer stump regrows')
 checkpoint.cool=mines[2].wait
 dispatch('pagehide')
}
function returnTrip(){
 verify(pos.x>24&&state.stone===12&&mines[2].wait===checkpoint.cool,'new coordinates and mine save')
 advance(28)
 verify(!trees[0].hp&&!trees[1].hp&&!mines[2].wait,'player and worker stumps permanent after reload')
 $('stone').onclick();cmd('mine2');advance(3)
 verify(state.stone===24,'mine renews')
}
function towerPaths(){
 begin();state.firstChoice=true
 for(let j=0;j<4;j++)give(task()[3]-state.paid)
 state.wood=10;state.stone=6;state.gold=30
 verify(!buildTowerAt(state,2,1,pads[2]),'standing on a pad needs a task')
 $('defend').onclick();cmd('survey2')
 advance(4)
 verify(page==='tower'&&post===2,'north gate inspection')
 cmd('build1')
 verify(state.wood===4&&siege.types[2]===1&&siege.towers[2]===1,'cannon constructed')
 $('defend').onclick();cmd('post2')
 for(const cost of [8,10,10]){
  state.wood=10;cmd('branch1')
  verify(!siege.branches[2]&&state.wood===10,'three upgrades required')
  cmd('raise')
  verify(state.wood===10-cost,'tower price')
 }
 state.wood=10;state.stone=5;cmd('branch1')
 verify(state.wood===10&&state.stone===5&&state.gold===30&&!siege.branches[2],'no partial payment')
 state.stone=6;cmd('branch2')
 verify(!state.wood&&!state.stone&&!state.gold&&siege.branches[2]===2,'three material payment')
 state.wood=10;state.gold=30;state.stone=6;cmd('branch1')
 verify(siege.branches[2]===2&&state.wood===10,'specialization cannot be purchased twice')
 cmd('back');save()
}
function towerReload(){
 verify(towerName(siege,2)==='震地火炮'&&siege.towers[2]===4,'specialization restored')
 startWave(siege)
 const b=siege.enemies[0];b.distance=10
 advance(.45)
 verify(b.hp<b.max&&b.stun>0,'shell deals damage and stuns')
}
function frostFight(){
 begin();state.firstChoice=true;state.wood=10;state.gold=18;state.stone=4
 $('shop').onclick();cmd('craft5')
 verify(state.staff&&wield(state)===5&&!state.wood,'staff can be obtained before sword')
 state.wood=6;cmd('forge')
 verify(evolved(state,5)&&!state.stone&&!state.gold&&!state.wood&&powerOf(state,5)===26,'forge staff')
 cmd('back')
 siege.wave=5;siege.gate=[195,195];siege.wall=3;startWave(siege)
 const boss=catIn(siege)
 pos.set(.1,0,-4.2);boss.distance=12
 key('KeyD');advance(.4);key('KeyD',false)
 verify(pos.x>1&&boss.hp===boss.max-26&&boss.slow>0&&!prey,'auto fire on the move over a wall')
 const distance=boss.distance
 advance(.4)
 verify(Math.abs(distance-boss.distance-boss.speed*.2)<.02,'frost slows march')
 advance(1)
 verify(boss.frozen>0,'third shot freezes')
 key('KeyQ')
 verify(siege.skill===10&&boss.frozen>1.5,'manual freeze')
 const before=boss.hp
 key('KeyQ')
 verify(before===boss.hp,'cannot spam freeze')
 state.wood=8;$('shop').onclick();cmd('craft4');cmd('back')
 verify(state.bow&&wield(state)===4&&attackClock>0,'no cooldown reset on craft')
 advance(.5,()=>siege.shots.some(a=>a.weapon===4))
 verify(siege.shots.some(a=>a.weapon===4),'arrow in flight')
 checkpoint.combat=JSON.stringify(siege);dispatch('pagehide')
}
function frostReload(){
 verify(wield(state)===4&&evolved(state,5)&&JSON.stringify(siege)===checkpoint.combat,'frozen boss, arrow and shared cooldown restored')
 const b=catIn(siege),hp=b.hp
 advance(.32)
 verify(b.hp===hp-19,'restored arrow hits once')
 key('Digit5')
 verify(wield(state)===5&&siege.skill>0,'quick switch with cooldown')
}
function santaRaid(){
 begin();siege.wave=5;startWave(siege)
 const b=catIn(siege)
 advance(.1)
 verify(b.cat===5&&b.max>3*siege.enemies[0].max&&b.power>2*siege.enemies[0].power&&!$('boss').hidden&&!$('santa').hidden,'Santa cat HUD and stats')
 advance(4)
 const mini=siege.enemies.find(e=>e.mini)
 verify(mini&&mini.max>siege.enemies[0].max&&b.casts===1,'summoned a stronger guard')
 for(const e of siege.enemies)if(e!==mini){e.delay=0;damage(siege,e,e.max,combatEvent)}
 advance(.2)
 verify(siege.active&&$('boss').hidden,'defeating the summoner alone cannot clear')
 damage(siege,mini,mini.max,combatEvent);advance(.2)
 verify(page==='result'&&siege.stats.kills===7,'guard counted in battle report')
}
function gingerRaid(){
 begin();siege.wave=10;siege.wall=3;siege.gate.fill(195);startWave(siege)
 advance(4)
 verify(catIn(siege).cat===10&&!$('ginger').hidden&&catIn(siege).casts===1,'ginger first summon')
 dispatch('pagehide')
}
function gingerReload(){
 advance(6)
 verify(siege.enemies.length===10&&siege.enemies.filter(e=>e.mini).length===2,'reload between casts does not duplicate guards')
 save()
 verify(JSON.parse(localStorage.getItem(storage)).siege.enemies.length===10,'ten enemies persist')
 advance(60)
 verify(page==='lost','unprotected retry')
 cmd('retry');startWave(siege);advance(.3)
 verify(siege.enemies.length===8&&catIn(siege).casts===0,'retry begins with a fresh boss')
}
