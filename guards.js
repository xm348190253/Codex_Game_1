import * as T from 'three'
import {group,box,cyl,bake,soft,rock} from './art'
import {bearZ,gateZ,wallMax,rushTime} from './siege'
import {pads,towerAt} from './towers'
import {catModel} from './cats'

const ice=0xdceaff,fur=0xfffdfa,ink=0x17263b,brown=0x783e24,oak=0xbf7137,gold=0xffad2b,blue=0x1477b2
function bear(scene){
 const root=group(scene),body=group(root),chest=group(body),head=group(body,0,1.05,.67),feet=[],armor=group(body),shadow=group(root)
 soft(shadow,0,0,1.1,1.58,0x263957,.55,.082)
 box(chest,fur,0,.83,-.17,1.15,1.04,1.81,.43)
 box(chest,fur,0,1.07,.19,1.21,.92,1.13,.4)
 box(chest,ice,0,.85,-1.03,.36,.3,.35,.13)
 box(head,fur,0,.122,.28,1.081,.923,1.017,.34)
 box(head,ice,0,-.06,.791,.63,.43,.48,.18)
 box(head,ink,0,.065,1.001,.343,.219,.18,.067)
 box(head,0x452e3a,0,-.217,.936,.387,.099,.11,.046)
 for(const sign of [-1,1]){
  box(head,fur,.404*sign,.51,.123,.303,.38,.25,.12)
  box(head,0x8293aa,.404*sign,.54,.258,.167,.18,.05,.025)
  box(head,ink,.29*sign,.216,.773,.097,.115,.066,.032)
  box(head,0x455066,.3*sign,.31,.765,.216,.06,.075,.022).rotation.z=sign*.31
  box(head,fur,.13*sign,-.234,.995,.058,.11,.06)
  box(armor,0xc83326,.56*sign,1.09,.33,.14,.54,.44,.04)
  for(const back of [-1,1]){
   const foot=group(body,sign*.344,.70,.537*back-.13)
   box(foot,fur,0,-.254,0,.435,.826,.483,.145)
   box(foot,ice,0,-.547,.064,.474,.283,.64,.089)
   for(let n=-1;n<=1;n++)box(foot,0x48505b,n*.114,-.615,.381,.051,.082,.094)
   bake(foot);feet.push(foot)
  }
 }
 box(armor,0xe6482c,0,1.482,.335,1.055,.135,.36,.067)
 box(armor,gold,0,1.559,.335,.285,.081,.328,.03)
 bake(armor);bake(chest);bake(head)
 const helm=group(head)
 box(helm,0x405675,0,.31,.29,1.19,.44,1.18,.14)
 box(helm,0xffb526,0,.31,.9,1.21,.18,.12,.035)
 for(const side of [-1,1])cyl(helm,0xffdf88,side*.43,.62,.44,.16,.54,.1,6).rotation.z=-side*.56
 bake(helm)
 const material=chest.children[0].material.clone()
 body.traverse(m=>{if(m.isMesh)m.material=material})
 const ring=new T.Mesh(new T.RingGeometry(.96,1.026,32),new T.MeshBasicMaterial({color:0xe03922,transparent:true,opacity:.78}))
 ring.rotation.x=-Math.PI/2;ring.position.y=.105;root.add(ring)
 // Fill the inside of the targeting ring as the bear raises its paw.
 const charge=new T.Mesh(new T.RingGeometry(.82,.95,48,1,Math.PI/2),new T.MeshBasicMaterial({color:0xffd458}))
 ring.add(charge)
 let lastPose=-Infinity
 return {root,pose(b,t,marked){
  root.visible=true;root.position.set(b.x,0,bearZ(b))
  const dueling=b.target==='player'
  const angle=dueling?b.facing:b.side<0?0:Math.PI
  const turn=angle-root.rotation.y
  root.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,(t-lastPose)*14)
  lastPose=t
  root.scale.setScalar(b.boss?1.06:b.ram?.98:.88);armor.visible=b.boss;helm.visible=!!b.ram
  const rushing=b.target==='rush'
  const step=b.stun||b.frozen||b.target?0:Math.sin(t*(b.slow?5:10)+b.id)
  const attack=b.hit?Math.sin(b.hit/.32*Math.PI):0
  const ready=Math.max(0,b.windup-.65)/.6,paw=dueling?ready:0
  body.position.set(0,.044*Math.abs(step)+.095*paw,attack*.32-.11*paw)
  body.rotation.z=b.stun?.12*Math.sin(t*17):.046*step+.12*paw
  body.rotation.x=rushing?.22+.04*Math.sin(t*30):-.14*paw
  head.rotation.x=attack*.66-ready*.36+.055*Math.sin(t*4)
  feet.forEach((m,i)=>m.rotation.x=step*[1,-1,-1,1][i]*.45-(i%2?attack*.82:0)-(i===1?paw*1.15:0))
  material.emissive.setHex(b.flash>0?0xff5221:b.frozen?0x249cda:b.stun?0x2084b0:b.slow?0x103f70:0x000000)
  ring.material.color.setHex(b.stun||b.slow||b.frozen?0x44dcff:rushing?0xff4400:paw>.5?0xff2309:marked?0xffac19:0xeb3722)
  ring.scale.setScalar((marked?1.21+.055*Math.sin(t*11):1)+paw*.22)
  charge.visible=rushing||dueling&&!b.stun&&b.windup>0
  if(charge.visible){
   charge.material.color.setHex(paw>.6?0xff5218:0xffd458)
   charge.geometry.setDrawRange(0,6*Math.ceil(48*Math.min(1,rushing?b.rush/rushTime:b.windup/1.25)))
  }
 }}
}
function ballista(scene,i){
 const o=towerAt(i),root=group(scene,o.x,0,o.z),tower=group(root),gun=group(root,0,1.82,0),bands=[]
 soft(root,0,0,.86,.86)
 for(const sign of [-1,1]){
  for(const a of [-1,1]){
   box(tower,brown,sign*.285,.745,a*.285,.168,1.49,.168)
   box(tower,oak,sign*.29,.785,0,.089,1.45,.086).rotation.x=.43*a
  }
  box(tower,oak,0,.75,sign*.29,.09,1.31,.084).rotation.z=.49*sign
  const bow=group(gun,sign*.354,0,.266)
  bow.rotation.y=.52*sign
  box(bow,oak,0,0,0,.874,.132,.146)
  box(bow,gold,sign*.405,0,0,.111,.16,.178)
  box(gun,ink,sign*.364,0,-.119,.812,.032,.033).rotation.y=-.408*sign
 }
 box(tower,brown,0,1.45,0,1.045,.19,1.02)
 box(tower,ice,0,1.58,0,1.048,.099,1.035,.047)
 box(tower,blue,0,1.248,.522,.56,.61,.054,.013)
 cyl(tower,ink,0,1.69,0,.27,.19)
 for(let j=0;j<4;j++)bands.push(box(root,gold,0,1.4-j*.15,.566,.362,.067,.027))
 box(gun,brown,0,0,0,.257,.21,1.24,.045)
 box(gun,ink,0,.13,.14,.096,.084,1.18)
 cyl(gun,gold,0,.132,.737,.151,.331,0,5).rotation.x=Math.PI/2
 bake(tower);bake(gun);gun.rotation.y=Math.PI
 const cannon=group(root,0,1.91,0),crystal=group(root,0,1.97,0)
 cyl(cannon,ink,0,0,.16,.39,1.31,.86,12).rotation.x=1.36
 for(const z of [-.28,.6,.81])cyl(cannon,gold,0,z*.2,z,.37,.1,1,12).rotation.x=1.36
 cyl(cannon,ink,0,.177,.87,.286,.12,1,12).rotation.x=1.36
 for(const sign of [-1,1]){
  cyl(cannon,oak,sign*.39,-.19,0,.331,.136,1,12).rotation.z=Math.PI/2
  cyl(crystal,0x42efff,0,sign*.29,0,.47,.58,0,6).rotation.x=sign<0?Math.PI:0
  cyl(crystal,ice,sign*.42,-.1,0,.15,.82,0,6).rotation.z=-sign*.42
 }
 bake(cannon);bake(crystal)
 const flag=group(scene,o.x,0,o.z)
 cyl(flag,0x886241,0,.04,0,.78,.09,1,8)
 cyl(flag,0xffe1a0,0,.101,0,.69,.052,1,8)
 cyl(flag,brown,-.2,.63,0,.055,1.26)
 box(flag,0xd7322a,.116,1,0,.67,.43,.063)
 box(flag,0xffcf4c,.1,1,.05,.19,.19,.04).rotation.z=.785
 bake(flag)
 const crests=[0xff8234,0x9a67ff].map((color,j)=>{
  const badge=group(root)
  cyl(badge,color,0,1.42,0,.79,.28,1,8)
  for(let k=0;k<6;k++){
   const x=.7*Math.cos(k*1.047),z=.7*Math.sin(k*1.047)
   cyl(badge,gold,x,1.69,z,.136,.49,j?0:1,6)
  }
  bake(badge);return badge
 })
 return {root,flag,guns:[gun,cannon,crystal],crests,bands}
}
function palisade(scene,i){
 const g=group(scene,0,0,i?gateZ:-gateZ)
 for(let j=-4;j<=4;j++){
  const x=j*.375,h=j%2?.91:1.12
  cyl(g,oak,x,h/2,0,.149,h,1,7)
  cyl(g,0xffc474,x,h+.137,0,.15,.29,0,7)
  cyl(g,0x435169,x,h-.12,0,.16,.092,1,7)
 }
 for(const a of [-1,1])for(const y of [.26,.641])box(g,brown,0,y,a*.145,3.44,.138,.102)
 box(g,blue,0,.62,.217,.548,.55,.1,.038)
 box(g,gold,0,.61,.283,.26,.26,.052).rotation.z=Math.PI/4
 bake(g);return g
}
function arrow(scene,kind){
 const m=group(scene)
 if(kind==='shell'){
  rock(m,ink,0,0,0,.244);rock(m,0xff8521,0,0,-.23,.162)
 }else if(kind==='ice'){
  cyl(m,0x4ef6ff,0,0,.19,.205,.59,0,6).rotation.x=Math.PI/2
  cyl(m,ice,0,0,-.39,.148,.69,0,6).rotation.x=-Math.PI/2
 }else{
  box(m,0x442319,0,0,0,.086,.086,.78)
  cyl(m,gold,0,0,.427,.153,.278,0,6).rotation.x=Math.PI/2
  box(m,0xff5627,0,0,-.36,.21,.068,.184)
 }
 bake(m);return m
}
function health(world,type){
 const el=document.createElement('div');el.className='health '+type;el.hidden=true
 const fill=document.createElement('i');el.append(fill);world.append(el)
 return {el,set(place,x,y,z,ratio){el.hidden=false;fill.style.width=ratio*100+'%';place(el,x,y,z)}}
}
export function guardScene(scene,world){
 const towers=pads.map((_,i)=>ballista(scene,i)),gates=[0,1].map(i=>palisade(scene,i))
 const gateBars=gates.map(()=>health(world,'blue')),models=new Map(),bolts=new Map()
 const pulse=new T.Mesh(new T.RingGeometry(.95,1,72),new T.MeshBasicMaterial({color:0xffc226,transparent:true,depthWrite:false}))
 pulse.rotation.x=-Math.PI/2;pulse.position.y=.21;scene.add(pulse)
 return function render(s,t,place,marked){
  for(const item of models.values()){item.root.visible=false;item.bar.el.hidden=true}
  for(const b of s.enemies){
   if(!b.hp||b.delay>0)continue
   const key=b.cat?'cat'+b.cat+'-'+b.id:b.id
   if(!models.has(key)){
    const model=b.cat?catModel(scene,b.cat===5,!!b.mini):bear(scene)
    model.bar=health(world,b.mini?'purple':'red')
    models.set(key,model)
   }
   const model=models.get(key)
   model.pose(b,t,b===marked)
   // The named boss already has a persistent portrait and health meter.
   if(!b.cat||b.mini)model.bar.set(place,b.x+Math.sign(b.x)*.24,b.boss?2.58:2.07,bearZ(b),b.hp/b.max)
  }
  gates.forEach((gate,i)=>{
   gate.visible=s.gate[i]>0;gateBars[i].el.hidden=true
   if(gate.visible&&s.gate[i]<wallMax(s)){
    const underBoss=i===0&&s.enemies.some(b=>b.cat&&!b.mini&&b.hp)
    gateBars[i].set(place,0,underBoss?.31:1.55,gate.position.z,s.gate[i]/wallMax(s))
   }
  })
  towers.forEach((tower,i)=>{
   const level=s.towers[i],type=s.types[i]
   tower.flag.visible=!level
   if(!level)tower.flag.scale.setScalar(s.survey===i?1.22+.11*Math.sin(t*6):1)
   tower.root.visible=!!level
   if(!level)return
   tower.bands.forEach((v,j)=>v.visible=j<level)
   tower.guns.forEach((v,j)=>v.visible=j===type)
   tower.crests.forEach((v,j)=>v.visible=j+1===s.branches[i])
   if(type===2)tower.guns[2].rotation.y=t*1.8
  })
  for(const m of bolts.values())m.visible=false
  const used={arrow:0,shell:0,ice:0}
  for(const shot of s.shots){
   const kind=shot.kind||'arrow',key=kind+used[kind]++
   if(!bolts.has(key))bolts.set(key,arrow(scene,kind))
   const m=bolts.get(key),u=shot.t,b=s.enemies[shot.target],o=shot.weapon?shot:towerAt(shot.tower)
   const dx=b.x-o.x,dz=bearZ(b)-o.z
   if(!shot.weapon)towers[shot.tower].guns[s.types[shot.tower]].rotation.y=Math.atan2(dx,dz)
   m.visible=true
   m.position.set(o.x+dx*u,1.05+(shot.weapon?.15:.92)*(1-u)+(kind==='shell'?2.4:.51)*Math.sin(u*Math.PI),o.z+dz*u)
   m.lookAt(b.x,1.05,bearZ(b))
  }
  const elapsed=(s.talent===2?9:12)-s.drum
  pulse.visible=elapsed<.8;pulse.scale.setScalar(.5+26*elapsed);pulse.material.opacity=Math.max(0,1-elapsed/.8)
 }
}
