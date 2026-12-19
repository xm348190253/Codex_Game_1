// Interruptions must not issue commands, consume materials or advance a raid.
function passengerDetour(){
 begin();Object.assign(siege,{wave:2,wait:42,prepDuration:42})
 pos.set(-20.4,0,sledPoint.z)
 // A legacy position 2.4 cm inside a trunk must still let the player leave.
 $('stone').onclick();cmd('mine0')
 verify(blocked(pos.x,pos.z)&&destination.path.some(n=>dist(n,sledPoint)<1.02),'route exits an old overlap and crosses the sled')
 advance(11,()=>!!state.stone)
 verify(state.stone===6&&!state.carrying&&!state.saved,'other journeys do not collect the traveller')
 pos.set(-20,0,sledPoint.z)
 $('stone').onclick();cmd('mine2')
 verify(!blocked(pos.x,pos.z)&&destination.path.some(n=>dist(n,sledPoint)<1.02),'walkable start also crosses the rescue zone')
 advance(14,()=>state.stone===18)
 verify(state.stone===18&&!state.carrying&&!state.saved,'complete the second mining order')
 pos.set(sledPoint.x-1.25,0,sledPoint.z)
 key('KeyD');advance(.22);key('KeyD',false)
 verify(state.carrying&&!state.saved,'manually walking to the traveller still works')
}
function woodRoute(){
 $('mission').onclick();advance(.2)
 verify(destination?.kind==='tree'&&aimTree===trees[0],'started gathering')
 dispatch('pagehide')
}
function woodWork(){
 verify(destination?.v===trees[0]&&aimTree===trees[0],'restore the selected tree')
 advance(2,()=>state.wood>=2)
 verify(state.wood===2&&trees[0].hp===4&&swingTree===trees[0],'partial harvest')
 checkpoint.swing=swing
 dispatch('pagehide')
}
function woodFinish(){
 verify(swing===checkpoint.swing&&aimTree===trees[0]&&swingTree===aimTree,'axe stroke restored on its original tree')
 advance(4)
 verify(state.wood===6&&state.gold===6&&page==='choice'&&!aimTree,'exactly six wood with no duplicated strike')
}
function returnToBed(){
 begin();state.hp=25
 pos.set(18,0,4);key('KeyH');advance(.4)
 verify(destination?.kind==='shelter'&&!inside,'seeking shelter')
 dispatch('pagehide')
}
function wakeAtHome(){
 verify(destination?.v===houses[0].door&&state.hp===25,'restores the chosen house')
 advance(9)
 verify(inside===houses[0]&&state.hp===100,'reaches the house and heals')
}
function fullBagClaim(){
 begin();state.firstChoice=true;state.wood=9
 go(trees[0],'tree');advance(2)
 verify(state.wood===10&&trees[0].hp===5&&!aimTree&&!swingTree,'release a partial tree to the workers when full')
}
function cancelSurvey(){
 begin();startSurvey(2);advance(.3)
 key('KeyD');advance(.2);key('KeyD',false)
 verify(!surveyArmed&&siege.survey===2&&!destination,'manual movement cancels the route but leaves the task available')
 pos.set(pads[2].x,0,pads[2].z);advance(.2)
 verify(!page&&!siege.towers[2],'walking by cannot reopen the panel')
 $('defend').onclick();cmd('survey2');advance(.2)
 verify(page==='tower'&&post===2,'explicit order opens it again')
}
function discardOrders(){
 begin()
 state.firstChoice=true
 state.wood=6
 const p=site()
 pos.set(p.x,0,p.z)
 startWave(siege)
 siege.fire=1
 Object.assign(siege.enemies[0],{target:'fire',distance:1.84,windup:1.245})
 $('plans').onclick();cmd('go')
 verify(deliveryIntent==='site','a delivery was ordered just before defeat')
 advance(.3)
 verify(page==='lost'&&state.wood===6,'the raid ended before delivery')
 cmd('retry');advance(1)
 verify(state.wood===6&&state.paid===0&&!state.stage&&!deliveryIntent,'retry cannot spend the previous attempt’s wood')
 $('plans').onclick();cmd('go');advance(1)
 verify(!state.wood&&state.stage===1,'new delivery is still possible')
}
function deviceLoss(){
 begin();startWave(siege);advance(.3)
 key('KeyD')
 const before=JSON.stringify(siege),x=pos.x
 let handled=false
 dispatch('webglcontextlost',{preventDefault(){handled=true}})
 advance(3,()=>false)
 key('Space');key('KeyH');key('Escape')
 verify(handled&&$('renderAlert').hidden===false&&$('game').inert,'show a recoverable graphics interruption')
 verify(JSON.stringify(siege)===before&&pos.x===x&&!keys.size&&!destination,'input and time blocked while the context is lost')
 verify(JSON.stringify(JSON.parse(localStorage.getItem(storage)).siege)===before,'save on context loss')
 dispatch('webglcontextrestored')
 verify(page==='pause'&&$('renderAlert').hidden,'wait for player after graphics return')
 cmd('back');advance(.25)
 verify(!page&&siege.stats.elapsed>.5&&siege.stats.elapsed<.6&&pos.x===x,'resume without hidden time or stuck movement')
 $('defend').onclick()
 dispatch('webglcontextlost');dispatch('webglcontextrestored')
 verify(page==='defense'&&$('game').inert&&!$('overlay').inert,'restore the original menu')
}
