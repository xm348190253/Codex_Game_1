import {plots} from './world'
import {costs,fortify,ready,repair} from './siege'

export const weapons=[
 {name:'伐木斧',icon:'axe',damage:10,reach:2.08,period:.71,price:0},
 {name:'木剑',icon:'sword',damage:16,reach:2.24,period:.62,price:6},
 {name:'硬木长矛',icon:'spear',damage:23,reach:2.72,period:.68,price:8},
 {name:'霜纹战斧',icon:'frost',damage:32,reach:2.72,period:.61,price:10}
]
export const tasks=[
 ['伐木场',...plots[0],6,'伐木工自动采集和运送木材'],
 ['保暖帐篷',...plots[1],12,'第二位伐木工加入，开放二级防御'],
 ['工匠小屋',...plots[2],20,'解锁长矛、金币抢修，伐木金币翻倍'],
 ['瞭望塔',...plots[3],30,'全队伐木提速 25%，开放三级防御'],
 ['雪原灯塔',...plots[4],42,'点亮雪原，解锁篝火庆典'],
 ['篝火庆典',0,0,30,'每次庆典奖励 40 枚金币']
]
export const upgrades=[['axe','伐木技巧','每次多收 1 根木材',12],['bag','背包','容量增加 6 根木材',9],['boot','雪地靴','移动速度提升 20%',8]]
export const repairGold=20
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
 if(s.failed||!Number.isInteger(i)||i<0||i>4)return false
 if(i<4)return !defenseLock(p,i)&&fortify(s,i,p)
 if(!canHireRepair(p))return false
 p.gold-=repairGold;p.repairedWave=s.wave
 repair(s)
 return true
}
export function affordable(p){
 return costs(p.siege).some((n,i)=>n!=null&&n<=p.wood&&!defenseLock(p,i))||canHireRepair(p)
}
export function dayPhase(s){
 if(s.active||s.failed)return {id:'night',name:'夜晚',progress:1}
 if(s.wait<=10)return {id:'dusk',name:'黄昏',progress:1-s.wait/10}
 const morning=(s.prepDuration??(s.wave===1?60:50))-s.wait
 if(morning<5)return {id:'dawn',name:'清晨',progress:Math.max(0,morning/5)}
 return {id:'day',name:'白天',progress:1}
}
