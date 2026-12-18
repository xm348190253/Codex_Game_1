import {mapX,mapZ,walkSpeed,campfire,approach} from './world'

const cell=(x,z)=>Math.floor(x)*128+Math.floor(z)
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const directions=[[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]

// The path is consumed from the end. Start the return leg at the actual
// stopping point by the deposit, not at its (possibly blocked) centre.
function walkDistance(start,path){
 let d=0
 for(let i=path.length-1;i>=0;i--){d+=dist(start,path[i]);start=path[i]}
 return d
}
export function mineTrip(p,start,q,route){
 const out=route(start,q,approach.mine),at=out[0]??start
 const back=route(at,campfire,approach.camp)
 if(dist(at,q)>1.35||dist(back[0]??at,campfire)>approach.camp)return null
 const speed=walkSpeed(p),harvest=walkDistance(start,out)/speed+2
 return {harvest:Math.ceil(harvest),total:Math.ceil(harvest+walkDistance(at,back)/speed)}
}

export function createNavigation(trees,houses){
 // Trunk locations stay fixed, even when trees fall and regrow.
 const treeGrid=new Map()
 for(const t of trees){
  for(let i=Math.floor(t.x-.51);i<=t.x+.51;i++)for(let j=Math.floor(t.z-.51);j<=t.z+.51;j++){
   const key=cell(i,j)
   if(!treeGrid.has(key))treeGrid.set(key,[])
   treeGrid.get(key).push(t)
  }
 }
 // The action prompt and the auto-chop check ask about the same position.
 // Share the answer for any radius, until the position or live forest changes.
 let cache=new WeakMap()
 function invalidate(){cache=new WeakMap()}
 // Never take the player's tree. A second worker's claim is a preference,
 // so the last free tree can still be harvested by both workers.
 function nearest(v,max=Infinity,exclude=null,claimed=null){
  const cached=cache.get(v)
  if(cached&&cached.x===v.x&&cached.z===v.z&&cached.exclude===exclude&&cached.claimed===claimed&&cached.tree?.hp){
   return cached.distance<max?cached.tree:null
  }
  let tree=null,best=Infinity
  for(const t of trees){
   if(!t.hp||t===exclude||t===claimed)continue
   const d=(t.x-v.x)**2+(t.z-v.z)**2
   if(d<best){tree=t;best=d}
  }
  if(!tree&&claimed?.hp&&claimed!==exclude)tree=claimed
  const distance=tree?dist(tree,v):Infinity
  cache.set(v,{x:v.x,z:v.z,tree,exclude,claimed,distance})
  return distance<max?tree:null
 }
 function blocked(x,z){
  if(Math.abs(x)>mapX||Math.abs(z)>mapZ||Math.hypot(x,z)<1.08)return true
  if(houses.some(h=>Math.abs(h.x-x)<(h.id>=4?1.15:1.62)&&Math.abs(h.z-z)<1.31))return true
  return !!treeGrid.get(cell(x,z))?.some(t=>t.hp&&(x-t.x)**2+(z-t.z)**2<.26)
 }
 function route(v,goal,reach,metrics){
  // The fire pit is solid. Stop on its rim even when the centre was selected.
  const radius=Math.hypot(goal.x,goal.z)
  if(radius<1.08)reach=Math.max(reach,1.48-radius)
  const step=.39,start={x:v.x,z:v.z,i:0,j:0,d:dist(v,goal),n:0}
  let best=start
  const q=[start],seen=new Set([0])
  while(q.length&&seen.size<4800){
   const p=q.pop()
   if(p.d<best.d)best=p
   if(p.d<=reach)break
   for(const [i,j] of directions){
    const a=p.i+i,b=p.j+j,key=a*512+b
    if(seen.has(key))continue
    seen.add(key)
    const next={x:v.x+a*step,z:v.z+b*step,i:a,j:b,prev:p,n:p.n+(i&&j?Math.SQRT2:1)}
    if(blocked(next.x,next.z))continue
    next.d=dist(next,goal);next.rank=next.d+next.n*step*.86
    // Insert after equal priorities to preserve 0.17's tie breaking on pop().
    let lo=0,hi=q.length
    while(lo<hi){
     const mid=(lo+hi)>>1
     if(q[mid].rank<next.rank)hi=mid
     else lo=mid+1
    }
    q.splice(lo,0,next)
   }
  }
  const path=[]
  if(metrics)metrics.visited=seen.size
  while(best.prev){path.push(best);best=best.prev}
  return path
 }
 return {nearest,blocked,route,invalidate}
}
