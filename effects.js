import * as T from 'three'
import {rnd} from './art'

// Sparks, smoke, splinters and snow share one geometry and one draw call.
// Grow on demand, including when several towers hit on the same tick.
export function battleEffects(scene){
 const geometry=new T.DodecahedronGeometry(1)
 const material=new T.MeshLambertMaterial()
 const pose=new T.Object3D(),color=new T.Color()
 const live=[],pool=[],waves=[]
 let cloud=null
 function puff(x,y,z,tint,vx,vy,vz,size,life,gravity=0){
  const part=pool.pop()||{}
  Object.assign(part,{x,y,z,tint,vx,vy,vz,size,life,max:life,gravity,angle:rnd()*6})
  live.push(part)
 }
 function particles(dt){
  if(!live.length)return
  if(!cloud||live.length>cloud.instanceMatrix.count){
   if(cloud){scene.remove(cloud);cloud.dispose()}
   const capacity=Math.max(64,T.MathUtils.ceilPowerOfTwo(live.length))
   cloud=new T.InstancedMesh(geometry,material,capacity)
   cloud.frustumCulled=false;cloud.receiveShadow=true
   cloud.instanceMatrix.setUsage(T.DynamicDrawUsage)
   cloud.setColorAt(0,color)
   cloud.instanceColor.setUsage(T.DynamicDrawUsage)
   scene.add(cloud)
  }
  let n=0
  for(const a of live){
   a.life-=dt;a.vy-=dt*a.gravity;a.x+=dt*a.vx;a.y+=dt*a.vy;a.z+=dt*a.vz
   if(a.life<=0||a.y<0){pool.push(a);continue}
   live[n]=a
   pose.position.set(a.x,a.y,a.z)
   pose.rotation.y=a.angle
   pose.scale.setScalar(a.size*Math.min(1,2*a.life/a.max))
   pose.updateMatrix()
   cloud.setMatrixAt(n,pose.matrix)
   cloud.setColorAt(n++,color.setHex(a.tint))
  }
  live.length=cloud.count=n;cloud.visible=!!n
  if(n)cloud.instanceMatrix.needsUpdate=cloud.instanceColor.needsUpdate=true
 }
 // A rim stays on the true damage boundary while the inner ripple expands.
 const edge=new T.RingGeometry(.975,1,64),ripple=new T.RingGeometry(.89,1,64)
 function blast(x,z,kind,radius,time){
  let wave=waves.find(w=>!w.root.visible)
  if(!wave){
   const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide})
   const root=new T.Mesh(edge,mat),inner=new T.Mesh(ripple,mat)
   root.rotation.x=-Math.PI/2;root.add(inner);scene.add(root)
   wave={root,inner};waves.push(wave)
  }
  const {root,inner}=wave
  wave.start=time;root.visible=true
  root.position.set(x,.115,z)
  root.scale.setScalar(radius)
  root.material.color.setHex(kind==='ice'?0x78f6ff:0xffb13a)
  root.material.opacity=.85;inner.scale.setScalar(.16)
 }
 function draw(dt,time){
  particles(dt)
  for(const {root,inner,start} of waves){
   if(!root.visible)continue
   const t=Math.min(1,(time-start)/.45)
   root.visible=t<1
   inner.scale.setScalar(.16+.81*(1-(1-t)**3))
   root.material.opacity=.85*(1-t*t)
  }
 }
 return {draw,puff,blast}
}
