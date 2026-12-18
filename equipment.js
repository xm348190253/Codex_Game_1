import {icon} from './icons'
import {mineTrip} from './navigation'
import {pads,towerName,towerTypes,towerLock,towerPrice,towerDamage,evolveCost,canPay,atPad} from './towers'
import {weapons,owns,evolved,powerOf,gearCost,wield,weaponLock} from './progression'

const price=cost=>Object.entries(cost).map(([k,n])=>icon(k)+n).join(' ')
const materials=p=>'<p class="wallet">'+price({wood:p.wood,stone:p.stone,gold:p.gold})+'</p>'
function row(id,label,detail,button=''){
 return '<div class="row">'+icon(id)+'<div>'+label+'<small>'+detail+'</small></div>'+button+'</div>'
}
export function towerRows(p,action){
 const s=p.siege
 return '<div class="subhead">塔位任务 <small>到场勘察后，自选塔型</small></div>'+pads.map(({name},i)=>{
  const lv=s.towers[i],type=towerTypes[s.types[i]]
  const status=lv===4?(s.branches[i]?'已转职':'可进化 · 两种分支'):'已升级 '+(lv-1)+' / 3'
  if(lv)return row(type.icon,name+' · '+towerName(s,i),status,action('post'+i,s.branches[i]?'查看':lv===4?'进化':'升级'))
  return row('quest',name+'塔位','建造需 6 木 · 三选一',
   action('survey'+i,s.survey===i?'继续任务':'接取任务','secondary',p.carrying))
 }).join('')
}
export function towerPanel(p,i,pos,action){
 const s=p.siege,lv=s.towers[i],type=towerTypes[s.types[i]]
 const title='<h2>'+pads[i].name+' · '+(lv?towerName(s,i):'勘察完成')+'</h2>'+materials(p)
 if(!lv){
  const ready=atPad(pos,i)&&s.survey===i
  return title+'<p>选择一种防御塔。建成后可升级三次，再选择转职分支。</p>'+
   towerTypes.map((type,j)=>row(type.icon,type.name,type.tip,action('build'+j,'建造 '+icon('wood')+6,'',!ready||p.wood<6))).join('')+
   (p.wood<6?action('lumber','去伐木'):'')+action('back','稍后建造','secondary')
 }
 const damage=towerDamage(lv,s.types[i]),branch=type.branches[s.branches[i]-1]
 let body=row(type.icon,'Lv.'+lv+' · 每击 '+(branch&&s.types[i]===0&&s.branches[i]===2?damage*2:damage),branch?branch[1]:type.tip)
 if(lv<4){
  const cost=towerPrice(lv),lock=towerLock(p,i)
  body+=row('hammer','升级进度 '+(lv-1)+' / 3',lock||'每击伤害 '+damage+' → '+towerDamage(lv+1,s.types[i]),action('raise','升级 '+icon('wood')+cost,'',!!lock||p.wood<cost))
 }
 if(!branch){
  body+='<div class="subhead">转职分支 <small>'+(lv<4?'升至 Lv.4 解锁':'只能选择一次')+'</small></div>'+
   '<p class="recipe">进化消耗 '+price(evolveCost)+'</p>'+
   type.branches.map(([name,tip],j)=>row(type.icon,name,tip,action('branch'+(j+1),'进化','',lv!==4||!canPay(p,evolveCost)))).join('')
 }
 return title+body+(!branch?action('mines','去采石','secondary'):'')+action('defense','返回防御','secondary')+action('back','完成')
}
export function minePanel(p,mines,pos,action,route){
 const distance=q=>Math.hypot(q.x-pos.x,q.z-pos.z)
 const limit=p.siege.active?'夜战中':Math.ceil(p.siege.wait)+' 秒后入夜'
 return '<h2>雪原采石</h2>'+materials(p)+'<p class="forecast">'+limit+' · 往返含开采 2 秒和返回篝火</p>'+
  [...mines].sort((a,b)=>distance(a)-distance(b)).map(q=>{
   const trip=q.wait?null:mineTrip(p,pos,q,route)
   let detail=q.wait?'矿脉恢复中':'暂时无法估时'
   if(trip){
    detail='采完约 '+trip.harvest+' 秒 · 往返约 '+trip.total+' 秒'
    if(!p.siege.active&&trip.total>=p.siege.wait)detail+='<br><strong>可能来不及回防</strong>'
   }
   return row('stone',q.name+' · '+q.yield+' 石',detail,
    action('mine'+q.id,q.wait?Math.ceil(q.wait)+' 秒':'去开采','',!!q.wait||p.carrying))
  }).join('')+'<p>石头单独存放，矿脉 35 秒恢复。远郊产量翻倍。<br>点「回营」或按 F 折返。估时不含停留和战斗。</p>'+
  (p.carrying?'<p>请先护送旅人回营。</p>':'')+action('back','关闭地图','secondary')
}
export function arsenal(p,action,canUpgrade){
 const id=wield(p),w=weapons[id],next=p.weapon<3?weapons[p.weapon+1]:null
 const gear=weapons.map((item,i)=>owns(p,i)?action('equip'+i,icon(item.icon)+['斧头','木剑','长矛','战斧','弓箭','法杖'][i],id===i?'':'secondary'):'').join('')
 return '<h2>装备升级</h2>'+materials(p)+'<div class="gear">'+
  row(w.icon,'已装备 · '+w.name+(evolved(p,id)?' ★':''),'攻击 '+powerOf(p,id)+'　每 '+w.period+' 秒一击')+
  '<p>'+w.tip+'</p><div class="loadout">'+gear+'</div></div>'+
  (id&&!evolved(p,id)?row('stone','进化 · 攻击 +50%',price(gearCost),action('forge','进化','',!canPay(p,gearCost))):'')+
  (next?row(next.icon,next.name,weaponLock(p)||'近战攻击 '+next.damage,action('weapon','打造 '+icon('wood')+next.price,'',!canUpgrade)):'')+
  [4,5].map(j=>owns(p,j)?'':row(weapons[j].icon,weapons[j].name,weapons[j].tip,action('craft'+j,'打造 '+icon('wood')+weapons[j].price,'',p.wood<weapons[j].price))).join('')+
  '<p>战时自动攻击，按数字 0–5 换武器。远程武器按 Q 释放技能。</p>'+action('mines',icon('stone')+'前往采石','secondary')
}
