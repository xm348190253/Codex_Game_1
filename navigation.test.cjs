const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const api={exports:{}}
const build=require('esbuild').buildSync({
 stdin:{contents:"export * from './navigation'; export * from './tree-layout'; export * from './world'; export * from './rescue'; export * from './markers'",resolveDir:__dirname},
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
const second=nearest(p,Infinity,first)
assert.ok(![first,second].includes(nearest(p,Infinity,first,second)))
assert.equal(nearest(p,Infinity,first),second,'a released claim invalidates the previous result')
const pair=createNavigation([first,second],[])
assert.equal(pair.nearest(p,Infinity,first,second),second)
assert.equal(pair.nearest(p,.1,first,second),null,'fallback respects the search radius')
assert.equal(pair.nearest(p,Infinity,first,first),second,'player always has priority')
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
// A route between two quarries does not cover departures from the map edge.
// Check every walkable position on a four-metre grid with the entire village built.
let trips=0
for(let x=-34;x<=34;x+=4)for(let z=-31;z<=31;z+=4){
 if(blocked(x,z))continue
 for(const q of api.exports.quarries){
  const trip=api.exports.mineTrip({boot:0},{x,z},q,route)
  assert.ok(trip&&trip.harvest>=2&&trip.total>=trip.harvest,'round trip '+[x,z,q.name])
  trips++
 }
}
assert.equal(trips,1596)
const near=api.exports.quarries[0],far=api.exports.quarries[2]
const normal=api.exports.mineTrip({boot:0},near,far,route)
const upgraded=api.exports.mineTrip({boot:3},near,far,route)
assert.ok(upgraded.harvest<normal.harvest&&upgraded.total<normal.total)
console.log(trips+' mine trips OK · full village, snowfield edges and boot upgrades')
const {fitMarker}=api.exports
for(const [w,h] of [[320,568],[360,740],[390,844],[740,360],[1280,720]]){
 const reserved=[
  {left:0,right:w,top:0,bottom:70},
  {left:w-165,right:w-10,top:80,bottom:156},
  {left:10,right:131,top:77,bottom:202},
  {left:w-196,right:w,top:h-88,bottom:h},
  {left:8,right:96,top:h-95,bottom:h}
 ]
 for(const x of [-100,w*.5,w+100])for(const y of [-20,h*.5,h+20]){
  const [a,b]=fitMarker(x,y,90,96,w,h,reserved)
  assert.ok(a>=45&&a<=w-45&&b>=96&&b<=h)
  assert.ok(reserved.every(r=>a+45<=r.left||a-45>=r.right||b<=r.top||b-96>=r.bottom),'unobstructed marker '+[w,h,x,y,a,b])
 }
}
console.log('45 marker placements clear of the HUD and viewport edges')
