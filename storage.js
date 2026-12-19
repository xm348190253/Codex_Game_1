// Saves from earlier releases can omit fields. Reject malformed values before
// they reach array indexes, cooldown calculations or the HUD.
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&!Object.prototype.hasOwnProperty.call(x,'__proto__')
const number=x=>Number.isFinite(x)&&x>=0
const integer=(x,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=0&&x<=max
const level=x=>integer(x,3)
const pair=(xs,test)=>Array.isArray(xs)&&xs.length===2&&xs.every(test)
const fields=(o,names,test)=>names.every(k=>o[k]===undefined||test(o[k]))
const bool=x=>typeof x==='boolean'

// World v2 adds mine timers and a wider coordinate range. Preserve the v1
// validation envelope for tree IDs, including older sparse snapshots.
const siteCost=[6,12,20,30,42,30]
const treeId=id=>integer(id,1267)
const inMap=(p,v)=>Number.isFinite(p.x)&&Math.abs(p.x)<=(v===1?23.6:34)&&Number.isFinite(p.z)&&Math.abs(p.z)<=(v===1?21.5:31)
function validWorld(w,stage,enemyCount){
 if(!record(w)||![1,2].includes(w.v)||!inMap(w,w.v))return false
 if(w.v===2&&(!Array.isArray(w.mines)||w.mines.length!==6||!w.mines.every(n=>number(n)&&n<=35)))return false
 if(w.trip!=null){
  const trip=w.trip
  if(w.v!==2||!record(trip)||!['mine','sled','survey','camp','tree','shelter'].includes(trip.kind))return false
  if(trip.kind==='mine'&&(!integer(trip.id,5)||w.mines[trip.id]!==0||!number(trip.elapsed)||trip.elapsed>=2))return false
  if(trip.kind==='tree'&&(!treeId(trip.id)||!number(trip.swing)||trip.swing>=1))return false
  if(trip.kind==='shelter'&&!integer(trip.id,Math.min(stage,3)))return false
 }
 if(!number(w.attackClock)||!number(w.healing)||w.healing>=1)return false
 if(w.prey!=null&&!integer(w.prey,enemyCount-1))return false
 if(!Array.isArray(w.workers)||w.workers.length!==Math.min(2,stage))return false
 if(!w.workers.every(p=>record(p)&&inMap(p,w.v)&&integer(p.wood,3)&&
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
 if(!fields(s,['version'],v=>integer(v,3))||s.survey>=0&&s.towers?.[s.survey])return false
 if(!fields(s,['wall'],level)||!fields(s,['wave'],n=>integer(n)&&n>0)||
    !fields(s,['fire'],n=>integer(n,100))||!fields(s,['wait','drum','kills'],number)||
    !fields(s,['talent'],level)||!fields(s,['prepDuration'],n=>[36,42,45,50,60].includes(n)))return false
 const slots=(xs,test)=>Array.isArray(xs)&&xs.length===4&&xs.every(test)
 if(s.towers!==undefined&&!slots(s.towers,n=>integer(n,4))&&!pair(s.towers,level)||
    s.cool!==undefined&&!slots(s.cool,number)&&!pair(s.cool,number)||
    !fields(s,['survey'],n=>n===-1||integer(n,3))||!fields(s,['skill'],number)||
    !fields(s,['types','branches'],xs=>slots(xs,n=>integer(n,2)))||
    !fields(s,['orders'],xs=>slots(xs,n=>n===-1||n===0||n===1))||
    s.orders?.some((v,i)=>v&&!s.towers?.[i])||
    s.branches?.some((v,i)=>v&&s.towers?.[i]!==4)||
    s.gate!==undefined&&!pair(s.gate,n=>integer(n,(s.wall??3)*65)))return false
 if(s.stats!==undefined&&(!record(s.stats)||!fields(s.stats,['stops','repairs'],n=>integer(n))||!fields(s.stats,['minFire'],n=>integer(n,100))||
   !fields(s.stats,['byDrum','byHero'],number)||!fields(s.stats,['byTower'],xs=>slots(xs,number))||
   !['kills','wounds','fireLoss','gateLoss','drums','elapsed'].every(k=>number(s.stats[k]))))return false
 const {enemies=[],shots=[]}=s
 if(!Array.isArray(enemies)||enemies.length>10||s.active&&!enemies.length||!Array.isArray(shots))return false
 if(!enemies.every((b,i)=>{
  if(!record(b)||![-1,1].includes(b.side)||!number(b.distance)||!number(b.speed)||
     !fields(b,['ram','rushed','insideGate','mini','boss'],bool)||!fields(b,['rush','slow','frozen','cast'],number)||
     b.target==='rush'&&(!b.ram||!number(b.rush)||b.rushed)||
     !fields(b,['chill','casts'],n=>integer(n,2))||!fields(b,['cat'],n=>n===5||n===10)||
     b.cast>0&&(!b.cat||!integer(b.casts,b.cat===5?0:1)||b.mini))return false
  if(!s.active&&b.hp===undefined)return true
  return b.id===i&&number(b.hp)&&b.hp<=b.max&&number(b.max)&&b.max>0&&
   Number.isFinite(b.x)&&Number.isFinite(b.delay)&&b.speed>0&&b.power>0&&
   ['power','stun','windup','hit','flash'].every(k=>number(b[k]))&&
   (b.target!=='player'||Number.isFinite(b.facing))
 }))return false
 return shots.every(a=>record(a)&&integer(a.target,enemies.length-1)&&
  (a.weapon===undefined?integer(a.tower,3):[4,5].includes(a.weapon)&&inMap(a,2))&&
  fields(a,['kind'],k=>['arrow','ice','shell'].includes(k))&&fields(a,['branch'],n=>integer(n,2))&&
  number(a.t)&&a.t<=1&&number(a.damage))
}
function valid(data){
 if(!record(data))return false
 const stage=data.stage??0
 return fields(data,['stage'],n=>integer(n,5))&&
  fields(data,['axe','bag','boot','weapon'],level)&&fields(data,['hp'],n=>integer(n,100))&&
  fields(data,['gold','total','feasts','result','repairedWave','saved','finishNight','rescueNight','rescueWave'],n=>integer(n))&&
  fields(data,['stone'],n=>integer(n))&&fields(data,['bow','staff'],bool)&&
  fields(data,['forged'],n=>integer(n,62)&&!(n&1))&&
  fields(data,['held'],n=>integer(n,data.weapon??0)||n===4&&data.bow||n===5&&data.staff)&&fields(data,['lowFire'],n=>integer(n,100))&&
  fields(data,['kit','carrying','talentDue','reserveFirst'],bool)&&fields(data,['reserve'],level)&&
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
  if(mode==='save'&&value===previous){lastIssue='';return true}
  let staged=false,oldBackup
  try{
   const raw=encode(JSON.parse(value))
   if(mode==='save'&&expected!==null){
    oldBackup=localStorage.getItem(backup)
    localStorage.setItem(backup,expected)
    staged=true
   }
   // Also protect file:// and other contexts without Web Locks.
   if(!current())return false
   localStorage.setItem(key,raw)
   staged=false
   // A corrupt primary can leave this as the player's only playable copy.
   // Remove it only once the reset has actually reached the primary slot.
   if(mode==='reset'){
    if(read()!==raw)return conflict()
    try{localStorage.removeItem(backup)}
    catch(error){
     if(read()===raw){
      if(expected===null)localStorage.removeItem(key)
      else localStorage.setItem(key,expected)
     }
     throw error
    }
   }
   expected=raw;previous=value
   if(!current())return false
   lastIssue=''
   if(mode!=='save'){closed=true;release()}
   return true
  }catch{
   if(staged){
    try{
     // Do not undo another tab's newer snapshot during recovery.
     if(read()===expected&&localStorage.getItem(backup)===expected){
      if(oldBackup===null)localStorage.removeItem(backup)
      else localStorage.setItem(backup,oldBackup)
     }
    }catch{}
   }
   return warn('unavailable')
  }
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
