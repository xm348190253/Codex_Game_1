// This diagnostic runs only in the in-memory WebGL preview. Use the browser's
// actual context loss extension and observe the normal game event handlers.
if(fixture==='device'){
 const result=document.createElement('output')
 result.style.cssText='position:fixed;z-index:8;bottom:16px;left:5%;width:90%;text-align:center;background:#183249;border-radius:14px;padding:12px;color:white'
 document.body.append(result)
 const gl=canvas.getContext('webgl2'),extension=gl?.getExtension('WEBGL_lose_context')
 const report=s=>{result.textContent=s}
 const verifyPause=(v,msg)=>{if(!v)throw Error(msg)}
 const eventOnce=name=>new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>reject(Error(name+' 超时')),12000)
  canvas.addEventListener(name,()=>{clearTimeout(timeout);resolve()},{once:true})
 })
 async function checkRecovery(){
  if(!extension)return report('浏览器不支持 WEBGL_lose_context')
  for(const before of ['','defense']){
   show(before)
   const snapshot=JSON.stringify(siege)
   report('正在验证'+(before?'防御菜单':'战斗画面')+'中断后的恢复')
   const lost=eventOnce('webglcontextlost')
   extension.loseContext()
   await lost
   frame(19000)
   verifyPause(graphicsInterrupted&&gl.isContextLost()&&!$('renderAlert').hidden&&$('game').inert&&$('overlay').inert,'中断未锁定输入')
   verifyPause(JSON.stringify(JSON.parse(localStorage.getItem(storage)).siege)===snapshot,'未保存当前战斗')
   const restored=eventOnce('webglcontextrestored')
   // Browser permits restoration only after the lost event has returned.
   setTimeout(()=>extension.restoreContext(),60)
   await restored
   frame(59000)
   verifyPause(!graphicsInterrupted&&!gl.isContextLost()&&$('renderAlert').hidden&&!$('overlay').inert,'未恢复 WebGL')
   verifyPause(page===(before||'pause')&&$('game').inert&&JSON.stringify(siege)===snapshot,'战斗或菜单状态意外改变')
   verifyPause(gl.getError()===gl.NO_ERROR,'画布重绘错误')
  }
  report('WebGL 恢复通过 · 战斗和防御菜单 2 / 2 · 未推进战斗，进度已保存')
 }
 checkRecovery().catch(e=>report('恢复失败 · '+e.message))
}
