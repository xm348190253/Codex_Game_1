import {bridgeZ,riverX,gateZ,mapX,mapZ} from './world'
import {pads,towerName,orderLabel,towerTypes} from './towers'
import {bearZ,incoming,cats,catIn} from './siege'
import {rescueOpen,sledPoint} from './rescue'
import {icon} from './icons'

// North is -Z in both the orthographic camera and this paused overview.
// Draw world positions in metres. Controls use percentages of the same view.
const width=mapX*2+12,height=mapZ*2+6
const round=n=>Math.round(n*10)/10
const point=p=>round(p.x)+' '+round(p.z)
const at=p=>'transform="translate('+point(p)+')"'
const mapStyle=(x,z)=>'left:'+(50+x*100/width)+'%;top:'+(50+z*100/height)+'%'
const labels=[[4,7],[-4,-7],[4,-7],[-4,-7],[10,0],[-10,0]]
const river=Array.from({length:height+1},(_,i)=>point({x:riverX(i-height/2),z:i-height/2})).join(' ')
const chartBase=`
 <defs>
  <linearGradient id="snowTint" x2=".22" y2="1"><stop stop-color="#f7fcff"/><stop offset="1" stop-color="#bddded"/></linearGradient>
  <pattern id="gridIce" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8V0H8" stroke="#547c99" stroke-width=".17" fill="none" opacity=".3"/></pattern>
 </defs>
 <path fill="url(#snowTint)" d="M-40-34H40V34H-40Z"/>
 <path fill="#9dbdd4" opacity=".4" d="M-40-34H40V34H-40ZM-34-31L-35-18-33-7-35 4-34 31 19 32 34 30 35-10 34-31Z" fill-rule="evenodd"/>
 <path d="M-40-34H40V34H-40Z" fill="url(#gridIce)"/>
 <polyline points="${river}" fill="none" stroke="#87bbd5" stroke-width="3.8"/>
 <polyline points="${river}" fill="none" stroke="#38b6df" stroke-width="2.2"/>
 <polyline points="${river}" fill="none" stroke="#bbfaff" stroke-width=".46" stroke-dasharray="1 2"/>
 <path d="M0-22V23 M-19 4L0 0" fill="none" stroke="#b8a776" stroke-width=".65" stroke-dasharray=".9 .6"/>
 <g ${at({x:riverX(bridgeZ),z:bridgeZ})} stroke="#824b31" stroke-width=".35">
  <rect x="-2.1" y="-1" width="4.2" height="2" fill="#d4934c"/><path d="M-1-1V1M0-1V1M1-1V1"/>
 </g>
 <rect x="-11.74" y="${-gateZ}" width="23.48" height="${gateZ*2}" rx="1.6" fill="#ffe3a8" fill-opacity=".55" stroke="#b8884f" stroke-dasharray="1 .5" stroke-width=".32"/>
 <g transform="translate(-35 -28)" fill="#244e6c"><path d="M0-4L1.6.5 0-.3-1.6.5Z"/><text y="3.6" text-anchor="middle" font-size="2.8">北</text></g>`

