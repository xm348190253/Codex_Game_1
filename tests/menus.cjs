const assert=require('node:assert/strict')
const {buildSync}=require('esbuild')
const api={exports:{}},document={activeElement:null}
const script=buildSync({entryPoints:['menus.js'],absWorkingDir:require('node:path').dirname(__dirname),bundle:true,platform:'node',write:false})
new Function('module','document',script.outputFiles[0].text)(api,document)
function control(cmd,hidden=false){
 return {dataset:{cmd},hidden,isConnected:true,focus(){document.activeElement=this},
  getClientRects(){return this.hidden?[]:[{}]},scrollIntoView(options){this.align=options.block}}
}
const opener=control('shop'),dismiss=control('close'),heading={}
let actions=[control('weapon'),control('boot'),control('back')]
const panel={...control(''),scrollTop:0,querySelectorAll:()=>[dismiss,...actions]}
const content={parentElement:panel,querySelector:()=>heading,querySelectorAll:()=>actions}
const focus=api.exports.menuFocus(content)
opener.focus()
focus.after('shop',focus.before('','shop'))
assert.equal(document.activeElement,panel)
assert.equal(heading.id,'menuTitle')
panel.scrollTop=327
actions[1].focus()
const restore=focus.before('shop','shop')
actions=actions.map(b=>control(b.dataset.cmd))
panel.scrollTop=0
focus.after('shop',restore)
assert.equal(document.activeElement,actions[1])
assert.equal(actions[1].align,'nearest')
assert.equal(panel.scrollTop,327)
let prevented=0
const tab=shiftKey=>focus.cycle({code:'Tab',shiftKey,preventDefault(){prevented++}})
tab(false)
assert.equal(prevented,0,'normal tab navigation within the panel')
actions.at(-1).focus();tab(false)
assert.equal(document.activeElement,dismiss)
tab(true)
assert.equal(document.activeElement,actions.at(-1))
dismiss.hidden=true;tab(false)
assert.equal(document.activeElement,actions[0],'lost menu has no close button')
assert.equal(prevented,3)
const disabled=focus.before('shop','shop')
actions.shift()
focus.after('shop',disabled)
assert.equal(document.activeElement,panel,'focus remains in dialog when the upgrade becomes unavailable')
assert.equal(panel.scrollTop,327)
focus.after('mines',focus.before('shop','mines'))
assert.equal(panel.scrollTop,0)
focus.after('',focus.before('mines',''))
assert.equal(document.activeElement,opener)
console.log('Menu navigation OK · scroll position, enabled controls, Tab, Shift+Tab and opener focus')
