// Playable half-extents and landmarks in world units.
export const mapX=34,mapZ=31,gateZ=7.5,spawnZ=20.6
export const inCamp=t=>Math.abs(t.x)<=11.74&&Math.abs(t.z)<=gateZ
// Nodes in the outer snowfields yield twice as much as the two by the gates.
export const quarries=[
 [11,4,'东坡'],[-11,-4,'西坡'],[27,1,'东岭'],[-27,2,'冰河谷'],
 [7,-25,'北峰'],[-6,25,'南麓']
].map(([x,z,name],id)=>({x,z,name,id,yield:id<2?6:12}))
export const home={x:-6.2,z:-2.25}
export const plots=[[6.2,-2.1],[-7.2,11.7],[7.28,11.88],[-6.88,-13.5],[7.02,-13.56]]
export const bridgeZ=3.6
export function riverX(z){return -16.8+Math.sin(z*.38)*1.27-Math.cos(z*.23)*.71}
