import * as T from 'three'
import {group,box,cyl,bake,soft} from './art'
import {sledPoint} from './rescue'

// A traveller bundled in a blue blanket, with red runners and a pennant.
export function expeditionScene(scene){
 const sled=group(scene),parts=group(sled)
 soft(sled,0,0,1.16,.67,0x30405d,.5)
 for(const side of [-1,1]){
  box(parts,0xbb342a,0,.13,.37*side,1.91,.16,.09)
  box(parts,0xec4931,1.03,.24,.37*side,.4,.16,.09).rotation.z=.73
  for(const x of [-.54,.54])box(parts,0x844529,x,.25,.37*side,.12,.25,.11)
 }
 box(parts,0xda8336,0,.36,0,1.73,.17,.99,.06)
 box(parts,0x177cad,-.06,.63,0,1.48,.55,.85,.17)
 box(parts,0x52cde2,.26,.71,0,.22,.53,.92,.06)
 box(parts,0xffbc37,-.51,1.03,0,.81,.79,.79,.22)
 box(parts,0xffd1a6,-.51,1.02,.25,.63,.55,.43,.13)
 for(const x of [-.65,-.37])box(parts,0x342f38,x,1.07,.47,.057,.1,.035,.01)
 box(parts,0xffffff,-.51,1.32,.29,.76,.15,.44,.04)
 cyl(parts,0x633320,-.79,1.29,-.4,.038,2.02)
 box(parts,0xdf353d,-.43,2.03,-.4,.75,.5,.05)
 box(parts,0xfffafa,-.43,2.03,-.36,.38,.1,.03)
 box(parts,0xfffafa,-.43,2.03,-.36,.1,.36,.03)
 bake(parts)
 const marker=new T.Mesh(new T.RingGeometry(1.19,1.27,40),new T.MeshBasicMaterial({color:0xffcc41}))
 marker.rotation.x=-Math.PI/2;marker.position.y=.075;sled.add(marker)
 const beam=new T.Mesh(new T.CylinderGeometry(.54,.22,8,16,1,true),
  new T.MeshBasicMaterial({color:0xffed86,opacity:.24,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 scene.add(beam)
 const last=new T.Vector3()
 let wasTowing=false
 return (open,carrying,pos,t,lighthouse)=>{
  beam.visible=!!lighthouse
  if(lighthouse){
   beam.position.set(lighthouse.x,9,lighthouse.z)
   beam.material.opacity=.18+.1*Math.sin(3*t)
  }
  // Rendering may run faster than simulation. A zero-step frame is not a reload.
  const initial=!wasTowing
  wasTowing=open&&carrying
  sled.visible=open
  if(!open)return
  marker.visible=!carrying
  if(!carrying){
   sled.position.set(sledPoint.x,0,sledPoint.z);sled.rotation.y=-.18
   marker.scale.setScalar(1+.06*Math.sin(5*t));return
  }
  if(initial)sled.position.set(pos.x-1.48,pos.y,pos.z)
  last.subVectors(pos,sled.position)
  const d=Math.hypot(last.x,last.z)
  if(d>1.48){
   sled.rotation.y=Math.atan2(-last.z,last.x)
   sled.position.addScaledVector(last,1-1.48/d)
  }
  sled.position.y=pos.y+.018*Math.sin(t*9)
 }
}

export function strikeScene(scene){
 const flash=new T.MeshBasicMaterial({color:0xabfaff,transparent:true,depthWrite:false,side:T.DoubleSide})
 const sweep=new T.Mesh(new T.RingGeometry(1.62,1.84,40,1,-2.33,4.66),flash)
 const thrust=new T.Mesh(new T.PlaneGeometry(.14,5.2),flash)
 const root=group(scene)
 root.add(sweep,thrust);thrust.position.z=2.6
 sweep.rotation.x=thrust.rotation.x=-Math.PI/2
 sweep.rotation.z=-Math.PI/2
 root.visible=false
 let start=-1
 return {
  hit(pos,x,z,id,t){
   if(id<2)return
   start=t;root.position.set(pos.x,.56,pos.z)
   root.rotation.y=Math.atan2(x-pos.x,z-pos.z)
   sweep.visible=id===3;thrust.visible=id===2
  },
  draw(t){
   const f=(t-start)/.23
   root.visible=f<1
   if(!root.visible)return
   flash.opacity=.92*(1-f);root.scale.setScalar(sweep.visible ? .79+.66*f : Math.min(1,.6+f*2))
  }
 }
}
