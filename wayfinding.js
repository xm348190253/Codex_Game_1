import * as T from 'three'
import {groundHeight,strideTime} from './world'
import {pads} from './towers'

const lifetime=4.5,spacing=1.16,routeLimit=42
function arrows(){
 const vertices=[],colours=[],color=new T.Color()
 // A dark rim keeps directions legible against both snow and torchlight.
 for(const [size,y,hex] of [[1.38,0,0x2a4158],[1,.014,0xffffff]]){
  color.setHex(hex)
  for(const x of [-.29,.29]){
   vertices.push(0,y,.28*size,x*size,y,-.23*size,0,y,-.073*size)
   for(let i=0;i<3;i++)colours.push(color.r,color.g,color.b)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
 return g
}

// The same path the walker consumes also supplies the trail. Never store a
// second path on the player or serialize visual effects into a save.
export function wayfinding(scene){
 const pose=new T.Object3D(),color=new T.Color()
 const strides=Math.ceil(lifetime/strideTime)+1
 const tracks=new T.InstancedMesh(new T.DodecahedronGeometry(1),
  new T.MeshLambertMaterial({color:0x94b5cf,flatShading:true}),strides)
 // Project directions over the canopy. A single transparent pass keeps the
 // dark outline legible on bright snow without writing into the depth buffer.
 const ink=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.9,depthTest:false,depthWrite:false})
 ink.forceSinglePass=true
 const signs=new T.InstancedMesh(arrows(),ink,routeLimit+pads.length)
 signs.renderOrder=2
 for(const mesh of [tracks,signs]){
  mesh.visible=false;mesh.count=0;mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
 }
 signs.setColorAt(0,color)
 signs.instanceColor.setUsage(T.DynamicDrawUsage)
 tracks.receiveShadow=true
 const prints=Array.from({length:strides},()=>({until:-1}))
 let write=0
 function track(pos,angle,side,time){
  const f=prints[write]
  write=(write+1)%strides
  f.x=pos.x+.14*side*Math.cos(angle);f.z=pos.z-.14*side*Math.sin(angle)
  f.y=pos.y+.037;f.angle=angle;f.until=time+lifetime
 }
 function arrow(x,y,z,angle,size,hex){
  pose.position.set(x,y,z);pose.rotation.y=angle;pose.scale.setScalar(size)
  pose.updateMatrix()
  signs.setMatrixAt(signs.count,pose.matrix)
  signs.setColorAt(signs.count++,color.setHex(hex))
 }
 function draw(pos,destination,orders,time){
  tracks.count=signs.count=0
  for(const f of prints)if(f.until>time){
   const scale=Math.min(1,f.until-time)
   pose.position.set(f.x,f.y,f.z);pose.rotation.y=f.angle
   pose.scale.set(.075*scale,.014*scale,.137*scale)
   pose.updateMatrix();tracks.setMatrixAt(tracks.count++,pose.matrix)
  }
  if(destination){
   const {path,kind}=destination
   const tint=kind==='bear'?0xff8e57:kind==='camp'||kind==='sled'?0x44ffcc:0x43dafe
   let start=pos,offset=1.02+(time*.74)%spacing
   for(let i=path.length-1;i>=0&&signs.count<routeLimit;i--){
    const end=path[i],dx=end.x-start.x,dz=end.z-start.z,d=Math.hypot(dx,dz)
    while(d>0&&offset<=d&&signs.count<routeLimit){
     const x=start.x+dx*offset/d,z=start.z+dz*offset/d
     // A northbound first marker would otherwise land on the player's hood.
     if(Math.abs(x-pos.x)>.75||z>pos.z+.4||z<pos.z-2.4)
      arrow(x,groundHeight(x,z)+.093,z,Math.atan2(dx,dz),.79,tint)
     offset+=spacing
    }
    offset-=d;start=end
   }
  }
  for(let i=0;i<orders.length;i++)if(orders[i]){
   const side=orders[i],pad=pads[i]
   arrow(pad.x,3.18+.08*Math.sin(time*3),pad.z,side<0?Math.PI:0,1.42,side<0?0x67f5ff:0xffce55)
  }
  for(const m of [tracks,signs]){
   m.visible=!!m.count
   if(m.visible)m.instanceMatrix.needsUpdate=true
  }
  if(signs.visible)signs.instanceColor.needsUpdate=true
 }
 return {track,draw}
}
