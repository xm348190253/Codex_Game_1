function idleRendering(){
 let frames=0
 const original=graphics.draw
 graphics.draw=(...args)=>{frames++;original(...args)}
 for(let i=1;i<=144;i++)frame(1000*i/144)
 verify(frames===60&&Math.abs(time-1)<1e-8,'avoid repeated identical redraws without slowing the simulation')
 dispatch('resize');frame(1000)
 verify(frames===61,'an invalidated drawing buffer needs an immediate redraw')
 show('pause');dispatch('resize')
 verify(frames===62,'redraw the paused scene on resize')
}
function mapTrip(){
 key('KeyM')
 verify(page==='atlas'&&!state.started,'open the map without starting the clock')
 const html=$('content').innerHTML
 verify(html.includes('雪原地图')&&html.includes('雪原俯视图')&&html.includes('你的位置'),'accessible map title and legend')
 verify(mines.every(q=>html.includes('data-cmd="mine'+q.id+'"')&&html.includes(q.name)),'all six mine controls')
 verify(pads.every((pad,i)=>html.includes('data-cmd="survey'+i+'"')&&html.includes(pad.name)),'all four tower plots')
 key('KeyM')
 verify(!page&&!state.started,'toggle off without taking action')
 mines.forEach(q=>q.wait=3)
 key('KeyM')
 verify($('content').innerHTML.includes('矿脉正在恢复')&&!$('content').innerHTML.includes('点击矿点可直接出发'),'no false departure prompt while every deposit is resting')
 key('KeyM');mines.forEach(q=>q.wait=0)
 $('atlasBtn').onclick();cmd('mine2');advance(1)
 verify(destination?.v===mines[2]&&state.started,'mine directly from map')
 const before=siege.wait,x=pos.x
 key('KeyM');advance(6,()=>false)
 verify(page==='atlas'&&$('content').innerHTML.includes('trailRoute')&&siege.wait===before&&pos.x===x,'map shows current route and pauses motion')
 cmd('back');advance(10,()=>state.stone===12)
 verify(state.stone===12&&pos.x>24,'recover route after closing')
 $('atlasBtn').onclick()
 verify(/data-cmd="mine2"[^>]*disabled/.test($('content').innerHTML),'spent deposit is visibly disabled')
 cmd('mapHome');advance(.4)
 verify(!page&&destination?.kind==='camp','map home command')
 dispatch('pagehide')
}
function mapBack(){
 verify(destination?.kind==='camp'&&state.stone===12,'map return saved')
 advance(9)
 verify(!destination&&dist(pos,campfire)<=approach.camp&&state.stone===12,'finish return without spending resources')
}
function mapGuard(){
 begin();state.wood=6;state.firstChoice=true
 $('atlasBtn').onclick();cmd('survey1');advance(4)
 verify(page==='tower'&&post===1&&state.wood===6,'survey from map still requires an explicit choice')
 cmd('build1')
 $('atlasBtn').onclick();cmd('post1')
 verify(page==='tower'&&post===1,'select an existing tower from the map')
 cmd('focusN');cmd('back')
 siege.wave=5;startWave(siege);advance(.3)
 key('KeyM')
 const html=$('content').innerHTML
 verify(html.includes('北门优先')&&html.includes('圣诞小猫')&&html.includes('mapHostile'),'map shows actual attacks and orders')
 const before=siege.stats.elapsed
 advance(6,()=>false)
 verify(siege.stats.elapsed===before,'map does not consume battle time')
 cmd('mapNorth')
 verify(!page&&prey?.side===-1,'intercept map order')
}
function mapRescue(){
 begin();siege.wave=2;siege.wait=42
 const estimate=rescueETA(state,pos,route)
 key('KeyM');cmd('mapRescue');advance(9,()=>state.carrying)
 verify(state.carrying,'the map sends the player to the bridge')
 const left=rescueETA(state,pos,route),pickup=time
 key('KeyM')
 const html=$('content').innerHTML
 verify(html.includes('护送回营')&&/data-cmd="mine0"[^>]*disabled/.test(html)&&/data-cmd="survey0"[^>]*disabled/.test(html),'no incompatible orders on the return journey')
 verify(html.includes('先护送旅人回营')&&!html.includes('点击矿点可直接出发')&&!html.includes(' 开采 '),'map directions agree with disabled orders during escort')
 cmd('mapHome');advance(9,()=>state.saved===1)
 verify(!state.carrying&&state.saved===1&&state.kit,'map sends sled home via bridge')
 verify(Math.abs(time-estimate)<1.35&&Math.abs(time-pickup-left)<1.35,'bridge ETA matches both stages of an actual rescue')
 // Losing and replaying this night must not reopen the same rescue.
 startWave(siege);combatEvent('start')
 siege.fire=1
 Object.assign(siege.enemies[0],{target:'fire',distance:1.84,windup:1.245})
 advance(.3)
 verify(page==='lost'&&!$('content').innerHTML.includes('西桥外有人求救'),'no false rescue hint after the trip is complete')
 verify($('alertText').innerHTML.includes('已失守')&&$('mission').innerHTML.includes('篝火熄灭'),'failed camp no longer advertises preparation')
 dispatch('pagehide')
}
function rescueRetry(){
 verify(page==='lost'&&state.saved===1&&state.kit&&state.rescueWave===2,'failed night and rescue are restored together')
 verify(!$('content').innerHTML.includes('西桥外有人求救'),'the saved report still agrees with the trip')
 cmd('retry')
 verify(siege.wave===2&&siege.wait===45&&!rescueOpen(state),'same wave, no second rescue')
 key('KeyM')
 verify(!$('content').innerHTML.includes('mapRescue'),'the second-day map correctly hides the spent reward')
 key('KeyM')
 siege.fire=50
 $('defend').onclick();cmd('fort5')
 verify(!state.kit&&siege.fire===90,'one free repair')
 $('rescue').onclick()
 verify(!destination&&!state.kit&&state.saved===1&&!collect(state),'the consumed reward cannot be duplicated')
 const unused={...state,rescueWave:0,siege:{...siege,failed:true}}
 verify(reportPanel(unused,()=>'<button></button>').includes('西桥外有人求救'),'a fresh day-two rescue is still advertised')
}
function routeEstimates(){
 const here={x:12,z:1},q=mines[2]
 let count=0
 const plan=travelPlanner((...args)=>{count++;return route(...args)})
 const path=route(here,q,approach.mine),dest={path,kind:'mine'}
 const expected=plan.homeBudget(state,here,dest,q,0,0)
 verify(count===1&&expected.seconds>7,'estimate includes mining and return')
 for(let i=1;i<=60;i++){
  walk(here,path,.08)
  plan.homeBudget(state,here,dest,q,0,i/60)
 }
 verify(count===1,'the return endpoint is constant while travelling to the same mine')
 const active={x:q.x-.5,z:q.z}
 const full=plan.homeBudget(state,active,null,q,0,1.2)
 const partial=plan.homeBudget(state,active,null,q,1,1.2)
 verify(partial.seconds+1===full.seconds&&partial.spare===full.spare+1,'already mined time is credited once')
 plan.invalidate();count=0
 for(let i=0;i<60;i++){here.x+=.06;plan.homeBudget(state,here,null,null,0,i/60)}
 verify(count===4,'small movements cause at most four route searches per second')
 const before=count
 plan.invalidate();plan.homeBudget(state,here,null,null,0,1)
 verify(count===before+1,'changed geometry invalidates the estimate')
 const slow=plan.rescueSeconds(state,here,1),a=count
 plan.rescueSeconds(state,here,2)
 verify(count===a,'no recalculation for a stationary traveller')
 state.boot=3
 verify(plan.rescueSeconds(state,here,2)<slow&&count>a,'boots change the ETA immediately')
}
function timeToTurn(){
 begin();siege.wait=9
 $('stone').onclick();cmd('mine2');advance(1)
 verify(!$('homebound').hidden&&$('homebound').innerHTML.includes('采完晚'),'warn before reaching the deposit')
 key('KeyF');advance(3)
 verify(!destination&&!mine&&!state.stone,'turn around before the work starts')
 siege.wait=35;goMine(mines[0]);advance(1.7)
 verify($('homebound').innerHTML.includes('采完余'),'spare time is visible as you walk')
 advance(4,()=>!!state.stone)
 verify($('homebound').innerHTML.includes('米')&&$('homebound').innerHTML.includes('秒')&&!$('homebound').innerHTML.includes('采完'),'after mining show the remaining return time')
}
function reselectMine(){
 $('stone').onclick();cmd('mine0');advance(5,()=>mining>=1)
 const before=mining
 $('stone').onclick();cmd('mine0')
 verify(!page&&mining===before&&mining>=1,'selecting the same mine does not restart the timer')
 advance(1.15)
 verify(state.stone===6&&!mine,'single uninterrupted yield')
}
function mapAtRest(){
 begin();enterHouse(houses[0]);state.hp=10
 key('KeyM');advance(3,()=>false)
 verify(state.hp===10&&!!inside&&page==='atlas','no free healing on the map')
 cmd('mapHome');advance(4)
 verify(!inside&&dist(pos,campfire)<=approach.camp,'map route uses the door when leaving a house')
}
