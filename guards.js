import * as T from 'three'
import {group,box,cyl,bake,soft,rock} from './art'
import {bearZ,gateZ,towerAt,wallMax,rushTime} from './siege'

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
  const step=b.stun||b.target?0:Math.sin(t*10+b.id)
  const attack=b.hit?Math.sin(b.hit/.32*Math.PI):0
  const ready=Math.max(0,b.windup-.65)/.6,paw=dueling?ready:0
  body.position.set(0,.044*Math.abs(step)+.095*paw,attack*.32-.11*paw)
  body.rotation.z=b.stun?.12*Math.sin(t*17):.046*step+.12*paw
  body.rotation.x=rushing?.22+.04*Math.sin(t*30):-.14*paw
  head.rotation.x=attack*.66-ready*.36+.055*Math.sin(t*4)
  feet.forEach((m,i)=>m.rotation.x=step*[1,-1,-1,1][i]*.45-(i%2?attack*.82:0)-(i===1?paw*1.15:0))
  material.emissive.setHex(b.flash>0?0xff5221:b.stun?0x2084b0:0x000000)
  ring.material.color.setHex(b.stun?0x44dcff:rushing?0xff4400:paw>.5?0xff2309:marked?0xffac19:0xeb3722)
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
 for(let j=0;j<3;j++)bands.push(box(root,gold,0,1.4-j*.15,.566,.362,.067,.027))
 box(gun,brown,0,0,0,.257,.21,1.24,.045)
 box(gun,ink,0,.13,.14,.096,.084,1.18)
 cyl(gun,gold,0,.132,.737,.151,.331,0,5).rotation.x=Math.PI/2
 bake(tower);bake(gun);gun.rotation.y=Math.PI
 return {root,gun,bands}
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
function arrow(scene){
 const m=group(scene)
 box(m,0x442319,0,0,0,.086,.086,.78)
 cyl(m,gold,0,0,.427,.153,.278,0,6).rotation.x=Math.PI/2
 box(m,0xff5627,0,0,-.36,.21,.068,.184)
 bake(m);return m
}
function health(world,type){
 const el=document.createElement('div');el.className='health '+type
 const fill=document.createElement('i');el.append(fill);world.append(el)
 return {el,set(place,x,y,z,ratio){el.hidden=false;fill.style.width=ratio*100+'%';place(el,x,y,z)}}
}
export function guardScene(scene,world){
 const towers=[0,1].map(i=>ballista(scene,i)),gates=[0,1].map(i=>palisade(scene,i))
 const gateBars=gates.map(()=>health(world,'blue')),models=[],bolts=towers.map(()=>arrow(scene))
 const pulse=new T.Mesh(new T.RingGeometry(.95,1,72),new T.MeshBasicMaterial({color:0xffc226,transparent:true,depthWrite:false}))
 pulse.rotation.x=-Math.PI/2;pulse.position.y=.21;scene.add(pulse)
 return function render(s,t,place,marked){
  for(const item of models)if(item){item.root.visible=false;item.bar.el.hidden=true}
  for(const b of s.enemies){
   if(!b.hp||b.delay>0)continue
   if(!models[b.id])models[b.id]={...bear(scene),bar:health(world,'red')}
   const model=models[b.id]
   model.pose(b,t,b===marked)
   model.bar.set(place,b.x+Math.sign(b.x)*.24,b.boss?2.58:2.07,bearZ(b),b.hp/b.max)
  }
  for(let i=0;i<2;i++){
   const tower=towers[i],level=s.towers[i],gate=gates[i],m=bolts[i]
   tower.root.visible=level>0;tower.bands.forEach((v,j)=>v.visible=j<level)
   gate.visible=s.gate[i]>0
   gateBars[i].el.hidden=true
   if(gate.visible&&s.gate[i]<wallMax(s))gateBars[i].set(place,0,1.55,gate.position.z,s.gate[i]/wallMax(s))
   const shot=s.shots.find(a=>a.tower===i)
   m.visible=!!shot
   if(!shot)continue
   const u=shot.t,b=s.enemies[shot.target],o=towerAt(i),dx=b.x-o.x,dz=bearZ(b)-o.z
   tower.gun.rotation.y=Math.atan2(dx,dz)
   m.position.set(o.x+dx*u,1.97-.92*u+.51*Math.sin(u*Math.PI),o.z+dz*u)
   m.lookAt(b.x,1.05,bearZ(b))
  }
 const elapsed=(s.talent===2?9:12)-s.drum
  pulse.visible=elapsed<.8;pulse.scale.setScalar(.5+26*elapsed);pulse.material.opacity=Math.max(0,1-elapsed/.8)
 }
}
