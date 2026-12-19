const nodes=new Map(),listeners=new Map()
function addEventListener(name,handle){
 if(!listeners.has(name))listeners.set(name,[])
 listeners.get(name).push(handle)
}
function dispatch(name,fields={}){
 for(const handle of listeners.get(name)||[])handle({preventDefault(){},...fields})
}
function stub(){
 return {style:{},firstChild:{style:{}},classList:{toggle(){}},append(){},remove(){},addEventListener,
  setPointerCapture(){},getBoundingClientRect(){return {left:20,top:640,width:120,height:120,right:140,bottom:760}},
  getContext(){return {fillRect(){},createRadialGradient(){return {addColorStop(){}}}}}}
}
const document={hidden:false,createElement:stub,getElementById(id){if(!nodes.has(id))nodes.set(id,{...stub(),id});return nodes.get(id)},addEventListener}
globalThis.document=document
globalThis.devicePixelRatio=1
const innerWidth=1440,innerHeight=800,requestAnimationFrame=()=>{},setTimeout=()=>{}
