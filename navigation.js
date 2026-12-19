import {mapX,mapZ,walkSpeed,campfire,approach} from './world'

const cell=(x,z)=>Math.floor(x)*128+Math.floor(z)
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const directions=[[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]
const trunkRadius2=.26,fireRadius2=1.08**2

// Project the centre onto the finite segment. A legal endpoint on each side
// of a trunk does not guarantee the walk between them is legal.
function cutsCircle(x,z,dx,dz,d2,r2){
 const u=d2?Math.max(0,Math.min(1,-(x*dx+z*dz)/d2)):0
 return (x+u*dx)**2+(z+u*dz)**2<r2
}
function cutsHouse(x,z,dx,dz,h){
 const w=h.id>=4?1.15:1.62
 x-=h.x;z-=h.z
 if(Math.min(x,x+dx)>=w||Math.max(x,x+dx)<=-w||
    Math.min(z,z+dz)>=1.31||Math.max(z,z+dz)<=-1.31)return false
 if(!dx||!dz)return true
 const enterX=(-Math.sign(dx)*w-x)/dx,exitX=(Math.sign(dx)*w-x)/dx
 const enterZ=(-Math.sign(dz)*1.31-z)/dz,exitZ=(Math.sign(dz)*1.31-z)/dz
 return Math.max(enterX,enterZ)<Math.min(exitX,exitZ)
}

// The path is consumed from the end. Start the return leg at the actual
// stopping point by the deposit, not at its (possibly blocked) centre.
export function walkDistance(start,path){
 let d=0
 for(let i=path.length-1;i>=0;i--){d+=dist(start,path[i]);start=path[i]}
 return d
}
export function mineTrip(p,start,q,route,elapsed=0){
 const out=route(start,q,approach.mine),at=out[0]??start
 const back=route(at,campfire,approach.camp)
 if(dist(at,q)>1.35||dist(back[0]??at,campfire)>approach.camp)return null
 const speed=walkSpeed(p),harvest=walkDistance(start,out)/speed+2-elapsed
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
 // Re-evaluate only when assigning work. The delivery leg gets half weight
 // because the plot can change while chopping. Prefer a full load when a
 // nearby alternative would cost under two extra metres per missing log.
 function harvestTarget(v,plot,need,reserved=null,claimed=null){
  let best=Infinity,chosen=null
  for(const t of trees){
   if(!t.hp||t===reserved||t===claimed)continue
   const walk=Math.max(0,dist(v,t)-1.26)
   if(walk>=best)continue
   const score=walk+.5*Math.max(0,dist(t,plot)-approach.site)+2*Math.max(0,need-t.hp)
   if(score<best){best=score;chosen=t}
  }
  return chosen??(claimed?.hp&&claimed!==reserved?claimed:null)
 }
 function blocked(x,z){
  if(Math.abs(x)>mapX||Math.abs(z)>mapZ||x*x+z*z<fireRadius2)return true
  if(houses.some(h=>Math.abs(h.x-x)<(h.id>=4?1.15:1.62)&&Math.abs(h.z-z)<1.31))return true
  return !!treeGrid.get(cell(x,z))?.some(t=>t.hp&&(x-t.x)**2+(z-t.z)**2<trunkRadius2)
 }
 function clearStep(x,z,a,b){
  if(Math.abs(a)>mapX||Math.abs(b)>mapZ)return false
  const dx=a-x,dz=b-z,d2=dx*dx+dz*dz
  if(cutsCircle(x,z,dx,dz,d2,fireRadius2))return false
  for(const h of houses)if(cutsHouse(x,z,dx,dz,h))return false
  const maxX=Math.max(x,a),maxZ=Math.max(z,b)
  for(let i=Math.floor(Math.min(x,a));i<=maxX;i++)for(let j=Math.floor(Math.min(z,b));j<=maxZ;j++){
   const bucket=treeGrid.get(cell(i,j))
   if(!bucket)continue
   for(const t of bucket)if(t.hp&&cutsCircle(x-t.x,z-t.z,dx,dz,d2,trunkRadius2))return false
  }
  return true
 }
 function route(v,goal,reach,metrics){
  // The fire pit is solid. Stop on its rim even when the centre was selected.
  const radius=Math.hypot(goal.x,goal.z)
  if(radius<1.08)reach=Math.max(reach,1.48-radius)
  const step=.39,start={x:v.x,z:v.z,i:0,j:0,d:dist(v,goal),n:0}
  // A legacy snapshot or a freshly built hut may overlap the starting
  // position. Only the first edge may step out to a free neighbouring cell.
  const embedded=blocked(v.x,v.z)
  let best=start
  const q=[start],seen=new Set([0])
  while(q.length&&seen.size<4800){
   const p=q.pop()
   if(p.d<best.d||embedded&&best===start&&p!==start)best=p
   if(p.d<=reach&&(!embedded||p!==start))break
   for(const [i,j] of directions){
    const a=p.i+i,b=p.j+j,key=a*512+b
    if(seen.has(key))continue
    const x=v.x+a*step,z=v.z+b*step
    if(p===start&&embedded?blocked(x,z):!clearStep(p.x,p.z,x,z)){
     // A clipped diagonal may still be reachable from a different direction.
     if(blocked(x,z))seen.add(key)
     continue
    }
    seen.add(key)
    const next={x,z,i:a,j:b,prev:p,n:p.n+(i&&j?Math.SQRT2:1)}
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
 return {nearest,harvestTarget,blocked,clearStep,route,invalidate}
}
