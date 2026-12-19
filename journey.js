import {icon} from './icons'
import {count,fronts,ready,ramNotice,wallMax,cats,forecast,chargeLeft,rushTime,breached,catIn} from './siege'
import {pads} from './towers'
import {talents} from './progression'

// Prefer enemies within the camp approaches, then the next one due to spawn.
export function nextEnemy(s){
 let next=null
 for(const b of s.enemies){
  if(!b.hp)continue
  if(b.target==='rush'){
   if(next?.target!=='rush'||chargeLeft(b)<chargeLeft(next))next=b
   continue
  }
  if(next?.target==='rush')continue
  const delay=Math.max(0,b.delay),best=next?Math.max(0,next.delay):Infinity
  if(delay<best||delay===best&&b.distance<next.distance)next=b
 }
 return next
}

// Each hint and the action behind it come from the same decision.
export function firstNight(p){
 const {wood,weapon,stage,siege:s}=p
 if(s.failed)return ['篝火熄灭','重燃后重新备战','lost']
 if(p.carrying&&!s.active)return ['护送旅人','点击返回篝火','rescue']
 if(s.active){
  const next=nextEnemy(s)
  const side=next?.side>0?'南侧':'北侧'
  if(next?.target==='rush')return [side+'即将冲撞',s.drum>0?'点击近身拦截':'快敲战鼓打断！',s.drum>0?'intercept':'drum']
  return ['守住篝火',side+' · 点击迎击'+(s.drum>0||next?.delay>0?'':'，可敲鼓'),'intercept']
 }
 if(s.wait<=10)return [cats[s.wave]?cats[s.wave].name+'来袭':'准备迎战',fronts(s)+' '+count(s)+' 只 · 前往布防','rally']
 if(s.survey>=0)return ['勘察'+pads[s.survey].name,wood<6?'继续伐木 · '+wood+' / 6':'点击前往 · 建塔需 6 木',wood<6?'tree':'survey']
 if(p.rescueNight&&!p.finishNight)return [s.wave===p.rescueNight?'救援队今夜抵达':'接应救援队','守至第 '+p.rescueNight+' 夜 · 布防','defense']
 if(s.wave!==1)return null
 if(!s.towers.some(Boolean)){
  if(weapon||p.bow||p.staff)return ['守住第一晚','自动攻击 · 敲鼓击退','defense']
  if(stage)return ['勘察塔位',wood>=6?'点击布防 · 6 木':'继续伐木 · '+wood+' / 6',wood>=6?'defense':'tree']
  if(p.paid)return null
  if(wood>=6)return ['守住第一晚','分配第一批木材','choice']
  return ['守住第一晚','点击伐木 · '+wood+' / 6','tree']
 }
 if(!s.wall)return ['加固南北门',wood>=4?'点击建拒马 · 4 木':'再攒 '+(4-wood)+' 木建拒马',wood>=4?'defense':'tree']
 if(!stage)return ['招募伐木工',wood+p.paid>=6?'点击交付 · 建伐木场':'继续伐木 · '+(wood+p.paid)+' / 6',wood+p.paid>=6?'go':'tree']
 return null
}

export function choicePanel(action){
 const options=[
  ['survey0','tower','勘察西哨','到场选塔，自动射击'],
  ['weapon','sword','做木剑','攻击 10 → 16，近身迎敌'],
  ['go','hammer','建伐木场','送到工地，招募伐木工']
 ]
 return '<div class="eyebrow">第一晚 · 北侧有 2 只熊</div><h2>这 6 根木材怎么用？</h2>'+
  options.map(([cmd,id,title,desc])=>action(cmd,icon(id)+'<span>'+title+'<small>'+desc+'</small></span><b>'+icon('wood')+'6</b>','option')).join('')+
  '<p>天黑后熊群会袭击篝火，守到最后就能得到金币。</p>'+action('back','先留着','secondary')
}

