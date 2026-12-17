// Saves from earlier releases can omit fields. Reject malformed values before
// they reach array indexes, cooldown calculations or the HUD.
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&!Object.prototype.hasOwnProperty.call(x,'__proto__')
const number=x=>Number.isFinite(x)&&x>=0
const integer=(x,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=0&&x<=max
const level=x=>integer(x,3)
const pair=(xs,test)=>Array.isArray(xs)&&xs.length===2&&xs.every(test)
const fields=(o,names,test)=>names.every(k=>o[k]===undefined||test(o[k]))
const bool=x=>typeof x==='boolean'

// Save format v1. The forest has 18 fixed trees and at most 1,250 random ones.
const siteCost=[6,12,20,30,42,30]
const treeId=id=>integer(id,1267)
const inMap=p=>Number.isFinite(p.x)&&Math.abs(p.x)<=23.6&&Number.isFinite(p.z)&&Math.abs(p.z)<=21.5
function validWorld(w,stage,enemyCount){
 if(!record(w)||!inMap(w)||w.v!==1)return false
 if(!number(w.attackClock)||!number(w.healing)||w.healing>=1)return false
 if(w.prey!=null&&!integer(w.prey,enemyCount-1))return false
 if(!Array.isArray(w.workers)||w.workers.length!==Math.min(2,stage))return false
 if(!w.workers.every(p=>record(p)&&inMap(p)&&integer(p.wood,3)&&
    number(p.swing)&&p.swing<1&&(p.tree==null||treeId(p.tree))))return false
 if(!Array.isArray(w.trees)||w.trees.length>1268)return false
 const seen=new Set()
 for(const t of w.trees){
  if(!Array.isArray(t)||t.length!==3||!treeId(t[0])||seen.has(t[0])||
    !integer(t[1],5)||!number(t[2]))return false
  seen.add(t[0])
 }
 return true
}

function validSiege(s){
 if(!record(s)||!fields(s,['active','failed'],bool)||s.active&&s.failed)return false
 if(!fields(s,['wall'],level)||!fields(s,['wave'],n=>integer(n)&&n>0)||
    !fields(s,['fire'],n=>integer(n,100))||!fields(s,['wait','drum','kills'],number)||
    !fields(s,['talent'],level)||!fields(s,['prepDuration'],n=>[36,42,45,50,60].includes(n)))return false
 if(s.towers!==undefined&&!pair(s.towers,level)||s.cool!==undefined&&!pair(s.cool,number)||
    s.gate!==undefined&&!pair(s.gate,n=>integer(n,195)))return false
 if(s.stats!==undefined&&(!record(s.stats)||!fields(s.stats,['stops','repairs'],n=>integer(n))||!fields(s.stats,['minFire'],n=>integer(n,100))||
   !['kills','wounds','fireLoss','gateLoss','drums','elapsed'].every(k=>number(s.stats[k]))))return false
 const {enemies=[],shots=[]}=s
 if(!Array.isArray(enemies)||enemies.length>8||!Array.isArray(shots))return false
 if(!enemies.every((b,i)=>{
  if(!record(b)||![-1,1].includes(b.side)||!number(b.distance)||!number(b.speed)||
     !fields(b,['ram','rushed','insideGate'],bool)||!fields(b,['rush'],number))return false
  if(!s.active&&b.hp===undefined)return true
  return b.id===i&&number(b.hp)&&b.hp<=b.max&&number(b.max)&&b.max>0&&
   Number.isFinite(b.x)&&Number.isFinite(b.delay)&&b.speed>0&&b.power>0&&
   ['power','stun','windup','hit','flash'].every(k=>number(b[k]))&&
   (b.target!=='player'||Number.isFinite(b.facing))
 }))return false
 return shots.every(a=>record(a)&&integer(a.target,enemies.length-1)&&integer(a.tower,1)&&
  number(a.t)&&a.t<=1&&number(a.damage))
}
function valid(data){
 if(!record(data))return false
 const stage=data.stage??0
 return fields(data,['stage'],n=>integer(n,5))&&
  fields(data,['axe','bag','boot','weapon'],level)&&fields(data,['hp'],n=>integer(n,100))&&
  fields(data,['gold','total','feasts','result','repairedWave','saved','finishNight','rescueNight','rescueWave'],n=>integer(n))&&
  fields(data,['held'],n=>integer(n,data.weapon??0))&&fields(data,['lowFire'],n=>integer(n,100))&&
  fields(data,['kit','carrying','talentDue'],bool)&&fields(data,['reserve'],level)&&
  fields(data,['wood'],n=>integer(n,10+6*(data.bag??0)))&&
  fields(data,['paid'],n=>integer(n,siteCost[stage]-1))&&
  fields(data,['muted','started','firstChoice'],bool)&&
  (data.resting==null||level(data.resting)&&data.resting<=stage)&&
  (data.siege===undefined||validSiege(data.siege))&&
  (data.world===undefined||validWorld(data.world,stage,data.siege?.enemies?.length??0))
}
function decode(raw){
 try{
  const data=JSON.parse(raw)
  if(valid(data)){delete data._rev;return data}
 }catch{}
 return null
}

// A unique revision survives reset and recovery, even if the new snapshot
// happens to equal an old one. Keep game fields at the top level for v1 saves.
function encode(data){
 const stamp=globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random()
 return JSON.stringify({...data,_rev:stamp})
}
export function openStorage(key,onIssue=()=>{}){
 const backup=key+':backup'
 const read=()=>localStorage.getItem(key)??null
 let expected,data,previous,corrupt=false,closed=false,suspended=true,lastIssue=''
 let locks,pending=null,unlock=null,request=null
 function warn(type,canRecover=false){
  if(lastIssue!==type){lastIssue=type;onIssue(type,canRecover)}
  return false
 }
 function release(){
  suspended=true;pending=null;request=null
  unlock?.();unlock=null
 }
 function conflict(){
  closed=true;release()
  return warn('conflict')
 }
 function current(){
  if(closed||suspended)return false
  try{return read()===expected||conflict()}
  catch{return warn('unavailable')}
 }
 function commit(value,mode){
  if(request||!current())return false
  if(mode==='save'&&value===previous)return true
  try{
   const raw=encode(JSON.parse(value))
   if(mode==='save'&&expected!==null)localStorage.setItem(backup,expected)
   if(mode==='reset')localStorage.removeItem(backup)
   // Also protect file:// and other contexts without Web Locks.
   if(!current())return false
   localStorage.setItem(key,raw)
   expected=raw;previous=value
   if(!current())return false
   lastIssue=''
   if(mode!=='save'){closed=true;release()}
   return true
  }catch{return warn('unavailable')}
 }
 function check(){
  if(closed)return false
  if(typeof document!=='undefined'&&document.hidden)return false
  suspended=false
  if(!current())return false
  if(!locks||unlock||request)return true
  // New documents may paint before the browser grants ownership. Only keep
  // their most recent snapshot, then validate the revision again under lock.
  const ticket=request={}
  const flush=()=>{
   const latest=pending;pending=null
   if(latest!==null)commit(latest,'save')
  }
  const acquire=lock=>{
   if(ticket!==request)return
   request=null
   if(!lock||!current()){if(!lock)conflict();return}
   const held=new Promise(resolve=>{unlock=resolve})
   flush()
   return held
  }
  const fallback=()=>{
   if(ticket!==request)return
   request=locks=null;flush()
  }
  try{locks.request(key,{ifAvailable:true},acquire).catch(fallback)}
  catch{fallback()}
  return true
 }
 function save(state){
  if(closed||suspended||corrupt)return false
  let value
  try{value=JSON.stringify(state)}catch{return warn('invalid')}
  if(!decode(value))return warn('invalid')
  if(request){pending=value;return true}
  return commit(value,'save')
 }
 function reset(){return commit('{}','reset')}
 function recover(){
  if(!corrupt||!current())return false
  let good
  try{good=decode(localStorage.getItem(backup))}catch{return warn('unavailable')}
  if(!good)return false
  return commit(JSON.stringify(good),'recover')
 }
 try{
  expected=read()
  data=expected===null?{}:decode(expected)
  if(data===null){
   corrupt=true
   warn('corrupt',!!decode(localStorage.getItem(backup)))
  }else if(expected!==null)previous=JSON.stringify(data)
 }catch{closed=true;warn('unavailable')}
 try{locks=globalThis.navigator?.locks}catch{}
 check()
 return {data:data||{},save,check,release,reset,recover}
}
