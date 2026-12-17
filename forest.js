import {InstancedMesh,DynamicDrawUsage} from 'three'
import {group,cyl,bake,soft} from './art'

// Keep each pine's original transform as an animation handle. Only the six
// pine variants, one stump and one ground shadow enter the scene graph.
export function batchForest(scene,trees){
 const variants=new Map(),batches=[]
 for(const t of trees){
  t.g.removeFromParent()
  let variant=variants.get(t.g.geometry)
  if(!variant)variants.set(t.g.geometry,variant={sample:t.g,size:0})
  variant.size++
 }
 function batch(sample,size){
  const mesh=new InstancedMesh(sample.geometry,sample.material,size)
  mesh.castShadow=sample.castShadow
  mesh.receiveShadow=sample.receiveShadow
  // Instance lists change with the orthographic camera. A sphere computed
  // from an earlier frame would incorrectly hide newly visible trees.
  mesh.frustumCulled=false
  mesh.matrixAutoUpdate=false
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  scene.add(mesh)
  const b={mesh,slots:[],scale:[],roll:[],dirty:false}
  batches.push(b)
  return b
 }
 for(const v of variants.values())v.batch=batch(v.sample,v.size)
 const stump=group(null)
 cyl(stump,0x693723,0,.175,0,.235,.35,.89,8)
 cyl(stump,0xf7b265,0,.355,0,.181,.02,1,8)
 const stumps=batch(bake(stump,false),trees.length)
 const shade=soft(stump,0,0,.99,.86,0x3a5684,.45)
 const shades=batch(shade,trees.length)

 // No matrix upload on idle frames. Repack only the slots affected by
 // camera movement, felling, regrowth, shaking or a player behind a tree.
 function submit(b,t,object){
  const i=b.mesh.count++
  if(b.slots[i]===t&&b.scale[i]===object.scale.x&&b.roll[i]===object.rotation.z)return
  b.slots[i]=t
  b.scale[i]=object.scale.x;b.roll[i]=object.rotation.z
  object.updateMatrix()
  b.mesh.setMatrixAt(i,object.matrix)
  b.dirty=true
 }
 const entries=trees.map(({g,x,z,s})=>({g,x,z,s,batch:variants.get(g.geometry).batch}))
 const fringe=[]
 // The shadow pass needs some offscreen trees too. Append these after
 // the visible instances and exclude them from the colour pass.
 for(const {batch:b} of variants.values()){
  b.mesh.onBeforeShadow=()=>{b.mesh.count=b.casters}
  b.mesh.onAfterShadow=()=>{b.mesh.count=b.visible}
 }
 return (cx,cz,halfX,halfZ)=>{
  for(const b of batches)b.mesh.count=0
  for(const t of entries){
   const dx=Math.abs(t.x-cx)-halfX,dz=t.z-cz,edge=Math.abs(dz)-halfZ
   if(dx<1.5&&edge<1.5){
    if(stumps.slots[stumps.mesh.count]!==t){
     stump.position.set(t.x,0,t.z)
     shade.position.set(t.x,.019,t.z)
     shade.scale.set(.99*t.s,.86*t.s,1)
     submit(stumps,t,stump)
     submit(shades,t,shade)
    }else{stumps.mesh.count++;shades.mesh.count++}
   }
   if(!t.g.visible)continue
   // A falling pine can reach sideways. A standing treetop projects
   // upward from its base in the game's fixed, tilted camera.
   const radius=(t.g.rotation.z?5.2:1.1)*t.s
   if(dx<radius&&edge<(dz>0?Math.max(radius,3.7*t.s):radius))submit(t.batch,t,t.g)
   else if(dx<3&&edge<3)fringe.push(t)
  }
  for(const {batch:b} of variants.values())b.visible=b.mesh.count
  for(const t of fringe)submit(t.batch,t,t.g)
  fringe.length=0
  for(const b of batches){
   b.mesh.visible=b.mesh.count>0
   if(b.mesh.castShadow){b.casters=b.mesh.count;b.mesh.count=b.visible}
   if(b.dirty){b.mesh.instanceMatrix.needsUpdate=true;b.dirty=false}
  }
 }
}
