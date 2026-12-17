const fs=require('node:fs'),esbuild=require('esbuild')
const setup=`
const nodes=new Map()
function stub(){
 return {style:{},firstChild:{style:{}},classList:{toggle(){}},append(){},remove(){},getContext(){return {fillRect(){},createRadialGradient(){return {addColorStop(){}}}}}}
}
const document={createElement:stub,getElementById(id){if(!nodes.has(id))nodes.set(id,stub());return nodes.get(id)},addEventListener(){}}
globalThis.document=document
const localStorage={getItem(){return null},setItem(){}}
const innerWidth=1440,innerHeight=800,devicePixelRatio=1,addEventListener=()=>{},requestAnimationFrame=()=>{},setTimeout=()=>{}
`
const test=`
function advance(seconds){
 for(let f=0;f<seconds*30&&!page;f++){const dt=1/30;time+=dt;control(dt);workers.forEach(w=>work(w,dt));effects(dt);view(dt)}
}
function verify(v,why){if(!v)throw new Error(why+JSON.stringify({state,pos,page}))}
mission();advance(5)
verify(state.wood===6,'First tree')
mission();advance(4)
verify(state.stage===1&&state.gold===16,'First delivery')
advance(60)
verify(state.paid===9,'Worker stock limit')
state.axe=2
for(let i=0;i<28&&!page;i++){
 console.log(time.toFixed(1),task()[0],state.paid,state.wood)
 mission();advance(8)
}
verify(stageDone()&&page==='win','Final beacon')
show('')
for(let i=0;i<12&&!state.feasts;i++){mission();advance(7)}
verify(state.feasts===1,'Feast')
console.log('OK',state)
`
const source=fs.readFileSync('game.js','utf8').replace(/new T.WebGLRenderer\(.*?\)\}/,'{shadowMap:{},setSize(){},setPixelRatio(){},render(){}}}')
const result=esbuild.buildSync({stdin:{contents:setup+source+test,resolveDir:__dirname},platform:'node',bundle:true,write:false})
new Function('require',result.outputFiles[0].text)(require)
