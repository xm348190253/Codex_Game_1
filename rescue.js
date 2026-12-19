import {bridgeZ,riverX,walkSpeed} from './world'
import {walkDistance} from './navigation'

export const sledPoint={x:-18.67,z:4.25}
export const refuge={x:-2,z:1.6}
export const bridge={x:riverX(bridgeZ),z:bridgeZ}
export const hauling=.64
export const rescueOpen=p=>p.siege.wave>=2&&!p.siege.active&&!p.siege.failed&&p.rescueWave!==p.siege.wave
export function signal(p){
 if(p.stage===5&&!p.rescueNight&&!p.finishNight){
  p.rescueNight=Math.max(6,p.siege.wave+Number(p.siege.active||p.siege.failed))
 }
}
export function completeNight(p){
 if(!p.rescueNight||p.finishNight||p.siege.wave<=p.rescueNight)return
 p.finishNight=p.siege.wave-1
 p.saved+=3
}
export function collect(p){
 if(!rescueOpen(p)||!p.carrying)return false
 p.rescueWave=p.siege.wave;p.carrying=false;p.kit=true;p.saved++
 return true
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function rescueETA(p,pos,route){
 const speed=walkSpeed(p)
 if(route){
  const out=p.carrying?[]:pathOverBridge(pos,sledPoint,route)
  const turn=out[0]??pos
  const back=pathOverBridge(turn,refuge,route)
  return Math.ceil((walkDistance(pos,out)+walkDistance(turn,back)/hauling)/speed)
 }
 const outward=p.carrying?0:(pos.x<bridge.x?distance(pos,sledPoint):distance(pos,bridge)+distance(bridge,sledPoint))
 const from=p.carrying?pos:sledPoint
 const back=from.x<bridge.x?distance(from,bridge)+distance(bridge,refuge):distance(from,refuge)
 return Math.ceil((outward+back/hauling)/speed)
}
export function pathOverBridge(pos,goal,route){
 const path=[]
 let cursor=pos
 const via=(point,r)=>{
  const segment=route(cursor,point,r)
  if(segment.length){path.unshift(...segment);cursor=segment[0]}
 }
 const sign=goal.x>bridge.x?1:-1
 for(const dx of [-1.45,0,1.45]){
  const x=bridge.x+dx*sign
  if((x-cursor.x)*sign>0)via({x,z:bridgeZ},.3)
 }
 via(goal,.65)
 return path
}
