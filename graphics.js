import * as T from 'three'
import {Device} from '#device'
import {group,log,rock,bake,pine,landscape,firepit,rnd} from './art'
import {lumberjack,construction,building} from './actors'
import {guardScene} from './guards'
import {createDaylight} from './daylight'
import {expeditionScene,strikeScene} from './expedition-art'
import {batchForest} from './forest'
const clamp=T.MathUtils.clamp

// Only this adapter owns GPU resources. Keep position, camera projection,
// timing and all gameplay decisions in the shared game loop.
export function createGraphics(canvas,world,siege,trees,houses,mines){
 let renderer
 try{renderer=new Device({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})}
 catch(e){document.body.innerHTML='<p style="color:#173554;text-align:center">需要支持 WebGL 2 的浏览器。请开启硬件加速后，用 Chrome 或 Edge 打开游戏。</p>';throw e}
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-10,10,6,-6,.1,100)
 scene.background=new T.Color(0xd1e6ff)
 const skyLight=new T.HemisphereLight(0xcdeaff,0xb0ccff,1.82)
 scene.add(skyLight)
 const sun=new T.DirectionalLight(0xfff1dd,2.24)
 sun.castShadow=true
 sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:.1,far:64})
 sun.shadow.normalBias=.022;sun.shadow.bias=-.00022;scene.add(sun,sun.target)
 const updateDaylight=createDaylight(scene,sun,skyLight)
 const tilt=.813,sin=Math.sin(tilt),cos=Math.cos(tilt)

 function resize(width,height,lowDetail){
  if(lowDetail&&sun.shadow.mapSize.x>1024){
   sun.shadow.mapSize.set(1024,1024)
   sun.shadow.map?.dispose();sun.shadow.map=null
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio,lowDetail?1:1.8,(lowDetail?1300:2100)/Math.max(width,height)));renderer.setSize(width,height)
 }
 landscape(scene)
 const deposits=mines.map(({x,z})=>{
  const pile=group(scene,x,0,z)
  rock(pile,0x46617e,0,.25,0,.94,.57,.82)
  for(const i of [-1,0,1]){
   rock(pile,0x8ca8c1,i*.46,.49,0,.43,i?.43:.72,.54)
   const gem=rock(pile,i?0x2aceed:0x7bfbff,i*.33,i?.8:1.14,.19,.23,.55,.23)
   gem.rotation.z=-i*.48
  }
  bake(pile)
  return pile
 })
 const campfire=group(scene),fire=firepit(campfire),plot=construction(scene),chimneys=[]
 function house(id,x,z,angle){
  const g=group(scene,x,0,z)
  g.rotation.y=angle
  building(g,id)
  if([0,1,3].includes(id))chimneys.push(new T.Vector3(-.97,3.49,-.49).applyAxisAngle(new T.Vector3(0,1,0),g.rotation.y).add(g.position))
  return g
 }
 for(const t of trees)t.g=pine(scene,t.x,t.z,t.s,t.variant)
 const drawForest=batchForest(scene,trees)
 const drawGuards=guardScene(scene,world)
 const drawExpedition=expeditionScene(scene),weaponFlash=strikeScene(scene)
 const ring=new T.Mesh(new T.RingGeometry(.36,.425,36),new T.MeshBasicMaterial({color:0xff9d20,side:T.DoubleSide}))
 ring.rotation.x=-Math.PI/2;scene.add(ring)

 const particles=[],tracks=[],tosses=[]
 const parcel=group(null)
 log(parcel,0,0,0,.84,.145);bake(parcel)
 function toss(v,target,time){
  const m=parcel.clone();scene.add(m)
  tosses.push({m,x:v.x,z:v.z,target,start:time})
 }
 function puff(x,y,z,c,vx,vy,vz,size,life,gravity=0){
  const m=rock(scene,c,x,y,z,size);m.castShadow=false
  particles.push({m,vx,vy,vz,life,max:life,size,gravity})
 }
 function burst(x,z,count,wood=false){
  for(let i=0;i<count;i++){
   const a=rnd()*6.283,f=1+rnd()*2.6
   puff(x,.7,z,wood?(rnd()>.5?0xffb960:0xae6332):(rnd()>.5?0xffffff:0xffc532),Math.cos(a)*f,2+rnd()*4,Math.sin(a)*f,.04+rnd()*.1,.6+rnd()*.5,9)
  }
 }
 const flakes=new Float32Array(310*3)
 for(let j=0;j<flakes.length;j+=3){flakes[j]=rnd()*38-19;flakes[j+1]=rnd()*9;flakes[j+2]=rnd()*38-19}
 const snowGeo=new T.BufferGeometry();snowGeo.setAttribute('position',new T.BufferAttribute(flakes,3))
 const snowfall=new T.Points(snowGeo,new T.PointsMaterial({color:0xffffff,size:3,transparent:true,opacity:.82,depthWrite:false}));snowfall.frustumCulled=false;scene.add(snowfall)
 function effects(dt,time,pos,cx,cz){
  deposits.forEach((g,i)=>g.scale.y=mines[i].wait?.16:1)
  fire(time)
  campfire.visible=!siege.failed
  for(let i=tosses.length-1;i>=0;i--){
   const {m,x,z,target,start}=tosses[i],u=Math.min(1,(time-start)*3.6)
   m.position.set(x+(target.x-x)*u,1.12+Math.sin(u*Math.PI)*.79-u*.91,z+(target.z-z)*u)
   m.rotation.y=u*Math.PI
   if(u===1){scene.remove(m);tosses.splice(i,1)}
  }
  for(let i=0;i<flakes.length;i+=3){
   flakes[i]+=.33*dt;flakes[i+1]-=dt*(.62+i%7*.12)
   if(flakes[i+1]<0){flakes[i+1]=9;flakes[i]=cx+rnd()*38-19}
   if(flakes[i]>cx+19)flakes[i]-=38
   if(flakes[i]<cx-19)flakes[i]+=38
   if(flakes[i+2]>cz+19)flakes[i+2]-=38
   if(flakes[i+2]<cz-19)flakes[i+2]+=38
  }
  snowGeo.attributes.position.needsUpdate=true
  if(rnd()<dt*11)puff(rnd()*.8-.4,1.26,rnd()*.66-.33,0xffbd24,.19,1.59,.12,.042,.45+rnd()*.74)
  for(const v of chimneys)if(rnd()<dt*3.8)puff(v.x,v.y,v.z,0xf2f8ff,.5+rnd()*.29,1,.09,.18+rnd()*.12,1.7)
  for(let i=particles.length-1;i>=0;i--){
   const a=particles[i],v=a.m.position
   a.life-=dt;a.vy-=dt*a.gravity;v.x+=dt*a.vx;v.y+=dt*a.vy;v.z+=dt*a.vz
   a.m.scale.setScalar(a.size*Math.min(1,2*a.life/a.max))
   if(a.life<0||v.y<0){scene.remove(a.m);particles.splice(i,1)}
  }
  for(const f of tracks)f.scale.setScalar(Math.min(1,Math.max(0,f.userData.until-time)))
  while(tracks.length&&tracks[0].userData.until<time)scene.remove(tracks.shift())
  for(const {g,birth,scale,x,z} of houses){
   const t=clamp((time-birth)*1.7,0,1)
   const shrink=Math.abs(pos.x-x)<1.96&&pos.z<z-.5&&pos.z>z-4.9
   g.scale.y+=((shrink?.28:1)*scale*(1-Math.pow(1-t,3)*Math.cos(7*t))-g.scale.y)*Math.min(1,dt*13)
  }
  for(const t of trees){
   if(t.fall){
    const a=(time-t.fall)*2.6
    t.g.rotation.z=-Math.min(1,a*a)*1.52
    t.g.scale.setScalar(t.s*Math.min(1,Math.max(0,2-1.6*a)))
    if(a>=1.25){t.fall=0;t.g.visible=false;t.g.rotation.z=0}
   }else if(!t.respawn){
    if(t.shake>time||t.g.rotation.z)t.g.rotation.z=t.shake>time?.094*Math.sin((t.shake-time)*36):0
    const shrink=Math.abs(pos.x-t.x)<1.05*t.s&&pos.z<t.z-.24&&pos.z>t.z-t.s*3.1
    const s=t.s*(shrink?.38:1)
    if(Math.abs(t.g.scale.x-s)>.002)t.g.scale.setScalar(T.MathUtils.lerp(t.g.scale.x,s,Math.min(1,dt*9)))
   }
  }
 }

 function track(pos,angle,side,time){
  const f=group(scene,pos.x,.053,pos.z);f.rotation.y=angle;f.userData.until=time+4.5
  rock(f,0x94b5cf,side*.14,0,0,.075,.014,.137).castShadow=false;tracks.push(f)
 }
 function draw(dt,time,cx,cz,right,top,phase,pos,place,prey,open,carrying,destination){
  effects(dt,time,pos,cx,cz)
  if(cam.top!==top||cam.right!==right){
   cam.top=top;cam.bottom=-top;cam.right=right;cam.left=-right;cam.updateProjectionMatrix()
  }
  drawForest(cx,cz,right,top/sin)
  sun.target.position.set(cx,0,cz);sun.position.set(cx-14,22,cz+10.5)
  cam.position.set(cx,sin*34,cz+cos*34);cam.lookAt(cx,0,cz)
  updateDaylight(phase.id,phase.progress,time,cam)
  drawGuards(siege,time,place,prey)
  drawExpedition(open,carrying,pos,time,houses[5])
  weaponFlash.draw(time)
  ring.visible=!!destination
  if(destination){
   ring.position.set(destination.v.x,.124,destination.v.z)
   ring.scale.setScalar((destination.kind==='tree'?2.57:1)+.11*Math.sin(time*8))
  }
  renderer.render(scene,cam)
 }
 return {resize,plot,house,actor:npc=>lumberjack(scene,npc),weaponFlash,toss,burst,track,draw}
}
