// Game menus replace their contents after each purchase. Re-find the button
// by command so keyboard users and touch users keep their place in a long list.
export function menuFocus(content){
 const panel=content.parentElement
 let opener
 function before(previous,next){
  if(!panel)return
  const active=document.activeElement
  if(!previous&&next)opener=active
  if(next&&previous===next)return {cmd:active?.dataset?.cmd,top:panel.scrollTop}
 }
 function after(name,previous){
  if(!panel)return
  if(!name){
   if(opener?.isConnected&&!opener.hidden)opener.focus({preventScroll:true})
   opener=null
   return
  }
  const title=content.querySelector('h2')
  if(title)title.id='menuTitle'
  const button=previous?.cmd&&Array.from(content.querySelectorAll('button:enabled')).find(b=>b.dataset.cmd===previous.cmd)
  panel.scrollTop=previous?.top??0
  const focus=button||panel
  focus.focus({preventScroll:true})
  if(button)button.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 // Inert already disables the game underneath. Wrap Tab within the panel
 // rather than letting a repeated press disappear into browser chrome.
 function cycle(event){
  if(!panel||event.code!=='Tab')return
  const list=Array.from(panel.querySelectorAll('button:enabled,summary')).filter(el=>el.getClientRects().length)
  const first=list[0],last=list.at(-1),current=document.activeElement
  if(!first)return
  if(event.shiftKey?(current===first||current===panel):current===last){
   event.preventDefault()
   const next=event.shiftKey?last:first
   next.focus()
  }
 }
 return {before,after,cycle}
}
