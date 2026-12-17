import {Color,MathUtils} from 'three'

// Keep the existing noon lighting. Cooler shadows and a softer moon preserve
// enough contrast between white bears and the snow during a raid.
function palette(sky,bounce,ambient,key,power,background,warmth){
 return {sky:new Color(sky),bounce:new Color(bounce),ambient,key:new Color(key),
  power,background:new Color(background),warmth}
}
const sunrise=palette(0xeccfe9,0xb2c5ff,1.73,0xffd79f,2.15,0xffdbb9,.49)
const noon=palette(0xcdeaff,0xb0ccff,1.82,0xfff1dd,2.24,0xd1e6ff,0)
const sunset=palette(0xa795e4,0xb192d7,1.58,0xffae6c,2.56,0xf19985,.65)
const moon=palette(0x839cf7,0xe3baed,1.14,0xb8caff,1.32,0x304677,1)
const lamps=new WeakMap()

// These sprites and floor planes already exist. Only adjust their scale and
// shared opacity, including cabins built after nightfall.
export function lamplight(mesh,spread){
 let scene=mesh
 while(scene.parent)scene=scene.parent
 if(!lamps.has(scene))lamps.set(scene,[])
 const m=mesh.material
 m.userData.dayOpacity??=m.opacity
 lamps.get(scene).push({mesh,scale:mesh.scale.clone(),spread})
}

export function createDaylight(scene,sun,skyLight){
 const color=new Color()
 const {lerp,smoothstep}=MathUtils
 let lastTime,light=0
 return (phase,progress,time)=>{
  let a=noon,b=noon,mix=0
  if(phase==='dawn'){
   a=sunrise;mix=smoothstep(progress,0,1)
  }else if(phase==='dusk'){
   if(progress<.42){b=sunset;mix=smoothstep(progress,0,.42)}
   else{a=sunset;b=moon;mix=smoothstep(progress,.42,1)}
  }else if(phase==='night'){
   a=b=moon
  }
  // Starting a wave early skips dusk. Ease even those abrupt transitions
  // using game time, so menus and background tabs never advance the light.
  const fade=lastTime===undefined||time<lastTime?1:1-Math.exp(-5*Math.max(0,time-lastTime))
  lastTime=time
  scene.background.lerp(color.lerpColors(a.background,b.background,mix),fade)
  skyLight.color.lerp(color.lerpColors(a.sky,b.sky,mix),fade)
  skyLight.groundColor.lerp(color.lerpColors(a.bounce,b.bounce,mix),fade)
  sun.color.lerp(color.lerpColors(a.key,b.key,mix),fade)
  skyLight.intensity=lerp(skyLight.intensity,lerp(a.ambient,b.ambient,mix),fade)
  sun.intensity=lerp(sun.intensity,lerp(a.power,b.power,mix),fade)
  light=lerp(light,lerp(a.warmth,b.warmth,mix),fade)
  for(const {mesh,scale,spread} of lamps.get(scene)||[]){
   mesh.scale.copy(scale).multiplyScalar(1+spread*light)
   const m=mesh.material
   m.opacity=Math.min(.94,m.userData.dayOpacity*(.73+.69*light))
  }
 }
}