function damageReport(st){
 const rows=[['角色',st.byHero],...pads.map((p,i)=>[p.name,st.byTower[i]]),['战鼓',st.byDrum]].filter(([,n])=>n>0)
 const total=rows.reduce((n,row)=>n+row[1],0)
 if(!total)return ''
 return '<details class="ledger"><summary>有效伤害　'+total+' <small><span>查看明细</span><span>收起明细</span></small></summary>'+
  rows.sort((a,b)=>b[1]-a[1]).map(([label,n])=>'<div><span>'+label+'</span><i><b style="width:'+100*n/total+'%"></b></i><strong>'+n+'</strong></div>').join('')+'</details>'
}
export function reportPanel(p,action){
 const s=p.siege,st=s.stats,lost=s.failed,wave=lost?s.wave:s.wave-1
 const finale=!lost&&p.finishNight===wave
 const title=finale?'救援队抵达！':'第 '+wave+' 夜 · '+(lost?'篝火熄灭了':'守住营地！')
 const metrics=[['击退',st.kills+' 只'],['用时',Math.ceil(st.elapsed)+' 秒'],['战鼓',st.drums+' 次'],
  ['人物受伤',st.wounds],['篝火损失',st.fireLoss],['拒马损失',st.gateLoss]]
 const advice=!s.towers.some(Boolean)?'接取塔位任务，到场后用 6 木建塔。':
  !s.wall?'用 4 根木材建拒马，让弩塔多射几轮。':'熊群聚集时敲鼓，拒马破损时点防御修复。'
 return '<div class="medal">'+icon(lost?'bear':'crest')+'</div>'+
  '<h2>'+title+'</h2>'+
  (finale?'<div class="finale">灯塔引回了最后 3 人<br>守住 '+wave+' 夜 · 共救回 '+p.saved+' 人 · 本夜最低火量 '+(st.minFire??s.fire)+'</div>':'')+
  (lost?'<p>建筑和物资已保留，重燃后有 45 秒备战。</p>':'<div class="prize">'+icon('gold')+' +'+p.result+' <small>已入账</small></div>')+
  '<div class="metrics">'+metrics.map(([label,n])=>'<div>'+label+'<strong>'+n+'</strong></div>').join('')+'</div>'+
  (st.stops?'<small>打断冲撞 '+st.stops+' 次</small>':'')+
  damageReport(st)+
  '<p class="forecast">'+(lost?'重试':'下一夜')+' · '+forecast(s)+'</p>'+
  (cats[s.wave]?'<p>首领会召唤'+cats[s.wave].guard+'，可用冰霜法杖拖延。</p>':'')+
  (s.wave===2&&p.rescueWave!==s.wave?'<p>西桥外有人求救，天黑前护送回营可获得维修包。</p>':'')+
  (lost&&p.rescueWave===s.wave?'<p>今天的旅人已获救'+(p.kit?'，维修包仍在。':'。')+'</p>':'')+
  (s.wave>=3?'<p>'+ramNotice(s)+' · 看到蓄力后敲鼓或贴身拦截</p>':'')+
  (wave===3&&!lost&&!s.talent?'<p>已解锁专长，继续后可三选一。</p>':'')+
  (lost?'<p>'+advice+'</p>'+action('retry','重燃篝火'):
   (ready(s)&&!finale?action('defense','去维修','secondary'):'')+action('back',finale?'继续无尽守营':'迎接第 '+s.wave+' 天'))
}

export function talentPanel(s,action){
 return '<div class="eyebrow">守过第三夜 · 营地训练</div><h2>选择一项专长</h2>'+
  talents.map(([id,title,tip],i)=>action('talent'+(i+1),icon(id)+'<span>'+title+'<small>'+tip+'</small></span><b>'+(s.talent===i+1?'已选':'›')+'</b>','option')).join('')+
  '<p>一次只能启用一项。白天可在「升级」里免费更换。</p>'+action('back','返回营地','secondary')
}

export function gateLabel(s,side){
 let n=0,ram=null,inside=false
 for(const b of s.enemies)if(b.side===side&&b.hp){
  n++
  if(b.target==='rush')ram=b
  if(breached(b))inside=true
 }
 const gate=s.gate[side<0?0:1]
 const status=s.wall?(gate?gate+'/'+wallMax(s):'已破'):'未设防'
 const boss=catIn(s)
 const reserved=boss?.cast>0&&(side===1?boss.casts===0:cats[boss.cat].casts===2)
 let text=n?n+' 只':reserved?'待召唤':'安全',bar=''
 if(ram){
  const remaining=Math.ceil(chargeLeft(ram)*10)/10
  const label=ram.frozen?'冻结':ram.stun?'眩晕':remaining?remaining.toFixed(1)+' 秒':'突进中'
  text='冲撞<small>'+label+'</small>'
  bar='<i style="width:'+Math.min(100,Math.floor(100*ram.rush/rushTime))+'%"></i>'
 }else if(inside)text+='<small>已闯入</small>'
 return {rush:!!ram,inside,label:'<span>'+(side<0?'北门 ↑':'南门 ↓')+'<small>'+status+'</small></span><b>'+text+'</b>'+bar}
}

// Derive medals from saved milestones so returning players keep their progress.
export function medalPanel(p,action){
 const nights=p.siege.wave-1,travellers=Math.max(0,p.saved-(p.finishNight?3:0))
 const medals=[
  ['dawn','初夜火光','守住第一夜',nights>=1],
  ['wood','百木成村','采集 100 木',p.total>=100],
  ['sled','西桥向导','护送 1 名旅人',travellers>=1],
  ['tower','雪原灯火','点亮灯塔',p.stage===5],
  ['crest','平安归来','接应救援队',!!p.finishNight],
  ['shield','十夜守望','守过第 10 夜',nights>=10]
 ]
 const n=medals.filter(m=>m[3]).length
 return '<h2>营地勋章</h2><p class="forecast">已点亮 '+n+' / '+medals.length+'　·　西桥救援 '+travellers+' 人</p>'+
  '<div class="medalGrid">'+medals.map(([id,title,goal,earned])=>
   '<div class="'+(earned?'earned':'locked')+'">'+icon(id)+'<strong>'+title+'</strong><small>'+(earned?'✓ 已获得':goal)+'</small></div>').join('')+'</div>'+
  '<p>已守住 '+nights+' 夜　·　击退 '+p.siege.kills+' 个敌人<br>累计采集 '+p.total+' 木　·　庆典 '+p.feasts+' 次</p>'+
  action('pause','返回暂停','secondary')+action('back','继续游戏')
}
