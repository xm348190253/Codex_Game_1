const assert=require('node:assert/strict')
const {buildSync}=require('esbuild')
const api={exports:{}}
const result=buildSync({
 stdin:{contents:"export * from './wayfinding';export {firepit} from './art';export {bridgeZ,riverX} from './world';export {pads} from './towers'",resolveDir:__dirname},
 platform:'node',bundle:true,external:['three'],write:false
})
const doc={createElement:()=>({getContext:()=>({fillRect(){},createRadialGradient:()=>({addColorStop(){}})})})}
new Function('module','require','document',result.outputFiles[0].text)(api,require,doc)
const T=require('three'),{firepit,wayfinding,bridgeZ,riverX,pads}=api.exports
const scene=new T.Scene(),fire=firepit(scene),matrix=new T.Matrix4(),tint=new T.Color()
const batches=()=>scene.children.filter(m=>m.isInstancedMesh)
fire(.2)
const flame=batches()[0]
assert.ok(flame&&flame.visible&&!flame.castShadow)
assert.equal(flame.count,15)
assert.equal(scene.children.filter(m=>m.isMesh&&m.material.isMeshBasicMaterial&&!m.material.transparent).length,1)
const first=[]
for(let i=0;i<15;i++){
 flame.getMatrixAt(i,matrix);flame.getColorAt(i,tint)
 assert.equal(tint.getHex(),i>=12?0xfff7a3:[0xff5b09,0xff9811,0xffd321][i%3])
 assert.ok(Math.abs(matrix.elements[13]-(.59+((i>=12?.38:.86-(i%3)*.2)+.131*Math.sin(1.6+i*2))*.79))<1e-5)
 first.push(matrix.elements[13])
}
fire(1)
for(let i=0;i<15;i++){flame.getMatrixAt(i,matrix);assert.notEqual(first[i],matrix.elements[13])}
const marks=wayfinding(scene)
const [tracks,arrows]=batches().slice(1)
assert.equal(batches().length,3)
assert.ok(arrows.material.forceSinglePass&&arrows.renderOrder>0&&!arrows.material.depthWrite&&!arrows.material.depthTest)
const route=[{x:5,z:6},{x:0,z:6}],dest={path:route,kind:'mine'}
const pos={x:0,z:0,y:.02},orders=[0,0,0,0]
marks.draw(pos,dest,orders,.1)
assert.ok(arrows.visible&&arrows.count>=7&&!tracks.visible)
const north=new T.Vector3(0,0,1)
for(let i=0;i<arrows.count;i++){
 arrows.getMatrixAt(i,matrix)
 const [x,y,z]=matrix.elements.slice(12)
 assert.ok(y>.02&&(x===0&&z>0&&z<=6||z===6&&x>0&&x<=5),'must follow the turn in the route')
 const dir=north.clone().transformDirection(matrix)
 assert.ok(x===0?dir.z>.99:dir.x>.99)
}
assert.deepEqual(route,[{x:5,z:6},{x:0,z:6}],'rendering cannot consume the actual route')
marks.draw(pos,{kind:'tree',path:[{x:0,z:-8}]},orders,.1)
assert.ok(arrows.count>=4)
for(let i=0;i<arrows.count;i++){
 arrows.getMatrixAt(i,matrix)
 assert.ok(matrix.elements[14]<-2.4,'keep pointers off the hood')
}
marks.draw(pos,null,[-1,1,0,0],.2)
assert.equal(arrows.count,2)
for(const i of [0,1]){
 arrows.getMatrixAt(i,matrix)
 assert.equal(matrix.elements[12],Math.fround(pads[i].x))
 assert.ok(north.clone().transformDirection(matrix).z*(i?1:-1)>.99)
}
const bx=riverX(bridgeZ)
for(let i=0;i<29;i++)marks.track({x:bx,y:.26,z:bridgeZ},0,i%2?1:-1,i*.155)
marks.draw(pos,null,orders,4.37)
assert.equal(tracks.count,29)
assert.ok(tracks.visible&&!arrows.visible)
tracks.getMatrixAt(0,matrix)
assert.ok(matrix.elements[13]>.27&&matrix.elements[12]<bx)
marks.draw(pos,null,orders,9)
assert.ok(!tracks.visible&&!tracks.count)
marks.track(pos,0,1,9.5);marks.draw(pos,null,orders,10)
assert.equal(tracks.count,1)
assert.deepEqual(batches(),[flame,tracks,arrows])
console.log('Rendering OK · 15 animated flames, 29 tracks and route/guard arrows use three batches')
