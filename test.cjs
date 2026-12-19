// The same frame loop, simulation, saves, HUD and input handlers run in both modes.
// In scene mode the only replacement below Three.js is the WebGL device.
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild')
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8')
const groups={
 atlas:[['mapTrip','mapBack'],['mapGuard'],['mapRescue','rescueRetry'],['timeToTurn'],['reselectMine'],['mapAtRest'],['idleRendering'],['routeEstimates']],
 watch:[['towerOrders','towerOrderReload'],['gateIncursion'],['incomingGuard'],['archerPriorities'],['battleLedger','ledgerReload'],
  ['workerPriority','workerDay','workerNight'],['crewQuota'],['crewSwitch']],
 resilience:[['discardOrders'],['deviceLoss'],['passengerDetour'],['woodRoute','woodWork','woodFinish'],
  ['returnToBed','wakeAtHome'],['fullBagClaim'],['cancelSurvey']],
 tactics:[['archerBlock'],['dualRush'],['splitVolley'],['departMine','mineInProgress','resumeMining','checkYield'],
  ['shareForest'],['surveyTrip','resumeSurvey'],['escortTrip','resumeEscort'],
  ['mineBudget','resumeHome'],['returnControls'],['battleSignals'],['touchCancel']],
 rescue:[['westBridge','rescueReturn','rescueTimeout']],
 combat:[['siegeBreak','breakResume'],['finishRescue','endless'],['changeGear']],
 village:[['campaign','retryCampaign','report','finishCampaign']],
 onboarding:[['buildTower'],['makeSword'],['skipChoice','fullPack']],
 controls:[['controls'],['features','resume']],
 economy:[['premium'],['economy']],
 saves:[['workerSave','workerResume'],['combatSave','combatResume'],['legacy'],['staleSave'],['brokenSave']],
 navigation:[['warning'],['pathfinding']],
 camp:[['stockWorkers','stockBattle','stockResume'],['repairFirst','talentResume'],['guardFire']],
 frontier:[['fieldTrip','returnTrip'],['towerPaths','towerReload'],['frostFight','frostReload'],['santaRaid'],['gingerRaid','gingerReload']],
 campaign:[['playCampaign']]
}
const rates=[5,15,30,60,120]
function compile(scene=false){
 const files=['tests/browser.js','game.js','campaign.scenario.js','tests/frontier.js','tests/tactics.js','tests/resilience.js','tests/watch.js','tests/atlas.js','tests/scenarios.js']
 const alias=scene?{'#device':'./tests/device.js'}:{'#graphics':'./tests/graphics.js'}
 const result=esbuild.buildSync({
  absWorkingDir:__dirname,stdin:{contents:files.map(read).join('\n'),resolveDir:__dirname},
  platform:'node',bundle:true,alias,external:['three'],write:false
 })
 return new Function('require','localStorage','scenario','fps','checkpoint',result.outputFiles[0].text)
}
function run(simulate,fps,group,allCampaigns=false){
 if(!Number.isSafeInteger(fps)||fps<1||fps>1000)throw Error('Invalid frame rate '+fps)
 if(group&&!Object.hasOwn(groups,group))throw Error('Unknown test group '+group+' · '+Object.keys(groups).join(', '))
 const entries=group?groups[group]:Object.values(groups).flat()
 Object.defineProperty(globalThis,'navigator',{value:{},configurable:true})
 let n=0
 for(const chain of entries){
  if(!group&&!allCampaigns&&chain[0]==='playCampaign'&&fps!==30)continue
  const saves=new Map(),checkpoint={}
  const storage={getItem:key=>saves.get(key)??null,setItem:(key,value)=>saves.set(key,value),removeItem:key=>saves.delete(key)}
  if(chain[0]==='legacy')saves.set('cedar-camp-v1',JSON.stringify({stage:1,siege:{wall:1,gate:[65,65],enemies:[
   {side:-1,distance:4.71,speed:1.16},{side:1,distance:10.3,speed:1.16}
  ]}}))
  if(chain[0]==='brokenSave'){
   saves.set('cedar-camp-v1','{')
   saves.set('cedar-camp-v1:backup',JSON.stringify({gold:88}))
  }
  for(const scenario of chain){
   try{simulate(require,storage,scenario,fps,checkpoint)}
   catch(error){throw Error(scenario+' at '+fps+' FPS failed',{cause:error})}
   n++
  }
 }
 console.log(n+' scenarios OK · '+fps+' FPS'+(group?' · '+group:''))
}
module.exports={compile,run,rates,groups}
if(require.main===module){
 const args=process.argv.slice(2)
 const [rate='30',group]=args.filter(v=>v!=='--scene')
 const started=performance.now(),simulate=compile(args.includes('--scene'))
 for(const fps of rate==='all'?rates:[Number(rate)])run(simulate,fps,group,args.includes('--scene')&&rate==='all')
 console.log('Gameplay '+Math.round(performance.now()-started)+' ms')
}
