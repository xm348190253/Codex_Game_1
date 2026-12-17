// Verify the actual Three.js meshes and draw lists without a WebGL context.
const assert=require('node:assert/strict')
const api={exports:{}}
const build=require('esbuild').buildSync({
 stdin:{contents:`
  export {Scene,Group,OrthographicCamera,Frustum,Matrix4,DirectionalLight} from 'three'
  export {batchForest} from './forest'
  export {treeLayout} from './tree-layout'
  export {riverX,pine,soft} from './art'
 `,resolveDir:__dirname},
 bundle:true,platform:'node',write:false
})
const canvas={getContext:()=>({fillRect(){},createRadialGradient:()=>({addColorStop(){}})})}
new Function('module','document',build.outputFiles[0].text)(api,{createElement:()=>canvas})
const T=api.exports,{batchForest,treeLayout,riverX,pine,soft}=T
const scene=new T.Scene(),trees=treeLayout(riverX)
for(const t of trees)t.g=pine(scene,t.x,t.z,t.s,t.variant)

// 0.17 submitted a mesh and a contact shadow per pine, plus one combined
// stump mesh. Reproduce its camera and directional shadow culling.
const sin=Math.sin(.813),cos=Math.cos(.813),width=12.25,top=width*800/1440,depth=top/sin
const camera=new T.OrthographicCamera(-width,width,top,-top,.1,100)
camera.position.set(0,sin*34,.59+cos*34)
camera.lookAt(0,0,.59);camera.updateMatrixWorld()
const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
const sun=new T.DirectionalLight()
sun.position.set(-14,22,.59+10.5);sun.target.position.z=.59
Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:.1,far:64})
sun.shadow.camera.updateProjectionMatrix()
sun.updateMatrixWorld();sun.target.updateMatrixWorld();sun.shadow.updateMatrices(sun)
const shade=soft(new T.Group(),0,0,1)
let before=1
for(const {x,z,g,s} of trees){
 g.updateMatrixWorld()
 shade.position.set(x,.019,z);shade.scale.set(.99*s,.86*s,1);shade.updateMatrixWorld()
 if(frustum.intersectsObject(g))before++
 if(frustum.intersectsObject(shade))before++
 if(Math.abs(x)<width+3&&Math.abs(z-.59)<depth+3&&sun.shadow.getFrustum().intersectsObject(g))before++
}
const draw=batchForest(scene,trees)
const batches=scene.children
assert.equal(batches.length,8)
assert.ok(batches.every(m=>m.isInstancedMesh))
const camp=()=>draw(0,.59,width,depth)
camp()
let after=0
for(const m of batches){
 const n=m.count
 if(m.visible&&n)after++
 if(m.visible&&m.castShadow){
  m.onBeforeShadow();assert.ok(m.count>=n);after++
  m.onAfterShadow();assert.equal(m.count,n)
 }
}
assert.ok(before>after&&after<=14)
const versions=()=>batches.map(m=>m.instanceMatrix.version)
const idle=versions();camp()
assert.deepEqual(versions(),idle,'idle frames should not upload instance buffers')

function check(t,visible){
 const batch=batches.find(m=>m.geometry===t.g.geometry)
 const matrix=new T.Matrix4()
 t.g.updateMatrix()
 for(let i=0;i<batch.count;i++){
  batch.getMatrixAt(i,matrix)
  if(matrix.elements[12]!==Math.fround(t.x)||matrix.elements[14]!==Math.fround(t.z))continue
  assert.deepEqual(matrix.elements,t.g.matrix.elements.map(Math.fround))
  assert.ok(visible&&batch.visible);return
 }
 assert.ok(!visible,'missing pine at '+t.id)
}
const t=trees[0]
check(t,true)
t.g.rotation.z=-1.2;camp();check(t,true)
t.g.visible=false;camp();check(t,false)
const stumps=batches.find(m=>!m.castShadow&&!m.material.transparent)
const shadows=batches.find(m=>m.material.transparent)
assert.equal(stumps.count,shadows.count)
assert.equal(stumps.geometry.attributes.position.count,192)
assert.ok(stumps.count>0&&stumps.count<trees.length)
draw(-20,15,4,12);check(t,false)
t.g.visible=true;t.g.rotation.z=0;t.g.scale.setScalar(.04);camp();check(t,true)
draw(0,0,50,50)
for(const tree of trees)check(tree,true)
console.log('Forest OK ·',trees.length,'pines, camp colour + shadow draw batches',before,'->',after)
