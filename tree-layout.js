import {mapX,mapZ,plots,quarries} from './world'

// Tree IDs are part of the save format. Keep appearance and placement draws
// interleaved, independent of all the other random draws used by the artwork.
export function treeLayout(riverX){
 const trees=[]
 let seed=13579
 function random(){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0
  return seed/4294967296
 }
 function add(x,z,s){
  trees.push({id:trees.length,x,z,s,variant:Math.floor(random()*6),hp:6,respawn:0,fall:0,shake:0})
 }
 for(const a of [
  [2.96,4.57,.97],[-3.26,4.93,1.08],[-5.71,3.56,.83],[-7.52,4.9,1.25],[6.44,3.25,1.09],[7.92,4.62,.81],
  [-9.62,-2.87,1.15],[-10.39,-.98,.78],[9.88,-1.94,1.23],[9.44,.28,.86],
  [-3.04,-3.11,.94],[3.22,-3.61,1.02],[-7.97,-5.57,.92],[7.47,-5.69,1.18],
  [-2.78,-10.83,1.18],[3.16,-12.98,.91],[-3.62,10.14,.94],[3.91,9.66,1.09]
 ])add(...a)
 // Generate the 217 legacy pines first. Older saves refer to these by index.
 for(let i=0;i<3650;i++){
  const outer=i>=1250
  const x=(random()*2-1)*((outer?mapX:23.6)-.32),z=(random()*2-1)*((outer?mapZ:21.5)-.32)
  if(outer&&(Math.abs(x)<=23.6&&Math.abs(z)<=21.5||quarries.some(q=>Math.hypot(x-q.x,z-q.z)<2.1)))continue
  if(Math.abs(riverX(z)-x)<1.95||Math.abs(x)<2.2||(Math.abs(x)<12.35&&Math.abs(z)<8.65))continue
  if(plots.some(([px,pz])=>Math.abs(px-x)<2.78&&Math.abs(pz-z)<2.95))continue
  if(trees.some(t=>(t.x-x)**2+(t.z-z)**2<1.67**2))continue
  add(x,z,.69+random()*.72)
 }
 return trees
}
