import * as T from 'three'
import {group,box,cyl,rock,bake,soft,log,cabin} from './art'
const pi=Math.PI, snow=0xfffbef,bark=0x6a3624,oak=0xb56b39
// All tools share the same grip, with the shaft along local +Y.
const tools=[]
function handTool(id){
 if(tools[id])return tools[id].clone()
 const g=group(null),gold=0xffb42b,iron=0x314866,ice=0xb8f7ff
 const band=(y,r,h,c=gold)=>cyl(g,c,0,y,0,r,h,1,8)
 const blade=(color,depth,points)=>{
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false})
  const part=new T.Mesh(geo,new T.MeshLambertMaterial({color}))
  part.position.z=-depth/2;g.add(part)
 }
 if(id===0){
  band(.214,.052,1,0x834226)
  box(g,0x41536a,.02,.58,0,.23,.235,.18,.03)
  box(g,0x839bad,-.159,.59,0,.27,.278,.166,.025)
  box(g,0xe0f6ff,-.3,.59,0,.075,.352,.177,.02)
 }else if(id===1){
  band(0,.073,.48,bark);band(-.22,.101,.11)
  blade(0xc6782c,.12,[[-.145,.24],[-.145,1.08],[0,1.34],[.145,1.08],[.145,.24]])
  blade(0xffcf72,.13,[[-.145,.24],[-.145,1.08],[0,1.34],[0,.24]])
  box(g,0x8f4720,0,.23,0,.69,.14,.17,.04)
  box(g,gold,0,.27,0,.65,.07,.18,.02)
  box(g,0x28bbbe,0,.25,0,.142,.142,.21).rotation.z=pi/4
 }else if(id===2){
  band(.44,.064,2.12,0x9f4e22);band(-.56,.079,.15,iron)
  for(const y of [-.19,.18,1.23,1.44])band(y,.083,.065)
  blade(0xe53924,.081,[[0,1.42],[-.5,1.32],[-.37,1.26],[-.51,1.13],[0,1.24]])
  band(1.33,.09,.16,0xd43319)
  blade(0x517898,.135,[[0,1.4],[-.2,1.58],[0,2.04],[.2,1.58]])
  blade(ice,.145,[[0,1.4],[-.2,1.58],[0,2.04]])
 }else if(id===4){
  for(const s of [-1,1]){
   box(g,oak,0,s*.35,-.11,.12,.84,.13,.05).rotation.x=-s*.33
   box(g,gold,0,s*.78,-.33,.135,.31,.12,.053).rotation.x=-s*.77
  }
  box(g,ice,0,0,-.44,.025,1.76,.021)
  box(g,oak,0,0,.06,.055,.052,1.29)
  cyl(g,ice,0,0,.77,.1,.28,0,6).rotation.x=pi/2
  band(0,.09,.31,iron)
 }else if(id===5){
  band(.23,.074,1.81,0x205779);band(1.03,.196,.3)
  for(const a of [-1,1]){
   cyl(g,0x30dfff,0,1.46+a*.21,0,.264,.43,0,5).rotation.x=a<0?pi:0
   box(g,ice,a*.235,1.22,0,.085,.59,.119).rotation.z=-a*.44
  }
  band(-.62,.117,.16);band(.88,.105,.15,ice)
 }else if(id===6){
  band(.26,.061,1.32,oak)
  blade(iron,.14,[[-.62,.64],[-.4,.87],[.42,.87],[.62,.64],[.28,.74],[-.28,.74]])
  band(.82,.11,.22)
 }else{
  band(.45,.083,1.52,iron)
  for(const y of [-.24,.22,.37,.79,1.22])band(y,.108,.079)
  for(const s of [-1,1]){
   const wing=(color,d,points)=>blade(color,d,points.map(([x,y])=>[s*x,y]))
   wing(0x1b78a6,.17,[[0,.85],[.26,.82],[.51,.59],[.6,.83],[.6,1.23],[.49,1.43],[.27,1.17],[0,1.15]])
   wing(ice,.18,[[.51,.59],[.65,.84],[.65,1.22],[.49,1.43],[.48,1.16],[.5,.91]])
  }
  box(g,iron,0,1,0,.285,.37,.22,.032)
  box(g,0x58ecff,0,1,0,.204,.204,.24).rotation.z=pi/4
  box(g,snow,0,1,0,.084,.084,.25).rotation.z=pi/4
 }
 tools[id]=bake(g)
 return tools[id].clone()
}
export function lumberjack(scene,npc=false){
 const root=group(scene),turn=group(root),g=group(turn),body=group(g),legs=[],arms=[],load=[]
 const coat=npc?0x178bb5:0xe63220,hood=npc?0x27b9cc:0xff4527,boots=0x462b2b,trim=0xffba20
 soft(root,0,0,.68,.52,0x283b63,.54,.065)
 box(body,coat,0,.65,0,.68,.74,.52,.19)
 box(body,boots,0,.49,0,.69,.13,.51,.06)
 box(body,trim,0,.49,.26,.16,.12,.03)
 box(body,0x773727,0,.74,-.297,.65,.63,.32,.11)
 box(body,0xb4682e,0,.8,-.42,.56,.4,.13,.05)
 for(const a of [-1,1]){
  box(body,0x914126,.23*a,.8,.19,.095,.36,.099,.03)
  const leg=group(g,a*.18,.41,0),arm=group(g,a*.39,.87,.007)
  box(leg,0x243451,0,-.17,0,.251,.35,.27,.07)
  box(leg,boots,0,-.3,.041,.298,.23,.385,.064)
  box(leg,0x995034,0,-.213,.023,.3,.076,.32,.024)
  box(arm,coat,0,-.15,0,.265,.4,.34,.105)
  box(arm,boots,0,-.38,.06,.244,.255,.268,.083)
  box(arm,0xffca49,0,-.271,.035,.25,.09,.276,.025)
  leg.rotation.x=0;legs.push(leg);arms.push(arm);bake(leg)
 }
 arms.forEach(a=>bake(a))
 const hand=group(arms[0],-.02,-.38,.08),angle=new T.Euler(0,0,0,'YXZ'),armInverse=new T.Quaternion()
 const gear=Array.from({length:npc?1:7},(_,id)=>handTool(id))
 let held=0
 hand.add(gear[held])
 box(body,trim,0,.962,.02,.812,.2,.679,.08)
 box(body,trim,.21,.773,.297,.17,.35,.102,.03).rotation.z=.19
 // Red hood, wool edging and pompom
 box(body,hood,0,1.381,-.036,1.035,.933,.931,.321)
 box(body,snow,0,1.337,.246,.99,.766,.61,.244)
 box(body,0xffbb82,0,1.32,.38,.798,.583,.48,.208)
 for(const a of [-1,1]){
  box(body,0x271e25,a*.165,1.352,.619,.072,.114,.046,.024)
  box(body,0xef805a,a*.249,1.26,.601,.106,.055,.039,.019)
 }
 box(body,0x6b3021,0,1.58,.563,.69,.114,.14,.052)
 box(body,coat,0,1.699,.229,1.035,.202,.775,.092)
 rock(body,snow,0,1.932,-.08,.157,.147,.156)
 bake(body)
 for(let j=0;j<8;j++){
  const m=group(g);log(m,0,.545+j*.14,-.55-(j%2)*.09,1.13,.125);bake(m);load.push(m)
 }
 if(npc)turn.scale.setScalar(.8)
 return {root,turn,pose(t,moving,swing,count,weapon=0){
  if(held!==weapon){hand.remove(gear[held]);held=weapon;hand.add(gear[held])}
  const walk=moving?Math.sin(t*14):0,chop=Math.sin(pi*swing),arc=Math.sin(2*pi*swing)
  const thrust=weapon===2,slash=weapon===1
  const reach=thrust?chop**3:chop
  g.position.y=Math.abs(walk)*.083+.017*Math.sin(t*3.6)+.02
  g.rotation.z=walk*.049;g.rotation.x=reach*.13
  g.rotation.y=reach*(thrust?.37:.18)-(slash?.31:.14)*arc
  legs[0].rotation.x=.61*walk;legs[1].rotation.x=-.61*walk
  arms[0].rotation.x=-.49-.31*walk*(1-reach)-1.19*reach-(thrust?0:.31*arc)
  arms[0].rotation.z=-.29+(thrust?.31*reach:-.32*arc)
  arms[1].rotation.x=-.21+.44*walk-.52*chop;arms[1].rotation.z=.155
  // Keep the blade aimed in body space as the shoulder moves the hand.
  const pitch=1.04+.09*walk*(1-chop)+(thrust?.42*reach:slash?.46*chop:.19*chop-.49*arc)
  const yaw=-.93+(thrust?.77*reach:slash?.83*chop-.79*arc:1.02*chop)
  if(weapon===4){
   arms[0].rotation.x=-1.45-.23*reach;arms[1].rotation.x=-1.27+.43*reach
   arms[1].rotation.z=-.86
  }
  hand.quaternion.setFromEuler(weapon===4?angle.set(0,0,.59):weapon===5?angle.set(.34+reach*.6,-.35,.38):angle.set(pitch,yaw,0)).premultiply(armInverse.copy(arms[0].quaternion).invert())
  load.forEach((m,j)=>m.visible=j<count)
 }}
}
export function construction(scene){
 const root=group(scene),parts=group(root)
 for(const a of [-1,1]){
  for(const b of [-1,1]){
   box(parts,bark,1.59*a,.36,1.29*b,.155,.68,.155)
   box(parts,0xffbc2f,1.59*a,.59,1.29*b,.19,.175,.19)
   box(parts,snow,1.59*a,.72,1.29*b,.188,.089,.188)
  }
  for(let j=0;j<7;j++)box(parts,0xffca28,(j-3)*.453,.087,1.29*a,.314,.053,.088)
  for(let j=0;j<6;j++)box(parts,0xffca28,1.59*a,.087,(j-2.5)*.43,.086,.053,.29)
 }
 bake(parts)
 soft(root,0,0,2.52,2.17,0xffc038,.45,.06)
 const stack=[]
 for(let j=0;j<6;j++){
  const m=group(root);log(m,-.94,.16+Math.floor(j/2)*.24,.53-j%2*.29,1.4,.14);bake(m);stack.push(m)
 }
 return {root,stack}
}
export function building(p,id){
 if(id===0||id===1||id===3){cabin(p,id);return}
 const g=group(p)
 if(id===2){
  for(let i=-2;i<=2;i++)box(g,oak,i*.52,.16,0,.509,.26,2.4)
  for(const a of [-1,1]){
   const s=group(g,a*.598,1.12,0);s.rotation.z=-a*1.04
   box(s,0xdb7023,0,0,0,2.4,.12,2.37)
   box(s,snow,0,.092,-.16,2.21,.09,1.79,.04)
   box(s,0xffbc45,0,0,1.15,2.52,.19,.26)
   box(g,bark,.68*a,1.09,1.32,.094,2.94,.11).rotation.z=a*.54
  }
  box(g,bark,0,2.2,0,.135,.13,3.15)
  box(g,0xffbc2b,0,1.73,1.34,.28,.4,.28)
 }else{
  for(const a of [-1,1])for(const b of [-1,1]){
   box(g,bark,a*.86,1.35,b*.86,.24,2.7,.24)
   box(g,oak,a*.86,1.36,0,.13,2.89,.17).rotation.x=b*.67
   box(g,oak,0,1.36,b*.86,.17,2.89,.13).rotation.z=a*b*.67
   box(g,bark,a*.85,3.22,b*.85,.14,1.37,.14)
  }
  box(g,oak,0,2.45,0,2.4,.25,2.4)
  box(g,0xffba31,0,3.18,0,1.54,1.23,1.54)
  for(const a of [-1,1]){
   box(g,bark,0,3.14,a*.82,1.84,.12,.09)
   box(g,bark,a*.82,3.14,0,.09,.12,1.84)
  }
  cyl(g,bark,0,4.19,0,1.92,.92,0,4).rotation.y=pi/4
  cyl(g,snow,0,4.36,0,1.91,1,0,4).rotation.y=pi/4
  box(g,oak,0,5,0,.078,1.39,.078)
  box(g,0xf43f25,.48,5.35,0,.95,.52,.069)
  if(id===5)p.scale.setScalar(1.12)
 }
 bake(g);soft(p,0,0,2.45,1.96)
}
