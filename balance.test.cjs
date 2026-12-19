// Deterministic reference routes for balancing. No browser or user saves.
const assert=require('node:assert/strict')
const api={exports:{}}
const build=require('esbuild').buildSync({
 stdin:{contents:"export * from './siege'; export * from './progression'; export * from './towers'",resolveDir:__dirname},
 bundle:true,platform:'node',write:false
})
new Function('module',build.outputFiles[0].text)(api)
const {newSiege,startWave,tick,drum,wallMax,gateZ,strike,buyDefense,canReach}=api.exports
const noop=()=>{},dt=1/60
function fort(level,wave){
 const s=Object.assign(newSiege(),{wave,towers:[level,level],wall:level})
 s.gate.fill(wallMax(s))
 return s
}
function defend(s,useDrum=false){
 startWave(s)
 for(let i=0;i<60*180&&s.active;i++){
  if(useDrum&&s.enemies.some(b=>b.target==='rush'&&b.rush>=.6))drum(s,noop)
  tick(s,dt,noop)
 }
 assert.ok(!s.active)
 return s
}
for(const level of [1,2,3]){
 const s=fort(level,1)
 while(!s.failed&&s.wave<=20)defend(s)
 console.log('Tower and gate level',level,'first passive defeat',s.wave)
 assert.equal(s.wave,[0,3,4,5][level])
}
const opening=fort(1,1)
opening.towers[1]=0
assert.equal(defend(opening).fire,100)
for(const [level,wave,fire] of [[1,3,10],[3,6,28]]){
 const passive=defend(fort(level,wave)),active=defend(fort(level,wave),true)
 assert.equal(passive.fire,0)
 assert.equal(active.fire,fire)
 console.log('Night',wave,'passive / timed drum fire',passive.fire,active.fire,'charges stopped',active.stats.stops)
}
function pack(talent=0){
 const s=fort(0,6)
 s.talent=talent;startWave(s)
 for(const [id,b] of s.enemies.entries()){
  Object.assign(b,{x:0,side:-1,distance:[10,11.9,9.8,10,14][id]??18,delay:0,hp:100,max:100})
 }
 s.enemies[2].x=1.2;s.enemies[3].x=-1.25
 return s
}
const pos={x:0,z:-8.1}
for(const [id,hp] of [[1,[84,100,100,100]],[2,[77,82,100,100]],[3,[68,100,81,81]]]){
 const s=pack()
 strike(s,pos,s.enemies[0],id,noop)
 assert.deepEqual(s.enemies.slice(0,4).map(b=>b.hp),hp)
}
{
 const s=pack(1),b=s.enemies[2]
 strike(s,pos,b,1,noop)
 assert.equal(b.hp,78)
 s.wall=1;s.gate.fill(65)
 strike(s,{x:0,z:-7},s.enemies[0],2,noop)
 assert.equal(s.enemies[0].hp,100,'spear cannot hit through a wall')
}
{
 const s=pack(3),p={wood:10,siege:s}
 s.wall=1;s.gate=[0,65];s.fire=1
 const b=s.enemies[0]
 b.distance=2
 assert.ok(buyDefense(p,3)&&buyDefense(p,3)&&!buyDefense(p,3))
 assert.equal(p.wood,4)
 assert.equal(b.distance,2)
 assert.ok(b.insideGate)
 for(let i=0;i<80;i++)tick(s,dt,noop)
 assert.ok(s.fire<81,'inside bear still hits camp after gate rebuilt')
 b.distance=gateZ-.5
 assert.ok(!canReach(b,{x:0,z:-gateZ-.5},3,s),'repaired gate blocks attacks in both directions')
}
console.log('Weapon geometry, talents and breach repairs OK')

