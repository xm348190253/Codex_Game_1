// Local preview lives entirely in memory. Keep dev-only reload code and
// test fixtures out of the single HTML file published by build.cjs.
const fs=require('node:fs'),http=require('node:http'),esbuild=require('esbuild')
const {compile,run,groups}=require('./test.cjs')
const {options,page}=require('./build.cjs')
const args=process.argv.slice(2),preview=!args.includes('--tests-only')
const focus=args.find(arg=>!arg.startsWith('--'))
if(focus&&!Object.hasOwn(groups,focus))throw Error('Choose a test group: '+Object.keys(groups).join(', '))
const clients=new Set()
let html='',timer,running=false,pending=false,context,server
const reload='<script>new EventSource("/changes").onmessage=()=>location.reload()</script>'
async function update(){
 if(running){pending=true;return}
 running=true
 const start=performance.now()
 try{
  // Recompile from current source, even after a failed edit. Never cache test outcomes.
  run(compile(),30,focus)
  console.log('Checks OK · '+Math.round(performance.now()-start)+' ms')
  if(context){
   const result=await context.rebuild()
   html=page(result).replace('</body>',reload+'</body>')
   for(const stream of clients)stream.write('data: updated\n\n')
   console.log('Preview ready · '+Math.round(performance.now()-start)+' ms including checks')
  }
 }catch(error){console.error(error);console.error('Waiting for a fix.')}
 finally{
  running=false
  if(pending){pending=false;schedule()}
 }
}
function schedule(){
 clearTimeout(timer)
 timer=setTimeout(update,25)
}
function serve(req,res){
 res.setHeader('Cache-Control','no-store')
 if(req.url==='/changes'){
  res.writeHead(200,{'Content-Type':'text/event-stream'})
  res.write(': connected\n\n')
  clients.add(res)
  res.on('close',()=>clients.delete(res))
 }else if(req.url==='/'||req.url==='/index.html'){
  res.writeHead(html?200:503,{'Content-Type':'text/html; charset=utf-8'})
  res.end(html||'预览未就绪，请检查终端输出。')
 }else res.writeHead(404).end()
}
async function main(){
 if(preview)context=await esbuild.context({...options,minify:false,logLevel:'silent'})
 // Watch directories so that editors using atomic rename are supported.
 const watchers=['.','tests'].map(dir=>fs.watch(dir,(_,file)=>{
  if(!file||/\.(?:js|css)$/.test(file)||file==='layout.html'||file==='package.json')schedule()
 }))
 process.once('SIGINT',async()=>{
  for(const watcher of watchers)watcher.close()
  clearTimeout(timer)
  for(const stream of clients)stream.end()
  server?.close()
  await context?.dispose()
 })
 await update()
 console.log('Watching · '+(focus||'all gameplay')+' · 30 FPS')
 if(preview){
  server=http.createServer(serve)
  server.listen(Number(process.env.PORT??5173),'127.0.0.1',()=>{
   console.log('http://127.0.0.1:'+server.address().port)
  })
 }
}
main().catch(error=>{console.error(error);process.exitCode=1})
