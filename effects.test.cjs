const assert=require('node:assert/strict')
const api={exports:{}}
const result=require('esbuild').buildSync({
 stdin:{contents:"export {Scene,Color,Matrix4} from 'three'; export * from './effects'",resolveDir:__dirname},
 platform:'node',bundle:true,external:['three'],write:false
})
new Function('module','require',result.outputFiles[0].text)(api,require)
const {Scene,Color,Matrix4,battleEffects}=api.exports
const scene=new Scene(),effects=battleEffects(scene)
const batch=()=>scene.children.filter(o=>o.isInstancedMesh)
const emit=(n,life)=>{for(let i=0;i<n;i++)effects.puff(i,1,0,0x87dddd,2,1,0,.15,life)}
emit(12,.4);effects.draw(.1,.1)
const old=batch()[0]
assert.equal(old.count,12)
let disposed=false
old.addEventListener('dispose',()=>{disposed=true})
emit(240,1);effects.draw(.1,.2)
assert.ok(disposed)
assert.equal(batch().length,1)
const cloud=batch()[0],mat=new Matrix4(),tint=new Color()
assert.equal(cloud.count,252)
assert.equal(cloud.frustumCulled,false)
cloud.getMatrixAt(0,mat);cloud.getColorAt(0,tint)
assert.ok(Math.abs(mat.elements[12]-.4)<1e-6&&tint.getHex()===0x87dddd)
effects.draw(.3,.5);assert.equal(cloud.count,240)
effects.draw(.8,1.3);assert.ok(!cloud.count&&!cloud.visible)
emit(12,.6);effects.draw(0,1.3);assert.equal(batch()[0],cloud)
effects.blast(3,4,'shell',2.6,1.3)
effects.blast(-2,-4,'ice',3,1.3)
const waves=scene.children.filter(o=>!o.isInstancedMesh)
assert.deepEqual(waves.map(m=>m.scale.x),[2.6,3])
assert.notEqual(waves[0].material.color.getHex(),waves[1].material.color.getHex())
effects.draw(.2,1.5)
assert.ok(waves.every(m=>m.visible&&m.children[0].scale.x<1))
effects.draw(.3,1.8)
assert.ok(waves.every(m=>!m.visible))
effects.blast(0,1,'shell',4,2)
assert.equal(scene.children.length,3)
assert.equal(waves[0].scale.x,4)
console.log('Effects OK · 252 particles in one instanced mesh, pooled impact radii and expiry')
