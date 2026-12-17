// Measure from the actual file save through fs.watch, bundling and assertions.
// Run in an isolated copy, never mutate the developer's source or browser saves.
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process')
const {once}=require('node:events'),readline=require('node:readline')
const root=fs.mkdtempSync(path.join(__dirname,'.check-speed-'))
const files=[]
// The original 30 black-box input/save scenarios, without 1.0's six
// new camp checks and longer zero-to-finale campaign. Exclude compilation.
function replay(){
 const {compile,run}=require('./test.cjs'),simulate=compile()
 const groups=['rescue','combat','village','onboarding','controls','economy','saves','navigation']
 const log=console.log,times=[]
 try{
  console.log=()=>{}
  for(let i=0;i<4;i++){
   const start=performance.now()
   for(const group of groups)run(simulate,30,group)
   if(i>0)times.push(Math.round(performance.now()-start))
  }
 }finally{console.log=log}
 log('0.17 scenario set · 30 FPS · replay '+times.join(' / ')+' ms · median '+[...times].sort((a,b)=>a-b)[1]+' ms')
}
function copy(file){
 const dest=path.join(root,file)
 fs.copyFileSync(path.join(__dirname,file),dest)
 files.push(dest)
}
async function measure(focus){
 const child=spawn(process.execPath,['dev.cjs','--tests-only',...focus],{
  cwd:root,stdio:['ignore','pipe','pipe'],windowsHide:true
 })
 const closed=once(child,'close')
 const output=readline.createInterface({input:child.stdout})
 const times=[]
 const testFile=path.join(root,'progression.js')
 const original=fs.readFileSync(testFile,'utf8')
 let start=0,errors=''
 child.stderr.on('data',data=>{errors+=data})
 const timeout=setTimeout(()=>child.kill(),45000)
 try{
  for await(const line of output){
   if(!line.startsWith('Checks OK'))continue
   if(start)times.push(Math.round(performance.now()-start))
   if(times.length===5)break
   const changed=original.replace('快速连击，适合单挑','快速连击 · '+times.length)
   if(changed===original)throw Error('Benchmark edit no longer matches the weapon tip')
   start=performance.now()
   fs.writeFileSync(testFile,changed)
  }
  if(times.length!==5||errors)throw Error(errors||'Watcher stopped before five passes')
  const median=[...times].sort((a,b)=>a-b)[2]
  console.log((focus[0]||'all gameplay')+' · 30 FPS · save to feedback '+times.join(' / ')+' ms · median '+median+' ms')
 }finally{
  clearTimeout(timeout)
  child.kill()
  await closed
  fs.writeFileSync(testFile,original)
 }
}
async function main(){
 fs.mkdirSync(path.join(root,'tests'))
 try{
  replay()
  for(const file of fs.readdirSync(__dirname))if(/\.(c?js)$/.test(file)||file==='package.json')copy(file)
  for(const file of fs.readdirSync(path.join(__dirname,'tests')))if(file.endsWith('.js'))copy('tests/'+file)
  await measure([])
  await measure(['combat'])
 }finally{
  for(const file of files)fs.unlinkSync(file)
  fs.rmdirSync(path.join(root,'tests'))
  fs.rmdirSync(root)
 }
}
main().catch(error=>{console.error(error);process.exitCode=1})
