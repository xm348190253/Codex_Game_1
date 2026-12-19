// Optional local integration test for checkouts containing the 1.1.1 commit.
// Read the old source directly from local Git objects. Never check out a
// different revision, touch a browser profile, or fetch anything.
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const path=require('node:path'),fs=require('node:fs'),esbuild=require('esbuild')
const root=path.dirname(__dirname),revision='f2b6409571a52fe08fcaf2b1e0a983153f746c36'
const oldSource=f=>execFileSync('git',['show',revision+':'+f],{cwd:root,encoding:'utf8',windowsHide:true,env:{...process.env,GIT_NO_LAZY_FETCH:'1'}})
const files=['tests/browser.js','game.js','campaign.scenario.js','tests/frontier.js','tests/tactics.js','tests/scenarios.js']
const read=f=>fs.readFileSync(path.join(root,f),'utf8')
const options={bundle:true,platform:'node',alias:{'#graphics':'./tests/graphics.js'},absWorkingDir:root,write:false}
const source=contents=>({contents,resolveDir:root})
const runner=build=>new Function('require','localStorage','scenario','fps','checkpoint',build.outputFiles[0].text)
const snapshots=new Map(),key='cedar-camp-v1'
Object.defineProperty(globalThis,'navigator',{value:{},configurable:true})
function memory(db,track=false){
 return {
  getItem:k=>db.get(k)??null,removeItem:k=>db.delete(k),
  setItem(k,v){
   if(track&&k===key){
    const x=JSON.parse(v)
    delete x._rev
    snapshots.set(JSON.stringify(x),v)
   }
   db.set(k,v)
  }
 }
}
async function capture(){
 const api={exports:{}}
 new Function('module','require','__dirname',oldSource('test.cjs'))(api,require,root)
 const old=runner(await esbuild.build({...options,stdin:source(files.map(oldSource).join('\n')),
  plugins:[{name:'v1.1.1',setup(build){
   build.onLoad({filter:/\.js$/},args=>({contents:oldSource(path.relative(root,args.path).replaceAll('\\','/')),loader:'js'}))
  }}]}))
 let count=0
 for(const chain of Object.values(api.exports.groups).flat()){
  // These two cases use older or deliberately broken inputs, independent
  // of the normal 1.1.1 writer. The regular suite still runs both.
  if(['legacy','brokenSave'].includes(chain[0]))continue
  const store=memory(new Map(),true),checkpoint={}
  for(const name of chain){old(require,store,name,30,checkpoint);count++}
 }
 assert.equal(count,61)
 assert.equal(snapshots.size,925)
}
async function test(){
 await capture()
 const check=`
 const old=JSON.parse(localStorage.getItem(storage))
 const assert=require('node:assert/strict')
 assert.ok(!storageIssue&&page!=='storage','load original snapshot')
 for(const k of ['wood','gold','stone','hp','stage','paid','total','saved','reserve','weapon','feasts']){
  if(Object.hasOwn(old,k))assert.equal(state[k],old[k],k)
 }
 assert.equal(state.reserveFirst,false)
 assert.deepEqual(siege.orders,[0,0,0,0])
 if(old.siege){
  for(const k of ['wave','fire','kills','shots','enemies','towers','gate','branches','types','cool']){
   const value=old.siege[k]
   // 1.1.1 could save the two-slot arrays of a pre-expansion defence.
   // Keep the original values and require exactly two empty new outposts.
   const pair=(k==='towers'||k==='cool')&&value.length===2
   assert.deepEqual(siege[k],pair?[...value,0,0]:value,k)
  }
 }
 save()
 assert.ok($('saveAlert').hidden!==false&&!storageIssue,'rewrite old snapshot')
 const updated=JSON.parse(localStorage.getItem(storage))
 assert.equal(updated.siege.orders.length,4)
 assert.equal(updated.world.v,2)
 `
 const current=runner(esbuild.buildSync({...options,stdin:source([read('tests/browser.js'),read('game.js'),check].join('\n'))}))
 const counts={active:0,failed:0,report:0,mines:0,workers:0,shots:0,boss:0,sparse:0}
 for(const raw of snapshots.values()){
  const x=JSON.parse(raw)
  if(!x.siege){
   assert.equal(x._rev,'other') // Short snapshot written by the concurrency scenario.
   counts.sparse++
  }else{
   if(x.siege.active)counts.active++
   if(x.siege.failed)counts.failed++
   if(x.result)counts.report++
   if(x.world.trip?.kind==='mine')counts.mines++
   if(x.world.workers.length)counts.workers++
   if(x.siege.shots.length)counts.shots++
   if(x.siege.enemies.some(b=>b.cat))counts.boss++
  }
  current(require,memory(new Map([[key,raw]])),'upgrade',30,{})
 }
 console.log('1.1.1 migration OK · '+snapshots.size+' unique snapshots',counts)
}
test().catch(e=>{console.error(e);process.exitCode=1})
