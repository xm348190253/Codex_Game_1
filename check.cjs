// Each suite owns its browser globals. Never share localStorage between workers.
const {Worker}=require('node:worker_threads')
const {availableParallelism}=require('node:os')
const started=performance.now()
const suites=['test','timing.test','storage.test','balance.test','navigation.test','forest.test','effects.test','rendering.test','tests/menus']
function execute(name){
 return new Promise((resolve,reject)=>{
  const w=new Worker(require.resolve('./'+name+'.cjs'),{argv:name==='test'?['all']:[]})
  w.once('error',reject)
  w.once('exit',code=>code?reject(Error(name+' exited '+code)):resolve())
 })
}
async function next(){
 while(suites.length)await execute(suites.shift())
}
const limit=Math.min(4,availableParallelism())
Promise.all(Array.from({length:limit},next)).then(()=>{
 console.log('All suites passed in '+Math.round(performance.now()-started)+' ms')
}).catch(error=>{console.error(error);process.exitCode=1})
