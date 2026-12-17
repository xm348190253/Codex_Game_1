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
function advance(seconds){for(let f=0;f<seconds*30&&!page;f++)stepGame(1/30)}
function verify(v,why){if(!v)throw new Error(why+JSON.stringify({state,pos,page}))}
mission();advance(5)
verify(state.wood===6,'First tree')
mission();advance(4)
verify(state.stage===1&&state.gold===16,'First delivery')
advance(32)
verify(state.paid===9,'Worker stock limit')
show('defense')
const pausedAt=siege.wait
stepGame(20)
verify(siege.wait===pausedAt,'menu pause')
show('')
advance(18)
verify(!siege.active&&siege.wait<1.1,'grace period')
advance(2)
verify(siege.active&&incoming(siege).length===1,'first attack')
advance(26)
verify(siege.failed&&siege.fire===0&&page==='lost','unprotected loss')
show('')
verify(page==='lost','cannot bypass loss')
retry(siege);show('')
verify(state.stage===1&&state.paid===9&&siege.wait===45,'preserve village')
verify(!fortify(siege,0,state),'no free tower')
function gather(n){
 for(let i=0;i<4&&state.wood<n;i++){go(nearest(pos),'tree');advance(6)}
 return state.wood
}
let pack=gather(6)
verify(fortify(siege,0,state)&&state.wood===pack-6,'pay 6 wood')
pack=gather(4)
verify(fortify(siege,2,state)&&state.wood===pack-4,'pay 4 wood')
startWave(siege);advance(9)
verify(siege.gate[0]<65&&siege.fire===100,'north gate intercept')
verify(drum(siege,combatEvent)&&!drum(siege,combatEvent),'drum cooldown')
advance(16)
verify(siege.wave===2&&siege.kills===2&&siege.fire===100,'tower holds')
gather(3)
verify(fortify(siege,3,state)&&siege.gate[0]===65,'repair')
startWave(siege);advance(1)
intercept();advance(5)
verify(siege.enemies[0].hp===0,'player melee')
advance(20)
verify(siege.wave===3&&!siege.active,'south wave')
console.log('Combat, pause, retry, structures, player and rewards OK')
const pair=newSiege();pair.wave=3;pair.towers=[2,2];pair.wall=2;pair.gate.fill(130)
startWave(pair)
verify(pair.enemies.some(b=>b.side>0)&&pair.enemies.some(b=>b.side<0)&&pair.enemies[3].boss,'dual front and boss')
for(let i=0;i<157;i++)tick(pair,1/30,()=>{})
const restored=JSON.parse(JSON.stringify(pair))
for(let i=0;i<900;i++){
 tick(pair,1/30,()=>{});tick(restored,1/30,()=>{})
}
verify(pair.wave===4&&JSON.stringify(pair)===JSON.stringify(restored),'save and restore')
siege.towers=[3,3];siege.wall=3;siege.gate.fill(195)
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
