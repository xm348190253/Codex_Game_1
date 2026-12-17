import {icon} from './icons'
import {count,fronts,ready} from './siege'

// Prefer enemies within the camp approaches, then the next one due to spawn.
export function nextEnemy(s){
 let next=null
 for(const b of s.enemies){
  if(!b.hp)continue
  const delay=Math.max(0,b.delay),best=next?Math.max(0,next.delay):Infinity
  if(delay<best||delay===best&&b.distance<next.distance)next=b
 }
 return next
}

// Each hint and the action behind it come from the same decision.
export function firstNight(p){
 const {wood,weapon,stage,siege:s}=p
 if(s.active){
  const next=nextEnemy(s)
  const side=next?.side>0?'南侧':'北侧'
  return ['守住篝火',side+' · 点击迎击'+(s.drum>0||next?.delay>0?'':'，可敲鼓'),'intercept']
 }
 if(s.wait<=10)return ['准备迎战',fronts(s)+' '+count(s)+' 只 · 前往布防','rally']
 if(s.wave!==1)return null
 if(!s.towers.some(Boolean)){
  if(weapon)return ['守住第一晚','近身自动攻击 · 敲鼓击退','defense']
  if(stage)return ['建一座弩塔',wood>=6?'点击布防 · 6 木':'继续伐木 · '+wood+' / 6',wood>=6?'defense':'tree']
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
  ['fort0','tower','建西弩塔','自动射击，守住篝火'],
  ['weapon','sword','做木剑','攻击 10 → 16，近身迎敌'],
  ['go','hammer','建伐木场','送到工地，招募伐木工']
 ]
 return '<div class="eyebrow">第一晚 · 北侧有 2 只熊</div><h2>这 6 根木材怎么用？</h2>'+
  options.map(([cmd,id,title,desc])=>action(cmd,icon(id)+'<span>'+title+'<small>'+desc+'</small></span><b>'+icon('wood')+'6</b>','option')).join('')+
  '<p>天黑后熊群会袭击篝火，守到最后就能得到金币。</p>'+action('back','先留着','secondary')
}

export function reportPanel(p,action){
 const s=p.siege,st=s.stats,lost=s.failed,wave=lost?s.wave:s.wave-1
 const metrics=[['击退',st.kills+' 只'],['用时',Math.ceil(st.elapsed)+' 秒'],['战鼓',st.drums+' 次'],
  ['人物受伤',st.wounds],['篝火损失',st.fireLoss],['拒马损失',st.gateLoss]]
 const advice=!s.towers.some(Boolean)?'先用 6 根木材建弩塔，自动射击熊群。':
  !s.wall?'用 4 根木材建拒马，让弩塔多射几轮。':'熊群聚集时敲鼓，拒马破损时点防御修复。'
 return '<div class="medal">'+icon(lost?'bear':'crest')+'</div>'+
  '<h2>第 '+wave+' 夜 · '+(lost?'篝火熄灭了':'守住营地！')+'</h2>'+
  (lost?'<p>建筑和物资已保留，重燃后有 45 秒备战。</p>':'<div class="prize">'+icon('gold')+' +'+p.result+' <small>已入账</small></div>')+
  '<div class="metrics">'+metrics.map(([label,n])=>'<div>'+label+'<strong>'+n+'</strong></div>').join('')+'</div>'+
  '<p class="forecast">'+(lost?'重试':'下一夜')+' · '+fronts(s)+' '+count(s)+' 只北极熊'+(s.wave%3===0?'，含头熊':'')+'</p>'+
  (lost?'<p>'+advice+'</p>'+action('retry','重燃篝火'):
   (ready(s)?action('defense','去维修','secondary'):'')+action('back','迎接第 '+s.wave+' 天'))
}
