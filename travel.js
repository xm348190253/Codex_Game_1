import {approach,campfire,walkSpeed} from './world'
import {walkDistance} from './navigation'
import {rescueETA} from './rescue'

// Forecast only the return leg that hasn't been planned yet. A walking
// character can change position every frame, so refresh an estimate at most
// four times per simulated second. Topology changes invalidate both caches.
export function travelPlanner(route){
 let back=null,rescue=null
 function stale(cache,pos,time){
  if(!cache)return true
  const d2=(cache.x-pos.x)**2+(cache.z-pos.z)**2
  return d2>9||d2>0&&time-cache.time>=.25
 }
 function rescueSeconds(p,pos,time){
  if(stale(rescue,pos,time)||rescue.carrying!==p.carrying||rescue.boot!==p.boot){
   rescue={x:pos.x,z:pos.z,time,carrying:p.carrying,boot:p.boot,value:rescueETA(p,pos,route)}
  }
  return rescue.value
 }
 function homeBudget(p,pos,destination,mine,mining,time){
  const returning=destination?.kind==='camp'
  const routeToMine=mine&&destination?.kind==='mine'?destination.path:null
  const turn=routeToMine?.[0]??pos
  let metres
  if(returning)metres=walkDistance(pos,destination.path)
  else{
   if(stale(back,turn,time)||back.mine!==mine){
    const way=route(turn,campfire,approach.camp)
    back={x:turn.x,z:turn.z,time,mine,value:walkDistance(turn,way)}
   }
   metres=back.value+(routeToMine?walkDistance(pos,routeToMine):0)
  }
  const seconds=metres/walkSpeed(p)+(mine?2-mining:0)
  return {seconds:Math.ceil(seconds),spare:Math.floor(p.siege.wait-seconds)}
 }
 return {homeBudget,rescueSeconds,invalidate(){back=rescue=null}}
}
