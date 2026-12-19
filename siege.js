import {gateZ,spawnZ} from './world'
import {pads,towerPrice,towerDamage} from './towers'
export {gateZ}
export const cats={
 5:{name:'圣诞小猫',hp:420,power:26,casts:1,guard:'铃铛卫士'},
 10:{name:'橘色小猫',hp:990,power:43,casts:2,guard:'橘焰卫士'}
}
export const catIn=s=>s.enemies.find(b=>b.cat&&!b.mini&&b.hp>0)
export const forecast=s=>fronts(s)+' · '+(cats[s.wave]?cats[s.wave].name+' + '+(count(s)-1)+' 只熊':count(s)+' 只北极熊'+(s.wave%3===0?'（含头熊）':''))

// All combat timers use simulated play time. The snapshot contains no scene objects.
function waveStats(minFire=100){
 return {kills:0,wounds:0,fireLoss:0,gateLoss:0,drums:0,elapsed:0,stops:0,repairs:0,minFire,
  byTower:pads.map(()=>0),byHero:0,byDrum:0}
}
export function newSiege(){
 const slots=()=>pads.map(()=>0)
 return {version:3,wave:1,wait:60,fire:100,towers:slots(),cool:slots(),types:slots(),branches:slots(),orders:slots(),survey:-1,skill:0,wall:0,gate:[0,0],talent:0,
  active:false,failed:false,drum:0,enemies:[],shots:[],kills:0,stats:waveStats()}
}
function attackLimit(b,wall,gate=gateZ){return (wall?gate+.96:1.84)+(b.boss?.22:0)}
export function restoreSiege(saved){
 const s={...newSiege(),...saved}
 for(const key of ['towers','cool'])if(s[key].length===2)s[key]=[...s[key],0,0]
 s.version=3
 s.stats={...waveStats(s.fire),...saved?.stats}
 // Pre-0.15 saves contain the fallen bears but no history of damage or repairs.
 if(!saved?.stats&&s.active)s.stats.kills=s.enemies.filter(b=>b.hp===0).length
 if(saved&&!saved.version){
  // Keep bears already hitting the old gate or fire at their target on the larger map.
  s.enemies=s.enemies.map(b=>{
   const wall=s.gate[b.side<0?0:1]>0,old=attackLimit(b,wall,3.75),limit=attackLimit(b,wall)
   const progress=Math.max(0,b.distance-old)/(10.3-old)
   return {...b,distance:limit+progress*(spawnZ-limit),speed:b.speed*2,
    target:b.windup?(wall?'gate':'fire'):''}
  })
 }
 return s
}
export const wallMax=s=>s.wall*65
export const fronts=s=>s.wave===1?'北侧':s.wave===2?'南侧':'南北两侧'
export const count=s=>Math.min(8,1+s.wave)
export const prepTime=wave=>wave===1?60:wave<4?42:36
export const rushTime=1.65
// A freeze pauses stun recovery too. The two delays therefore add up.
export const chargeLeft=b=>Math.max(0,rushTime-b.rush)+(b.frozen||0)+(b.stun||0)
export const ramSide=wave=>wave%2?-1:1
export const ramNotice=s=>s.wave<3?'':(s.wave>=6?'双门':ramSide(s.wave)<0?'北门':'南门')+'撞门熊'
export const repairsLeft=s=>s.active?Math.max(0,(s.talent===3?2:1)-s.stats.repairs):Infinity
export const bearZ=b=>b.side*b.distance
export const breached=b=>b.hp>0&&b.delay<=0&&b.distance<gateZ
export const incoming=s=>s.enemies.filter(b=>b.hp>0&&b.delay<=0)
// Both melee attacks need a clear line past the barricade and the fire pit.
export function canReach(b,player,range,s){
 if(!player||b.hp<=0||b.delay>0)return false
 const z=bearZ(b),dx=player.x-b.x,dz=player.z-z,d2=dx*dx+dz*dz
 if(d2>range*range)return false
 if(s.gate[b.side<0?0:1]>0&&(b.distance>gateZ)!==(player.z*b.side>gateZ)){
  const crossing=b.x+dx*(b.side*gateZ-z)/dz
  if(Math.abs(crossing)<=1.72)return false
 }
 if(!d2)return true
 const t=Math.max(0,Math.min(1,-(b.x*dx+z*dz)/d2))
 return (b.x+t*dx)**2+(z+t*dz)**2>=1
}
export const ready=s=>s.fire<100||s.gate.some(n=>n<wallMax(s))
export const costs=s=>[towerPrice(s.towers[0]),towerPrice(s.towers[1]),[4,7,10,null][s.wall],ready(s)&&repairsLeft(s)?3:null]
// Do not displace enemies already inside a breach by repairing it remotely.
function rebuild(s,amount){
 s.gate=s.gate.map((v,i)=>{
  if(v===0){
   for(const b of s.enemies)if(b.hp&&b.side===(i?1:-1)&&b.distance<gateZ)b.insideGate=true
  }
  return Math.min(wallMax(s),v+amount)
 })
}
export function repair(s){
 s.fire=Math.min(100,s.fire+40)
 if(s.wall)rebuild(s,65)
}
export function fortify(s,i,wallet){
 const price=costs(s)[i]
 if(i<2||price==null||wallet.wood<price||s.failed)return false
 wallet.wood-=price
 if(i===2){s.wall++;rebuild(s,wallMax(s))}
 else{repair(s);if(s.active)s.stats.repairs++}
 return true
}
export function startWave(s){
 if(s.active||s.failed)return
 s.active=true;s.wait=0;s.skill=0;s.stats=waveStats(s.fire)
 const level=Math.min(12,s.wave)
 s.enemies=Array.from({length:count(s)},(_,id)=>{
  const side=s.wave===1?-1:s.wave===2?1:id%2?1:-1
  const boss=s.wave%3===0&&id===count(s)-1
  const ram=s.wave>=3&&!boss&&(id===2||id===3)&&(s.wave>=6||side===ramSide(s.wave))
  const max=(36+12*level+Math.min(20,Math.max(0,level-1)*4))*(boss?2:1)+(ram?22:0)
  const lane=(s.wave<=2?id:Math.floor(id/2))%2
  const delay=s.wave<3?id*(s.wave===1?3.1:2.7):Math.floor(id/2)*2.65+(id%2)*.65
  return {id,side,x:lane?.57:-.57,distance:spawnZ,hp:max,max,boss,delay,ram,rushed:false,rush:0,
   speed:2*Math.min(1.95,1.07+level*.09)*(boss?.86:1),power:(6+level)*(boss?2:1),
   target:'',stun:0,windup:0,hit:0,flash:0}
 })
 const cat=cats[s.wave]
 if(cat){
  // The northern rear guard becomes the boss. Keep existing IDs and both rams.
  const b=s.enemies.at(-2)
  Object.assign(b,{cat:s.wave,boss:true,max:cat.hp,hp:cat.hp,power:cat.power,speed:2.05,
   x:0,delay:0,cast:3.8,casts:0})
 }
}
function summon(s,b,emit){
 const cat=cats[b.cat],id=s.enemies.length
 const side=b.casts===0?1:-1,max=b.cat===5?150:260
 // Independent IDs let the guards outlive their summoner, including across reload.
 const guard={id,side,cat:b.cat,mini:true,boss:true,x:side*1.18,distance:14.5,delay:0,
  max,hp:max,power:b.cat===5?17:24,speed:2.6,target:'',stun:0,windup:0,hit:0,flash:0}
 s.enemies.push(guard)
 b.casts++;b.cast=b.casts<cat.casts?6:0
 emit('summon',guard)
}
export function retry(s){
 if(!s.failed)return
 s.failed=false;s.fire=100;s.wait=s.prepDuration=45;s.drum=0;s.skill=0;s.gate.fill(wallMax(s));s.cool.fill(0)
}
function interrupt(s,b,emit){
 if(b.target!=='rush')return
 b.rushed=true;b.rush=0;b.target='';s.stats.stops++
 emit('stop',b)
}
export function damage(s,b,n,emit,source='hero'){
 if(b.hp<=0||b.delay>0)return
 const dealt=Math.min(b.hp,n)
 b.hp-=dealt;b.flash=.16
 if(source==='hero')s.stats.byHero+=dealt
 else if(source==='drum')s.stats.byDrum+=dealt
 else s.stats.byTower[source]+=dealt
 emit('hit',b,dealt)
 if(!b.hp){interrupt(s,b,emit);s.kills++;s.stats.kills++;emit('repel',b)}
}
export function drum(s,emit){
 if(!s.active||s.drum>0)return false
 const bears=incoming(s)
 if(!bears.length)return false
 s.drum=s.talent===2?9:12;s.stats.drums++
 for(const b of bears){
  interrupt(s,b,emit)
  damage(s,b,15,emit,'drum')
  b.stun=2;b.distance=Math.min(spawnZ,b.distance+3.1);b.windup=0;b.target='';b.hit=0
  if(b.distance>=gateZ)b.insideGate=false
 }
 emit('drum')
 return true
}
function finish(s,lost,emit){
 s.active=false;s.failed=lost;s.enemies=[];s.shots=[]
 if(lost){emit('lost');return}
 const gold=8+Math.min(20,2*s.wave)
 s.wave++;s.wait=s.prepDuration=prepTime(s.wave);s.drum=0;s.skill=0
 emit('clear',null,gold)
}
// Both the archer and the towers can see projectiles already in flight.
// Only count direct hits. Splash depends on positions at impact.
export function needsShot(s,b){
 let remaining=b.hp
 for(const shot of s.shots)if(shot.target===b.id)remaining-=shot.damage
 return remaining>0
}
export function towerInRange(s,i,b){
 const pad=pads[i],sniper=s.types[i]===0&&s.branches[i]===2
 // The two original outposts cover a strip along both approaches.
 return (i<2?b.distance:Math.hypot(pad.x-b.x,pad.z-bearZ(b)))<=(sniper?19:i<2?13.6:11.5)
}
function towerTarget(s,i,sniper,exclude){
 const order=s.orders[i]
 let target=null,best=Infinity
 for(const b of s.enemies){
  if(!b.hp||b.delay>0||exclude.includes(b)||!towerInRange(s,i,b))continue
  // Preserve the original tie-break in auto. Orders affect only the next
  // launch, with urgent rams first on that side, then normal tower priorities.
  let rank=b.distance-(sniper&&(b.boss||b.ram)?25:0)
  if(order===b.side){
   rank-=64
   if(b.target==='rush'&&chargeLeft(b)<=rushTime)rank-=32
  }
  if(rank>=best||!needsShot(s,b))continue
  target=b;best=rank
 }
 return target
}
function fireTower(s,i,level,emit){
 const type=s.types[i],branch=s.branches[i],sniper=type===0&&branch===2
 const targets=[],n=type===0&&branch===1?3:1
 while(targets.length<n){
  const b=towerTarget(s,i,sniper,targets)
  if(!b)break
  targets.push(b)
  s.shots.push({tower:i,target:b.id,damage:towerDamage(level,type)*(sniper?2:1),t:0,
   kind:['arrow','shell','ice'][type],branch})
 }
 if(!targets.length)return
 s.cool[i]=[1.18,1.93,1.29][type]-level*.075
 emit('shoot',targets[0],i)
}
export function frost(b,freeze=0){
 b.slow=2.4
 b.chill=(b.chill||0)+1
 if(freeze||b.chill>=3){
  b.chill=0
  b.frozen=Math.max(b.frozen||0,(freeze||1.35)*(b.cat?.6:1))
 }
}
function impactShot(s,shot,target,emit){
 const {kind,branch}=shot
 const radius=kind==='shell'?(branch===1?4:2.6):kind==='ice'&&branch===1?3:0
 if(radius)emit('blast',target,kind,radius)
 for(const b of incoming(s)){
  if(b!==target&&(!radius||Math.hypot(b.x-target.x,bearZ(b)-bearZ(target))>radius))continue
  if(kind==='ice')frost(b,branch===2?.72:0)
  if(kind==='shell'&&branch===2)b.stun=Math.max(b.stun,.8)
  damage(s,b,Math.round(shot.damage*(b===target||kind==='shell'&&branch===1?1:.65)),emit,shot.weapon?'hero':shot.tower)
 }
}
export function tick(s,dt,emit,player=null){
 if(s.failed)return
 if(!s.active){
  const before=s.wait
  s.wait=Math.max(0,s.wait-dt)
  if(before>10&&s.wait<=10)emit('warn')
  if(!s.wait){startWave(s);emit('start')}
  return
 }
 s.stats.elapsed+=dt
 s.drum=Math.max(0,s.drum-dt)
 s.skill=Math.max(0,s.skill-dt)
 for(const b of s.enemies){
  if(!b.hp)continue
  if(b.delay>0){b.delay-=dt;continue}
  b.hit=Math.max(0,b.hit-dt);b.flash=Math.max(0,b.flash-dt)
  if(b.slow>0){b.slow=Math.max(0,b.slow-dt);if(!b.slow)b.chill=0}
  if(b.frozen>0){b.frozen=Math.max(0,b.frozen-dt);continue}
  if(b.stun>0){b.stun=Math.max(0,b.stun-dt);continue}
  if(b.cast>0){
   b.cast-=dt
   if(b.cast<=0)summon(s,b,emit)
  }
  const travel=dt*(b.slow>0?.5:1)
  const i=b.side<0?0:1,wall=s.gate[i]>0&&!b.insideGate
  let target='player'
  let impact=false
  if(player&&canReach(b,player,2.05,s)){
   interrupt(s,b,emit)
   b.facing=Math.atan2(player.x-b.x,player.z-bearZ(b))
  }else{
   const limit=attackLimit(b,wall)
   // Spawn IDs are array indices, including after a save is restored.
   // Only earlier bears in this lane can block the current one.
   let stop=limit
   for(let j=0;j<b.id;j++){
    const other=s.enemies[j]
    if(other.hp&&other.side===b.side&&other.x===b.x)stop=Math.max(stop,other.distance+1.84)
   }
   if(b.ram&&!b.rushed&&stop===limit&&b.distance<=limit+3.2){
    if(b.target!=='rush'){b.target='rush';b.rush=0;b.windup=0;emit('rush',b)}
    b.rush+=dt
    if(b.rush<rushTime)continue
    b.distance=Math.max(limit,b.distance-11*travel)
    if(b.distance>limit+.01)continue
    b.rushed=true;b.rush=0;impact=true
   }else{
    if(b.target==='rush'){b.target='';b.rush=0}
    if(b.distance>stop)b.distance=Math.max(stop,b.distance-b.speed*travel)
   }
   if(b.distance>limit+.01){b.target='';b.windup=0;continue}
   target=wall?'gate':'fire'
  }
  // A first swipe takes 0.7s. Leaving reach cancels it without hitting the camp.
  if(target!==b.target){b.target=target;b.windup=target==='player'?.55:0}
  b.windup+=dt
  if(impact||b.windup>=1.25){
   b.windup=0;b.hit=.32
   if(target==='player')emit('wound',b,b.power+(b.boss?8:4))
   else{
    const loss=Math.min(impact?(wall?65:30):b.power,wall?s.gate[i]:s.fire)
    if(wall){s.gate[i]-=loss;s.stats.gateLoss+=loss}
    else{s.fire-=loss;s.stats.fireLoss+=loss;s.stats.minFire=Math.min(s.stats.minFire??100,s.fire)}
    emit(target,b,loss)
    if(!s.fire){finish(s,true,emit);return}
   }
  }
 }
 for(let i=s.shots.length-1;i>=0;i--){
  const shot=s.shots[i],b=s.enemies[shot.target]
  shot.t+=dt/(shot.weapon?.24:.34)
  if(shot.t>=1||!b.hp){
   if(b.hp)impactShot(s,shot,b,emit)
   s.shots.splice(i,1)
  }
 }
 for(let i=0;i<s.towers.length;i++){
  const level=s.towers[i]
  if(!level)continue
  s.cool[i]=Math.max(0,s.cool[i]-dt)
  if(s.cool[i]>0)continue
  fireTower(s,i,level,emit)
 }
 if(!s.enemies.some(b=>b.hp))finish(s,false,emit)
}
