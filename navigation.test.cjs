const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const api={exports:{}}
const build=require('esbuild').buildSync({
 stdin:{contents:"export * from './navigation'; export * from './tree-layout'; export * from './world'; export * from './rescue'",resolveDir:__dirname},
 bundle:true,platform:'node',write:false
})
new Function('module',build.outputFiles[0].text)(api)
const {createNavigation,treeLayout,riverX,home,plots,bridge,sledPoint,pathOverBridge}=api.exports
const trees=treeLayout(riverX)
// 0.17 saves reference the original trees by ID. Verify the complete forest,
// including scale and appearance, without requiring Git or any graphics setup.
const layout=JSON.stringify(trees.slice(0,217).map(t=>[t.id,t.x,t.z,t.s,t.variant]))
assert.ok(trees.length>400)
assert.equal(createHash('sha256').update(layout).digest('hex'),'66fe9432710f9bef8eec81c5caed6631dbfa0a4968a7c7bacd3beb6a35266c33')
const houses=[{...home,id:0}]
const {nearest,blocked,route,invalidate}=createNavigation(trees,houses)
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const p={x:.1,z:2.92}
const first=nearest(p)
assert.equal(first,trees[0])
assert.equal(nearest(p,1.67),null)
assert.notEqual(nearest(p,Infinity,first),first)
const moved={x:trees[1].x,z:trees[1].z}
assert.equal(nearest(moved),trees[1])
Object.assign(moved,p)
assert.equal(nearest(moved),first)
first.hp=0
invalidate()
assert.notEqual(nearest(p),first)
assert.ok(!blocked(first.x,first.z))
first.hp=6
invalidate()
assert.equal(nearest(p),first)
assert.ok(blocked(first.x,first.z))
const [x,z]=plots[0]
assert.ok(!blocked(x,z))
houses.push({x,z,id:1})
assert.ok(blocked(x,z))
const path=pathOverBridge(p,sledPoint,route)
assert.ok(path.some(n=>dist(n,bridge)<.4))
assert.ok(dist(path[0],sledPoint)<=.65)
assert.ok(path.every(n=>!blocked(n.x,n.z)))
const fire=route(p,{x:0,z:0},.28)
assert.ok(Math.hypot(fire[0].x,fire[0].z)<=1.48&&fire.every(n=>!blocked(n.x,n.z)))
console.log('Forest IDs, nearest target, live obstacles, bridge and campfire routes OK')
for(const [j,[x,z]] of plots.entries())if(j>0)houses.push({x,z,id:j+1})
for(const start of [p,...api.exports.quarries])for(const goal of api.exports.quarries){
 if(start===goal)continue
 const path=route(start,goal,1.02)
 assert.ok(path.length&&dist(path[0],goal)<=1.02&&path.every(n=>!blocked(n.x,n.z)))
}
console.log('All quarry routes reachable after village completion')
