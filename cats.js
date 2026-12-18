import * as T from 'three'
import {group,box,cyl,rock,bake,soft} from './art'
import {bearZ} from './siege'

// A broad white bib, striped tail and raised forepaw echo the two portraits.
// Each paw pivots at the shoulder, independent of the head, tail and body.
export function catModel(scene,christmas,small){
 const root=group(scene),body=group(root),torso=group(body),head=group(body,0,1.31,.32)
 const tail=group(body,0,.68,-.68),feet=[]
 const fur=christmas?0x998777:0xff9b37,stripe=christmas?0x453d41:0xc0521d
 const cream=0xfff3df,pink=0xff877a,ink=0x251c28,red=0xe92432,gold=0xffcb46
 soft(root,0,0,1.24,1.42,0x253057,.57,.077)
 box(torso,fur,0,.78,-.17,1.15,1.05,1.63,.45)
 box(torso,cream,0,.75,.46,.95,.96,.55,.26)
 for(let j=0;j<3;j++)box(torso,stripe,0,1.12,-.78+j*.31,.94,.37,.15,.07)
 box(torso,small?0x25b8c8:christmas?red:0x5832ab,0,.98,.35,1.31,.23,.85,.11)
 rock(torso,gold,0,.85,.84,.18)
 box(torso,ink,0,.8,1,.12,.032,.03)
 for(let j=0;j<7;j++){
  const end=j===6
  rock(tail,end?cream:j%2?stripe:fur,.15*j,.11*j+.03*j*j,-.12*j,end?.18:.21,.26,.21)
 }
 bake(torso);bake(tail)
 box(head,fur,0,.22,.15,1.69,1.33,1.42,.55)
 box(head,cream,0,.01,.73,.97,.63,.49,.24)
 box(head,cream,0,.27,.79,.23,.49,.16,.07)
 for(const sign of [-1,1]){
  const ear=group(head,.59*sign,.87,.1);ear.rotation.z=-sign*.29
  cyl(ear,fur,0,0,0,.44,.77,.07,4).rotation.y=Math.PI/4
  cyl(ear,pink,0,-.03,.14,.28,.54,.04,4).rotation.y=Math.PI/4
  for(let j=0;j<2;j++){
   box(head,stripe,sign*.706,.04+j*.16,.58,.25,.082,.25,.04).rotation.z=sign*.23
  }
  box(head,cream,sign*.24,-.012,.84,.55,.37,.32,.16)
  for(const j of [-1,1])box(head,cream,sign*.65,-.035+j*.084,.927,.53,.028,.026).rotation.z=j*sign*.21
  const eye=group(head,sign*.387,.325,.796)
  box(eye,0x8d5025,0,0,0,.36,.402,.194,.095)
  box(eye,ink,0,.025,.044,.322,.36,.185,.092)
  rock(eye,0xfffaff,-.058,.107,.145,.059)
  rock(eye,0xffddb7,.066,-.055,.139,.025)
  box(head,ink,.065*sign,-.116,1.005,.149,.032,.032).rotation.z=sign*.33
  for(const back of [false,true]){
   const foot=group(body,sign*.37,.73,back?-.62:.42)
   box(foot,fur,0,-.26,0,.44,.75,.47,.21)
   box(foot,cream,0,-.55,.07,.49,.357,.58,.163)
   for(let j=-1;j<=1;j++)rock(foot,pink,j*.105,-.674,.15,.047,.064,.05)
   bake(foot);feet.push(foot)
  }
 }
 for(let j=-1;j<=1;j++)box(head,stripe,.235*j,.712,.67,.115,.39,.16,.057).rotation.z=j*.23
 box(head,pink,0,.081,1.024,.217,.124,.094,.044)
 box(head,ink,0,-.054,1.013,.036,.095,.027)
 if(christmas&&!small){
  const hat=group(head,-.08,.83,0);hat.rotation.z=.157
  cyl(hat,red,0,.34,0,.873,.72,.56,16)
  cyl(hat,red,-.4,.67,0,.49,.8,.23,14).rotation.z=1.31
  for(let i=0;i<18;i++)rock(hat,cream,.79*Math.sin(i*.349),0,.73*Math.cos(i*.349),.22,.17,.21)
  rock(hat,cream,-.94,.51,.18,.247,.247,.247,1)
 }else if(!small){
  for(let j=-1;j<=1;j++)cyl(head,gold,j*.22,.952,0,.155,j?.36:.52,.1,6)
  cyl(head,gold,0,.815,0,.43,.15,1,12)
  box(head,0x29ebff,0,.928,.45,.19,.19,.075).rotation.z=.785
 }
 bake(head)
 const material=head.children[0].material.clone()
 body.traverse(m=>{if(m.isMesh)m.material=material})
 const ring=new T.Mesh(new T.RingGeometry(1.08,1.16,48),new T.MeshBasicMaterial({color:gold}))
 ring.rotation.x=-Math.PI/2;ring.position.y=.107;root.add(ring)
 const circle=new T.Mesh(new T.RingGeometry(1.19,1.26,48),new T.MeshBasicMaterial({color:0xff7b31}))
 ring.add(circle)
 root.scale.setScalar(small?.86:1.35)
 let angle=0,last=-Infinity
 return {root,pose(b,t,marked){
  root.visible=true;root.position.set(b.x,0,bearZ(b))
  const turn=(b.target==='player'?b.facing:b.side<0?0:Math.PI)-angle
  angle+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,(t-last)*12)
  root.rotation.y=angle;last=t
  const casting=b.cast>0&&b.cast<1.4
  const step=b.frozen||b.stun||b.target?0:Math.sin(t*9)
  const swipe=b.hit?Math.sin(Math.PI*b.hit/.32):0
  const raise=casting?1:Math.min(1,b.windup*.82)
  body.position.set(0,.064*Math.abs(step)+raise*.093,.26*swipe)
  body.rotation.z=.04*step-.081*raise
  head.rotation.set(-.37+.19*swipe-.11*raise,.08*Math.sin(t*3),.07*Math.sin(t*2.5))
  feet.forEach((foot,j)=>foot.rotation.x=.47*step*[1,-1,-1,1][j]-(j===0?1.97*raise+swipe:.12))
  tail.rotation.z=.24*Math.sin(t*4)
  material.emissive.setHex(b.flash?0xe74119:b.frozen?0x31a4e0:b.slow||b.stun?0x16598a:casting?0x713123:0x180c09)
  ring.material.color.setHex(b.frozen||b.slow?0x74ffff:marked?0xffff75:small?0xea69f6:0xff8b26)
  circle.visible=!!(casting||b.windup)
  circle.geometry.setDrawRange(0,6*Math.ceil(48*(casting?1-b.cast/1.4:b.windup/1.25)))
  ring.scale.setScalar(1+.05*Math.sin(t*6)+(casting?.24:0))
 }}
}
