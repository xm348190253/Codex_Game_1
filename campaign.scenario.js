// Appended to the test.cjs harness. One decision every 0.4 game seconds.
// All state changes go through HUD buttons, menu actions or the frame loop.
import {towerReady} from './towers'
function playCampaign(){
 let inputs=0
 const milestones=[]
 function choose(id){
  const tag=$('content').innerHTML.match(new RegExp('<button[^>]*data-cmd="'+id+'"[^>]*>'))
  verify(page&&tag&&!tag[0].includes('disabled'),'available menu action '+id)
  cmd(id);inputs++
 }
 function press(id,...actions){
  const button=$(id)
  verify(!page&&!button.hidden&&!button.disabled,'available HUD button '+id)
  button.onclick();inputs++
  for(const action of actions)choose(action)
 }
 function prepare(){
  if(!state.started)return press('mission')
  if(!state.firstChoice)return // Finish the first tree before spending any wood.
  for(const upgrade of [upgrades[0],upgrades[2],upgrades[1]]){
   const id=upgrade[0]
   if(state[id]<3&&state.gold>=cost(upgrade))press('shop',id,'back')
  }
  if(destination?.kind==='survey'||destination?.kind==='mine'||mine)return
  for(const id of [3,2]){
   const price=costs(siege)[id]
   if(price!=null&&state.wood>=price&&!defenseLock(state,id))press('defend','fort'+id)
  }
  for(const [i,level] of siege.towers.entries()){
   if(i>=2&&state.stage<4)continue
   if(!level&&state.wood>=6)return press('defend','survey'+i)
   if(level&&level<4&&towerReady(state,i))press('defend','post'+i,'raise','back')
  }
  if(stageDone()&&siege.towers.every(n=>n===4)){
   if(!state.bow&&state.wood>=8)press('shop','craft4','back')
   const index=siege.branches.indexOf(0)
   if(index>=0){
    if(state.stone<6){
     const q=mines.filter(q=>!q.wait).sort((a,b)=>dist(pos,a)-dist(pos,b))[0]
     if(q)return press('stone','mine'+q.id)
    }
    if(towerReady(state,index))press('defend','post'+index,'branch'+(index%2+1),'back')
   }
  }
  if(canUpgrade())press('shop','weapon','back')
  if(destination||swingTree||state.wood&&deliveryIntent==='site'&&dist(pos,site())<1.72)return
  const readyToDeliver=state.wood>=capacity()-4||state.wood+state.paid>=task()[3]||!state.stage&&siege.wall
  if(!stageDone()&&state.wood&&readyToDeliver)press('plans','go')
  else if(state.wood<capacity())press('defend','lumber')
  else if(stageDone()&&!ready(siege)&&siege.wall===3&&siege.towers.every(n=>n===4))press('defend','intercept')
 }
 function defendCamp(){
  if(state.bow&&wield(state)!==4)press('shop','equip4','back')
  if(wield(state)===4&&!siege.skill&&rangedTargets(siege,pos,4).length>=3)press('skill')
  if(!siege.drum&&siege.enemies.some(b=>b.rush>.8))press('drum')
  if(siege.fire<60||siege.gate.some(n=>wallMax(siege)-n>=65)){
   const price=costs(siege)[3]
   if(canHireRepair(state))press('defend','fort4')
   else if(price!=null&&state.wood>=price)press('defend','fort3')
  }
  if(!prey?.hp||siege.enemies.some(b=>b.rush>.2&&b!==prey))press('raid')
 }
 verify(!state.started&&!state.total&&!state.gold&&!state.wood&&!state.stage&&siege.wave===1,'fresh camp')
 for(let turn=0;turn<1500&&siege.wave<=10&&!siege.failed;turn++){
  if(page==='choice')choose('survey0')
  if(page==='tower')choose('build'+[0,1,2,0][post])
  if(page==='win'||page==='result')choose('back')
  if(page==='talents')choose('talent2')
  if(page==='full')choose('go')
  verify(!page,'resume after handling menus')
  const stage=state.stage,wave=siege.wave
  if(siege.active)defendCamp()
  else prepare()
  advance(.4)
  if(state.stage!==stage)milestones.push(tasks[stage][0]+' '+time.toFixed(1)+'s')
  if(siege.wave!==wave)milestones.push('N'+wave+' '+time.toFixed(1)+'s ('+siege.fire+' fire)')
 }
 verify(stageDone()&&state.finishNight===6&&siege.wave===11&&state.saved===3&&page==='result','rescue at night 6, survive both cats without retries')
 console.log('Campaign OK at',fps,'fps ·',milestones.join(' · '),'·',inputs,'inputs ·',state.gold,'gold')
}
