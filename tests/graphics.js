// Logical scenarios only need the movable transforms. Nothing in this
// adapter advances time, selects a target or handles a player command.
function node(x=0,z=0){
 return {
  position:{x,y:0,z,set(x,y,z){Object.assign(this,{x,y,z})},copy(v){this.set(v.x,v.y,v.z)}},
  rotation:{y:0},visible:true,scale:{x:1,y:1,setScalar(n){this.x=this.y=n}}
 }
}
const noop=()=>{}
export function createGraphics(canvas,world,siege,trees){
 for(const t of trees)t.g=node(t.x,t.z)
 return {
  plot:{root:node(),stack:[]},actor:()=>({root:node(),turn:node(),pose:noop}),
  house:(id,x,z)=>node(x,z),weaponFlash:{hit:noop},
  resize:noop,toss:noop,burst:noop,blast:noop,track:noop,draw:noop
 }
}
