// Local visual checks. The root serves the unmodified offline build.
// Each fixed-size frame uses in-memory saves and the real WebGL renderer.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),esbuild=require('esbuild')
const {options,page}=require('../build.cjs')
const root=options.absWorkingDir
const read=file=>fs.readFileSync(path.join(root,file),'utf8')
function sample(){
 return page(esbuild.buildSync({...options,entryPoints:undefined,
  stdin:{resolveDir:root,contents:read('game.js')+'\n'+read('tests/visual.js')},
  define:{localStorage:'globalThis.memorySave','globalThis.navigator':'undefined',requestAnimationFrame:'globalThis.staticFrame'},
  banner:{js:'globalThis.memorySave={getItem:k=>session[k]??null,setItem:(k,v)=>session[k]=v,removeItem:k=>delete session[k]};const session={};globalThis.staticFrame=()=>{};'}
 }))
}
function gallery(mode){
 const sizes=mode==='compact'?[[320,568],[375,667],[667,375],[568,320]]:mode==='wide'?[[1280,720]]:[[360,740],[390,844],[740,360]]
 return '<!doctype html><meta charset=utf-8><title>雪松营地 · 画面检查</title><style>body{background:#172739;color:#fff;font:15px system-ui}main{display:flex;gap:10px;align-items:start}iframe{border:none}a{color:#ffda7c}p{margin:4px}section{flex:none}</style>'+
  '<nav><a href="/">游玩离线包</a>　<a href="/check">双门</a>　<a href="/compact">小屏</a>　<a href="/wide">桌面</a>　<a href="/mines">矿点</a>　<a href="/field">雪原</a></nav><main>'+
  sizes.map(([w,h])=>'<section><p>'+w+' × '+h+'　<span>加载中</span></p><iframe title="'+w+' × '+h+'" width="'+w+'" height="'+h+'" src="/scene?'+mode+'"></iframe></section>').join('')+
  '</main><script>addEventListener("message",e=>{if(e.origin!==location.origin)return;for(const f of document.querySelectorAll("iframe"))if(f.contentWindow===e.source)f.previousSibling.querySelector("span").textContent=e.data})</script>'
}
const server=http.createServer((req,res)=>{
 const route=req.url.split('?')[0].slice(1)
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Type','text/html; charset=utf-8')
 try{
  if(!route)return res.end(read('index.html'))
  if(route==='scene')return res.end(sample())
  if(['check','compact','wide','mines','field'].includes(route))return res.end(gallery(route))
  res.writeHead(404).end()
 }catch(error){console.error(error);res.writeHead(500).end('Preview failed')}
})
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/check'))
