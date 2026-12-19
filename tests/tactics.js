// Reachable orders and threats at the two gates. Exercise the real HUD buttons.
function archerBlock(){
 begin()
 state.bow=true;state.held=4
 Object.assign(siege,{wave:3,wall:1,gate:[65,65],drum:8})
 startWave(siege)
 const ram=siege.enemies.find(b=>b.ram)
 Object.assign(ram,{delay:0,target:'rush',rush:.1,distance:10.8})
 pos.set(ram.x,0,-5.75)
 advance(.1)
 verify($('mission').innerHTML.includes('近身拦截'),'order is advertised')
 $('mission').onclick();advance(1)
 verify(siege.stats.stops===1&&ram.rushed&&pos.z<-gateZ,'bow user crosses intact wall to interrupt')
 verify(siege.gate[0]===65&&siege.drum>0,'no drum or gate damage')
 const before=pos.z
 advance(.2)
 verify(Math.abs(pos.z-before)<.01,'archer stops moving after contact')
}
function dualRush(){
 begin()
 Object.assign(siege,{wave:6,wall:1,gate:[65,65],drum:8})
 startWave(siege)
 const [north,south]=siege.enemies.filter(b=>b.ram)
 for(const b of [north,south])Object.assign(b,{delay:0,target:'rush',rush:.3,distance:11})
 south.rush=1.1
 advance(.1)
 verify(nextEnemy(siege)===south&&$('mission').innerHTML.includes('南侧'),'shorter charge wins')
 south.frozen=2
 advance(.1)
 verify(nextEnemy(siege)===north&&$('mission').innerHTML.includes('北侧'),'frozen charge can wait')
 $('south').onclick()
 verify(prey===south,'explicit choice overrides urgency')
}
function splitVolley(){
 begin()
 state.bow=true;state.held=4
 startWave(siege)
 const [a,b]=siege.enemies
 pos.set(0,0,-4)
 Object.assign(a,{distance:9,hp:9})
 Object.assign(b,{distance:11,delay:0})
 siege.shots.push({target:a.id,tower:0,kind:'arrow',t:.65,damage:9})
 advance(.05)
 verify(siege.shots.some(shot=>shot.weapon===4&&shot.target===b.id),'archer leaves a covered target to the tower')
 advance(.4)
 verify(!a.hp&&b.hp===b.max-19,'both projectiles contribute')
}
function departMine(){
 $('stone').onclick();cmd('mine2');advance(1)
 verify(destination?.kind==='mine'&&pos.x>2,'walking to east ridge')
 dispatch('pagehide')
}
function mineInProgress(){
 verify(destination?.v===mines[2],'restore quarry destination')
 advance(10,()=>mining>=.9)
 verify(mining>=.9&&!state.stone,'mining in progress')
 checkpoint.elapsed=mining
 dispatch('pagehide')
}
function resumeMining(){
 verify(mine===mines[2]&&mining===checkpoint.elapsed,'mining timer restored')
 advance(1.25)
 verify(state.stone===12&&!mine&&mines[2].wait>34,'finish once using remaining time')
 dispatch('pagehide')
}
function checkYield(){
 advance(2)
 verify(state.stone===12&&!mine&&!destination&&mines[2].wait>32,'no duplicate harvest after second reload')
}
function shareForest(){
 begin();give(6);give(12)
 const [a,b]=workers
 a.pos.set(2,0,3);b.pos.copy(a.pos)
 advance(.05)
 verify(a.tree&&b.tree&&a.tree!==b.tree,'idle workers split the two closest trees')
 const mine=a.tree
 go(mine,'tree');advance(.05)
 verify(a.tree!==mine&&b.tree!==mine&&a.tree!==b.tree,'player has first claim')
 // Old snapshots may assign both workers to the same tree.
 a.tree=b.tree;advance(.05)
 verify(a.tree!==b.tree,'conflicting assignments repaired')
 for(const t of trees)if(t!==mine&&t!==b.tree)t.hp=0
 invalidate();advance(.05)
 verify(a.tree===b.tree&&a.tree!==mine,'share only when no other trees are available')
}
function surveyTrip(){
 begin();state.wood=6;state.firstChoice=true
 startSurvey(2);advance(.35)
 verify(destination?.kind==='survey'&&!page,'north survey underway')
 dispatch('pagehide')
}
function resumeSurvey(){
 advance(4)
 verify(page==='tower'&&post===2&&state.wood===6&&!siege.towers[2],'survey resumes without paying')
 cmd('build2')
 verify(!state.wood&&siege.types[2]===2,'manual tower purchase still required')
}
function escortTrip(){
 begin();Object.assign(siege,{wave:2,wait:42})
 $('rescue').onclick();advance(6,()=>state.carrying)
 $('rescue').onclick();advance(.6)
 verify(state.carrying&&destination?.kind==='sled','escort underway')
 dispatch('pagehide')
}
function resumeEscort(){
 advance(7)
 verify(state.saved===1&&state.kit&&!state.carrying&&!destination,'resume requested return from bridge')
}
function mineBudget(){
 begin();state.firstChoice=true;state.wood=5;siege.wait=9
 $('stone').onclick()
 const text=$('content').innerHTML
 verify(text.includes('来不及回防')&&text.includes('往返约'),'trip budget includes the journey home')
 const estimate=Number(text.match(/东岭 · 12 石.*?往返约 (\d+) 秒/)?.[1])
 verify(estimate>9&&estimate<18,'outer east trip length')
 cmd('back')
 siege.wait=42
 $('stone').onclick();cmd('mine2');advance(11,()=>state.stone===12)
 verify(state.stone===12&&!$('homebound').hidden,'return shortcut at the quarry')
 $('homebound').onclick();advance(.6)
 verify(destination?.kind==='camp'&&state.wood===5,'return to fire without delivery')
 checkpoint.eta=estimate;checkpoint.out=time
 dispatch('pagehide')
}
function resumeHome(){
 verify(destination?.kind==='camp','return trip continues after reload')
 advance(10,()=>!destination)
 const radius=Math.hypot(pos.x,pos.z)
 verify(radius>=1.08&&radius<=1.48&&$('homebound').hidden,'stop on the fire rim')
 verify(Math.abs(checkpoint.out+time-checkpoint.eta)<1.25,'round trip matches the menu')
 verify(state.wood===5&&!state.paid&&state.stone===12,'return never spends supplies')
}
function returnControls(){
 begin();pos.set(-16,0,3.6)
 key('KeyF');advance(.1)
 verify(destination?.kind==='camp','return shortcut')
 key('KeyA');advance(.2);key('KeyA',false)
 verify(!destination,'manual movement cancels return')
 siege.wave=2;state.carrying=true
 key('KeyF')
 verify(destination?.kind==='sled','use the bridge while carrying')
}
function battleSignals(){
 begin();state.staff=true;state.held=5
 Object.assign(siege,{wave:5,wall:1,gate:[65,65]})
 startWave(siege)
 const boss=catIn(siege),ram=siege.enemies.find(b=>b.ram)
 pos.set(0,0,-4)
 Object.assign(ram,{delay:0,target:'rush',rush:.31,distance:11})
 boss.distance=12
 advance(.1)
 verify($('skill').innerHTML.includes('2 只'),'show exact targets in range')
 verify($('north').innerHTML.includes('冲撞')&&$('north').innerHTML.includes('1.3 秒'),'charge countdown')
 key('KeyQ')
 verify($('bossCast').textContent.includes('冻结')&&$('skill').disabled,'control and cooldown update on cast')
 const cast=boss.cast
 advance(.3)
 verify($('north').innerHTML.includes('冻结')&&cast===boss.cast,'frozen charge and summon')
 $('drum').onclick();advance(.1)
 verify(!$('north').innerHTML.includes('冲撞')&&$('drum').disabled,'dismiss interrupted charge')
}
function touchCancel(){
 show('pause')
 verify($('content').innerHTML.includes('雪松营地 · v1.2.0</small>'),'game release number')
 show('')
 const touch={clientX:120,clientY:700,button:0,pointerId:1,pointerType:'touch'}
 canvas.onpointerdown(touch);advance(.1)
 canvas.onpointercancel({pointerId:2})
 verify(pointer?.id===1&&stick.x>0,'unrelated touch cannot cancel the joystick')
 canvas.onlostpointercapture(touch)
 verify(!pointer&&!stick.x&&!stick.z,'lost capture clears movement')
 const x=pos.x
 dispatch('keydown',{code:'KeyD',ctrlKey:true});advance(.2)
 verify(pos.x===x&&!keys.size,'browser shortcuts are not movement')
}
