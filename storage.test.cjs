// Run with node storage.test.cjs. Uses memory only, including for partial failures.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const key='cedar-camp-v1',backup=key+':backup'
const source=fs.readFileSync(path.join(__dirname,'storage.js')).toString('base64')
const files=new Map()
globalThis.localStorage={
 getItem:k=>files.get(k)??null,
 setItem:(k,v)=>files.set(k,v),
 removeItem:k=>files.delete(k)
}
globalThis.document={hidden:false}
Object.defineProperty(globalThis,'navigator',{value:{},configurable:true})
const nextTurn=()=>new Promise(resolve=>setImmediate(resolve))

async function test(){
 const {openStorage}=await import('data:text/javascript;base64,'+source)
 const newTab=()=>{
  const issues=[]
  return {...openStorage(key,(...args)=>issues.push(args)),issues}
 }
 const legacy={stage:1,wood:3,siege:{wall:1,towers:[1,0],gate:[65,65]}}
 const worker={x:2,z:1,wood:3,swing:.6,tree:1267}
 const world={v:1,x:.1,z:3,attackClock:.36,healing:.95,trees:[[2,0,9],[1267,5,0]],workers:[worker],prey:null}
 const next={...legacy,weapon:1,hp:89,firstChoice:true,world}
 const max={stage:5,bag:3,wood:28,paid:29,repairedWave:2,result:3,siege:{prepDuration:50},
   world:{...world,x:-23.6,z:21.5,workers:[worker,{...worker,tree:null}]}}
 const bare={...world,workers:[]};delete bare.prey
 const idle={...worker};delete idle.tree
 for(const save of [max,{world:bare},{stage:1,world:{...bare,workers:[idle]}},
   {siege:{prepDuration:45}},{siege:{prepDuration:60}},
   {siege:{enemies:[{side:1,distance:2,speed:1}]},world:{...bare,prey:0}}]){
  files.set(key,JSON.stringify(save))
  assert.deepEqual(newTab().data,save)
 }
 for(const [stage,cost] of [6,12,20,30,42,30].entries()){
  files.set(key,JSON.stringify({stage,paid:cost-1}))
  assert.equal(newTab().data.paid,cost-1)
  files.set(key,JSON.stringify({stage,paid:cost}))
  assert.deepEqual(newTab().issues,[['corrupt',false]])
 }
 for(const [bag,capacity] of [10,16,22,28].entries()){
  files.set(key,JSON.stringify({bag,wood:capacity}))
  assert.equal(newTab().data.wood,capacity)
  files.set(key,JSON.stringify({bag,wood:capacity+1}))
  assert.deepEqual(newTab().issues,[['corrupt',false]])
 }
 const malformed=[{v:2},{x:'0'},{z:22},{attackClock:-1},{healing:1},{prey:0},
   {workers:[]},{workers:[null]},{workers:[{...worker,wood:4}]},{workers:[{...worker,tree:1268}]},
   {workers:[{...worker,swing:-1}]},{workers:[{...worker,x:23.7}]},
   {trees:{}},{trees:[[2,0]]},{trees:[[0,0,2],[0,1,0]]},{trees:[[0,0,-1]]},{trees:[[0,6,0]]},
   {trees:[[1268,1,0]]}]
 for(const key of Object.keys(bare))malformed.push({[key]:undefined})
 for(const key of Object.keys(idle))malformed.push({workers:[{...worker,[key]:undefined}]})
 for(const bad of [null,[],{},...malformed.map(overrides=>({...world,...overrides}))]){
  files.set(key,JSON.stringify({...next,world:bad}))
  assert.deepEqual(newTab().issues,[['corrupt',false]],JSON.stringify(bad))
 }
 console.log('World, workers, forest, backpack and construction limits OK')
 const enemy={id:0,hp:48,max:48,side:-1,x:0,distance:10,speed:2,power:7,stun:0,windup:0,hit:0,flash:0,delay:0}
 const raid={active:true,enemies:[enemy]}
 const map={...bare,v:2,mines:Array(6).fill(0)}
 for(const bad of [
  {reserveFirst:1},
  {siege:{orders:[0,0,0]}},
  {siege:{orders:[0,0,'1',0]}},
  {siege:{orders:[0,-2,0,0]}},
  {siege:{orders:[0,1,0,0],towers:[1,0,0,0]}},
  {siege:{active:true,enemies:[]}},
  {siege:{...raid,enemies:[{...enemy,target:'rush'}]}},
  {siege:{...raid,enemies:[{...enemy,boss:'no'}]}},
  {siege:{...raid,enemies:[{...enemy,cat:5,cast:2,casts:1}]}},
  {world:{...map,trip:{kind:'mine',id:6,elapsed:1}}},
  {world:{...map,trip:{kind:'mine',id:1,elapsed:2}}},
  {world:{...map,trip:{kind:'tree',id:1,swing:-1}}},
  {world:{...map,trip:{kind:'tree',id:1,swing:1}}},
  {world:{...map,trip:{kind:'tree',id:-1,swing:0}}},
  {world:{...map,trip:{kind:'shelter',id:1}}},
  {world:{...map,trip:{kind:'shelter',id:4}},stage:5},
  {world:{...map,trip:{kind:'invalid'}}}
 ]){
  const raw=JSON.stringify(bad)
  files.set(key,raw)
  const tab=newTab()
  assert.deepEqual(tab.issues,[['corrupt',false]],raw)
  assert.equal(tab.save({}),false)
  assert.equal(files.get(key),raw)
 }
 console.log('Incomplete waves, invalid charges, impossible casts and invalid travel saves rejected')
 files.set(key,JSON.stringify(legacy))
 const old=newTab(),fresh=newTab()
 assert.deepEqual(fresh.data,legacy)
 assert.ok(fresh.save(next))
 assert.deepEqual(JSON.parse(files.get(backup)),legacy)
 const written=files.get(key)
 assert.ok(fresh.save(next))
 assert.equal(files.get(key),written,'idempotent saves keep backup and revision')
 assert.equal(old.check(),false)
 assert.equal(old.save(legacy),false)
 assert.equal(old.reset(),false)
 assert.deepEqual(old.issues,[['conflict',false]])
 assert.deepEqual(newTab().data,next)
 assert.equal(fresh.save({...next,hp:NaN}),false)
 const cycle={};cycle.ref=cycle
 assert.equal(fresh.save(cycle),false)
 assert.equal(files.get(key),written)
 assert.deepEqual(fresh.issues,[['invalid',false]])

 for(const raw of ['{','null','42','[]','{"__proto__":{"stage":2}}',
   '{"stone":-1}','{"held":4,"staff":true}','{"bow":1}','{"forged":1}',
   '{"siege":{"types":[0,0,3,0]}}','{"siege":{"branches":[0,0,1,0],"towers":[0,0,3,0]}}',
   '{"siege":{"survey":4}}','{"siege":{"skill":-1}}','{"siege":{"cool":[0,0,0,-0.2]}}',
   '{"stage":99}','{"weapon":10}','{"hp":-1}','{"siege":{"gate":[1]}}',
   '{"weapon":1,"held":2}','{"kit":1}','{"carrying":0}','{"rescueWave":-1}','{"siege":{"talent":6}}',
   '{"reserve":4}','{"reserve":-1}','{"reserve":1.5}','{"talentDue":1}',
   '{"lowFire":101}','{"finishNight":-1}','{"rescueNight":"bad"}','{"saved":-1}',
   '{"repairedWave":-1}','{"result":0.5}','{"siege":{"prepDuration":"oops"}}','{"siege":{"prepDuration":80}}',
   '{"siege":{"shots":[{"tower":0,"target":0,"t":0,"damage":10}]}}',
   '{"siege":{"enemies":[null]}}']){
  files.set(key,raw)
  const broken=newTab()
  assert.deepEqual(broken.data,{})
  assert.deepEqual(broken.issues,[['corrupt',true]])
  assert.equal(broken.save({}),false)
  assert.equal(files.get(key),raw)
 }
 const damaged=newTab()
 assert.ok(damaged.recover())
 assert.equal(damaged.save({}),false)
 assert.deepEqual(newTab().data,legacy)
 files.set(key,'{');files.set(backup,'null')
 const unfixable=newTab()
 assert.deepEqual(unfixable.issues,[['corrupt',false]])
 assert.equal(unfixable.recover(),false)
 assert.ok(unfixable.reset())
 assert.equal(files.has(backup),false)
 assert.deepEqual(newTab().data,{})
 files.clear()
 const neverSaved=newTab(),resetter=newTab()
 assert.ok(resetter.reset())
 assert.equal(resetter.save(next),false)
 assert.equal(neverSaved.save(next),false,'pre-reset tab cannot resurrect an old game')
 assert.deepEqual(newTab().data,{})

 const denied=()=>{throw Error('storage unavailable')}
 const {getItem,setItem}=localStorage
 // The backup may be the last playable copy after a damaged primary.
 files.set(key,'{');files.set(backup,JSON.stringify(legacy))
 const interrupted=newTab()
 localStorage.setItem=(k,v)=>k===key?denied():setItem(k,v)
 assert.equal(interrupted.reset(),false)
 assert.equal(files.get(key),'{')
 assert.equal(files.get(backup),JSON.stringify(legacy),'failed reset must preserve the recoverable backup')
 localStorage.setItem=setItem
 assert.ok(interrupted.recover())
 assert.deepEqual(newTab().data,legacy)
 files.clear()
 const transient=newTab()
 assert.ok(transient.save(legacy))
 assert.ok(transient.save(next))
 const lastBackup=files.get(backup)
 localStorage.setItem=(k,v)=>k===key?denied():setItem(k,v)
 assert.equal(transient.save(max),false)
 assert.equal(files.get(backup),lastBackup,'failed update must not replace a distinct backup')
 assert.ok(transient.save(next),'an unchanged snapshot is already stored')
 assert.equal(transient.save(max),false)
 assert.equal(transient.issues.length,2,'a second storage failure remains visible after a successful retry')
 localStorage.setItem=setItem
 for(const bad of [{version:4},{version:'3'},{wall:1,gate:[66,0]},{survey:0,towers:[1,0,0,0]}]){
  const raw=JSON.stringify({siege:bad})
  files.set(key,raw)
  const rejected=newTab()
  assert.deepEqual(rejected.issues,[['corrupt',true]])
  assert.equal(rejected.save({}),false)
  assert.equal(files.get(key),raw)
 }
 files.clear()
 console.log('Interrupted writes preserve both snapshots, incompatible siege data cannot overwrite them')
 localStorage.getItem=denied
 const noStorage=newTab()
 assert.deepEqual(noStorage.issues,[['unavailable',false]])
 assert.equal(noStorage.save(legacy),false)
 localStorage.getItem=getItem
 const full=newTab()
 const before=files.get(key)
 localStorage.setItem=(k,v)=>k===key?denied():setItem(k,v)
 assert.equal(full.save(legacy),false)
 assert.equal(files.get(key),before)
 assert.deepEqual(full.issues,[['unavailable',false]])
 localStorage.setItem=setItem
 assert.ok(full.save(legacy))
 // Simulate a concurrent write while backing up on a platform without Web Locks.
 const competing=JSON.stringify({...legacy,gold:70})
 localStorage.setItem=(k,v)=>{setItem(k,v);if(k===backup)files.set(key,competing)}
 assert.equal(full.save(next),false)
 assert.equal(files.get(key),competing)
 localStorage.setItem=setItem
 console.log('Legacy, rollback, corruption, recovery, reset and storage failure OK')

 let held=false
 navigator.locks={async request(name,opts,callback){
   await Promise.resolve()
   assert.equal(name,key);assert.equal(opts.ifAvailable,true)
   if(held)return callback(null)
   held=true
   try{await callback({name})}finally{held=false}
 }}
 files.clear()
 const a=newTab()
 a.save(legacy);a.save(next)
 assert.equal(files.has(key),false,'do not write before lock ownership')
 await nextTurn()
 assert.equal(held,true)
 assert.equal(JSON.parse(files.get(key)).weapon,1)
 const b=newTab()
 b.save(legacy)
 await nextTurn()
 assert.deepEqual(b.issues,[['conflict',false]])
 assert.equal(JSON.parse(files.get(key)).weapon,1)
 a.release()
 assert.equal(a.save(next),false)
 await nextTurn()
 assert.equal(held,false)
 const c=newTab()
 await nextTurn()
 assert.ok(c.save({...next,gold:10}))
 c.release()
 await nextTurn()
 assert.equal(a.check(),false)
 assert.deepEqual(a.issues,[['conflict',false]])
 const d=newTab()
 d.save(next)
 files.set(key,competing)
 await nextTurn()
 assert.equal(files.get(key),competing)
 assert.deepEqual(d.issues,[['conflict',false]])
 const e=newTab()
 e.save(next);e.release()
 await nextTurn()
 assert.equal(files.get(key),competing,'canceled startup must not write')
 assert.ok(e.check())
 await nextTurn()
 assert.ok(e.save(next))
 assert.ok(e.reset())
 await nextTurn()
 assert.equal(held,false)
 for(const request of [denied,async()=>denied()]){
  files.clear()
  navigator.locks={request}
  const fallback=newTab()
  assert.ok(fallback.save(legacy))
  await nextTurn()
  assert.deepEqual(newTab().data,legacy)
  assert.ok(fallback.save(next))
  assert.deepEqual(newTab().data,next)
 }
 console.log('Web Lock ownership, pending writes, release/resume, reset and stale tabs OK')
}
test().catch(error=>{console.error(error);process.exitCode=1})