// Put three enemies in one group and one beyond the normal range.
function evolve(type,branch){
 const s=newSiege()
 s.wave=4;s.towers[0]=4;s.types[0]=type;s.branches[0]=branch
 startWave(s)
 s.enemies.forEach((b,j)=>Object.assign(b,{delay:0,x:[0,.6,-.6,0,0][j],side:-1,
   distance:[9,9.7,10.4,12.5,17][j],stun:0,hp:200,max:200,ram:j===4}))
 const hits=[]
 for(let j=0;j<22;j++)tick(s,dt,(event,b,kind,radius)=>{
  if(event==='blast')hits.push([kind,radius])
 })
 assert.deepEqual(hits,type===1?[['shell',branch===1?4:2.6]]:type===2&&branch===1?[['ice',3]]:[])
 return s.enemies
}
assert.deepEqual(evolve(0,1).map(b=>b.hp),[172,172,172,200,200],'three separate bolts')
assert.deepEqual(evolve(0,2).map(b=>b.hp),[200,200,200,200,144],'sniper prioritizes distant ram')
assert.deepEqual(evolve(1,1).map(b=>b.hp),[155,155,155,155,200],'wide full damage')
assert.deepEqual(evolve(1,2).map(b=>b.stun>0),[true,true,true,false,false],'impact stun')
assert.deepEqual(evolve(2,1).map(b=>b.chill||0),[1,1,1,0,0],'frost spread')
assert.deepEqual(evolve(2,2).map(b=>b.frozen>0),[true,false,false,false,false],'freeze single')
console.log('All six tower specializations OK')

// A standing order is a preference, never a reason to stop firing or to
// retarget a shot already launched. Check actual, capped damage on impact.
const {assignTower,restoreSiege,damage,castSkill}=api.exports
function twoGates(){
 const s=newSiege()
 s.wave=6;s.towers[0]=2;startWave(s)
 for(const b of s.enemies)b.delay=9
 Object.assign(s.enemies[0],{distance:4,delay:0})
 Object.assign(s.enemies[1],{distance:9,delay:0})
 return s
}
for(const order of [0,-1,1]){
 const s=twoGates()
 assert.equal(assignTower(s,1,order),false,'cannot assign an empty pad')
 assert.equal(assignTower(s,0,2),false)
 assert.equal(assignTower(s,0,order),true)
 tick(s,dt,noop)
 const id=order===1?1:0
 assert.equal(s.shots[0].target,id)
 const clock=s.cool[0]
 assert.ok(assignTower(s,0,order===1?-1:1))
 assert.equal(s.cool[0],clock)
 const restored=restoreSiege(JSON.parse(JSON.stringify(s)))
 assert.deepEqual(restored,s)
 const hp=s.enemies[id].hp
 for(let i=0;i<22;i++)tick(s,dt,noop)
 assert.equal(s.enemies[id].hp,hp-15)
 assert.equal(s.stats.byTower[0],15)
}
for(const reason of ['dead','out of range','delayed','covered']){
 const s=twoGates(),b=s.enemies[1]
 assignTower(s,0,1)
 if(reason==='dead')b.hp=0
 if(reason==='out of range')b.distance=18
 if(reason==='delayed')b.delay=2
 if(reason==='covered')s.shots.push({target:1,tower:1,t:.1,kind:'arrow',damage:b.hp})
 tick(s,dt,noop)
 assert.equal(s.shots.at(-1).target,0,reason+' on the preferred side')
}
{
 const s=twoGates()
 s.towers[0]=4;s.branches[0]=1
 s.wall=1;s.gate=[0,65]
 Object.assign(s.enemies[2],{delay:0,distance:10})
 Object.assign(s.enemies[3],{delay:0,distance:11,target:'rush',rush:.8})
 assignTower(s,0,1)
 tick(s,dt,noop)
 assert.equal(s.enemies[3].target,'rush','the southern wall is still being charged')
 assert.deepEqual(s.shots.map(a=>a.target),[3,1,0],'prioritize the charge on the selected side, then cover the other gate')
}
{
 const s=twoGates()
 s.types[0]=1;s.enemies[0].hp=3
 Object.assign(s.enemies[2],{delay:0,distance:5,x:.1,hp:7,ram:false})
 for(let i=0;i<22;i++)tick(s,dt,noop)
 assert.equal(s.stats.byTower[0],10,'splash damage excludes overkill')
 const b=s.enemies[1]
 b.hp=11
 const state={held:5,staff:true,siege:s}
 assert.ok(castSkill(state,{x:0,z:6},noop))
 assert.equal(s.stats.byHero,11)
 Object.assign(s.enemies[4],{delay:0,hp:8})
 assert.ok(drum(s,noop))
 assert.equal(s.stats.byDrum,8)
 damage(s,b,99,noop)
 assert.equal(s.stats.byHero,11,'no damage to defeated units')
}
console.log('Tower orders, cross-gate support, in-flight targets and actual damage OK')
