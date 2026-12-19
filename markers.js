// Projected markers are anchored at the middle of their bottom edge.
// Try the projected point first, then the nearest free edge or corner.
export function fitMarker(x,y,w,h,width,height,avoid,strict=false){
 const gap=7,half=w/2,minX=half+gap,maxX=width-minX,minY=h+gap,maxY=height-gap
 if(strict&&(minX>maxX||minY>maxY))return null
 x=Math.max(minX,Math.min(maxX,x))
 y=Math.max(minY,Math.min(maxY,y))
 function clear(a,b){
  return !avoid.some(r=>a+half>r.left-gap&&a-half<r.right+gap&&b>r.top-gap&&b-h<r.bottom+gap)
 }
 if(clear(x,y))return [x,y]
 let best=[x,y],distance=Infinity
 const xs=[x],ys=[y]
 for(const r of avoid){
  xs.push(r.left-half-gap,r.right+half+gap)
  ys.push(r.top-gap,r.bottom+h+gap)
 }
 for(const a of xs){
  if(a<minX||a>maxX)continue
  for(const b of ys){
   if(b<minY||b>maxY)continue
   const d=(a-x)**2+(b-y)**2
   if(d<distance&&clear(a,b)){best=[a,b];distance=d}
  }
 }
 return strict&&distance===Infinity?null:best
}
