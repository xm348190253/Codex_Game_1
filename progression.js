import {plots} from './world'
import {costs,fortify,ready,repair,canReach,incoming,bearZ,damage} from './siege'

export const weapons=[
 {name:'伐木斧',icon:'axe',damage:10,reach:2.08,period:.71,price:0,tip:'靠近敌人自动攻击'},
 {name:'木剑',icon:'sword',damage:16,reach:2.24,period:.51,price:6,tip:'快速连击，适合单挑'},
 {name:'硬木长矛',icon:'spear',damage:23,reach:3.1,period:.68,price:8,tip:'穿刺直线上的第二只熊，造成 80% 伤害'},
 {name:'霜纹战斧',icon:'frost',damage:32,reach:2.55,period:.72,price:10,tip:'横扫近身敌人，最多额外命中两只，各受 60% 伤害'}
]
export const talents=[
 ['sword','猎手','对头熊和撞门熊的近战伤害提高 40%'],
 ['drum','急鼓','战鼓冷却从 12 秒缩短至 9 秒'],
 ['hammer','巧匠','每夜可用木材维修两次，仍需每次 3 木']
]
export const wield=p=>p.held??p.weapon
export function strike(s,pos,foe,id,emit){
 const w=weapons[id]
 if(!canReach(foe,pos,w.reach,s))return
 const hit=(b,scale)=>damage(s,b,Math.round(w.damage*scale*(s.talent===1&&(b.boss||b.ram)?1.4:1)),emit)
 hit(foe,1)
 if(id<2)return
 const dx=foe.x-pos.x,dz=bearZ(foe)-pos.z,d=Math.hypot(dx,dz)
 const targets=[]
 for(const b of incoming(s)){
  if(b===foe||!canReach(b,pos,id===2?5.2:w.reach,s))continue
  const x=b.x-pos.x,z=bearZ(b)-pos.z
  if(id===2&&(d<.01||x*dx+z*dz<=d*d||Math.abs(x*dz-z*dx)>.78*d))continue
  targets.push({b,dist:x*x+z*z})
 }
 targets.sort((a,b)=>a.dist-b.dist)
 for(const {b} of targets.slice(0,id===2?1:2))hit(b,id===2?.8:.6)
}
export const tasks=[
 ['伐木场',...plots[0],6,'伐木工自动采集和运送木材'],
 ['保暖帐篷',...plots[1],12,'第二位伐木工加入，开放二级防御'],
 ['工匠小屋',...plots[2],20,'解锁长矛、金币抢修，伐木金币翻倍'],
 ['瞭望塔',...plots[3],30,'全队伐木提速 25%，开放三级防御'],
 ['雪原灯塔',...plots[4],42,'引导救援队，解锁篝火庆典'],
 ['篝火庆典',0,0,30,'每次庆典奖励 40 枚金币']
]
export const upgrades=[['axe','伐木技巧','每次多收 1 根木材',12],['bag','背包','容量增加 6 根木材',9],['boot','雪地靴','移动速度提升 20%',8]]
export const repairGold=20
// Workers can stock one regular repair. It uses the same nightly allowance
// as carried wood and cannot be spent on upgrades or construction.
export const reserveSize=3
export const stocked=p=>p.reserve===reserveSize
export const canMend=p=>costs(p.siege)[3]!=null&&(stocked(p)||p.wood>=3)
export function weaponLock(p){
 if(p.weapon===1&&p.stage<3)return '需建成工匠小屋'
 if(p.weapon===2&&p.siege.wave<4)return '需守住第 3 波'
 return ''
}
export function defenseLock(p,i){
 if(i>=3)return ''
 const lv=i===2?p.siege.wall:p.siege.towers[i]
 if(lv===1&&p.stage<2)return '需建成保暖帐篷'
 if(lv===2&&p.stage<4)return '需建成瞭望塔'
 return ''
}
export const canHireRepair=p=>p.stage>=3&&p.gold>=repairGold&&p.repairedWave!==p.siege.wave&&ready(p.siege)
export function buyDefense(p,i){
 const s=p.siege
 if(s.failed||!Number.isInteger(i)||i<0||i>5)return false
 if(i===3&&stocked(p)){
  if(!fortify(s,i,{wood:p.reserve}))return false
  p.reserve=0
  return true
 }
 if(i<4)return !defenseLock(p,i)&&fortify(s,i,p)
 if(i===5){
  if(!p.kit||!ready(s))return false
  p.kit=false;repair(s);return true
 }
 if(!canHireRepair(p))return false
 p.gold-=repairGold;p.repairedWave=s.wave
 repair(s)
 return true
}
export function affordable(p){
 return costs(p.siege).some((n,i)=>n!=null&&(n<=p.wood||i===3&&stocked(p))&&!defenseLock(p,i))||canHireRepair(p)||!!p.kit&&ready(p.siege)
}
export function dayPhase(s){
 if(s.active||s.failed)return {id:'night',name:'夜晚',progress:1}
 if(s.wait<=10)return {id:'dusk',name:'黄昏',progress:1-s.wait/10}
 const morning=(s.prepDuration??(s.wave===1?60:50))-s.wait
 if(morning<5)return {id:'dawn',name:'清晨',progress:Math.max(0,morning/5)}
 return {id:'day',name:'白天',progress:1}
}
