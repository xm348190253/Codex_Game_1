// All combat timers use simulated play time. The snapshot contains no scene objects.
export function newSiege(){
 return {wave:1,wait:60,fire:100,towers:[0,0],cool:[0,0],wall:0,gate:[0,0],
  active:false,failed:false,drum:0,enemies:[],shots:[],kills:0}
}
export const wallMax=s=>s.wall*65
export const fronts=s=>s.wave===1?'北侧':s.wave===2?'南侧':'南北两侧'
export const count=s=>Math.min(8,1+s.wave)
export const towerAt=i=>({x:i?1.75:-1.75,z:1.05})
export const towerDamage=level=>[0,9,15,22][level]
export const gateZ=3.75
export const bearZ=b=>b.side*b.distance
export const incoming=s=>s.enemies.filter(b=>b.hp>0&&b.delay<=0)
export const ready=s=>s.fire<100||s.gate.some(n=>n<wallMax(s))
export const costs=s=>[...[0,1].map(i=>[6,8,10,null][s.towers[i]]),[4,7,10,null][s.wall],ready(s)?3:null]
export function fortify(s,i,wallet){
 const price=costs(s)[i]
 if(price==null||wallet.wood<price||s.failed)return false
 wallet.wood-=price
 if(i<2)s.towers[i]++
 else if(i===2){s.wall++;s.gate.fill(wallMax(s))}
 else{
  s.fire=Math.min(100,s.fire+40)
  s.gate=s.gate.map(v=>Math.min(wallMax(s),v+65))
 }
 return true
}
export function startWave(s){
 if(s.active||s.failed)return
 s.active=true;s.wait=0
 const level=Math.min(10,s.wave)
 s.enemies=Array.from({length:count(s)},(_,id)=>{
  const side=s.wave===1?-1:s.wave===2?1:id%2?1:-1
  const boss=s.wave%3===0&&id===count(s)-1
  const max=(36+12*level)*(boss?2:1)
  const lane=(s.wave<=2?id:Math.floor(id/2))%2
  return {id,side,x:lane?.57:-.57,distance:10.3,hp:max,max,boss,delay:id*(s.wave<=2?3.1:1.85),
   speed:Math.min(1.95,1.07+level*.09)*(boss?.86:1),power:(6+level)*(boss?2:1),
   stun:0,windup:0,hit:0,flash:0}
 })
}
export function retry(s){
 if(!s.failed)return
 s.failed=false;s.fire=100;s.wait=45;s.drum=0;s.gate.fill(wallMax(s));s.cool.fill(0)
}
export function damage(s,b,n,emit){
 if(b.hp<=0||b.delay>0)return
 b.hp=Math.max(0,b.hp-n);b.flash=.16
 emit('hit',b,n)
 if(!b.hp){s.kills++;emit('repel',b)}
}
export function drum(s,emit){
 if(!s.active||s.drum>0||!incoming(s).length)return false
 s.drum=12
 for(const b of incoming(s)){
  damage(s,b,15,emit)
  b.stun=2;b.distance=Math.min(10.3,b.distance+1.55);b.windup=0
 }
 emit('drum')
 return true
}
function finish(s,lost,emit){
 s.active=false;s.failed=lost;s.enemies=[];s.shots=[]
 if(lost){emit('lost');return}
 const gold=8+Math.min(20,2*s.wave)
 s.wave++;s.wait=50;s.drum=0
 emit('clear',null,gold)
}
export function tick(s,dt,emit){
 if(s.failed)return
 if(!s.active){
  const before=s.wait
  s.wait=Math.max(0,s.wait-dt)
  if(before>10&&s.wait<=10)emit('warn')
  if(!s.wait){startWave(s);emit('start')}
  return
 }
 s.drum=Math.max(0,s.drum-dt)
 for(const b of s.enemies){
  if(!b.hp)continue
  if(b.delay>0){b.delay-=dt;continue}
  b.hit=Math.max(0,b.hit-dt);b.flash=Math.max(0,b.flash-dt)
  if(b.stun>0){b.stun=Math.max(0,b.stun-dt);continue}
  const i=b.side<0?0:1,wall=s.gate[i]>0
  const limit=(wall?gateZ+.96:1.84)+(b.boss?.22:0)
  // Bears in one lane queue behind each other.
  let stop=limit
  for(const other of s.enemies){
   if(other.hp&&other.side===b.side&&other.x===b.x&&other.id<b.id)stop=Math.max(stop,other.distance+1.84)
  }
  if(b.distance>stop)b.distance=Math.max(stop,b.distance-b.speed*dt)
  if(b.distance>limit+.01){b.windup=0;continue}
  b.windup+=dt
  if(b.windup>=1.25){
   b.windup=0;b.hit=.32
   if(wall)s.gate[i]=Math.max(0,s.gate[i]-b.power)
   else s.fire=Math.max(0,s.fire-b.power)
   emit(wall?'gate':'fire',b,b.power)
   if(!s.fire){finish(s,true,emit);return}
  }
 }
 for(let i=s.shots.length-1;i>=0;i--){
  const shot=s.shots[i],b=s.enemies[shot.target]
  shot.t+=dt/.34
  if(shot.t>=1||!b.hp){
   if(b.hp)damage(s,b,shot.damage,emit)
   s.shots.splice(i,1)
  }
 }
 for(let i=0;i<2;i++){
  const level=s.towers[i]
  if(!level)continue
  s.cool[i]=Math.max(0,s.cool[i]-dt)
  if(s.cool[i]>0)continue
  const target=incoming(s).filter(b=>b.distance<=6.8&&b.hp>s.shots.reduce((n,a)=>n+(a.target===b.id?a.damage:0),0))
    .sort((a,b)=>a.distance-b.distance)[0]
  if(target){
   s.cool[i]=1.18-level*.075
   s.shots.push({tower:i,target:target.id,damage:towerDamage(level),t:0})
   emit('shoot',target,i)
  }
 }
 if(!s.enemies.some(b=>b.hp))finish(s,false,emit)
}
