import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mapX,mapZ,gateZ,home,plots,bridgeZ,riverX,quarries} from './world'
export {riverX}
import {lamplight} from './daylight'
const pi=Math.PI
let seed=9413
export function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
const pick=a=>a[Math.floor(rnd()*a.length)]
export function group(p,x=0,y=0,z=0){const g=new T.Group();p?.add(g);g.position.set(x,y,z);return g}
const cache=new Map(),materials=new Map()
const phong=new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide})
function mesh(p,geo,c,x,y,z,w=1,h=1,d=1){
 if(!materials.has(c))materials.set(c,new T.MeshLambertMaterial({color:c,flatShading:true}))
 const m=new T.Mesh(geo,materials.get(c));m.position.set(x,y,z);m.scale.set(w,h,d);p.add(m);m.castShadow=m.receiveShadow=true;return m
}
function cached(key,create){if(!cache.has(key))cache.set(key,create());return cache.get(key)}
export function box(p,c,x,y,z,w,h,d,b=0){
 const geo=b?cached([w,h,d,b].join(),()=>new RoundedBoxGeometry(w,h,d,1,b)):cached('cube',()=>new T.BoxGeometry())
 return mesh(p,geo,c,x,y,z,...(b?[]:[w,h,d]))
}
export function rock(p,c,x,y,z,w,h=w,d=w,fine=0){
 const o=mesh(p,cached('r'+fine,()=>new T.DodecahedronGeometry(1,fine)),c,x,y,z,w,h,d);o.rotation.y=rnd()*6;return o
}
export function cyl(p,c,x,y,z,r,h,t=1,n=10){
 return mesh(p,cached('c'+t+','+n,()=>new T.CylinderGeometry(t,1,1,n)),c,x,y,z,r,h,r)
}
// Bake small colored parts into a single draw call per moving piece.
export function bake(g,cast=true){
 const verts=[],colors=[],v=new T.Vector3(),mat=new T.Matrix4()
 g.updateWorldMatrix(true,true)
 const inv=g.matrixWorld.clone().invert()
 g.traverse(o=>{
  if(!o.isMesh)return
  const geo=o.geometry, pos=geo.attributes.position, idx=geo.index, c=o.material.color
  mat.multiplyMatrices(inv,o.matrixWorld)
  for(let i=0;i<(idx?idx.count:pos.count);i++){
   v.fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(mat)
   verts.push(v.x,v.y,v.z);colors.push(c.r,c.g,c.b)
  }
 })
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.computeVertexNormals()
 const m=new T.Mesh(geo,phong);m.castShadow=cast;m.receiveShadow=true;g.clear();g.add(m);return m
}
export function soft(p,x,z,r,d=r,color=0x436293,alpha=.36,y=.019){
 if(!cache.has('fade')){
  const cv=document.createElement('canvas');cv.width=cv.height=96
  const ctx=cv.getContext('2d'),gr=ctx.createRadialGradient(48,48,1,48,48,48)
  gr.addColorStop(0,'white');gr.addColorStop(.44,'#ffffff90');gr.addColorStop(1,'#ffffff00');ctx.fillStyle=gr;ctx.fillRect(0,0,96,96)
  cache.set('fade',new T.CanvasTexture(cv))
 }
 const m=new T.Mesh(cached('plane',()=>new T.PlaneGeometry(2,2)),cached('fade'+color+','+alpha,()=>new T.MeshBasicMaterial({map:cache.get('fade'),color,transparent:true,opacity:alpha,depthWrite:false})))
 m.rotation.x=-pi/2;m.position.set(x,y,z);m.scale.set(r,d,1);p.add(m);return m
}
function glow(p,x,y,z,size,color,opacity){
 const material=cached('glow'+color+','+opacity,()=>new T.SpriteMaterial({
  map:cache.get('fade'),color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false
 }))
 const light=new T.Sprite(material);light.scale.setScalar(size);light.position.set(x,y,z);p.add(light)
 return light
}
const snow=0xf4fbff,wood=0x9e5030,dark=0x632f21,bark=0x723a29,cut=0xffbd66,stone=[0x7189a6,0x697e98,0x8296a9,0x889fb4]
export function log(p,x,y,z,len,rad,axis='x'){
 const g=group(p,x,y,z);g.rotation[axis==='x'?'z':'x']=pi/2
 cyl(g,bark,0,0,0,rad,len)
 for(const a of [-1,1]){
  cyl(g,cut,0,a*len/2,0,rad*.83,.016)
  cyl(g,0xc57739,0,a*(len/2+.01),0,rad*.43,.018)
 }
 return g
}
function pineLayer(p,y,r,h,color,snowCap){
 const rings=[],N=16,phase=rnd()
 for(const [ri,yi] of [[.01,.05],[.84,0],[1,.10],[.88,.23],[.46,.65],[.12,.96],[.005,1]]){
  const line=[]
  for(let j=0;j<N;j++){
   const a=j*2*pi/N+phase,tip=(j%2),w=r*ri*(tip?1:.83)
   line.push([Math.cos(a)*w,y+h*(yi+(tip?-.052:.045)*ri+(rnd()-.5)*ri*.09),Math.sin(a)*w])
  }
  rings.push(line)
 }
 const pts=[]
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<N;j++){
  const a=rings[i],b=rings[i+1],k=(j+1)%N
  pts.push(...a[j],...b[j],...a[k],...a[k],...b[j],...b[k])
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 mesh(p,geo,color,0,0,0)
 if(snowCap)pineLayer(p,y+h*.17,r*.98,h*.92,pick([snow,0xe7f6fc,0xfafcff]),false)
}
const pines=[]
export function pine(p,x,z,size,variant){
 if(!pines[variant]){
  const g=group(null)
  cyl(g,bark,0,.56,0,.19,1.15,.72,8)
  const palette=[[0x07524e,0x0b6960,0x158075],[0x113f4b,0x125461,0x17686a],[0x13564a,0x19765c,0x229375]][variant%3]
  for(let j=0;j<3;j++)pineLayer(g,.61+j*.68,1.06-j*.19,1.55-j*.06,palette[j],true)
  pines[variant]=bake(g)
 }
 const g=pines[variant].clone()
 p.add(g);g.position.set(x,0,z)
 g.rotation.y=rnd()*6;g.scale.setScalar(size)
 return g
}
export function boulder(p,x,z,s){
 const c=pick(stone);rock(p,c,x,.24*s,z,s,.72*s,s*.79)
 rock(p,snow,x,.64*s,z,.91*s,.43*s,s*.75)
}
export function fence(p,x,z,n,angle=0){
 const g=group(p,x,0,z);g.rotation.y=angle
 for(let i=0;i<=n;i++){
  const a=i*1.04
  box(g,bark,a,.43,0,.16,.88,.16)
  box(g,snow,a,.89,0,.22,.12,.22,.035)
  if(i<n){
   for(const y of [.27,.63])box(g,wood,a+.52,y,-.05,1.05,.14,.1)
   box(g,snow,a+.52,.728,-.05,.97,.075,.14)
  }
 }
}
function river(scene){
 const streams=Array.from({length:10},()=>group(scene)),bridge=group(scene),bx=riverX(bridgeZ)
 for(let i=-40;i<40;i+=.5){
  const stream=streams[Math.floor((i+40)/8)],x=riverX(i)
  box(stream,pick([0x69c9e4,0x64c5e2,0x77cfea]),x,.008,i,2.18,.016,.501)
  if(rnd()>.3)box(stream,0xb7efff,x+rnd()*1.5-.75,.018,i,.12+rnd()*.45,.01,.035)
  for(const s of [-1,1]){
   const clear=Math.abs(i-bridgeZ)<1.4
   rock(stream,0x9ad5e9,x+s*1.16,.055,i,.34,.14,.48)
   rock(stream,snow,x+s*1.33,.1,i,.47,clear?.09:.22,.53)
   if(!clear&&rnd()<.24)boulder(stream,x+s*1.6,i,.27+rnd()*.5)
  }
 }
 for(let j=-6;j<=6;j++)box(bridge,j%3===0?0xb67240:0xa56037,bx+j*.245,.19,bridgeZ,.23,.17,1.9)
 for(const s of [-1,1])fence(bridge,bx-1.56,bridgeZ+s*.92,3)
 for(const stream of streams)bake(stream,false)
 bake(bridge)
}
// Only the top of a snow patch is visible above the ground.
function drift(g,c,x,z,w,h,d){
 const shape=cached('drift',()=>new T.ConeGeometry(1,1,8,1,true))
 mesh(g,shape,c,x,h*.43,z,w,h,d).rotation.y=rnd()*6
}
function snowfield(scene){
 box(scene,0xdbeef9,0,-.17,0,128,.34,128).castShadow=false
 // Separate batches let the camera cull distant rocks on the larger map.
 const patches=new Map()
 function patch(x,z){
  const id=Math.round(x/15)+Math.round(z/15)*10
  if(!patches.has(id))patches.set(id,group(scene))
  return patches.get(id)
 }
 for(let j=0;j<1800;j++){
  const x=(rnd()*2-1)*(mapX+1),z=(rnd()*2-1)*(mapZ+1)
  if(Math.abs(x-riverX(z))<1.75||quarries.some(q=>Math.hypot(x-q.x,z-q.z)<1.5))continue
  const g=patch(x,z),wild=Math.abs(x)>12.4||Math.abs(z)>16.2
  if(wild&&Math.abs(x)>2&&Math.abs(z-bridgeZ)>1.2&&rnd()<.25)boulder(g,x,z,.27+rnd()*.64)
  else if((wild||Math.abs(x)>9)&&Math.abs(x)>2&&rnd()<.25){
   for(let i=-1;i<=1;i++)box(g,pick([0xb07b49,0xe1ab5b,0x996735]),x+i*.085,.11,z,.043,.23+rnd()*.18,.04).rotation.z=-i*.37
   rock(g,snow,x,.035,z,.22,.09,.23)
  }else{
   const s=.05+rnd()*.23
   drift(g,pick([0xf1faff,0xeaf8ff,0xc6e0f1]),x,z,s*1.35,.016+s*.08,s)
  }
 }
 // Keep the rock banks outside all four playable corners.
 for(const side of [-1,1])for(const edge of [0,1]){
  const along=edge?mapX:mapZ,across=edge?mapZ:mapX
  for(let i=-along-3;i<=along+3;i+=1.25){
   for(const row of [0,1]){
    const u=i+rnd(),v=side*(across+2.05+row*3.55+rnd()*.85)
    const x=edge?u:v,z=edge?v:u
    if(Math.abs(x-riverX(z))<2.15)continue
    boulder(patch(x,z),x,z,row?2.15+rnd()*1.95:1.04+rnd()*.96)
   }
  }
 }
 for(const g of patches.values())bake(g)
}
function trail(g,points,w=1){
 for(let k=1;k<points.length;k++){
  const [x0,z0]=points[k-1],[x1,z1]=points[k],n=Math.ceil(Math.hypot(x1-x0,z1-z0)*3.4)
  for(let j=0;j<n;j++){
   const x=x0+(x1-x0)*j/n,z=z0+(z1-z0)*j/n
   drift(g,pick([0xc6ddef,0xc9e1f0,0xd0e5f2]),x,z,w*(.48+rnd()*.29),.016+rnd()*.012,w*(.48+rnd()*.31))
   if(j%2)drift(g,0xb7d3e7,x+rnd()-.5,z+rnd()-.5,.13,.049,.081)
  }
 }
}
function gateLamp(scene,trim,x,z){
 const post=group(trim,x,0,z)
 box(post,bark,0,.62,0,.23,1.24,.23)
 for(const y of [.21,1.07,1.57])box(post,0x3b4856,0,y,0,.43,.092,.43)
 box(post,0xffb321,0,1.32,0,.31,.44,.31)
 for(const a of [-1,1])for(const b of [-1,1])box(post,dark,a*.16,1.32,b*.16,.045,.44,.045)
 cyl(post,snow,0,1.69,0,.38,.19,.26,4).rotation.y=pi/4
 lamplight(soft(scene,x,z,.91,.86,0xffad34,.45,.06),.97)
 lamplight(glow(scene,x,1.32,z+.21,1.09,0xff9827,.68),.56)
}
function supplies(trim,x,z,angle,sled){
 const g=group(trim,x,0,z)
 g.rotation.y=angle
 for(const s of [-1,1]){
  box(g,sled?0xd53726:bark,0,.118,s*.38,1.84,.18,.11)
  if(sled)box(g,0xd53726,1.03,.238,s*.38,.41,.175,.11).rotation.z=.72
  box(g,wood,s*.66,.24,0,.138,.12,1.08)
 }
 for(let j=-2;j<=2;j++)log(g,.02,.384,j*.218,1.66,.113)
 for(let j=-1;j<=1;j++)log(g,-.04,.584,j*.22,1.53,.12)
 for(const s of [-1,1])box(g,0xde922e,s*.51,.72,0,.079,.061,.65)
 rock(g,snow,.02,.69,.045,.62,.09,.29)
}
export function landscape(scene){
 snowfield(scene);river(scene)
 const paths=group(scene),trim=group(scene)
 trail(paths,[[riverX(bridgeZ)+1.55,bridgeZ],[-10,2.68],[-5.6,1.22],[-.4,.58]])
 trail(paths,[[home.x+.45,home.z+1.72],[-5.1,.91],[-3.8,1.11]])
 trail(paths,[[.4,.6],[4,1.02],[plots[0][0]-.37,plots[0][1]+1.7]])
 trail(paths,[[0,-14],[-.16,-8],[.12,-4],[0,0],[0,7.4],[.25,14]],1.22)
 for(const s of [-1,1]){
  const [nx,nz]=plots[s<0?3:4],[sx,sz]=plots[s<0?1:2]
  trail(paths,[[0,-9.38],[s*3.8,-10.4],[nx,nz+1.5]],.81)
  trail(paths,[[0,10],[s*3.52,12.8],[sx,sz+1.7]],.86)
  for(const a of [-1,1]){
   const angle=s<0?pi:0
   gateLamp(scene,trim,s*2.4,a*gateZ)
   fence(trim,s*2.4,a*gateZ,3,angle-s*a*.055)
   fence(trim,s*7.59,a*gateZ,4,angle+s*a*.07)
   fence(trim,s*11.74,a*(gateZ-.35),3,a*pi/2)
   boulder(trim,s*11.15,a*(gateZ-.67),.65+rnd()*.25)
   boulder(trim,s*10.49,a*(gateZ-.55),.39+rnd()*.17)
  }
 }
 supplies(trim,-4.44,-gateZ+.69,-.17,false)
 supplies(trim,9.3,2.27,.47,true)
 for(const [x,z] of [[-9.74,1.11],[-9.18,1.35],[4.9,-6.88],[4.18,-7.04],[-3.95,7.03],[8.19,6.96]])boulder(trim,x,z,.38+rnd()*.32)
 bake(paths,false);bake(trim)
}
export function cabin(p,type=0){
 const g=group(p),wall=type===1?0xb26939:0xb86332
 box(g,dark,0,.13,0,3.36,.26,2.67)
 for(let j=0;j<6;j++){
  const y=.34+j*.247
  box(g,j%2?wood:wall,0,y,0,3.06,.244,2.37)
  for(const a of [-1,1]){
   box(g,bark,a*1.43,y,0,.25,.245,2.55)
   cyl(g,0xec9c50,a*1.43,y,1.29,.115,.035,1,8).rotation.x=pi/2
  }
 }
 for(let j=0;j<7;j++)box(g,wood,0,1.84+j*.16,0,3.06-j*.42,.17,2.37)
 for(const a of [-1,1]){
  const slope=group(g,a*.934,2.21,0);slope.rotation.z=-a*.593
  box(slope,dark,0,0,0,2.39,.22,3.16)
  box(slope,0x995033,0,0,1.59,2.41,.19,.11)
  box(slope,snow,0,.19,0,2.49,.28,3.34,.13)
  for(let j=0;j<9;j++)rock(slope,snow,a*1.14,.13,-1.43+.36*j,.15,.12+rnd()*.1,.24)
  for(let j=0;j<6;j++)rock(slope,snow,-1+j*.4,.18,1.59,.28,.12+rnd()*.11,.13)
  const w=group(g,a*.955,1,1.23)
  box(w,dark,0,0,0,.67,.79,.14)
  box(w,0xffd25b,0,.03,.085,.53,.58,.07)
  box(w,bark,0,.02,.14,.055,.65,.04);box(w,bark,0,.02,.14,.57,.052,.04)
  box(w,snow,0,-.36,.09,.79,.105,.26,.04)
 }
 box(g,dark,0,.94,1.28,.99,1.49,.18)
 for(let i=-2;i<=2;i++)box(g,0xd47b36,i*.145,.9,1.39,.134,1.29,.09)
 for(const y of [.48,1.29])box(g,bark,0,y,1.46,.79,.1,.06)
 rock(g,0xffbe40,.23,.88,1.5,.064)
 for(let i=0;i<2;i++)box(g,wood,0,.16-.085*i,1.6+.26*i,1.21+.25*i,.19,.33)
 cyl(g,bark,0,2.08,1.22,.32,.14,1,12).rotation.x=pi/2
 cyl(g,0xffcb45,0,2.08,1.31,.235,.06,1,12).rotation.x=pi/2
 box(g,dark,0,2.08,1.36,.055,.5,.04);box(g,dark,0,2.08,1.36,.5,.055,.04)
 for(let j=0;j<6;j++)box(g,j%2?0x8d4a37:0xa0553a,-.97,2.22+j*.19,-.49,.47,.19,.48)
 box(g,dark,-.97,3.32,-.49,.58,.19,.59)
 box(g,snow,-.97,3.43,-.49,.61,.1,.6,.04)
 box(g,0x383341,-.97,3.49,-.49,.36,.02,.35)
 for(let i=0;i<3;i++)log(g,-1.43+i*.31,.17,1.69,.72,.159,'z')
 for(let i=0;i<2;i++)log(g,-1.27+i*.31,.44,1.69,.72,.161,'z')
 if(type===1){
  for(let j=0;j<3;j++)log(g,1.7,.18+j*.32,1.48-j*.09,1.35,.18)
  cyl(g,0x94acb7,1,1.61,1.68,.42,.1,1,20).rotation.x=pi/2
  for(let j=0;j<12;j++)box(g,0xb4cbd1,1+Math.sin(j*pi/6)*.41,1.61+Math.cos(j*pi/6)*.41,1.68,.14,.14,.08).rotation.z=.32-j*pi/6
  rock(g,dark,1,1.61,1.75,.12)
 }
 bake(g);soft(p,0,.25,2.94,2.25)
 for(const a of [-1,1]){
  lamplight(soft(p,a,1.54,.84,.7,0xffad34,.48,.06),1.12)
  lamplight(glow(p,a*.955,1.09,1.49,1.48,0xff9827,.61),.38)
 }
 lamplight(glow(p,0,2.14,1.42,1.06,0xffab44,.58),.34)
}
export function firepit(p){
 const g=group(p)
 cyl(g,0x673e31,0,.074,0,1.04,.14,1,16)
 for(let j=0;j<13;j++){
  const a=j*2*pi/13
  rock(g,pick(stone),Math.sin(a)*.97,.16,Math.cos(a)*.97,.29,.22+rnd()*.065,.26)
 }
 for(let j=0;j<3;j++){
  const layer=group(g,0,.24+j*.15,0);layer.rotation.y=j*1.5+.3
  for(const a of [-1,1])log(layer,0,0,a*.33,1.44,.144)
 }
 bake(g);lamplight(soft(p,0,0,2.7,2.7,0xff9f39,.84,.05),.53)
 const halo=glow(p,0,1.18,.46,3.15,0xff750c,.5)
 glow(p,0,1.02,.64,1.52,0xffb31b,.66)
 const geo=new T.SphereGeometry(1,7,6),v=geo.attributes.position
 for(let k=0;k<v.count;k++){
  const y=v.getY(k),s=.82-.68*y
  v.setXYZ(k,v.getX(k)*s+.33*y*y,y,v.getZ(k)*s)
 }
 const flames=new T.InstancedMesh(geo,new T.MeshBasicMaterial(),15)
 flames.instanceMatrix.setUsage(T.DynamicDrawUsage)
 flames.boundingSphere=new T.Sphere(new T.Vector3(0,1.2,0),1.9)
 p.add(flames)
 const parts=Array.from({length:15},(_,i)=>{
  const a=i*2.39,r=i%3*.195,m=new T.Object3D()
  m.position.set(i<12?Math.sin(a)*r:(i-13)*.243,0,i<12?Math.cos(a)*r:.44)
  flames.setColorAt(i,new T.Color(i<12?[0xff5b09,0xff9811,0xffd321][i%3]:0xfff7a3))
  return m
 })
 const light=new T.PointLight(0xff7b13,6,4);light.position.y=1.3;p.add(light)
 return t=>{
  parts.forEach((m,i)=>{
   const h=(i>=12?.38:.86-(i%3)*.2)+.131*Math.sin(t*8+i*2)
   m.scale.set(i>=12?.16:.294,h,.26);m.position.y=.59+h*.79;m.rotation.z=Math.sin(t*5+i)*.27
   m.updateMatrix();flames.setMatrixAt(i,m.matrix)
  })
  flames.instanceMatrix.needsUpdate=true
  halo.material.opacity=.46+Math.sin(t*6)*.065
  light.intensity=6+Math.sin(t*7)
 }
}
