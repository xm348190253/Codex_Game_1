export const pads=[
 {x:-3.5,z:2.1,name:'西哨'},
 {x:3.5,z:2.1,name:'东哨'},
 {x:-1.85,z:-5.94,name:'北门'},
 {x:1.63,z:6.15,name:'南门'}
]
export const towerAt=i=>pads[i]
export const orderLabel=side=>side<0?'北门优先':side>0?'南门优先':'自动'
export function assignTower(s,i,side){
 if(s.failed||!Number.isInteger(i)||!pads[i]||!s.towers[i]||![-1,0,1].includes(side))return false
 s.orders[i]=side
 return true
}
export const towerTypes=[
 {name:'连弩塔',icon:'tower',tip:'快速射击，优先狙击靠近篝火的敌人',damage:[0,9,15,22,28],branches:[
  ['风羽连弩','齐射三支箭，分别攻击不同目标'],
  ['鹰眼重弩','射程加长，优先狙击精英，伤害翻倍']
 ]},
 {name:'火炮塔',icon:'cannon',tip:'炮弹爆炸，波及周围 2.6 米',damage:[0,15,24,34,45],branches:[
  ['熔岩重炮','爆炸半径扩大到 4 米，溅射全额伤害'],
  ['震地火炮','炮弹震晕爆炸范围内的敌人 0.8 秒']
 ]},
 {name:'寒晶塔',icon:'staff',tip:'命中减速，每三次寒霜命中冻结',damage:[0,8,14,19,25],branches:[
  ['暴雪尖塔','寒霜扩散到 3 米内的敌人，叠加冰冻'],
  ['极寒棱镜','每次命中都能短暂冻结单个目标']
 ]}
]
export const evolveCost={wood:10,stone:6,gold:30}
export const canPay=(p,price)=>Object.entries(price).every(([k,n])=>p[k]>=n)
export function pay(p,price){
 if(!canPay(p,price))return false
 for(const [k,n] of Object.entries(price))p[k]-=n
 return true
}
export const towerPrice=level=>[6,8,10,10,null][level]
export const towerDamage=(level,type=0)=>towerTypes[type].damage[level]
export const towerName=(s,i)=>towerTypes[s.types[i]].branches[s.branches[i]-1]?.[0]??towerTypes[s.types[i]].name
export const atPad=(pos,i)=>!!pads[i]&&Math.hypot(pos.x-pads[i].x,pos.z-pads[i].z)<=1.25
export function survey(s,i){
 if(s.failed||!pads[i]||s.towers[i]!==0)return false
 s.survey=i
 return true
}
export function buildTowerAt(p,i,type,pos){
 const s=p.siege
 if(s.failed||s.survey!==i||s.towers[i]!==0||!atPad(pos,i)||!Number.isInteger(type)||!towerTypes[type])return false
 if(!pay(p,{wood:towerPrice(0)}))return false
 s.types[i]=type;s.towers[i]=1;s.survey=-1
 return true
}
export function towerLock(p,i){
 const level=p.siege.towers[i]
 if(!level)return '先到塔位勘察'
 if(level===1&&p.stage<2)return '需建成保暖帐篷'
 if(level===2&&p.stage<4)return '需建成瞭望塔'
 return ''
}
export function advanceTower(p,i,branch=0){
 const s=p.siege,level=s.towers[i]
 if(s.failed||!pads[i]||towerLock(p,i)||s.branches[i])return false
 if(level===4){
  if(![1,2].includes(branch)||!pay(p,evolveCost))return false
  s.branches[i]=branch
 }else{
  if(branch||!pay(p,{wood:towerPrice(level)}))return false
  s.towers[i]++
 }
 return true
}
export function towerReady(p,i){
 const s=p.siege,level=s.towers[i]
 return !s.branches[i]&&!towerLock(p,i)&&(level===4?canPay(p,evolveCost):p.wood>=towerPrice(level))
}