function forestInk(trees){
 const paths=['','']
 for(const t of trees)if(t.hp){
  const w=round(t.s*.72)
  paths[t.variant%2]+='M'+round(t.x-w)+' '+round(t.z+.55)+'l'+w+' '+(-2*w)+' '+w+' '+(2*w)+'Z'
 }
 return '<g opacity=".82"><path fill="#73a89d" d="'+paths[0]+'"/><path fill="#477f81" d="'+paths[1]+'"/></g>'
}
function buildings(s,houses,site){
 let ink=houses.map(h=>`<g ${at(h)} stroke="#5e3f31" stroke-width=".32">
  <rect x="-1.4" y="-.6" width="2.8" height="1.8" fill="#bb794c"/><path fill="#ffb248" d="M-1.9-.5 0-2 1.9-.5Z"/>
  <path fill="#ffe6a4" d="M-.45 1V0H.45V1Z"/></g>`).join('')
 if(houses.length<6)ink+='<rect '+at(site)+' x="-1.6" y="-1.25" width="3.2" height="2.5" stroke="#b7721f" fill="#ffcf49" stroke-dasharray=".5 .4" stroke-width=".44"/>'
 for(const [i,pad] of pads.entries()){
  const fill=s.towers[i]?['#215686','#a34c27','#208aa8'][s.types[i]]:'#ffffff'
  ink+='<g '+at(pad)+'><rect x="-.92" y="-.92" width="1.84" height="1.84" rx=".33" fill="'+fill+'" stroke="#264a62" stroke-width=".34"/>'
  if(s.orders[i])ink+='<path d="M-1 1.25H1L0 2.5Z" fill="#923418" transform="scale(1 '+s.orders[i]+')"/>'
  ink+='</g>'
 }
 for(const [i,sign] of [-1,1].entries()){
  const color=!s.wall?'#8d7750':s.gate[i]?'#177683':'#cf392b'
  ink+='<path d="M-1.65 '+sign*gateZ+'h3.3" stroke="'+color+'" stroke-width=".92"/>'
 }
 return ink+'<circle r="1.55" fill="#ff9731" stroke="#a84819" stroke-width=".36"/><circle r=".8" fill="#fff3a3"/>'
}
function routeInk(pos,destination){
 if(!destination?.path.length)return ''
 const path=[pos,...destination.path.slice().reverse()].map(point).join(' ')
 return '<g class="trailRoute" fill="none" stroke-linecap="round" stroke-linejoin="round">'+
  '<polyline points="'+path+'" stroke="#ffffff" stroke-width="1.2"/>'+
  '<polyline points="'+path+'" stroke="#1462ad" stroke-width=".68" stroke-dasharray="1.1 1.1"/></g>'
}
function minePin(q,carrying){
 const [dx,dz]=labels[q.id],color=q.wait?'#7593a5':'#0879ab'
 const ink=`<g ${at(q)} stroke="${color}" stroke-width=".34">
  <path d="M0 0L${dx} ${dz}"/><path d="M0-1.6 1.2 0 0 1.65-1.2 0Z" fill="${q.wait?'#bbd0d9':'#00e6fa'}"/></g>`
 const yieldLabel=q.wait?Math.ceil(q.wait)+'秒':q.yield+'石'
 const status=q.wait?'恢复中':carrying?'护送中，暂不可采':'开采'
 const button=`<button class="deposit" style="${mapStyle(q.x+dx,q.z+dz)}" data-cmd="mine${q.id}" ${q.wait||carrying?'disabled':''} aria-label="${q.name} ${status} ${yieldLabel}">${q.name}<small>${yieldLabel}</small></button>`
 return {ink,button}
}
function mapPeople(p,pos,workers){
 let ink=''
 if(rescueOpen(p)&&!p.carrying)ink+='<g '+at(sledPoint)+'><circle r="1.75" fill="#c23736" stroke="#fff" stroke-width=".45"/><path d="M-1 0H1M0-1V1" stroke="#fff" stroke-width=".7"/></g>'
 for(const w of workers)ink+='<circle '+at(w.pos)+' r=".97" fill="#007b84" stroke="#fff" stroke-width=".32"/>'
 for(const b of incoming(p.siege)){
  const size=b.cat&&!b.mini?1.65:b.boss?1.3:1
  ink+='<g class="mapHostile" '+at({x:b.x,z:bearZ(b)})+'><path d="M-1 1 0-1.2 1 1Z" transform="scale('+size+' '+b.side*size+')" fill="'+(b.cat?'#9345c1':'#852d35')+'" stroke="#fff" stroke-width=".23"/></g>'
 }
 return ink+'<g '+at(pos)+'><circle r="2.6" fill="#db3b26" opacity=".19"/><circle r="1.58" fill="#e74228" stroke="#fff" stroke-width=".57"/><circle r=".5" fill="#fff6ac"/></g>'
}
export function atlasPanel(p,{pos,trees,houses,site,mines,workers,destination}){
 const s=p.siege,boss=catIn(s),list=mines.map(q=>minePin(q,p.carrying))
 const count=s.enemies.filter(b=>b.hp).length
 const status=s.active?(boss?cats[boss.cat].name+' · ':'')+'剩 '+count+' 只':Math.ceil(s.wait)+' 秒后入夜'
 const ink=chartBase+forestInk(trees)+buildings(s,houses,site)+routeInk(pos,destination)+list.map(m=>m.ink).join('')+mapPeople(p,pos,workers)
 const rescue=rescueOpen(p)&&!p.carrying
 const hint=p.carrying?'先护送旅人回营':mines.every(q=>q.wait)?'矿脉正在恢复':'点击矿点可直接出发'
 const buttons=pads.map((pad,i)=>{
  const built=s.towers[i]
  const name=built?towerName(s,i):'去勘察'
  return '<button data-cmd="'+(built?'post':'survey')+i+'" '+(!built&&p.carrying?'disabled':'')+'>'+
   icon(built?towerTypes[s.types[i]].icon:'quest')+'<span>'+pad.name+' · '+name+
   '<small>'+(built?'Lv.'+built+'　'+orderLabel(s.orders[i]):'到场选塔 · 6 木')+'</small></span></button>'
 }).join('')
 return '<h2>雪原地图</h2><div class="mapClock">第 '+s.wave+' 天　'+status+'<small>已暂停</small></div>'+
  '<div class="mapChart" style="aspect-ratio:'+width+' / '+height+'"><svg role="img" aria-label="雪原俯视图，北门在上，南门在下" viewBox="'+[-width/2,-height/2,width,height].join(' ')+'">'+ink+'</svg>'+
  list.map(m=>m.button).join('')+'</div>'+
  '<div class="mapLegend"><span>你的位置</span><span>工人</span><span>矿脉</span><span>来敌</span><span>篝火</span></div>'+
  '<div class="mapOrders">'+(rescue?'<button data-cmd="mapRescue">'+icon('sled')+'西桥救援</button>':'')+
  '<button data-cmd="mapHome">'+icon(p.carrying?'sled':'home')+(p.carrying?'护送回营':'返回篝火')+'</button>'+
  (s.active||s.wait<=10?'<button data-cmd="mapNorth">↑ 北门</button><button data-cmd="mapSouth">↓ 南门</button>':'')+'</div>'+
  '<div class="subhead">塔位调度<small>'+hint+'</small></div><div class="mapTowers">'+buttons+'</div>'+
  '<div class="mapActions"><button class="action secondary" data-cmd="mines">矿点估时</button><button class="action" data-cmd="back">继续游戏</button></div>'
}
