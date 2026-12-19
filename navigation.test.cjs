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
const sides=[{left:0,right:72,top:0,bottom:568},{left:240,right:320,top:0,bottom:568}]
assert.equal(fitMarker(160,290,200,43,320,568,sides,true),null,'a long prompt must wrap in a narrow gap')
assert.deepEqual(fitMarker(160,290,120,62,320,568,sides,true),[160,290])
assert.equal(fitMarker(160,290,330,43,320,568,[],true),null,'reject an over-wide tooltip before trying a smaller width')

// Recheck independent points along each edge, not just the grid nodes.
for(const [buildings,expected] of [[houses.slice(0,1),1614],[houses,1596]]){
 const nav=createNavigation(trees,buildings)
 let journeys=0,clips=0,segments=0
 function inspect(from,to,r){
  const path=nav.route(from,to,r)
  let pos=from
  for(let i=path.length-1;i>=0;i--){
   const next=path[i]
   segments++
   for(let k=1;k<=16;k++){
    if(nav.blocked(pos.x+(next.x-pos.x)*k/16,pos.z+(next.z-pos.z)*k/16)){clips++;break}
   }
   pos=next
  }
  assert.ok(dist(pos,to)<=r,'unreachable destination '+[from.x,from.z,to.x,to.z])
  return pos
 }
 for(let x=-34;x<=34;x+=4)for(let z=-31;z<=31;z+=4){
  if(nav.blocked(x,z))continue
  for(const q of api.exports.quarries){
   const at=inspect({x,z},q,api.exports.approach.mine)
   inspect(at,api.exports.campfire,api.exports.approach.camp)
   journeys++
  }
 }
 assert.equal(journeys,expected)
 assert.equal(clips,0,'a route crossed solid geometry between nodes')
 console.log(journeys+' round trips · '+segments+' segments clear between nodes · '+buildings.length+' buildings')
}
const geom=createNavigation([{x:3,z:1,hp:6}],[{x:-4,z:4,id:0}])
for(const [x,z,a,b] of [[-.19,1.07,.2,1.07],[2.81,1.49,3.2,1.49],[-2.58,2.53,-2.19,2.92]]){
 assert.ok(!geom.blocked(x,z)&&!geom.blocked(a,b))
 assert.ok(!geom.clearStep(x,z,a,b)&&!geom.clearStep(a,b,x,z),'clip rejected from either direction')
}
assert.ok(geom.clearStep(2.7,1.52,3.1,1.52))

// The closest pine can be behind a worker who is walking to a distant plot.
const logs=[{x:-2,z:3,hp:6},{x:3,z:3,hp:6},{x:4,z:3,hp:6}]
const crew=createNavigation(logs,[]),from={x:0,z:3},to={x:10,z:3}
assert.equal(crew.nearest(from),logs[0],'the player still selects the nearest tree')
assert.equal(crew.harvestTarget(from,to,3),logs[1],'shorter trip to the plot')
logs[1].hp=1
assert.equal(crew.harvestTarget(from,to,3),logs[2],'prefer a full load when otherwise similar')
assert.equal(crew.harvestTarget(from,to,1),logs[1],'use a partial tree to finish a small order')
assert.equal(crew.harvestTarget(from,to,3,logs[2],logs[0]),logs[1],'respect both claims')
logs[1].hp=0
assert.equal(crew.harvestTarget(from,to,3,logs[2],logs[0]),logs[0],'can share the last unreserved pine')
assert.equal(crew.harvestTarget(from,to,3,logs[2],logs[2]),logs[0])
