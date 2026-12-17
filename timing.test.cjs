// Replay the same siege through the game's animation clock at different refresh rates.
const assert=require('node:assert/strict')
const build=require('esbuild').buildSync({
 stdin:{contents:"export * from './clock'; export * from './siege'",resolveDir:__dirname},
 bundle:true,platform:'node',write:false
})
const api={exports:{}}
new Function('module',build.outputFiles[0].text)(api)
const {fixedClock,newSiege,startWave,tick,drum,retry,fortify,repair,damage,restoreSiege,gateZ,wallMax}=api.exports
const dt=1/60,noop=()=>{}

for(const hz of [1,2,5,10,15,30,60,120,144]){
 let steps=0,draws=0,drawTime=0
 const s=newSiege()
 const clock=fixedClock(step=>{
  assert.equal(step,dt)
  steps++
  tick(s,step,noop)
 },elapsed=>{draws++;drawTime+=elapsed})
 for(let i=0;i<=hz*10;i++)clock.frame(i*1000/hz)
 assert.equal(draws,hz*10+1)
 assert.equal(steps,600)
 assert.ok(Math.abs(s.wait-50)<1e-8&&Math.abs(drawTime-10)<1e-8)
}
{
 let steps=0,draws=0
 const clock=fixedClock(()=>++steps!==1,()=>draws++)
 clock.frame(0)
 clock.frame(200) // Simulates a menu opening on the first of 12 pending steps.
 assert.equal(steps,1)
 clock.frame(217)
 assert.equal(steps,2)
 clock.frame(304)
 clock.reset()
 const before=steps
 clock.frame(134000)
 clock.frame(134015)
 clock.frame(240000) // A long OS stall, even if no visibility event fired.
 assert.equal(steps,before)
 assert.equal(draws,7)
}
console.log('Clock OK · 600 simulation steps in 10 seconds at 1–144 Hz, pause and resume')

function replay(wave,west,east,wall,hz){
 const s=Object.assign(newSiege(),{wave,towers:[west,east],wall})
 s.gate.fill(wallMax(s))
 startWave(s)
 const clock=fixedClock(step=>{
  tick(s,step,noop)
  return s.active
 },noop)
 for(let f=0;s.active&&f<=180*hz;f++)clock.frame(f*1000/hz)
 assert.ok(!s.active,'siege exceeded 180 seconds')
 assert.equal(s.stats.gateLoss,2*wallMax(s)-s.gate[0]-s.gate[1])
 assert.equal(s.stats.fireLoss,100-s.fire)
 assert.equal(s.stats.kills,s.kills)
 return s
}
let runs=0
for(let wave=1;wave<=12;wave++)for(let west=0;west<4;west++)for(let east=0;east<4;east++)for(let wall=0;wall<4;wall++){
 const reference=replay(wave,west,east,wall,60)
 runs++
 for(const hz of [15,30,120]){
  assert.deepEqual(replay(wave,west,east,wall,hz),reference,'inconsistent siege '+[wave,west,east,wall,hz])
  runs++
 }
}
assert.equal(runs,3072)
console.log(runs,'sieges OK · identical results for 768 configurations at 15/30/60/120 Hz')

// Equidistant bears: keep spawn order, but don't waste the second arrow
// if the first arrow already accounts for all the target's remaining HP.
for(const hp of [9,10]){
 const s=newSiege()
 s.towers=[1,1]
 startWave(s)
 for(const b of s.enemies){b.delay=0;b.distance=10}
 s.enemies[0].hp=hp
 tick(s,dt,noop)
 assert.deepEqual(s.shots.map(shot=>shot.target),hp===9?[0,1]:[0,0])
}

{
 const s=newSiege()
 startWave(s)
 const bear=s.enemies[0]
 damage(s,bear,bear.hp-1,noop)
 assert.ok(drum(s,noop)&&!drum(s,noop))
 damage(s,bear,10,noop)
 assert.equal(s.stats.kills,1)
 assert.equal(s.stats.drums,1)
 const saved=JSON.parse(JSON.stringify(s))
 assert.deepEqual(restoreSiege(saved),s)
 delete saved.stats
 assert.equal(restoreSiege(saved).stats.kills,1)
 const second=s.enemies[1]
 second.delay=0
 damage(s,second,second.hp,noop)
 let gold=0
 tick(s,dt,(event,b,n)=>{if(event==='clear')gold=n})
 assert.equal(gold,10)
 assert.equal(s.stats.kills,2)
 tick(s,dt,noop)
 assert.equal(s.stats.elapsed,dt)
 startWave(s)
 assert.deepEqual(s.stats,newSiege().stats)
 assert.equal(s.kills,2)
}
{
 const s=newSiege()
 s.wall=1;s.gate=[3,65]
 startWave(s)
 const b=s.enemies[0]
 function strike(target,distance){
  Object.assign(b,{distance,target,windup:1.24})
  tick(s,dt,noop)
 }
 strike('gate',gateZ+.96)
 assert.equal(s.stats.gateLoss,3)
 assert.ok(fortify(s,3,{wood:3}))
 assert.deepEqual(s.gate,[65,65])
 strike('gate',gateZ+.96)
 assert.equal(s.stats.gateLoss,3+b.power)
 s.fire=20
 repair(s)
 assert.equal(s.fire,60)
 assert.deepEqual(s.gate,[65,65])
 s.gate[0]=0;s.fire=2
 strike('fire',1.84)
 assert.equal(s.stats.fireLoss,2)
 assert.ok(s.failed)
 retry(s)
 assert.equal(s.stats.fireLoss,2)
 startWave(s)
 assert.deepEqual(s.stats,newSiege().stats)
}
console.log('Wave statistics OK · clamped damage, repairs, drum, rewards, retry and legacy saves')
