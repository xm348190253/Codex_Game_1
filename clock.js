// requestAnimationFrame supplies milliseconds. All game logic advances in 60 Hz ticks.
const step=1/60
export function fixedClock(simulate,draw){
 let last=null,carry=0
 function reset(){last=null;carry=0}
 function frame(now){
  const elapsed=last===null?0:(now-last)/1000
  last=now
  // A suspended tab or a long OS stall should not fast-forward through a raid.
  if(elapsed<0||elapsed>2)carry=0
  else carry+=elapsed
  let steps=0
  // Allow for rounding of fractional timestamps at common display refresh rates.
  while(carry+1e-9>=step){
   carry-=step
   steps++
   if(simulate(step)===false){carry=0;break}
  }
  draw(steps*step)
 }
 return {frame,reset}
}
