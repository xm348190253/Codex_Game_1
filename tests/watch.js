function workerPriority(){
 begin();give(6)
 verify(state.paid===0&&!state.reserve&&!state.reserveFirst,'old camp starts in construction mode')
 $('plans').onclick()
 verify($('content').innerHTML.includes('先备维修')&&$('content').innerHTML.includes('先建营地'),'foreman controls available')
 cmd('planStock')
 verify(page==='plans'&&state.reserveFirst&&!state.reserve&&!state.paid,'order only changes priority')
 cmd('back')
 advance(22,()=>stocked(state))
 verify(stocked(state)&&!state.paid&&!state.wood&&state.gold===10,'stock delivered first, no player payment')
 dispatch('pagehide')
}
function workerDay(){
 verify(state.reserveFirst&&state.reserve===3&&!state.paid,'worker order survives reload')
 advance(40,()=>state.paid===9)
 verify(state.paid===9&&state.total===12&&!state.wood&&state.gold===10,'workers return to the build after stocking')
 siege.fire=75
 verify(buyDefense(state,3)&&!state.reserve,'spend the reserve')
 enterHouse(houses[0]);startWave(siege)
 dispatch('pagehide')
}
function workerNight(){
 verify(state.reserveFirst&&!state.reserve&&siege.active,'resume before night')
 advance(5)
 verify(state.paid===9&&!state.reserve&&state.total===12,'no resupply while under attack')
}
function crewQuota(){
 begin();give(6);give(12)
 state.paid=workerLimit()-1;state.reserve=3
 const start=state.total,gold=state.gold
 advance(25)
 verify(state.paid===workerLimit()&&state.reserve===3,'last three wood reserved for the player')
 verify(state.total===start+1&&workers.every(w=>!w.wood&&!w.tree),'two workers collect exactly one remaining log')
 verify(state.gold===gold&&!state.wood,'no extra income from workers')
 $('plans').onclick()
 verify($('content').innerHTML.includes('在途 0 木')&&$('content').innerHTML.includes('等待交付'),'show idle crew and cargo')
}
function crewSwitch(){
 begin();give(6)
 advance(10,()=>workers[0].wood===3)
 verify(workers[0].wood===3,'on the way to construction')
 $('plans').onclick()
 verify($('content').innerHTML.includes('在途 3 木'),'cargo shown while paused')
 cmd('planStock');cmd('back')
 advance(9,()=>stocked(state))
 verify(state.total===3&&state.reserve===3&&!state.paid,'reroute the same cargo without duplication')
 $('plans').onclick();cmd('planSite');cmd('back')
 siege.fire=35;buyDefense(state,3)
 advance(18,()=>state.paid>=3)
 verify(!state.reserveFirst&&!state.reserve&&state.paid===3,'restore the original build priority')
}
function towerOrders(){
 begin();state.firstChoice=true
 Object.assign(siege,{wave:6,wall:2,gate:[130,130],towers:[2,1,0,0]})
 $('defend').onclick();cmd('post0')
 verify(page==='tower'&&$('content').innerHTML.includes('北门优先')&&$('content').innerHTML.includes('南门优先'),'per-tower guard controls')
 cmd('focusS')
 verify(siege.orders.join()==='1,0,0,0'&&$('content').innerHTML.includes('aria-pressed="true"'),'order applies to west tower only')
 cmd('defense')
 verify($('content').innerHTML.includes('南门优先'),'order visible in summary')
 cmd('post1');cmd('focusN');cmd('back')
 verify(!state.wood&&!state.gold&&!state.stone&&siege.orders.join()==='1,-1,0,0','independent free orders')
 startWave(siege)
 for(const [i,b] of siege.enemies.entries())Object.assign(b,{distance:i?12:10,delay:i<2?0:8})
 advance(.05)
 verify(siege.shots.map(s=>s.target).join()==='1,0','separate towers cover separate gates')
 checkpoint.shots=JSON.stringify(siege.shots)
 dispatch('pagehide')
}
function towerOrderReload(){
 verify(siege.orders.join()==='1,-1,0,0'&&JSON.stringify(siege.shots)===checkpoint.shots,'reload per-tower targeting and active shots')
 const cool=siege.cool[0]
 $('defend').onclick();cmd('post0');cmd('focusAuto');cmd('back')
 verify(siege.orders.join()==='0,-1,0,0'&&siege.cool[0]===cool,'auto restores default without refreshing attack')
 advance(.4)
 verify(siege.stats.byTower.join()==='15,9,0,0','damages land once on resume')
}
function gateIncursion(){
 begin()
 Object.assign(siege,{wave:3,wall:1,gate:[0,65]})
 startWave(siege)
 const b=siege.enemies[0]
 b.distance=gateZ+.2
 advance(.05)
 verify(!$('north').innerHTML.includes('已闯入'),'outside the broken gate')
 advance(.15)
 verify($('north').innerHTML.includes('已闯入'),'warn on actual breach before repair')
 state.wood=3;key('KeyR');advance(.05)
 verify($('north').innerHTML.includes('已闯入')&&b.insideGate,'repair cannot hide the intruder')
 key('Space');advance(.05)
 verify(!$('north').innerHTML.includes('已闯入'),'pushing the enemy outside clears the warning')
}
function incomingGuard(){
 begin();siege.wave=5;startWave(siege)
 for(const e of siege.enemies)if(e.side===1)e.hp=0
 advance(.1)
 verify($('south').innerHTML.includes('待召唤')&&!$('south').innerHTML.includes('安全'),'future summons are not a safe flank')
 advance(4)
 verify($('south').innerHTML.includes('1 只'),'replace future warning with live unit')
}
function archerPriorities(){
 begin();state.bow=true;state.held=4
 Object.assign(siege,{wave:6,wall:2,gate:[130,130]});startWave(siege)
 const other=siege.enemies[1],ram=siege.enemies[3]
 Object.assign(other,{delay:0,distance:8.5})
 Object.assign(ram,{delay:0,distance:11,target:'rush',rush:.3})
 pos.set(0,0,3)
 advance(.05)
 verify(siege.shots[0]?.target===ram.id,'automatic fire gives priority to a charging ram')
 intercept(other);advance(.65)
 verify(siege.shots.some(a=>a.target===other.id),'an explicit lock overrides auto prioritization')
}
function battleLedger(){
 begin();siege.towers[0]=1
 startWave(siege)
 const [a,b]=siege.enemies
 Object.assign(a,{hp:23,distance:10})
 Object.assign(b,{hp:18,delay:0,distance:12})
 advance(.42)
 key('Space');advance(.1)
 verify(siege.stats.byTower[0]===9&&siege.stats.byDrum===29&&b.hp===3,'actual drum and tower damage')
 pos.set(b.x,0,bearZ(b)+1.1)
 advance(.5)
 const html=$('content').innerHTML
 verify(page==='result'&&siege.stats.byHero===3&&html.includes('有效伤害')&&html.includes('西哨')&&html.includes('41'),'actual damage breakdown and total')
 checkpoint.damage=html;checkpoint.reward=state.gold
 dispatch('pagehide')
}
function ledgerReload(){
 verify(page==='result'&&state.gold===checkpoint.reward&&$('content').innerHTML===checkpoint.damage,'reloading the report changes neither ledger nor reward')
 cmd('back');startWave(siege)
 verify(!siege.stats.byHero&&!siege.stats.byDrum&&siege.stats.byTower.every(v=>v===0),'each night has an independent ledger')
}
