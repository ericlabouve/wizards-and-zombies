import {firstCreation,invokeCreation} from '../Server/creation.mjs'
import {godMode} from './godMode.js'
import {poseSummoner,summoningHands,summonTrails} from './summonGesture.js'
import {levelCelebration} from './levelUp.js'
import {divineArt} from './godArt.js'
import {showRequests} from './featureRequest.js'
import * as T from 'three'
import {warmLobby,stopWarming,lobbyProgress} from './partyAssets.js'
import {hosted,reserveGame,joinRoom,sendFlight,flightSeat} from './online.js'
import {MotionPreview} from './onlineMotion.js'
import {GroundHistory} from './groundHistory.js'
import {bookMarkup,openBook,categories} from './spellbook.js'
import {progress} from './checkpoint.js'
import {pursue} from './pursuit.js'
import {voiceLine,stopVoice,asterVoice,courtVoice,prepareVoices} from './storyVoices.js'
import {emberChapter} from './emberChapter.js'
import {skyChapter} from './skyChapter.js'
import {createControllerSeats} from './localControllers.js'
import {embeddedBytes} from './embeddedBytes.js'
import {orrerySight} from './orrerySight.js'
import {cameraClearance} from './cameraCollision.js'
import {createContactShadows} from './contactShadows.js'
import dungeon from './adventureLayout.json'
import meadow from './adventureMeadowLayout.json'
import {buildAdventureMeadow} from './adventureMeadow.js'
import {buildAdventureDungeon} from './adventureDungeon.js'
import {createAdventureMonster,createNecromancer} from './adventureCast.js'
import {createMirrorBolts} from './mirrorBolts.js'
import {chambers,clues,caption,storyCamera} from './adventureStory.js'
import {surfLift} from './starMantas.js'
import {orreryFilm} from './orreryFilm.js'
import {orreryCourt} from './orreryCourt.js'
import {procession} from './inkStroke.js'
import {starPilgrims} from './starPilgrims.js'
import {bellDivers} from './bellDivers.js'
import {createDragon} from './dragon.js'
import {createBrine} from './brine.js'
import {riptideWake} from './riptideWake.js'
import {createCentaur} from './centaur.js'
import {createDragonLair} from './dragonLair.js'
import {preview,warmPortraits} from './selection.js'
import {loading} from './loading.js'
import {guardianName} from './hud.js'
import {arenaGraphics,consoleView,worldScale} from './graphics.js'
import {Film,bakeReflections} from './film.js'
import {createFrameBudget,shadowBudget} from './frameBudget.js'
import {createGpuBudget} from './gpuBudget.js'
import {buildArena} from './arenas.js'
import maps from './endlessMaps.js'
import heroes from './magic.json'
import {createWizard,createZombie,prepareUndead} from './actors.js'
import {createCastArt} from './castArt.js'
import {firstPersonGrips} from './grips.js'
import {firstPersonGrips as illustratedGrips} from './illustratedGrips.js'
import {createSchoolMagic} from './schoolMagic.js'
import {Effects,makeChest} from './effects.js'
import {addChart} from './orreryChart.js'
import {memoryTrail} from './courtStory.js'
import {lastWatch} from './lastWatch.js'
import {glassWake} from './glassWake.js'
import {orreryChest} from './orreryChest.js'
import {sound,wake,mute,soundscape,prepareAudio,prepareFlightAudio} from './audio.js'
import {presets,actions,actionName,isPad,preset,keyboardId,padId,bindings,keyLabel,normalCode,usePreset,useControlProfile,assign,resetPreset,actionFor} from './controls.js'
import {controlsView} from './controlsView.js'
import {changeMusic,musicName} from './score.js'
import {abbeyMirrors} from './abbeyMirrors.js'
import {forestGuardians} from './forestGuardians.js'
import {courtHeight,courtRise} from './orreryHeight.js'
import {pyreHeight,pyreRelief} from './pyreHeight.js'
import {realmScenes} from './realmScenes.js'
import {renderSplit,overheadView,partnerFrame} from './coopView.js'
import {courtTitle,drawCoopHUD,drawHUD,sizeHUD,clearHUD,sigil} from './hud.js'

const get=id=>document.getElementById(id)
const menu=get('menu'),canvas=get('world')
const bytes=embeddedBytes(WASM_BYTES)
const gameModule=new WebAssembly.Module(bytes)
const core=new WebAssembly.Instance(gameModule).exports
let bookPreview=null
let screen='home',hero=0,map=0,focus=0,returnTo='home',spell=2,laptopSpell=0,data,session=0
let flight=null,crossing=null,chapter=Math.min(4,progress.cleared+1)
const partyIds=()=>online?[hero,...online.ids.slice(1).map((id,i)=>i+1===online.seat?online.ids[0]:id)]:localPlayers===2?[hero,secondHero]:[hero]
let guideHero=0,guideMap=0
const sectionPages=['guides','settings','book','shards','help']
const menuTrail=[]
let renderer,camera,film,gpuBudget,reflections,scene,arena,effects,schoolMagic,castArt,animateChest,actors=[],panicCast=[],sealMask=-1
let aster,mirrorBolts,mirrorWarning=false,storyTime=0
const spareMonsters=new Map()
let meadowScene=false,tutorialDevice=''
const selectedArena=()=>map===3?(meadowScene?meadow:dungeon):maps[map]
let tideSight,riptide,newt,descent,regent,pilgrims,court,divers,dragonRig,dragonLair,centaur,mirrors,guardians,restoreRelief,realmMovie
const sceneLens=new T.PerspectiveCamera(53,1,.07,190)
const ground=(x,z)=>map===1?pyreHeight(x,z):map===4?courtHeight(x,z):0
function keeperPoint(out,id){
  const p=3110+(id-45)*20
  return out.set(data[p],id===48?(data[3100]===1?.45+data[3103]*3:4.1):2.3,data[p+1])
}
const dragonMouth=new T.Vector3()
let spellNotice=null,spellNoticeTime=0
let yaw=0,pitch=-.12,boom=3.7,shake=0,hitMark=0,opening=0,notice=null,noticeTime=0
const frameBudget=createFrameBudget()
let fps=0,resolution=1,showFPS=false,muted=false
let pad=false,menuDirection='',nextMenuStep=0
const buttons=[],pressedEdges=[],padMove=[0,0],padLook=[0,0]
let controlSeat=0,pendingBind=null,bindStatus='',flags=0,pending=-1,queuedUntil=0,drag=false,wardClickAt=-1
// A short overlap window lets either mouse button lead a two-button cast.
const chordWindowMs=85
let emberPresses=0,leftTaps=0,rightTaps=0
let mousePress=null,flightSpecial=false,flightSlot=-1,flightCycle=0,partnerCycle=0
const keys=new Set(), direction=new T.Vector3(),projection=new T.Vector3(),lockPoint=new T.Vector3()
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const mod=(a,n)=>(a+n)%n
let localPlayers=1,cpuFill=true,secondHero=1,keyboardSeat=false
try{
  const saved=JSON.parse(localStorage.nightwardParty||'{}')
  localPlayers=saved.players===2?2:1;cpuFill=saved.fill!==false;keyboardSeat=saved.keyboard===true
}catch{}
const controllerSeats=createControllerSeats()
const secondButtons=[],secondMove=[0,0],secondLook=[0,0]
let secondYaw=0,secondPitch=-.12,secondSpell=2,secondFocus=false,secondFlags=0,secondPending=-1
let secondNotice=null,secondNoticeTime=0,bookSeat=0
const mousePoint=new T.Vector2(),mouseRay=new T.Raycaster(),aimFloor=new T.Plane(new T.Vector3(0,1,0),0),aimPosition=new T.Vector3()
let overheadMouse=false,partnerDirection=0,partnerRepeatAt=0
function saveParty(){
  try{localStorage.nightwardParty=JSON.stringify({players:localPlayers,fill:cpuFill,keyboard:keyboardSeat})}catch{}
}
function partyReady(){return localPlayers===1||controllerSeats.available.length>=(keyboardSeat?1:2)}
function inputStatus(){
  if(partyReady())return keyboardSeat?'Player 1 · Keyboard and trackpad or mouse    /    Player 2 · Xbox':'Player 1 · First Xbox controller    /    Player 2 · Second Xbox controller'
  return 'Press A on '+(keyboardSeat?'the paired Xbox controller':'each paired Xbox controller')+' to connect. '+controllerSeats.available.length+' / '+(keyboardSeat?1:2)+' ready.'
}
function partyOptions(){
  return '<div class="actions">'+button('Players · '+localPlayers,'players')+(map===3?'':button('CPU allies · '+(cpuFill?'On':'Off'),'cpu-fill'))+'</div>'+
    (localPlayers===2?'<div class="actions">'+button(keyboardSeat?'Inputs · Keyboard + Xbox':'Inputs · Two Xbox controllers','seats')+'</div><p id="controller-seats">'+inputStatus()+'</p>':'')
}
const previewMotion=new MotionPreview()
let motionEnabled=false
try{motionEnabled=localStorage.nightwardMotion==='preview'}catch{}
const aimModes=['Default','Always on','Always off']
let autoAim=0
try{autoAim=Math.max(0,aimModes.indexOf(localStorage.nightwardEndlessAim))}catch{}
let firstPerson=false,illustratedHands=false,hands
let partnerCamera,partnerHands,partnerCast,overhead,filmWidth=0,filmHeight=0
const secondFrame=new Float32Array(2052)
const viewportCameras=[]
try{firstPerson=localStorage.nightwardView==='first';illustratedHands=localStorage.nightwardHandStyleV2==='illustrated'}catch{}
const perspective=()=>button('View &nbsp;·&nbsp; '+(localPlayers===2?(firstPerson?'First person · Split screen':'Third person · Shared overhead'):(firstPerson?'First person':'Third person')),'perspective','perspective')+button('First-person hands &nbsp;·&nbsp; '+(illustratedHands?'Illustrated':'Modeled'),'hand-style')
// Preserve per-arena wave records from previous releases. Boss records
// count encounters in one run, including both guardian retreats.
const record=[0,0,0,0,0],bossRecord={reached:0,defeated:0,map:0}
try{
  const waves=JSON.parse(localStorage.getItem('nightwardV1'))
  record.forEach((_,i)=>{if(Number.isSafeInteger(waves?.[i])&&waves[i]>0)record[i]=waves[i]})
  const b=JSON.parse(localStorage.getItem('nightwardBossRecord'))
  if(b&&[b.reached,b.defeated,b.map].every(Number.isInteger)&&b.reached<=(b.map===4?6:5)&&b.reached>=b.defeated&&b.defeated>=0&&maps[b.map])
    Object.assign(bossRecord,{reached:b.reached,defeated:b.defeated,map:b.map})
}catch{}
function updateEndlessRecord(){
  if(map===3)return
  if(data[0]>record[map]){
    record[map]=data[0]
    try{localStorage.setItem('nightwardV1',JSON.stringify(record))}catch{}
  }
  // A sleeping guardian behind a locked seal hasn't been encountered.
  const reached=data[1850]?data[1990]:0,defeated=data[1997]
  if(reached<=bossRecord.reached&&defeated<=bossRecord.defeated)return
  // On a tie, credit the arena where the party actually beat that boss.
  // A sleeping successor still leaves the previous guardian defeated.
  if(Math.max(reached,defeated)>=bossRecord.reached){
    bossRecord.reached=Math.max(reached,defeated)
    bossRecord.map=map
  }
  bossRecord.defeated=Math.max(bossRecord.defeated,defeated)
  try{localStorage.setItem('nightwardBossRecord',JSON.stringify(bossRecord))}catch{}
}
function endlessRecords(){
  const {reached,defeated,map}=bossRecord
  const boss=reached?'#'+reached+' · '+guardianName(map,reached):'—'
  return '<dl class="records" aria-label="Endless Survival records">'+
    '<div><dt>Best wave</dt><dd>'+Math.max(...record)+'</dd></div>'+
    '<div><dt>Furthest boss</dt><dd>'+boss+'</dd></div>'+
    '<div><dt>Bosses defeated</dt><dd>'+defeated+' / '+(map===4?6:5)+'</dd></div></dl>'
}
// Adventure keeps the existing wizard profiles. Endless progress lives only in the run.
const careers=heroes.map((_,i)=>{
  try{
    const saved=JSON.parse(localStorage.getItem('nightwardWizard'+i))
    if(saved&&Number.isSafeInteger(saved.xp)&&saved.xp>=0)
      return {xp:Math.min(saved.xp,2147483647),chest:(saved.chest||0)&896}
  }catch{}
  return {xp:0,chest:0}
})
function saveCareer(){
  if(map!==3)return
  saveWizard(hero,core.playerXP(0),data[5]&896)
  if(localPlayers===2)saveWizard(secondHero,core.playerXP(1),data[2405]&896)
}
function saveWizard(id,xp,chest){
  const career=careers[id]
  // A fresh level-one attempt must never erase a better saved campaign.
  xp=Math.max(xp,career.xp);chest|=career.chest
  if(xp===career.xp&&chest===career.chest)return
  career.xp=xp;career.chest=chest
  try{localStorage.setItem('nightwardWizard'+id,JSON.stringify(career))}catch{}
}
const button=(name,action,style='')=>'<button class="'+style+'" data-action="'+action+'">'+name+'</button>'
function titleMenu(subtitle,actions,extra=''){
  return '<div class="home"><div class="emblem"><svg viewBox="0 0 100 100" fill="none" stroke="currentColor"><circle cx="50" cy="50" r="32"/><circle cx="50" cy="50" r="39" stroke-dasharray="1 5.126"/><path d="M50 0L57 40L90 50L57 58L50 100L43 58L10 50L43 40Z M24 24L50 35L76 24L65 50L76 76L50 65L24 76L35 50Z"/><path fill="currentColor" d="M50 31L55 46L67 50L55 54L50 69L45 54L33 50L45 46Z"/></svg></div><h1>Nightward</h1><div class="rule">'+subtitle+'</div>'+extra+'<nav>'+actions+'</nav></div>'
}
function modeButtons(host=true,party=false){
  const choice=(name,action)=>'<button class="primary" data-action="'+action+'"'+(host?'':' disabled')+'>'+name+'</button>'
  return choice('Endless survival',party?'survival':'choose')+choice('Adventure','adventure')
}
const back=()=>button('‹ Back','back')
const primary=(name,action)=>button(name,action,'primary')
function resetInput(){
  emberPresses=leftTaps=rightTaps=0
  flightSpecial=false;flightSlot=-1;flightCycle=partnerCycle=0
  secondFlags=0;secondPending=-1;keys.clear();mousePress=null;drag=false;wardClickAt=-1;pending=-1;flags=0
}
function setFocus(i,seat=null){
  const all=menu.querySelectorAll('button:not(:disabled):not([data-player="2"])')
  if(!all.length)return
  focus=mod(i,all.length)
  all.forEach((b,j)=>b.classList.toggle('focus',j===focus))
  all[focus].scrollIntoView({block:'nearest'})
  if(screen==='choose'&&seat!==null&&all[focus].dataset.wizard!==undefined){
    lobbyCursors[seat]=Number(all[focus].dataset.wizard);updateWizardRow()
  }
}
function moveMenuFocus(direction,seat=editingSeat){
  if(pauseChart?.voices?.open&&(direction==='ArrowLeft'||direction==='ArrowRight')){
    pauseChart.voices.turn(direction==='ArrowLeft'?-1:1)
    return
  }
  if(screen==='settings'&&(direction==='ArrowLeft'||direction==='ArrowRight')){
    const action=menu.querySelector('.focus')?.dataset.action
    if(action==='god-model'||action==='god-thinking'||action==='god-limit'){
      god.cycle(action,direction==='ArrowLeft'?-1:1)
      page(screen,focus)
      return
    }
  }
  if(bookPreview&&!bookPreview.lab){
    const current=menu.querySelector('.focus')?.dataset.action||''
    const right=direction==='ArrowRight',left=direction==='ArrowLeft',up=direction==='ArrowUp'
    const school=1+guideHero,spell=5+Number(menu.querySelector('.spell-entry[aria-pressed=true]').dataset.action.at(-1))
    if(current.startsWith('book-cast'))return setFocus(right?16:left?school:up?focus===5?school:focus-1:focus===14?17:focus+1)
    if(current.startsWith('guide-hero'))return setFocus(left||right?1+mod(focus-1+(right?1:-1),4):up?0:spell)
    if(current==='back')return setFocus(right?15:up?14:school)
    if(current==='book-lab')return setFocus(left?0:right?16:up?14:school)
    return setFocus(left?spell:focus===16?17:16)
  }
  const items=[...menu.querySelectorAll('button:not(:disabled):not([data-player="2"])')].map((button,index)=>{
    const bounds=button.getBoundingClientRect()
    return {index,x:bounds.left+bounds.width/2,y:bounds.top+bounds.height/2,height:bounds.height}
  }).filter(item=>item.height>0)
  const current=items.find(item=>item.index===focus)
  if(!current)return
  const forward=direction==='ArrowRight'||direction==='ArrowDown'
  const step=forward?1:-1
  const sameRow=(a,b)=>Math.abs(a.y-b.y)<(a.height+b.height)*.25
  const row=items.filter(item=>sameRow(item,current)).sort((a,b)=>a.x-b.x)
  if(direction==='ArrowLeft'||direction==='ArrowRight'){
    // A one-column menu also accepts sideways presses to cycle its choices.
    const choices=row.length>1?row:items
    setFocus(choices[mod(choices.indexOf(current)+step,choices.length)].index,seat)
    return
  }
  const others=items.filter(item=>!sameRow(item,current))
  if(!others.length){
    setFocus(row[mod(row.indexOf(current)+step,row.length)].index,seat)
    return
  }
  const byHeight=others.sort((a,b)=>step*(a.y-b.y))
  const nextRow=byHeight.find(item=>(item.y-current.y)*step>0)??byHeight[0]
  const targets=byHeight.filter(item=>sameRow(item,nextRow))
  const nearest=targets.reduce((best,item)=>Math.abs(item.x-current.x)<Math.abs(best.x-current.x)?item:best)
  setFocus(nearest.index,seat)
}
const lobbyPicks=[-1,-1],lobbyCursors=[0,1]
let editingSeat=0,lobbyMessage=''
function resetLobby(){
  lobbyPicks.fill(-1);lobbyCursors[0]=0;lobbyCursors[1]=1
  editingSeat=0;lobbyMessage='';partnerDirection=0;partnerRepeatAt=0
}
function picksReady(){return lobbyPicks[0]>=0&&(localPlayers===1||lobbyPicks[1]>=0)}
function updateWizardRow(){
  if(screen!=='choose')return
  for(const tile of menu.querySelectorAll('[data-wizard]')){
    const id=Number(tile.dataset.wizard)
    const cursors=[],picks=[]
    for(let i=0;i<localPlayers;i++){
      if(lobbyCursors[i]===id)cursors.push(i+1)
      if(lobbyPicks[i]===id)picks.push(i+1)
    }
    tile.dataset.cursors=cursors.join(' ')
    tile.dataset.picks=picks.join(' ')
    tile.classList.toggle('selected',picks.length>0)
    tile.setAttribute('aria-pressed',String(picks.length>0))
    const details=[...picks.map(n=>'chosen by player '+n),...cursors.map(n=>'player '+n+' cursor')]
    tile.setAttribute('aria-label',[heroes[id].name,...details].join(', '))
  }
}
function wizardRow(room){
  const cards=heroes.map((h,id)=>{
    const player=room?.players.find(p=>p.hero===id),mine=player?.id===online?.id
    const status=player?(player.ready?'✓ ':'')+(mine?'You':escapeText(player.name)):'Open'
    const state=room?' aria-pressed="'+mine+'" class="'+(mine?'selected':'')+'"'+(player?.ready&&!mine?' disabled':''):''
    const markers=room?'':'<span class="seat-cursors" aria-hidden="true"><i>P1</i><i>P2</i></span>'
    const caption=room?'<span class="wizard-owner" title="'+status+'">'+status+'</span>':'<span class="pick-mark" aria-hidden="true"></span>'
    return '<button data-action="'+(room?'pick':'hero')+id+'" data-wizard="'+id+'" style="--tint:'+h.color+'"'+state+'>'+
      markers+sigil(id)+'<strong>'+h.name+'</strong>'+caption+'</button>'
  })
  return '<div class="kicker">Choose your wizard</div><div class="chooser wizard-row" aria-label="Wizards">'+cards.join('')+'</div>'
}
function chooser(){
  const labels=lobbyPicks.slice(0,localPlayers).map((id,i)=>{
    const text='Player '+(i+1)+' · '+(id<0?'Choose wizard':heroes[id].name)
    return localPlayers===1?'':'<button data-action="edit-seat-'+(i+1)+'" aria-pressed="'+(editingSeat===i)+'">'+text+'</button>'
  }).join('')
  const seats=labels?'<div class="seat-switch">'+labels+'</div>':''
  const conflict=lobbyMessage?'<p class="pick-help" role="alert">'+lobbyMessage+'</p>':''
  return wizardRow()+seats+conflict
}
function confirmWizard(seat,id){
  if(screen!=='choose'||seat>=localPlayers||!Number.isInteger(id)||id<0||id>3)return
  lobbyCursors[seat]=id
  const other=1-seat
  if(localPlayers===2&&lobbyPicks[other]===id){
    lobbyMessage=heroes[id].name+' is already chosen by Player '+(other+1)+'.'
  }else{
    lobbyPicks[seat]=id;lobbyMessage=''
  }
  page('choose',focus)
}
function stepPartner(step){
  lobbyCursors[1]=mod(lobbyCursors[1]+step,heroes.length)
  updateWizardRow()
}
const chapters=[
  [dungeon.name,'Follow Aster from Starling Meadow into the flooded vaults.'],
  ['Stormflight','Close the gap in 2:30. Slow Aster with spells, then defeat him and his dragon.'],
  ['The Last Draw','Challenge Aster at the summit. Win the contest, then survive his duel.'],
  ['Beyond the Veil','Follow Aster through the smoke. Gather the three echoes.']
]
function chapterOptions(chapter,locked){
  const row=chapters.map(([title],i)=>{
    const n=i+1,chosen=chapter===n,done=progress.has(n)
    return '<button data-action="chapter'+n+'" '+(locked?'disabled ':'')+'aria-pressed="'+chosen+'" class="'+(chosen?'selected':'')+
      '" style="--tint:#91ebff"><span>Level '+n+(done?' ✓':'')+'</span>'+title+'</button>'
  }).join('')
  const capacity=Math.round(core.startingCapacity(chapter))
  return '<div class="kicker section">Choose starting level</div><div class="chooser chapter-row" role="group" aria-label="Adventure starting level">'+row+
    '</div><div class="chapter-stats" aria-live="polite">'+(localPlayers===2?'Both wizards':'Wizard')+' · Level '+chapter+
    ' &nbsp; · &nbsp; '+capacity+' HP &nbsp; · &nbsp; '+capacity+' mana &nbsp; · &nbsp; '+core.primaryMultiplier(chapter)+
    '× attack</div><p>'+chapters[chapter-1][1]+'</p>'
}
function destinationOptions(map,chapter,locked=false){
  if(map===3)return chapterOptions(chapter,locked)
  const choices=maps.map((m,i)=>'<button style="--tint:'+m.color+'" class="'+(map===i?'selected':'')+
    '" aria-pressed="'+(map===i)+'" data-action="map'+i+'"'+(locked?' disabled':'')+'>'+m.name+'</button>')
  return '<div class="kicker section">Choose your ground</div><div class="chooser">'+choices.join('')+'</div><p>'+maps[map].description+'</p>'
}
function choosePanel(){
  const ready=picksReady()&&partyReady()
  return '<section class="panel'+(localPlayers===2?' party-panel':'')+'">'+chooser()+destinationOptions(map,chapter)+partyOptions()+
    '<div class="actions">'+back()+'<button class="primary" data-action="start"'+(ready?'':' disabled')+'>'+(map===3?'Begin level '+chapter:'Enter the fray')+'</button></div></section>'
}
function openSection(name,seat=0){
  const parent=screen==='play'?'pause':screen
  if(parent==='home'||parent==='pause'||parent==='room'){
    menuTrail.length=0;returnTo=parent
    guideMap=maps[map]?map:0
  }
  menuTrail.push({parent,action:name})
  if(name==='help'){
    controlSeat=0
    if(pad&&preset!==padId)usePreset(padId)
  }
  if(name==='book'){bookSeat=seat;guideHero=returnTo==='pause'?(seat?secondHero:hero):0}
  page(name)
}
function backFromSection(){
  const last=menuTrail.pop()
  if(!last){page('home');return}
  page(last.parent)
  const index=[...menu.querySelectorAll('button:not(:disabled)')].findIndex(b=>b.dataset.action===last.action)
  if(index>=0)setFocus(index)
}
function guideTabs(prefix,entries,selected){
  return '<div class="chooser">'+entries.map((item,i)=>'<button style="--tint:'+item.color+'" data-action="'+prefix+i+'" aria-pressed="'+(selected===i)+'" class="'+(selected===i?'selected':'')+'">'+item.name+'</button>').join('')+'</div>'
}
const crossingCue=11 // dialogue occupies cues 1–10
let online=null,previousLocal,storyTicks=0,command=0,loaded=false,networkError=''
const networkBadge=document.createElement('div')
networkBadge.id='network';document.body.append(networkBadge)
const escapeText=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function updateDownloads(){
  const box=get('lobby-download')
  if(!box)return
  const status=lobbyProgress()
  box.hidden=!status
  if(!status)return
  const {done,total,failed,skipped}=status
  const state=skipped?'skipped':done===total?'complete':done+failed===total?'failed':done?'loading':'waiting'
  const label=skipped?'Assets will download at game start':state==='complete'?'Assets ready':
    state==='failed'?'Some assets failed to download':'Downloading assets'
  const percent=total?Math.floor(100*done/total):100
  box.dataset.state=state
  box.querySelector('label').textContent=label
  box.querySelector('span').textContent=skipped?'':done+' / '+total+'  ·  '+percent+'%'
  const bar=box.querySelector('progress')
  bar.hidden=skipped
  bar.max=total||1
  bar.value=total?done:1
}
window.addEventListener('nightward-progress',updateDownloads)
function prepareLobby(){
  const n=online,r=n?.room
  if(r?.phase!=='lobby')return
  if(r.step==='choose')warmLobby(r.map,r.chapter,n.ids,illustratedHands?n.ids[n.seat]:-1)
  else stopWarming()
}
const partyNotice=(hint='')=>'<p id="net-error" role="status">'+escapeText(networkError||online?.message||hint)+'</p>'
let nameDraft='',returnAt=0,manageParty=false,kickTarget=null
function partySeats(r,host,self){
  const rows=Array.from({length:4},(_,i)=>{
    const p=r.players[i],mine=p===self
    const who=!p?'Open seat':p.name?escapeText(p.name):'Choosing a name…'
    return '<li class="'+(mine?'mine':p?'joined':'vacant')+'"><span class="seat-number">'+(i+1)+'</span>'+
      '<b>'+who+'</b><small>'+(mine?'You':'')+(p?.id===r.host?(mine?' · ':'')+'Host':'')+'</small>'+
      (host&&p&&!mine?'<button class="kick" data-action="kick-'+p.id+'" aria-label="Kick '+(p.name?who:'seat '+(i+1))+'">Kick</button>':'')+'</li>'
  })
  return '<ol class="seats">'+rows.join('')+'</ol>'
}
function gatherPanel(r,host,self){
  const count=r.players.length,complete=r.players.every(p=>p.name)
  const hint=!complete?'Everyone must save a name before the party can continue.':host?'Lock in your party to choose a game mode.':'Waiting for '+r.players.find(p=>p.id===r.host).name+' to lock in the party.'
  return '<section class="panel gathering"><div class="kicker">Online party <span>'+count+' / 4</span></div>'+
    '<h2>Gather your party</h2><label for="party-name">Your name</label><div class="name-row">'+
    '<input id="party-name" type="text" maxlength="20" spellcheck="false" autocomplete="off" enterkeyhint="done" placeholder="Enter a name" value="'+escapeText(nameDraft)+'">'+
    button(self.name?'Update':'Save name','name')+'</div>'+partySeats(r,host,self)+partyNotice(hint)+
    '<div class="actions">'+button('‹ Leave party','leave')+
    (host?'<button class="primary" data-action="lock"'+(complete?'':' disabled')+'>Lock party · '+count+'</button>':'')+'</div></section>'
}
function onlinePanel(name){
  const n=online,r=n?.room
  if(!r)return '<section class="panel compact"><h2>Online party</h2>'+partyNotice('Joining the room…')+button('Back','back')+'</section>'
  const host=n.id===r.host,self=r.players[n.seat]
  if(name!=='room'){
    const live=name==='pause'
    const title=live?'Party menu':name==='victory'?(map===4?'Astra’s World restored':'Beyond the veil'):name==='lost'?'Aster slipped away':'The vigil ends'
    return '<section class="panel compact"><div class="kicker">Online · '+r.players.length+' / 4</div><h2>'+title+'</h2>'+
      (live?'<p>The match continues while this menu is open. Leaving ends the run for everyone.</p><p>'+n.stats+'</p><nav>'+primary('Resume','resume')+button('My controls','help')+
        (host?button('End game for party','end'):'')+button('Leave party','leave')+'</nav>':'<p>Returning to mode selection…</p>')+'</section>'
  }
  const manage=host&&r.players.length>1?button('Manage party','manage-party'):''
  if(manage&&kickTarget!==null){
    const player=r.players.find(p=>p.id===kickTarget)
    if(player&&player!==self){
      const who=escapeText(player.name||'the player in seat '+(r.players.indexOf(player)+1))
      return '<section class="panel compact"><div class="kicker">Online party</div><h2>Kick player?</h2>'+
        '<p class="kick-question">Remove <strong>'+who+'</strong> from this party?</p><div class="actions">'+
        button('Cancel','cancel-kick')+button('Kick player','confirm-kick','kick')+'</div></section>'
    }
  }
  if(manage&&manageParty)return '<section class="panel gathering"><h2>Manage party</h2>'+
    partySeats(r,host,self)+partyNotice()+'<div class="actions">'+back()+'</div></section>'
  if(r.step==='gather')return gatherPanel(r,host,self)
  if(r.step==='mode'){
    const roster=r.players.map(p=>'<span>'+escapeText(p.name)+'</span>').join('')
    const status=partyNotice(host?'':r.players.find(p=>p.id===r.host).name+' is choosing the game mode.')
    return titleMenu('Online party',modeButtons(host,true)+button('Settings','settings')+
      (host?button('‹ Party room','back'):'')+manage+button('Leave party','leave'),
      '<div class="party-names">'+roster+'</div>'+status)
  }
  const count=r.players.filter(p=>p.ready).length,all=count===r.players.length
  const ready=button(self.ready?'Unready':'Ready','ready',self.ready?'':'primary')
  const launch=!host?'':all?primary(r.map===3?'Begin level '+r.chapter:'Enter the fray','start'):
    button('Force start','force-start','force-start')
  const hint=all?(host?'Everyone is ready.':'Waiting for '+r.players.find(p=>p.id===r.host).name+' to start.'):
    host?'Force start takes everyone in with their current wizards.':''
  return '<section class="panel online-setup"><div class="setup-status"><small>'+(r.map===3?'Adventure':'Endless survival')+
    '</small>'+manage+'<span>'+count+' / '+r.players.length+' ready</span></div>'+wizardRow(r)+
    destinationOptions(r.map,r.chapter,!host)+
    '<div id="lobby-download" hidden><label for="lobby-progress" role="status"></label><span></span><progress id="lobby-progress"></progress></div>'+
    partyNotice(hint)+'<div class="actions">'+
    (host?back():button('Leave party','leave'))+button('My controls','help')+button('Settings','settings')+ready+launch+'</div></section>'
}
function showRoom(prev){
  const room=online?.room,step=room?.step
  if(!room||room.host!==online.id||room.players.length<2||prev&&prev.step!==step){
    manageParty=false;kickTarget=null
  }
  if(kickTarget!==null&&!room.players.some(p=>p.id===kickTarget))kickTarget=null
  const same=prev?.step===step&&prev?.phase==='lobby'&&screen==='room'
  const lastAction=same?menu.querySelector('.focus')?.dataset.action:null
  const input=get('party-name'),typing=input&&input===document.activeElement
  const cursor=typing?[input.selectionStart,input.selectionEnd]:null
  const saved=step==='gather'&&same&&prev.players.find(p=>p.id===online.id)?.name!==room.players[online.seat].name
  if(step==='gather'&&(!same||saved))nameDraft=room.players[online.seat].name
  page('room')
  if(kickTarget!==null)return // Keep Cancel focused even when the roster changes.
  const canStart=step==='choose'&&room.host===online.id&&room.players.every(p=>p.ready)
  const desired=canStart?'start':step==='gather'&&room.players[online.seat].name&&room.host===online.id?'lock':
    lastAction||(step==='choose'?'pick'+room.players[online.seat].hero:null)
  const btns=[...menu.querySelectorAll('button:not(:disabled)')]
  const index=btns.findIndex(b=>b.dataset.action===desired)
  if(index>=0)setFocus(index)
  const entry=get('party-name')
  if(entry&&typing&&!saved){
    entry.focus({preventScroll:true})
    entry.setSelectionRange(...cursor)
  }
}
const localCreations=new Map()
let localArtSerial=0
let divineView=null,wandTrails=null,levelView=null
const god=godMode((seat,code,cost)=>{
  if(code===37)sound('gather',hero,.8)
  else if(code)sound('learn')
  const custom=typeof code==='object'
  if(online){
    // Input echoes arrive after the button edge. Reserve each spend until
    // that exact seat's next cast frame reaches the local simulation.
    if(custom)online.pendingMana.push(cost)
    online.send('summon',{run:online.room.run,scene:online.room.scene,...(custom?{design:code}:{code})})
  }else if(custom){
    const active=new Set([...data.subarray(3564,3568),...data.subarray(3648,3652)])
    for(let i=0;i<data[8192];i++)active.add(data[8202+17*i])
    // Both couch players can cast between snapshots. Keep the last two
    // assignments alive even if neither has appeared in the frame yet.
    for(const key of localCreations.keys())if(key<localArtSerial-1&&!active.has(key))localCreations.delete(key)
    const key=++localArtSerial
    localCreations.set(key,code)
    invokeCreation(core,seat,firstCreation,code,key)
  }else core.invoke(seat,code)
},()=>online?.pendingMana.reduce((sum,cost)=>sum+cost,0)??0)
function readSummon(typed=false){
  if(!god.enabled)return
  const active=screen==='play'&&!flight&&(!online||online.connected&&loaded&&!online.room.loadingScene)
  god.update(active,data,keys.has(bindings(keyboardId).summon),buttons,localPlayers===2?secondButtons:null,typed)
}
function clearRun(){
  if(online)online.history=null
  previewMotion.reset()
  stopWarming()
  returnAt=0
  ++session;loaded=false;command=storyTicks=0;release();resetInput()
  get('loading').hidden=true;clearHUD();networkBadge.textContent=''
}
function leaveRoom(message=''){
  manageParty=false;kickTarget=null
  online?.close();online=null;clearRun()
  useControlProfile()
  ;({localPlayers,hero,map,chapter}=previousLocal)
  menuTrail.length=0;returnTo='home'
  networkError=message
  if(message)showRoom()
  else page('home')
}
function partyAction(action){
  if(action==='online'){
    previousLocal={localPlayers,hero,map,chapter}
    networkError='';localPlayers=1
    online=joinRoom(roomChanged,leaveRoom)
    online.onRepair=lastBeat=>{
      storyTicks=online.history.storyTicks
      if(data[1870]!==lastBeat&&screen!=='loading')presentStoryBeat()
    }
    showRoom();return
  }
  const n=online,r=n?.room
  if(r?.phase==='lobby'&&n.id===r.host){
    if(kickTarget!==null){
      const id=kickTarget
      kickTarget=null
      if(action==='confirm-kick'&&n.connected)n.send('kick',{id})
      page('room')
      return
    }
    if(action==='manage-party'||manageParty&&action==='back'){
      manageParty=action==='manage-party'
      page('room')
      return
    }
    if(action.startsWith('kick-')){
      const id=Number(action.slice(5))
      if(id!==n.id&&r.players.some(p=>p.id===id)){kickTarget=id;page('room')}
      return
    }
  }
  if(action==='back'&&r?.phase==='lobby'&&r.step!=='gather'){
    if(n.id===r.host)n.send('back')
    return
  }
  if(action==='back'||action==='leave'||action==='home')return leaveRoom()
  if(!r||!n.connected)return
  if(action==='resume')page('play')
  // Bind a click to what was on screen, even if another player advances first.
  else if(action==='cross')command=32|(crossingCue<<10)
  else if(action==='story-skip'||action==='story-next')command=(action==='story-next'?16:32)|(data[1870]<<10)
  else if(action==='end')n.send('end',{run:r.run})
  else if(action==='name'){
    if(!nameDraft.trim()){
      get('net-error').textContent='Enter your name to join the party.'
      get('party-name').focus()
      return
    }
    n.send('name',{name:nameDraft.trim()})
  }
  else if(action==='lock')n.send('lock',{count:r.players.length})
  else if(action==='settings'||action==='help')openSection(action)
  else if(action==='survival'||action==='adventure'){
    const adventure=action==='adventure'
    n.send('mode',{map:adventure?3:r.map===3?0:r.map,chapter:adventure&&r.map===3?r.chapter:1})
  }
  else if(action==='start')n.send('start')
  else if(action==='force-start'&&n.id===r.host&&r.step==='choose')n.send('start',{force:true})
  else if(action==='ready')n.send('ready',{ready:!r.players[n.seat].ready})
  else if(action.startsWith('pick'))n.send('pick',{hero:+action.at(-1)})
  else if(action.startsWith('map'))n.send('mode',{map:+action.at(-1),chapter:1})
  else if(action.startsWith('chapter'))n.send('mode',{map:3,chapter:+action.at(-1)})
}
function roomChanged(prev){
  const n=online,r=n.room
  if(!r)return
  if(loaded&&screen==='loading'&&r.phase!=='lobby')loading.ready(r)
  if(r.phase==='lobby'){
    useControlProfile(r.players[n.seat]?.name)
    if(prev&&prev.phase!=='lobby')clearRun()
    // Ready/roster updates must not steal a guest's controls or settings.
    prepareLobby()
    if(returnTo==='room'&&sectionPages.includes(screen)&&r.step!=='gather')return
    if(prev===undefined&&get('net-error')){get('net-error').textContent=n.message;return}
    showRoom(prev)
  }else if(r.phase==='loading'){
    if(prev?.run!==r.run){
      manageParty=false;kickTarget=null
      pendingBind=null;bindStatus=''
      stopWarming(true)
      hero=n.ids[n.seat];map=r.map;chapter=r.chapter
      loaded=false;n.openAt=Infinity;n.firstLineAt=0;n.loadingScene=null;menu.innerHTML='';start()
    }else if(loaded&&!r.players[n.seat].ready)n.send('loaded',{run:r.run})
  }else if(r.phase==='play'&&screen==='loading'&&loaded){
    if(n.loadingScene&&r.scene!==n.loadingScene.scene){
      // The ready message may have been in flight when Wi-Fi dropped.
      if(!r.loadingScene||!r.players[n.seat].ready)n.send('scene',{...n.loadingScene,loaded:true})
    }else if(!r.loadingScene){
      n.loadingScene=null
      n.openAt=performance.now()+(flight?.cinematic?r.movieDelay:0)
    }
  }
}
function loadTogether(scene,frame){
  const n=online
  n.loadingScene={run:n.room.run,scene,tick:frame.getUint32(0,true)}
  n.send('scene',n.loadingScene)
  loaded=false
  start(scene===1,scene!==1)
}
function playable(){
  stopWarming()
  loading.ready(online?.room)
  if(online){
    loaded=true
    if(online.loadingScene)online.send('scene',{...online.loadingScene,loaded:true})
    else online.send('loaded',{run:online.room.run})
    return
  }
  last=performance.now();page('play')
}
function sharedMovie(){
  return flight?flight.cinematic:screen==='story'||screen==='pursuit'||
    ((map===1||map===4)&&(data[1850]===11||data[1850]===12))||(map===2&&data[3105])||(map===4&&(data[3281]>0||data[3413]||[2,7,9].includes(data[1850])))
}
function networkFrame(dt,time){
  const n=online,r=n.room
  if(!r||r.phase==='lobby')return
  const missing=r.players.findIndex(p=>!p.online)
  const text=!n.connected?'Reconnecting…':n.outOfSync?'Party out of sync · Restart the run':missing>=0&&r.phase==='play'?r.players[missing].name+' disconnected · Match continues':screen==='loading'?'':showFPS?n.stats:''
  if(networkBadge.textContent!==text)networkBadge.textContent=text
  if(!loaded||r.phase!=='play')return
  if(screen==='loading'){
    if(!n.connected||n.loadingScene||performance.now()<n.openAt)return
    get('loading').hidden=true
    last=time;page('play')
  }
  // The trigger tick began in gameplay, before sharedMovie() was true.
  // Stage its first line on the same presentation clock as later lines.
  if(n.firstLineAt){
    if(performance.now()<n.firstLineAt)return
    n.firstLineAt=0
    presentStoryBeat()
  }
  if(['over','lost','victory'].includes(screen)){
    n.queue.length=0
    // Keep the result visible briefly. The host moves every screen together,
    // including a client still in the pause menu or catching up after a drop.
    if(!returnAt)returnAt=time+2400
    if(n.id===r.host&&n.connected&&time>=returnAt){
      n.send('finished',{run:r.run})
      returnAt=time+2000
    }
    return
  }
  let follow=false
  if(flight)sendFlight(n,screen==='play'?flightInput()[0]:{},command,flight.stage)
  else if(screen==='play')follow=simulate(dt,time)
  else n.input(0,0,yaw*32768/Math.PI,pitch,-1,command|(firstPerson?0:512))
  command=0
  // A bounded catch-up avoids a runaway rendering stall after a chapter load.
  const now=performance.now()
  for(let i=0;i<12&&n.queue.length;i++){
    // Fast connections hold only cinematic ticks. Keep combat and movement
    // responsive and process late or replayed ticks without any extra wait.
    if(r.movieDelay&&sharedMovie()&&n.queue[0].received+r.movieDelay>now)break
    const frame=n.queue.shift()
    if(flight){
      const result=flight.onlineStep(n.ids.map((_,j)=>flightSeat(frame,j,flight.stage)))
      if(result==='won'){chapter=3;loadTogether(3,frame);return}
      if(result==='veil')chapter=4
      if(result==='complete'||result==='lost'){page(result==='complete'?'victory':'lost');return}
    }else if(screen==='pursuit'){
      const skip=n.ids.some((_,j)=>(frame.getUint16(12+j*10,true)&0x3c60)===(32|(crossingCue<<10)))
      if(crossing.draw(1/30)||skip){loadTogether(2,frame);return}
    }else{
      const beat=data[1870]
      storyTicks=n.history.step(frame)
      watch?.observe(data)
      if(frame.getInt8(11+10*n.seat)>=48)n.pendingMana.shift()
      if(n.ids.length>1&&n.history.tick%150===0)n.check(n.history.tick,n.history.digest())
      if(map===3&&meadowScene!==!!data[1980]){saveCareer();loadTogether(1,frame);return}
      if(data[12]){
        for(let j=0;j<data[12];j++)if(data[800+j*8]===15){
          syncActors(0)
          if(firstPerson)poseHands(follow)
          break
        }
        events()
      }
      if(map===4&&data[1871]){saveCareer();updateEndlessRecord();page('victory');return}
      if(data[1870]!==beat||data[1871]){
        storyTicks=0
        if(timedStory())for(let j=4;j<actors.length;j++)if(actors[j])actors[j].root.visible=false
        if(!beat&&data[1870]&&frame.received+r.movieDelay>now){
          n.firstLineAt=frame.received+r.movieDelay
          return
        }
        presentStoryBeat()
      }
      if(data[9]){saveCareer();updateEndlessRecord();sound('over');page('over');return}
    }
  }
  if(flight)flight.draw(0,[],firstPerson,showFPS?fps:0)
  else if(screen==='play'||screen==='pause')drawGround(dt,follow,false)
  if(screen==='pause')pauseChart?.update(data)
}

let releaseSlot=null
function endLocalSession(){
  releaseSlot?.()
  releaseSlot=null
}
if(hosted)window.addEventListener('pagehide',()=>{
  if(releaseSlot){endLocalSession();clearRun();page('home')}
})
let pauseChart=null,watch=null,recount=null
function page(name,selected=0){
  pauseChart=null
  if(map===4&&['home','over','victory','room','loading'].includes(name))stopVoice()
  if(name!=='play'&&god.enabled)god.cancel()
  if(releaseSlot&&['home','choose','over','lost','victory'].includes(name))endLocalSession()
  if(bookPreview){
    if(name==='book')return
    bookPreview.dispose();bookPreview=null
  }
  if(name==='choose'&&screen!=='choose')resetLobby()
  if((screen==='story'||screen==='pursuit')&&screen!==name)stopVoice()
  screen=name
  const room=name==='room'?online?.room:null
  const warming=online?.room?.phase==='lobby'?online.room:null
  const portraitCount=warming?warming.players.length:
    name==='room'||name==='home'||name==='choose'||sectionPages.includes(name)&&returnTo==='home'?localPlayers:0
  warmPortraits(portraitCount,warming?online.ids:lobbyPicks,warming?.step==='gather')
  if(room?.step==='choose'&&!manageParty&&kickTarget===null){
    preview(true,online.ids,room.map===3&&room.chapter===2?5:room.map,room.players)
  }else preview(name==='choose',lobbyPicks.slice(0,localPlayers),map===3&&chapter===2?5:map)
  if(name!=='help'){pendingBind=null;bindStatus=''}
  resetInput()
  if(name==='play'){
    frameBudget.reset();gpuBudget?.reset()
    if(meadowScene)arena?.refreshSigns?.()
    menu.innerHTML=''
    if(!pad&&!flight)capture()
    return
  }
  if(document.pointerLockElement)document.exitPointerLock()
  const inGame=['pause','over','story','victory','pursuit','lost'].includes(name)||(sectionPages.includes(name)&&returnTo==='pause')
  get('art').hidden=inGame
  menu.className=name==='story'||name==='pursuit'?'story-overlay':inGame?'dim':''
  const browsingPartner=name==='book'&&bookSeat===1&&localPlayers===2&&inGame
  const h=heroes[name==='book'?(inGame?(browsingPartner?secondHero:hero):guideHero):hero]||heroes[0]
  let html=''
  if(name==='room'||online&&['pause','lost','over','victory'].includes(name))html=onlinePanel(name)
  else if(name==='unavailable'){
    html='<section class="panel compact"><h2>Game unavailable</h2><p role="alert">'+escapeText(networkError)+'</p><nav>'+button('Main menu','home')+'</nav></section>'
  }else if(name==='home'){
    clearHUD()
    html=titleMenu('Endless Vigil',modeButtons()+(hosted?button('Online party','online'):'')+button('Guides','guides')+button('Settings','settings')+button('Feature Request','feature'))+
      '<footer>'+endlessRecords()+'<span>'+(consoleView?'Xbox graphics · ':'')+presets[pad?padId:keyboardId]+'</span></footer>'
  }else if(name==='choose'){
    html=choosePanel()
  }else if(name==='guides'){
    html='<section class="panel compact"><h2>Guides</h2><nav>'+button('Spellbook','book')+button('Shard guide','shards')+'</nav><div class="actions">'+back()+'</div></section>'
  }else if(name==='settings'){
    const option=(title,value,action,changeable)=>'<button data-action="'+action+'" class="god-option"'+(changeable?'':' disabled')+'><span>'+title+'</span><b>'+escapeText(value)+'</b></button>'
    const generation=god.enabled?'<div class="god-options">'+
      option('Mana limit',god.limit,'god-limit',true)+
      option('Model',god.model,'god-model',god.multipleModels)+
      option('Thinking level',god.thinking,'god-thinking',god.multipleLevels)+
      (god.hasPlan?'<div class="god-usage"><span>Using ChatGPT plan</span><a href="https://chatgpt.com/settings/usage" target="_blank" rel="noopener noreferrer">Manage usage ↗</a></div>':'')+
      '<small class="god-help">Hold '+keyLabel(bindings(keyboardId).summon,keyboardId)+' or '+keyLabel(bindings(padId).summon,padId)+' to speak. Tap '+keyLabel(bindings(padId).summon,padId)+' to cast. '+keyLabel(bindings(padId).godPrev,padId)+' / '+keyLabel(bindings(padId).godNext,padId)+' cycle your God Mode spells. Press / to type or recall. '+god.help+'</small></div>':''
    html='<section class="panel compact settings"><h2>Settings</h2><nav>'+perspective()+
      button('Endless auto aim · '+aimModes[autoAim],'auto-aim')+
      (online&&firstPerson?button('Movement preview · '+(motionEnabled?'On':'Off'),'motion-preview'):'')+
      button('God Mode · '+(god.enabled?'On':'Off')+' · Pilot','god-mode')+generation+
      button('Controls','help')+button('Music · '+musicName(),'music')+button(muted?'Sound · Off':'Sound · On','mute')+
      (!inGame&&!online?button('Reset Adventure','reset-progress'):'')+'</nav><div class="actions">'+back()+'</div></section>'
  }else if(name==='reset-progress'){
    html='<section class="panel compact"><h2>Reset Adventure?</h2><p>This clears completed levels, XP and unlocked spells for all four wizards on this device. Endless records and settings stay intact.</p><div class="actions">'+button('Cancel','cancel-reset')+button('Reset Adventure','confirm-reset')+'</div></section>'
  }else if(name==='shards'){
    const gates=maps[guideMap].gates.slice().sort((a,b)=>a.cost-b.cost)
    const rows=gates.map(gate=>'<div class="row"><strong>'+gate.name+'</strong><small>'+gate.cost+' shards</small></div>').join('')
    html='<section class="panel wide"><h2>Shard guide</h2>'+guideTabs('guide-map',maps,guideMap)+
      (guideMap===4?'<p>Follow the gold marker to the Crown of Noon. Spend 75 shards to wake the Bell Prior. To recover 2 HP a second, sprint around the eastern rocks or link Pearl Arcade (15 shards) with Manta Quay (25) for a longer loop. Find Brine in the Indigo Loom and jump the tide while riding to double your stampede damage.</p><p>Zombies drop 0 or 1 shard. Brutes and Bell Divers drop 4 or 5. The Ink Regent carries an ivory key every fourth wave. After dawn, lure the Glass Newt onto a brass dial for double damage. It carries another key. Take it to the chest for a free draw. After landing, survive two more waves and defeat The Last Hour to face the risen guardians. Defeat the Last Hour a second time to restore Astra’s World and win. Your spells, levels, keys, pearls and shards carry over. Catch the tide on a brass dial to earn shards and mana for the whole party. Change dials on consecutive tides to raise the reward. The first three guardians drop 10–12 shards, the Syzygy 50–60 and the Last Astronomer 75–90.</p>':
      '<p>Zombies drop 0 or 1 teal shard and brutes drop 4 or 5, with equal odds. Dragons drop 10–12, Big Mamma 50–60 and Big Daddy 75–90. The Cursed Ent drops 55. Each Survival shard comes with a blue orb worth 1 mana. In Adventure, each cave enemy has a 50% chance to drop one orb. Walk over your drops within 3 minutes. Orbs wait if your mana is full.</p>')+
      '<div class="kicker section">Area unlocks</div><div class="grid">'+rows+'</div>'+
      '<p><b>Mystery chest · 400 shards per draw.</b> Learn one of your missing chest spells. After all three, each draw adds 15% of base spell damage for this run.</p>'+
      '<p>The altar, relic and mount are free to use once you reach them. Shards last for the current run. Casting uses a separate mana pool.</p>'+
      '<div class="actions">'+back()+'</div></section>'
  }else if(name==='book'&&!inGame){
    menu.innerHTML=bookMarkup()
    menu.className='book-menu'
    bookPreview=openBook(menu.querySelector('.codex'),gameModule,careers,illustratedHands,waitImages,god)
    setFocus(5)
    return
  }else if(name==='book'){
    const spells=h.spells.map((s,i)=>{
      const learned=data[browsingPartner?2405:5]&(1<<i)
      const source=i<3?'Starter':i<7?'Level '+2*(i-2):'Chest only'
      return '<div class="row"><small>'+(learned?'✓ ':'')+source+' · '+s.cooldown+'s · '+core.spellManaCost(i)+' mana</small><strong style="color:'+(i>=7?'#ffd287':h.color)+'">'+((i+1)%10)+' &nbsp;'+s.name+'</strong><p><span class="book-category" data-kind="'+s.category+'">'+s.category+'</span> '+s.description+'</p></div>'
    })
    html='<section class="panel wide"><h2>'+h.name+'’s spellbook</h2>'+'<div class="category-guide">'+Object.entries(categories).map(([key,value])=>'<span><b class="book-category" data-kind="'+key+'">'+key+'</b> '+value+'</span>').join('')+'</div><div class="grid">'+spells.join('')+'</div><div class="actions">'+back()+'<span class="tag">1–0 cast directly &nbsp; · &nbsp; '+keyLabel(bindings(pad?padId:keyboardId).next,pad?padId:keyboardId)+' to equip</span></div></section>'
  }else if(name==='help'){
    html=controlsView({id:preset,bindings:bindings(preset,controlSeat),selected:pendingBind,status:bindStatus,seat:controlSeat,player:online?.room.players[online.seat].name})
  }else if(name==='story'){
    clearHUD()
    const line=caption(data[1870],heroes[online?.ids[0]??hero].name)
    voiceLine(line.speaker,line.line)
    html='<div class="story-sub"><h3>'+line.speaker+'</h3><p>'+line.line+'</p><div>'+button('Continue','story-next')+button('Skip scene','story-skip')+'</div></div>'
  }else if(name==='pursuit'){
    clearHUD()
    const line=localPlayers===2?'Take the other gate. We’ll cut him off at the summit.':'That’s the storm peak. I know a shorter way.'
    const speaker=heroes[online?.ids[0]??hero].name
    voiceLine(speaker,line)
    html='<div class="story-sub"><h3>'+speaker+'</h3><p>'+line+'</p>'+button('Skip scene','cross')+'<span class="tag"> · '+(progress.saved?'Level 1 saved':'Session only')+'</span></div>'
  }else if(name==='lost'){
    clearHUD()
    html='<section class="panel compact"><div class="kicker">Level 2 · Stormflight</div><h2>Aster slipped away</h2><p>'+(flight.race.reason==='timeout'?'Time ran out. Your unicorn accelerates automatically. Fire while locked on to close the gap.':'Your flight ended in the storm.')+'</p><nav>'+primary('Retry level 2','start')+button('Main menu','home')+'</nav></section>'
  }else if(name==='victory'&&map===4){
    clearHUD()
    html='<section class="panel compact"><div class="kicker">Victory · Both cycles complete</div><h2>Astra’s World</h2><p>The clock strikes once. A forest grows where the seven pilgrims stood.</p><div class="actions">'+button('Main menu','home')+primary('Play again','start')+'</div></section>'
  }else if(name==='victory'){
    clearHUD()
    html='<section class="panel compact"><div class="kicker">Level 4 complete</div><h2>Beyond the Veil</h2><p>The three echoes point north. Aster’s trail continues beyond the mountains. '+(progress.saved?'Progress saved.':'Progress is only available this session.')+'</p><div class="actions">'+button('Main menu','home')+primary('Play again','start')+'</div></section>'
  }else if(name==='pause'&&flight&&chapter>=3){
    html='<section class="panel compact"><div class="kicker">Level '+chapter+' · '+(chapter===3?'The Last Draw':'Beyond the Veil')+'</div><h2>Adventure paused</h2><p>'+flight.controls()+'</p><nav>'+primary('Resume','resume')+button('Settings','settings')+button('Restart level '+chapter,'start')+button('Main menu','home')+'</nav></section>'
  }else if(name==='pause'&&flight){
    html='<section class="panel compact"><div class="kicker">Level 2 · Stormflight</div><h2>Flight paused</h2><p>'+(flight.race.phase==='race'?'Reach 0 m before time runs out. Your unicorn accelerates automatically. Cast when locked on to slow Aster.':'The timer has stopped. Defeat Aster and Vyr to win.')+'</p><p>'+flight.controls()+'</p><nav>'+primary('Resume','resume')+button('Settings','settings')+button('Restart level 2','start')+button('Main menu','home')+'</nav></section>'
  }else if(name==='pause'||name==='over'){
    const paused=name==='pause'
    html='<section class="panel compact"><div class="kicker">'+selectedArena().name+'</div><h2>'+(paused?'Vigil paused':'The veil falls')+'</h2><p>'+(map===3?(meadowScene?meadow.name:chambers[data[1869]]):'Wave '+data[0])+' &nbsp; · &nbsp; '+data[4]+' slain &nbsp; · &nbsp; '+core.playerXP(0)+' XP</p><nav>'+(paused?primary('Resume','resume')+button('Guides','guides')+button('Settings','settings'):primary('Try again','start')+button('Change wizard','choose'))+button('Main menu','home')+'</nav></section>'
  }
  menu.innerHTML=html
  if(name==='pause'&&map===4&&data)pauseChart=addChart(menu,data,null,watch?.witness)
  if(name==='over'&&map===4&&watch)addChart(menu,data,watch.ending(data))
  if(name==='room')updateDownloads()
  setFocus(selected)
  if(name==='choose')updateWizardRow()
}
const timedStory=()=>data[1875]===1||data[1875]===3
// Gameplay places the local wizard first. Stage shared scenes in seat order.
let storyCast
function presentStoryBeat(){
  if(online)syncActors(0)
  storyCast=online?online.ids.map((_,i)=>actors[i===0?online.seat:i===online.seat?0:i]):actors
  if(partnerCamera){
    sizeFilm(false);overhead.enabled(false)
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
    actors[0].root.visible=true;actors[1].root.visible=true
    hands.root.visible=false;partnerHands.root.visible=false
    partnerCast.update({stage:0})
  }
  storyTime=0
  const beat=data[1870]
  if(beat===6)sound('vial')
  if(beat===7)sound('transfigure')
  if(beat===8)sound('gather',3,1.8)
  if(beat===9)sound('blink')
  if(beat===10)sound('gate')
  if(!beat)yaw=Math.atan2(data[1851]-data[32],data[33]-data[1852])
  if(data[1871]){
    aster.update(data,0);storyCamera(camera,aster,storyCast,10,2,arena.blocks,data)
    if(film)film.draw(scene,3);else renderer.render(scene,camera)
    startPursuit()
  }else page(beat?'story':'play')
}
function flightControls(){
  function hints(id,seat){
    const layout=bindings(id,seat),key=a=>keyLabel(layout[a],id)
    const pad=isPad(id)
    const move=pad?'Left stick':['forward','left','back','right'].map(key).join('')
    return move+' fly  ·  '+key(pad?'focus':'jump')+' drift  ·  '+key('primary')+' cast  ·  '+
      key('ward')+' defend  ·  '+key('special')+' cast equipped  ·  '+key('prev')+'/'+key('next')+' cycle'
  }
  if(localPlayers===2)return hints(keyboardSeat?keyboardId:padId,0)+'   /   '+hints(padId,1)
  return hints(pad?padId:keyboardId,0)
}
function ringFeedback(seat){
  if(online&&seat!==online.seat)return
  const controller=localPlayers===1
    ?(!pad?null:controllerSeats.available[0])
    :keyboardSeat?(seat?controllerSeats.available[0]:null):controllerSeats.seats[seat]
  // Haptics are optional. Some Bluetooth drivers expose an actuator that
  // rejects the effect, so the sound and catch feedback are independent.
  try{
    const rumble=controller?.vibrationActuator
    const result=rumble?.playEffect?.('dual-rumble',{duration:80,weakMagnitude:.52,strongMagnitude:.18,startDelay:0})
    result?.catch(()=>{})
  }catch{}
}
// Preserve Adventure shortcuts only when they don't displace a custom key.
function flightAction(code){
  const action=actionFor(code,keyboardId)
  if(action==='basic'||code==='KeyF'&&(!action||action==='use'))return 'primary'
  if(code==='Mouse2'&&action==='focus'||code==='KeyJ'&&!action&&chapter===3)return 'ward'
  return action
}
function flightKey(k){
  if(k==='Enter'&&flight.cinematic){if(online)command=16;else flight.skip();return}
  const action=flightAction(k)
  if(action==='pause'){pause();return}
  if(flight.cinematic)return
  // Fast taps may begin and end between animation frames.
  if(chapter===3){
    if(action==='primary'){emberPresses++;leftTaps++}
    if(action==='ward'){
      rightTaps++
      if(online&&flight.stage==='duel')flightSlot=1
    }
  }
  if(chapter!==2)return
  if(action==='prev'||action==='next')flightCycle=action==='prev'?-1:1
  else if(k.startsWith('Digit'))flightSlot=(Number(k[5])+9)%10
  else if(action==='primary')flightSlot=0
  else if(action==='ward')flightSlot=1
  else if(action==='special')flightSpecial=true
}
function flightInput(){
  function xbox(move,b,cycle,seat){
    const layout=bindings(padId,seat),index=a=>Number(layout[a].slice(3))
    const cast=b[index('primary')],focus=b[index('focus')]
    const input={x:move[0],y:-move[1],left:focus,right:cast,drift:focus,cast,guard:b[index('ward')],special:b[index('special')],cycle}
    const look=seat?secondLook:padLook
    if(chapter===3&&Math.hypot(...look)>.18)input.aim=Math.atan2(look[0],-look[1])
    if(online){
      // Track taps by action even when LT and RT have been reassigned.
      input.leftTaps=Number(!!pressedEdges[index('focus')])
      input.rightTaps=input.presses=Number(!!pressedEdges[index('primary')])
      const ward=pressedEdges[index('ward')]
      if(chapter===2)input.slot=ward?1:input.presses?0:-1
      else if(chapter===3&&flight.stage==='duel'&&ward)input.slot=1
    }
    return input
  }
  let first
  if(localPlayers===2?keyboardSeat:!pad){
    const layout=bindings(keyboardId),held=a=>Number(keys.has(layout[a]))
    const alias=(code,a)=>keys.has(code)&&flightAction(code)===a
    first={presses:emberPresses,leftTaps,rightTaps,x:held('right')-held('left'),y:held('forward')-held('back'),
      drift:held('jump'),cast:held('primary')||alias('KeyF','primary')||alias('KeyZ','primary'),
      guard:held('ward')||alias('Mouse2','ward'),special:flightSpecial||held('special'),cycle:flightCycle,slot:flightSlot}
    if(overheadMouse&&chapter===3)first.aim=flight.mouseAim(mousePoint)
  }else first=xbox(padMove,buttons,flightCycle,0)
  const inputs=localPlayers===2?[first,xbox(secondMove,secondButtons,partnerCycle,1)]:[first]
  flightSpecial=false;flightSlot=-1;flightCycle=partnerCycle=0
  emberPresses=leftTaps=rightTaps=0
  return inputs
}
function startPursuit(){
  if(online)online.history=null
  saveCareer()
  progress.complete(1);chapter=2
  overhead?.enabled(false)
  aster.root.visible=false;hands.root.visible=false
  if(partnerHands)partnerHands.root.visible=false
  crossing=pursue(scene,online?storyCast:actors,(online?.ids??partyIds()).map(id=>heroes[id]),camera)
  page('pursuit')
}
function act(action,seat=editingSeat){
  if(!action||screen==='loading'||online&&['over','lost','victory'].includes(screen))return
  wake();sound('select')
  if(action==='pearl-voices'){pauseChart?.voices?.toggle();return}
  if(action==='feature'){showRequests(hosted);return}
  if(action==='online'||screen==='room'||(online&&!sectionPages.includes(screen)))return partyAction(action)
  if(action==='cross'){start(false,true);return}
  if(/^chapter[1-4]$/.test(action)){chapter=Number(action.at(-1));page('choose',focus);return}
  if(action==='confirm-reset'||action==='cancel-reset'){
    if(action==='confirm-reset'){
      progress.reset(careers);chapter=1
      if(location.hash==='#sky')location.hash='adventure'
    }
    page('settings');return
  }
  if(sectionPages.includes(action)){openSection(action);return}
  if(action==='book-lab'){bookPreview.playground(true);setFocus(0);return}
  if(bookPreview?.lab){
    if(action==='back'||action==='lab-exit'){bookPreview.playground(false);setFocus(15);return}
    if(action.startsWith('lab-')){bookPreview.lab.handle(action);return}
  }
  if(bookPreview&&action.startsWith('guide-hero')){
    guideHero=Number(action.at(-1));bookPreview.select(guideHero);setFocus(guideHero+1);return
  }
  if(bookPreview&&action.startsWith('book-cast')){
    const slot=Number(action.at(-1));bookPreview.cast(slot);setFocus(5+slot);return
  }
  if(action==='book-view'){bookPreview.toggle();return}
  if(action==='book-replay'){bookPreview.replay();return}
  if(action.startsWith('guide-map')){
    guideMap=Number(action.at(-1))
    page(screen,focus);return
  }
  if(action==='story-next'||action==='story-skip'){
    core.advance(0,0,0,0,0,0,-1,action==='story-skip'?32:16);events()
    presentStoryBeat();return
  }
  if(screen==='choose'&&/^hero[0-3]$/.test(action)){confirmWizard(seat,Number(action.at(-1)));return}
  if(screen==='choose'&&action.startsWith('edit-seat-')){
    editingSeat=Number(action.at(-1))-1
    page('choose',lobbyCursors[editingSeat]);return
  }
  if(['players','cpu-fill','seats'].includes(action)){
    if(action==='players'){
      localPlayers=localPlayers===1?2:1;lobbyPicks[1]=-1;lobbyCursors[1]=1;editingSeat=0;lobbyMessage=''
    }
    if(action==='cpu-fill')cpuFill=!cpuFill
    partnerDirection=0;partnerRepeatAt=0
    if(action==='seats')keyboardSeat=!keyboardSeat
    saveParty();page('choose',focus);return
  }
  if((action==='start'||action==='resume')&&!partyReady()){
    if(action==='resume'){const line=menu.querySelector('p');if(line)line.textContent=inputStatus()}
    return
  }
  if(action==='adventure'){clearHUD();release();map=3;chapter=Math.min(4,progress.cleared+1);page('choose');return}
  if(action.startsWith('preset-')){
    if(action!=='preset-xbox')controlSeat=0
    usePreset(action.slice(7));pendingBind=null;bindStatus='';page('help',focus)
  }else if(!online&&isPad(preset)&&/^control-seat-[01]$/.test(action)){
    controlSeat=Number(action.at(-1));pendingBind=null;bindStatus='';page('help',focus)
  }else if(action.startsWith('bind-')&&Object.hasOwn(bindings(preset),action.slice(5))){
    pendingBind=action.slice(5);bindStatus='';page('help',focus)
  }else if(action==='cancel-bind'){pendingBind=null;bindStatus='';page('help',focus)}
  else if(action==='reset-controls'){resetPreset(controlSeat);pendingBind=null;bindStatus='Default bindings restored.';page('help',focus)}
  else if(action==='perspective'){
    firstPerson=!firstPerson
    try{localStorage.nightwardView=firstPerson?'first':'third'}catch{}
    if(!flight&&screen==='settings'&&returnTo==='pause'){core.setSharedCamera(Number(!firstPerson));schoolMagic?.view(firstPerson);render(0,false)}
    page(screen,focus)
  }else if(action==='god-mode'){
    god.toggle();page(screen,focus)
  }else if(action==='god-model'||action==='god-thinking'||action==='god-limit'){
    god.cycle(action);page(screen,focus)
  }else if(action==='motion-preview'){
    motionEnabled=!motionEnabled
    try{localStorage.nightwardMotion=motionEnabled?'preview':'off'}catch{}
    page(screen,focus)
  }else if(action==='auto-aim'){
    autoAim=(autoAim+1)%aimModes.length
    try{localStorage.nightwardEndlessAim=aimModes[autoAim]}catch{}
    page(screen,focus)
  }else if(action==='hand-style'){
    illustratedHands=!illustratedHands;prepareLobby()
    try{localStorage.nightwardHandStyleV2=illustratedHands?'illustrated':'modeled'}catch{}
    if(!flight&&scene&&screen==='settings'&&returnTo==='pause'){attachHands();render(0,false)}
    page(screen,focus)
  }else if(action==='back'){
    if(screen==='choose')page('home')
    else if(sectionPages.includes(screen))backFromSection()
    else page('home')
  }else if(action.startsWith('map')){
    map=Number(action.at(-1));page('choose')
    const target=[...menu.querySelectorAll('button:not(:disabled):not([data-player="2"])')].findIndex(b=>b.dataset.action===action)
    if(target>=0)setFocus(target)
  }
  else if(action==='music'){changeMusic();prepareLobby();page(screen,focus)}
  else if(action==='mute'){muted=mute();page(screen,focus)}
  else if(action==='resume')page('play')
  else if(action==='start'){
    if(screen==='choose'){
      if(!picksReady()||!partyReady())return
      hero=lobbyPicks[0];secondHero=localPlayers===2?lobbyPicks[1]:(hero+1)%heroes.length
    }
    start()
  }
  else{
    if(action==='home'||action==='choose'){
      clearHUD();release()
      if(map===3&&(action==='home'||screen==='home'))map=0
    }
    page(action)
  }
}
function capture(){
  if(localPlayers===2&&!firstPerson)return
  if(!canvas.requestPointerLock||document.pointerLockElement)return
  try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
}
function pause(){if(screen==='play')page('pause')}
menu.addEventListener('click',e=>{
  pad=false
  const physical=e.target.closest('[data-physical]')
  if(screen==='help'&&physical){
    if(pendingBind)bindingInput(physical.dataset.physical)
    else if(physical.dataset.mark)act('bind-'+physical.dataset.mark)
    return
  }
  act(e.target.closest('button')?.dataset.action)
})
menu.addEventListener('focusin',e=>{
  if(bookPreview?.lab&&e.target.matches('button')){
    setFocus([...menu.querySelectorAll('button:not(:disabled)')].indexOf(e.target))
  }
})
menu.addEventListener('pointermove',e=>{
  const el=e.target.closest('button')
  if(el&&!el.disabled&&el.dataset.player!=='2')setFocus([...menu.querySelectorAll('button:not(:disabled):not([data-player="2"])')].indexOf(el),editingSeat)
})
function menuInput(k,seat=editingSeat){
  if(k==='Escape'||k==='Backspace'){
    if(screen==='pursuit')act('cross')
    else if(screen==='reset-progress')act('cancel-reset')
    else if(screen==='story')act('story-skip')
    else if(screen==='victory')act('home')
    else if(screen==='pause')act(pauseChart?.voices?.open?'pearl-voices':'resume')
    else if(screen==='over')act('home')
    else if(screen!=='home')act('back')
  }else if(k==='Enter'||k==='Space')act(menu.querySelector('.focus')?.dataset.action,seat)
  else if(k.startsWith('Arrow'))moveMenuFocus(k,seat)
  else if(k==='Tab')setFocus(focus+1,seat)
}
function showSpell(slot){
  spellNotice=heroes[hero].spells[slot];spellNoticeTime=3.9
}
function equip(delta,laptop){
  if(screen!=='play')return
  const first=laptop?0:2,count=10-first
  let next=laptop?laptopSpell:spell
  do{next=first+mod(next-first+delta,count)}while(!(data[5]&(1<<next)))
  if(laptop)laptopSpell=next
  if(next>=2)spell=next
  showSpell(next)
}
function queue(slot){
  if(!(data[5]&(1<<slot))){notify('Spell locked',slot>=7?'Draw from the mystery chest':'Requires level '+2*(slot-2),1.4);return}
  if(data[1963]<core.spellManaCost(slot)){
    notify('Gathering mana','This spell needs '+core.spellManaCost(slot)+' mana',1.3)
    return
  }
  pending=slot;queuedUntil=performance.now()+230
  if(slot>=2 && slot!==spell){spell=slot;showSpell(slot)}
}
function bindingInput(code){
  if(!pendingBind)return false
  if(code==='Escape'){act('cancel-bind');return true}
  if(assign(pendingBind,code,controlSeat)){
    bindStatus=actionName(pendingBind,preset)+' → '+keyLabel(normalCode(code),preset)
    pendingBind=null
  }else bindStatus='Choose a free gameplay input or swap with another action.'
  page('help',focus);return true
}
function trigger(action,device){
  if(flight){if(action==='pause')pause();return}
  switch(action){
  case 'pause':pause();break
  case 'book':if(!online)openSection('book');break
  case 'ward':queue(1);break
  case 'special':queue(spell);break
  case 'primary':queue(device==='laptop'?laptopSpell:0);break
  case 'basic':queue(0);break
  case 'prev':equip(-1,device==='laptop');break
  case 'next':equip(1,device==='laptop');break
  case 'use':flags|=2;break
  case 'jump':flags|=1;break
  }
}
menu.addEventListener('input',e=>{
  if(e.target.id==='party-name')nameDraft=e.target.value
})
window.addEventListener('keydown',e=>{
  if(e.target.closest?.('dialog.idea'))return
  if(bookPreview?.lab){
    if(e.target.matches?.('textarea,select')){
      if(e.key==='Escape')e.target.blur()
      return
    }
    if(e.key==='Tab')return
  }
  if(e.target.id==='party-name'){
    if(!e.isComposing&&e.key==='Enter'){e.preventDefault();if(!e.repeat)act('name')}
    if(e.key==='Escape')e.target.blur()
    return
  }
  if(e.metaKey||e.ctrlKey||e.altKey)return
  const k=normalCode(e.code)
  if(['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault()
  if(e.repeat||screen==='loading')return
  pad=false
  if(pendingBind){e.preventDefault();bindingInput(k);return}
  if(k==='KeyN'){wake();changeMusic();prepareLobby();if(screen==='play')notify('Music',musicName(),1.4);else page(screen,focus);return}
  if(k==='KeyM'){muted=mute();if(screen==='settings')page(screen,focus);return}
  if(k==='KeyV'){showFPS=!showFPS;return}
  const action=actionFor(k,keyboardId)
  if(screen!=='play'){
    if(bookPreview&&(k==='Enter'||k==='Space'))e.preventDefault()
    if(bookPreview&&!bookPreview.lab&&k.startsWith('Digit'))act('book-cast'+((Number(k[5])+9)%10))
    else if(screen==='book'&&action==='book')act('back')
    else if(screen==='pause'&&action==='pause')act('resume')
    else menuInput(k)
    return
  }
  if(god.enabled&&!flight&&k==='Slash'){
    e.preventDefault();keys.clear();readSummon(true);return
  }
  keys.add(k)
  if(k==='Escape'){pause();return}
  if(flight){flightKey(k);return}
  if(k.startsWith('Digit'))queue((Number(k[5])+9)%10)
  else trigger(action,keyboardId)
  flushGroundPress(true)
})
// A resolved press can leave on the input event instead of waiting for
// another GPU frame. Only the server echo advances the online simulation.
function flushGroundPress(immediate=false){
  if(online?.connected&&loaded&&online.room.phase==='play'&&screen==='play'&&!flight&&!online.firstLineAt&&(immediate||pending>=0||flags))
    simulate(0,performance.now())
}
window.addEventListener('keyup',e=>{
  const code=normalCode(e.code)
  if(keys.delete(code))flushGroundPress(true)
})
menu.addEventListener('pointerdown',e=>{
  if(pendingBind&&!isPad(preset)&&!e.target.closest('button,[data-physical]')){
    e.preventDefault();bindingInput('Mouse'+e.button)
  }
})
function pressMouse(code,at){
  keys.add(code)
  if(flight){flightKey(code);return}
  if(code==='Mouse0'&&map!==3&&data[2049]>=0)wardClickAt=at
  else trigger(actionFor(code,keyboardId),keyboardId)
}
function commitMousePress(){
  const {code,at}=mousePress
  mousePress=null
  pressMouse(code,at)
}
function pointAtCanvas(e){
  const r=canvas.getBoundingClientRect()
  mousePoint.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height)
  overheadMouse=true
}
canvas.addEventListener('mousedown',e=>{
  if(screen!=='play')return
  if(flight?.trial)pointAtCanvas(e)
  pad=false;wake();if(!flight){capture();drag=true}
  const code='Mouse'+e.button
  const at=performance.now()
  if(flight?.stage==='duel'&&keyboardId==='mouse'&&(e.buttons&3)===3&&bindings('mouse').special==='MouseBoth'){
    // Keep charging until the primary button is released.
    keys.add('MouseBoth')
    return
  }
  if(!flight?.trial&&keyboardId==='mouse'&&(e.button===0||e.button===2)&&actionFor('MouseBoth',keyboardId)){
    if((e.buttons&3)===3){
      mousePress=null
      wardClickAt=-1
      keys.delete('Mouse0')
      keys.delete('Mouse2')
      pressMouse('MouseBoth',at)
      flushGroundPress()
    }else mousePress={code,at}
    return
  }
  pressMouse(code,at)
  flushGroundPress()
})
window.addEventListener('mouseup',e=>{
  const code='Mouse'+e.button
  // A quick single click fires on release, without waiting out the window.
  if(mousePress?.code===code)commitMousePress()
  keys.delete(code)
  if(e.button===0||e.button===2){
    if(flight?.stage==='duel'&&keys.has('MouseBoth')&&bindings('mouse').primary===code)flightSpecial=true
    keys.delete('MouseBoth')
  }
  drag=e.buttons!==0
  if(e.button===0&&wardClickAt>=0){
    if(screen==='play'&&performance.now()-wardClickAt<250)trigger(actionFor('Mouse0',keyboardId),keyboardId)
    wardClickAt=-1
  }
  flushGroundPress(true)
})
window.addEventListener('mousemove',e=>{
  if(screen==='play'&&(flight?.trial||localPlayers===2&&!firstPerson)){
    if(e.target===canvas)pointAtCanvas(e)
    return
  }
  const tracking=document.pointerLockElement===canvas||drag||(keyboardId==='laptop'&&e.target===canvas)
  if(screen==='play'&&tracking&&Math.abs(e.movementX)<500&&Math.abs(e.movementY)<500){
    const sensitivity=(keys.has(bindings(keyboardId).focus)||keys.has('KeyC')&&actionFor('KeyC',keyboardId)==='focus')?.0012:.0024
    yaw+=e.movementX*sensitivity;pitch=clamp(pitch-e.movementY*sensitivity,-.72,.5)
  }
})
window.addEventListener('wheel',e=>{
  if(!e.deltaY||e.ctrlKey||e.metaKey)return
  if(pendingBind&&preset==='mouse'){
    e.preventDefault()
    bindingInput('WheelFocus')
    return
  }
  if(screen!=='play'||keyboardId!=='mouse')return
  const action=actionFor('WheelFocus','mouse')
  if(!action)return
  e.preventDefault()
  pad=false
  if(e.deltaY<0){
    keys.add('WheelFocus')
    if(flight)flightKey('WheelFocus')
    else trigger(action,'mouse')
  }else keys.delete('WheelFocus')
},{passive:false})
// Xbox Edge exposes “Use game controls” through its native context menu.
// Keep that path open on menus, including pause. Right-click still casts in play.
window.addEventListener('contextmenu',e=>{
  if(!consoleView||screen==='play'||pendingBind)e.preventDefault()
})
window.addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&!pad)pause()})
function stick(x,y,out){
  const n=Math.hypot(x,y)
  const scale=n>.16?Math.min(1,(n-.16)/.84)/n:0
  out[0]=x*scale;out[1]=y*scale
}
function buttonActive(button,i,wasHeld){
  if(!button)return false
  // Separate trigger thresholds prevent chatter at the edge of an inhale.
  if((i===6||i===7)&&flight?.trial)return button.pressed||button.value>(wasHeld?.16:.35)
  return button.pressed||button.value>.35
}
function readPartner(controller){
  const layout=bindings(padId,1),oldScreen=screen
  for(let i=0;i<Math.max(secondButtons.length,controller?.buttons.length||0);i++){
    const b=controller?.buttons[i],active=buttonActive(b,i,secondButtons[i]),edge=active&&!secondButtons[i]
    secondButtons[i]=active
    if(!edge)continue
    const action=actionFor('Pad'+i,padId,1)
    if(oldScreen==='choose'&&i===0){confirmWizard(1,lobbyCursors[1]);continue}
    if(oldScreen==='pause'&&action==='pause'){act('resume');continue}
    if(oldScreen==='book'&&bookSeat===1&&i===1){act('resume');continue}
    if(oldScreen!=='play')continue
    if(action==='pause'){pause();continue}
    if(flight){if(action==='prev'||action==='next')partnerCycle=action==='prev'?-1:1;continue}
    if(action==='next'||action==='prev'){
      let next=secondSpell
      for(let j=0;j<8;j++){next=2+mod(next-2+(action==='next'?1:-1),8);if(data[2405]&(1<<next))break}
      secondSpell=next;secondNotice=heroes[secondHero].spells[next];secondNoticeTime=3.9
    }
    if(action==='ward')secondPending=1
    if(action==='special')secondPending=secondSpell
    if(action==='primary')secondPending=0
    if(action==='use')secondFlags|=2
    if(action==='jump')secondFlags|=1
  }
  const axes=controller?.axes||[]
  stick(axes[0]||0,axes[1]||0,secondMove);stick(axes[2]||0,axes[3]||0,secondLook)
  if(screen==='choose'){
    const x=secondMove[0],y=secondMove[1],threshold=partnerDirection?.44:.56
    const previous=secondButtons[14]||secondButtons[12],next=secondButtons[15]||secondButtons[13]
    const axis=Math.abs(x)>=Math.abs(y)?x:y
    const step=previous!==next?(previous?-1:1):Math.abs(axis)>threshold?Math.sign(axis):0
    const now=performance.now()
    if(step&&(step!==partnerDirection||now>=partnerRepeatAt)){
      stepPartner(step);partnerRepeatAt=now+(step===partnerDirection?165:400)
    }
    partnerDirection=step
  }else partnerDirection=0
  secondFocus=!!secondButtons[Number(layout.focus.slice(3))]
}
function readPad(){
  controllerSeats.poll()
  const seats=controllerSeats.seats,playing=screen==='play'
  if(localPlayers===2){
    if(screen==='choose'){
      const el=get('controller-seats'),text=inputStatus()
      if(el&&el.textContent!==text){
        el.textContent=text
        const startButton=menu.querySelector('[data-action=start]')
        if(startButton)startButton.disabled=!(picksReady()&&partyReady())
      }
    }
    if(playing&&!partyReady()){pause();const el=menu.querySelector('p');if(el)el.textContent=inputStatus()}
    const before=screen
    readPartner(keyboardSeat?controllerSeats.available[0]:seats[1])
    if(before!==screen)return
  }
  const editingPartner=screen==='help'&&isPad(preset)&&controlSeat===1
  const partnerPad=localPlayers===2&&keyboardSeat?controllerSeats.available[0]:seats[1]
  const mainPad=localPlayers===2&&keyboardSeat&&(playing||screen==='choose')?null:(localPlayers===1?controllerSeats.available[0]:seats[0])
  // A second pad can navigate its own controls. Never bind the other pad's
  // button when the requested controller is absent.
  const device=editingPartner&&(partnerPad||pendingBind)?partnerPad:mainPad
  if(!device){
    if(pad){pad=false;if(!(localPlayers===2&&keyboardSeat))pause()}
    buttons.length=pressedEdges.length=0
    padMove[0]=padMove[1]=padLook[0]=padLook[1]=0
    menuDirection=''
    return
  }
  const states=device.buttons
  let firstPress=-1,held=false
  buttons.length=pressedEdges.length=states.length
  for(let i=0;i<states.length;i++){
    const active=buttonActive(states[i],i,buttons[i])
    pressedEdges[i]=active&&!buttons[i]
    if(pressedEdges[i]&&firstPress<0)firstPress=i
    if(active)held=true
    buttons[i]=active
  }
  stick(device.axes[0],device.axes[1],padMove);stick(device.axes[2],device.axes[3],padLook)
  const moved=Math.max(Math.abs(padMove[0]),Math.abs(padMove[1]),Math.abs(padLook[0]),Math.abs(padLook[1]))
  if(screen==='home'){
    const dialog=document.querySelector('dialog.idea[open]')
    if(dialog){
      if(pressedEdges[1])dialog.close()
      const fields=[...dialog.querySelectorAll('textarea,select,input,button')].filter(el=>el.offsetHeight)
      const current=document.activeElement
      if(pressedEdges[12]||pressedEdges[13])fields[mod(fields.indexOf(current)+(pressedEdges[12]?-1:1),fields.length)]?.focus()
      if(current?.tagName==='SELECT'&&(pressedEdges[14]||pressedEdges[15])){
        current.selectedIndex=mod(current.selectedIndex+(pressedEdges[14]?-1:1),current.length)
        current.onchange()
      }
      if(pressedEdges[0])current?.click()
      return
    }
  }
  if(!pad&&(held||moved>.12)){
    keys.delete('WheelFocus')
    pad=true;wake()
    if(screen==='home')page('home',focus)
  }
  if(screen==='loading')return
  if(pendingBind&&isPad(preset)){
    if(firstPress>=0)bindingInput('Pad'+firstPress)
    return
  }
  if(screen!=='play'){
    let direction=''
    if(buttons[12])direction='ArrowUp'
    else if(buttons[13])direction='ArrowDown'
    else if(buttons[14])direction='ArrowLeft'
    else if(buttons[15])direction='ArrowRight'
    else{
      const [x,y]=padMove,threshold=menuDirection ? .45 : .55
      if(Math.max(Math.abs(x),Math.abs(y))>threshold){
        // A slight vertical drift on a horizontal push should stay horizontal.
        let horizontal=Math.abs(x)>Math.abs(y)
        if(menuDirection&&Math.abs(Math.abs(x)-Math.abs(y))<.12)
          horizontal=menuDirection==='ArrowLeft'||menuDirection==='ArrowRight'
        direction=horizontal?(x<0?'ArrowLeft':'ArrowRight'):(y<0?'ArrowUp':'ArrowDown')
      }
    }
    const now=performance.now(),newPress=direction!==menuDirection
    if(bookPreview&&pressedEdges[2])act('book-view')
    else if(pressedEdges[0]||pressedEdges[9])menuInput('Enter',0)
    else if(pressedEdges[1])menuInput('Escape')
    else if(direction&&(newPress||now>=nextMenuStep)){
      moveMenuFocus(direction,0)
      nextMenuStep=now+(newPress?390:145)
    }
    menuDirection=direction
    return
  }
  if(firstPress<0)return
  if(flight&&pressedEdges[3]&&flight.cinematic){if(online)command=16;else flight.skip();return}
  const layout=bindings(padId)
  for(const action in layout){
    if(!pressedEdges[Number(layout[action].slice(3))])continue
    if(flight&&(action==='prev'||action==='next'))flightCycle=action==='prev'?-1:1
    trigger(action,padId)
    if(screen!=='play')return
  }
}
function attachHands(){
  if(hands){camera.remove(hands.root);hands.dispose()}
  hands=(illustratedHands?illustratedGrips:firstPersonGrips)(hero,meadowScene?4:map)
  camera.add(hands.root)
  if(partnerHands){partnerHands.root.removeFromParent();partnerHands.dispose();partnerHands=null}
  if(localPlayers===2 && partnerCamera){
    partnerHands=(illustratedHands?illustratedGrips:firstPersonGrips)(secondHero,meadowScene?4:map)
    partnerCamera.add(partnerHands.root);partnerHands.root.visible=false
  }
  const pausedPreview=()=>screen==='pause'||(sectionPages.includes(screen)&&returnTo==='pause')
  if(pausedPreview()&&loadingImages){
    const preview=hands
    waitImages().then(()=>{
      if(pausedPreview()&&hands===preview)render(0,false)
    })
  }
}
function release(){
  god.cancel();levelView=null;divineView=null;localCreations.clear();localArtSerial=0
  wandTrails?.dispose();wandTrails=null
  storyCast=null
  stopVoice()
  crossing?.dispose();crossing=null
  flight?.dispose();flight=null
  if(!scene)return
  if(hands){
    camera.remove(hands.root)
    hands.dispose();hands=null
  }
  if(partnerHands){partnerHands.root.removeFromParent();partnerHands.dispose();partnerHands=null}
  partnerCamera?.removeFromParent();partnerCamera=null;viewportCameras.length=0
  partnerCast?.dispose();partnerCast=null
  overhead?.enabled(false);overhead=null
  for(const monster of spareMonsters.values()){monster.root.removeFromParent();monster.dispose()}
  spareMonsters.clear()
  aster?.dispose();aster=null
  mirrorBolts?.dispose();mirrorBolts=null;mirrorWarning=false
  centaur?.dispose();centaur=null
  restoreRelief?.();restoreRelief=tideSight=null
  mirrors?.dispose();mirrors=null
  guardians?.dispose();guardians=null;realmMovie=null
  descent?.dispose();descent=null
  riptide?.dispose();riptide=null
  newt?.dispose();newt=null
  regent=pilgrims=court=divers=null
  dragonRig?.dispose();dragonRig=null
  dragonLair?.dispose();dragonLair=null
  schoolMagic?.clear();schoolMagic=null
  castArt?.dispose();castArt=null
  animateChest?.dispose();animateChest=null
  actors.forEach(a=>{a?.dispose();if(a)scene.remove(a.root)})
  for(const a of panicCast)a.dispose()
  panicCast=[]
  actors=[];arena?.dispose();reflections?.dispose();reflections=null
  const resources=new Set()
  scene.traverse(o=>{
    if(o.isInstancedMesh)o.dispose()
    if(o.geometry)resources.add(o.geometry)
    for(const m of [o.material].flat())if(m){
      resources.add(m)
      for(const v of Object.values(m))if(v?.isTexture)resources.add(v)
    }
  })
  resources.forEach(r=>r.dispose())
  scene.clear() // Detach the persistent camera from the retired arena.
  renderer.renderLists.dispose()
  lastShadow=scene=arena=effects=null
  get('hurt').style.opacity=0
}
function resize(){
  sizeHUD()
  if(!renderer)return
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
  const pixelRatio=worldScale(innerWidth,innerHeight,2350000,resolution)
  renderer.setDrawingBufferSize(innerWidth,innerHeight,pixelRatio)
  sizeFilm(false)
}
function sizeFilm(split){
  const w=split?Math.ceil(canvas.width/2):canvas.width,h=canvas.height
  if(film&&(w!==filmWidth||h!==filmHeight)){
    film.size(w,h);filmWidth=w;filmHeight=h
  }
}
window.addEventListener('resize',resize)
// A graphics reset can leave a working HUD above an empty canvas. Keep the
// notice outside both canvases so it survives a graphics process restart.
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault()
  get('graphics-reset').hidden=false
})
canvas.addEventListener('webglcontextrestored',()=>{
  get('graphics-reset').hidden=true
  lastShadow=null
  gpuBudget=consoleView?null:createGpuBudget(renderer)
  resize()
})
let loadingImages=false
const assetWaiters=[]
T.DefaultLoadingManager.onProgress=loading.progress
T.DefaultLoadingManager.onStart=()=>{loadingImages=true}
T.DefaultLoadingManager.onLoad=()=>{
  loadingImages=false
  assetWaiters.splice(0).forEach(done=>done())
}
const waitImages=()=>loadingImages?new Promise(resolve=>assetWaiters.push(resolve)):Promise.resolve()
function getTutorialBindings(){
  const id=pad?padId:keyboardId,keys=bindings(id)
  const label=action=>keyLabel(keys[action],id)
  return {
    move:pad?'Left stick':['forward','left','back','right'].map(label).join(' '),
    look:pad?'Right stick':id==='laptop'?'Trackpad':'Mouse',
    cast:label(id==='mouse'?'special':'primary'),
    cycle:id==='mouse'?label('prev')+' / '+label('next'):label('next'),
    jump:label('jump'),use:label('use')
  }
}
function start(continueAdventure=false,carry=false){
  warmPortraits(0)
  preview(false);release();resetInput();screen='loading';get('loading').hidden=false
  if(hosted&&!online&&!releaseSlot){
    loading.check()
    releaseSlot=reserveGame(()=>loadArena(continueAdventure,carry),message=>{
      releaseSlot=null
      clearRun()
      menuTrail.length=0;returnTo='home'
      networkError=message
      page('unavailable')
    })
    return
  }
  loadArena(continueAdventure,carry)
}
function loadArena(continueAdventure,carry){
  const airborne=map===3&&chapter>=2&&!continueAdventure
  if(!pad&&!airborne)capture()
  const id=++session
  loading.begin(airborne?(chapter===2?'Ascending to Storm Peak':chapter===3?'The Last Draw':'Beyond the Veil'):continueAdventure?'Entering the Flooded Vestibule':'Entering the veil')
  requestAnimationFrame(()=>requestAnimationFrame(async()=>{
    if(id!==session)return
    let releasePreviews,stage='graphics'
    try{
      if(!renderer){
        const options=await arenaGraphics(canvas)
        if(id!==session)return
        renderer=new T.WebGLRenderer(options)
        renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1
        renderer.info.autoReset=false
        if(!consoleView)gpuBudget=createGpuBudget(renderer)
        renderer.shadowMap.enabled=!consoleView;renderer.shadowMap.type=T.PCFSoftShadowMap
        camera=new T.PerspectiveCamera(61,1,.07,190)
        if(!consoleView&&renderer.extensions.has('EXT_color_buffer_float'))film=new Film(renderer,camera)
      }
      stage='party setup'
      if(!continueAdventure&&!carry){
        secondYaw=0;secondPitch=-.12;secondSpell=2;secondNotice=null;secondNoticeTime=0;overheadMouse=false
        core.beginRun(online?.ids[0]??hero,map,online?.room.seed??Math.floor(Math.random()*4294967295))
        const ids=online?.ids
        let base=online?core.onlineParty(ids.length,ids[0],ids[1],ids[2],ids[3],online.seat,chapter):core.configureParty(localPlayers,Number(cpuFill),secondHero,Number(!firstPerson))
        if(!online&&map===3&&chapter>1){
          // Direct starts and retries use the selected chapter. Seamless
          // transitions keep the current run, and never rewrite career XP.
          const xp=core.startingXP(chapter)
          if(localPlayers===2)core.restoreSecondProgress(xp,careers[secondHero].chest)
          base=core.restoreProgress(xp,careers[hero].chest)
        }
        data=new Float32Array(core.memory.buffer,base,8193+17*252)
        watch=map===4?lastWatch():null
        recount=map===4?memoryTrail():null
        if(online&&!airborne)online.history=new GroundHistory(core,data,online.seat,online.ids.length,online.creations)
        spell=2;laptopSpell=0;resolution=1
      }
      stage='scene setup'
      const voices=map===3?prepareVoices():null
      if(airborne){
        meadowScene=false
        renderer.localClippingEnabled=false
        get('art').hidden=true;clearHUD();resize()
        scene=new T.Scene()
        prepareFlightAudio()
        const ids=online?.ids??partyIds()
        const profiles=online?ids.map((id,i)=>{
          const p=2540+i*4,level=data[p]
          return {spells:heroes[id].spells,learned:data[p+1],level,attack:core.primaryMultiplier(level),maxHp:data[p+2],maxMana:data[p+3]}
        }):ids.map((id,i)=>({spells:heroes[id].spells,learned:data[i?2405:5],
          level:data[i?2432:1960],attack:core.primaryMultiplier(data[i?2432:1960]),maxHp:data[37+i*16],maxMana:data[i?2436:1964]}))
        flight=chapter===2?skyChapter(scene,renderer,ids,flightControls,profiles,online?.seat,online?.room.players)
          :emberChapter(scene,renderer,ids,profiles,chapter===4,()=>localPlayers===2?keyboardSeat:!pad,online?.seat,online?.room.seed,online?.room.players)

        if(flight.trial)flight.trial.onCatch=ringFeedback
        stage='assets'
        loading.assets(null,voices)
        await Promise.all([waitImages(),voices])
        if(id!==session)return
        stage='first frame'
        loading.frame()
        flight.draw(0,[],firstPerson,0,!!online)
        playable()
        return
      }
      meadowScene=map===3&&!!data[1980]
      tutorialDevice=pad?padId:keyboardId
      resize()
      scene=new T.Scene();scene.add(camera)
      if(localPlayers===2){
        partnerCamera=new T.PerspectiveCamera(61,1,.07,190);scene.add(partnerCamera)
        viewportCameras.push(camera,partnerCamera)
      }
      attachHands()
      arena=meadowScene?buildAdventureMeadow(scene,{getTutorialBindings}):map===3?buildAdventureDungeon(scene):buildArena(scene,map,null,data)
      if(localPlayers===2){
        overhead=overheadView(scene,{dungeon:map===3&&!meadowScene,endless:map!==3,orrery:map===4});renderer.localClippingEnabled=true
        partnerCast=createCastArt(scene)
        camera.layers.enable(6);partnerCamera.layers.enable(7)
      }else{
        renderer.localClippingEnabled=false;camera.layers.disable(6);camera.layers.disable(7)
      }
      shadowBudget(scene,resolution)
      effects=new Effects(scene,map===4);schoolMagic=createSchoolMagic(scene);castArt=createCastArt(scene)
      animateChest=meadowScene?null:(map===4?orreryChest:makeChest)(scene,arena.chest,ground(arena.chest.x,arena.chest.z),consoleView)
      if(map===3&&!meadowScene){
        aster=createNecromancer(scene)
        mirrorBolts=createMirrorBolts(scene,heroes)
        for(const type of [3,4]){
          const monster=createAdventureMonster(scene,type)
          monster.type=type;monster.root.visible=false
          spareMonsters.set(type,monster);scene.add(monster.root)
        }
      }
      else if(map!==3){
        if(map===0)mirrors=abbeyMirrors(scene,arena.environmentTexture)
        if(map===2)guardians=forestGuardians(scene)
        court=map===4?orreryCourt(scene,consoleView):null
        if(court)descent=orreryFilm(online?.ids??[hero,secondHero].slice(0,localPlayers),consoleView,scene)
        newt=map===4?glassWake(scene,consoleView):null
        regent=map===4?procession(scene,consoleView):null
        pilgrims=map===4?starPilgrims(scene,consoleView):null
        divers=map===4?bellDivers(scene,consoleView):null
        realmMovie=realmScenes()
        if(!court){dragonRig=createDragon(scene,map);dragonLair=createDragonLair(scene,map)}
        syncGuardian(0)
        if(map===1){
          prepareMountainActor(dragonRig.root)
          // A dedicated cast keeps this reaction visible even between waves.
          for(let i=0;i<5;i++){
            const a=createZombie(i%2,45+i)
            prepareMountainActor(a.root)
            a.root.visible=false;scene.add(a.root);panicCast.push(a)
          }
        }
        centaur=map===4?createBrine(consoleView,!!online):createCentaur();scene.add(centaur.root)
        if(map===4)riptide=riptideWake(scene)
      }
      createContactShadows(scene,{actors,centaur,dragon:dragonRig,aster,data,arena})
      yaw=continueAdventure?Math.atan2(data[34],-data[35]):0
      shake=opening=hitMark=0;pitch=-.12;boom=3.7;sealMask=-1;noticeTime=spellNoticeTime=0
      frameBudget.reset();gpuBudget?.reset()
      get('art').hidden=true
      stage='characters'
      syncActors(.016)
      if(!consoleView)releasePreviews=prepareUndead(scene,meadowScene?[0]:map===3?[0,1,2]:[1,2])
      if(map===4&&localPlayers===1)tideSight=orrerySight(scene)
      if(map===1||map===4)restoreRelief=pyreRelief(scene,map===4?courtRise:null,tideSight,pilgrims?.dress)
      stage='audio'
      prepareAudio(map,meadowScene)
      stage='assets'
      loading.assets(animateChest?.ready,voices)
      await Promise.all([animateChest?.ready,voices])
      if(id!==session)return
      await waitImages()
      if(id!==session)return
      stage='lighting'
      loading.lighting()
      if(!consoleView)reflections=bakeReflections(renderer,scene,arena.environmentTexture)
      // Three specializes materials for the active output color space and tone mapper.
      // Prepare the same linear HDR variants that the first scene draw will use.
      // compileAsync visits even hidden bosses, rigs and effects. On Edge,
      // compile just the visible materials in the first draw under the loader.
      if(!consoleView){
        stage='shaders'
        loading.shaders()
        const previousTarget=renderer.getRenderTarget()
        try{
          if(film)renderer.setRenderTarget(film.color)
          if(dragonLair){
            dragonLair.root.visible=true;centaur.root.visible=true
            await renderer.compileAsync(scene,camera)
            if(id!==session)return
            dragonLair.root.visible=false;centaur.root.visible=!!data[1970]
          }
          await renderer.compileAsync(scene,camera)
          if(id!==session)return
          if(descent)await descent.prepare(renderer)
          if(id!==session)return
        }finally{renderer.setRenderTarget(previousTarget)}
      }
      stage='first frame'
      loading.frame()
      // Submit each dormant rig once outside the camera during the loading frame.
      // This uploads its geometry, bone texture and atlas before the encounter.
      for(const monster of spareMonsters.values()){
        monster.root.visible=true;monster.root.position.y=-1000
        monster.body.frustumCulled=false
      }
      events()
      if(meadowScene)notify('Starling Meadow','Follow the signposts to the old road',3.3)
      else if(continueAdventure)notify('The Flooded Vestibule','Find Aster beneath the city',3)
      if(online&&aster&&firstPerson){
        // First person normally hides this wizard until the first camera
        // cut. Upload the body and its materials behind the loading screen.
        const p=actors[0].root.position
        camera.position.set(p.x,p.y+1.45,p.z+2.7)
        camera.lookAt(p.x,p.y+1.25,p.z)
        hands.root.visible=false
        if(film)film.draw(scene,map);else renderer.render(scene,camera)
      }
      render(.016,false)
      releasePreviews?.();releasePreviews=null
      for(const monster of spareMonsters.values()){
        monster.root.removeFromParent();monster.root.visible=false
        monster.body.frustumCulled=true
      }
      await new Promise(requestAnimationFrame)
      if(id===session)playable()
    }catch(e){
      if(id!==session)return
      console.error(e)
      const reason=String(e?.message||e).slice(0,120)
      const hint=stage==='graphics'?(consoleView?'Close other games and tabs, then reopen Edge.':'Check that WebGL 2 is enabled in your browser.'):'Try again.'
      const detail='Could not load the arena during '+stage+' ('+reason+'). '+hint
      if(online)return leaveRoom(detail)
      endLocalSession()
      screen='error';menu.innerHTML='<section class="panel"><h2>Couldn’t start the arena</h2><p id="reason"></p>'+button('Main menu','home')+'</section>'
      get('reason').textContent=detail
    }finally{releasePreviews?.();if(id===session&&!online)get('loading').hidden=true}
  }))
}
function syncGuardian(dt){
  if(court){court(data,dt,courtVoice(data[1990]));return}
  dragonRig.update(data,dt)
  if(dragonRig.root.visible)dragonRig.mouth.getWorldPosition(dragonMouth)
  dragonLair.update(data,dt,dragonMouth)
}
function syncActors(dt){
  centaur?.update(data,dt)
  for(let i=0;i<48;i++){
    if(i<4 && i>=(data[2439]||(map===3?1:4))){
      if(actors[i])actors[i].root.visible=false
      continue
    }
    const p=32+i*16,type=data[p+6]
    let a=actors[i]
    if(i>=4&&data[p+4]<=0){
      if(a&&a.root.visible){
        if(!a.fall)a.fallHeight=a.root.position.y
        a.fall=(a.fall||0)+dt
        a.root.rotation.x=-Math.min(1,a.fall*2.8)*1.3
        a.root.position.y=Math.max(-.15,a.fallHeight-4.9*a.fall*a.fall-a.fall*.34)
        a.root.scale.multiplyScalar(Math.exp(-dt*2.1))
        if(a.fall>.43){a.root.visible=false;a.newborn=true}
      }
      continue
    }
    if(!a||a.type!==type){
      if(a){
        scene.remove(a.root)
        if(i>=4&&a.type>=3&&!spareMonsters.has(a.type)){
          a.root.visible=false;spareMonsters.set(a.type,a)
        }else a.dispose()
      }
      if(i>=4&&type>=3&&spareMonsters.has(type)){
        a=spareMonsters.get(type);spareMonsters.delete(type)
        a.body.frustumCulled=true;a.setSlot(i-4);a.newborn=true
      }else a=i<4?createWizard(type):type>=3?createAdventureMonster(scene,type,i-4):createZombie(type,i-4)
      actors[i]=a
      a.type=type
      if(map===1||map===4)prepareMountainActor(a.root)
      scene.add(a.root)
    }
    const root=a.root
    a.fall=0;root.rotation.x=0
    root.visible=true;root.position.set(data[p],0,data[p+1])
    const facing=Math.atan2(data[p+2],data[p+3])
    const turn=Math.atan2(Math.sin(facing-root.rotation.y),Math.cos(facing-root.rotation.y))
    if(i<localPlayers||a.newborn!==false)root.rotation.y=facing
    else root.rotation.y+=turn*(1-Math.exp(-dt*(i<4?14:10)))
    a.newborn=false
    root.rotation.z=data[p+4]<=0?1.26:(data[p+9]>.03&&i>=4?.09:0)
    root.scale.setScalar(i>=4&&type===2?1.48:i>=4&&type===1?.92:1)
    if(data[p+4]<=0)root.position.y=.18
    if(i===0)a.castPose(heroes[hero].spells[data[27]].kind,data[28],data[29],data[27])
    if(i===1&&localPlayers===2)a.castPose(heroes[secondHero].spells[data[2427]].kind,data[2428],data[2429],data[2427])
    const remote=online&&i>0&&i<data[2438],pose=2500+8*i
    if(remote)a.castPose(heroes[type].spells[data[pose+2]].kind,data[pose+3],data[pose+4],data[pose+2])
    if(i<4)poseSummoner(a,data,i)
    const riding=(remote||i<localPlayers)&&i===data[2451]&&data[1971]
    const surfing=map===4&&i<4&&(data[3250+3*i]>0||data[3380+8*i]>0)
    a.update(data[10],data[p+10]>0||i>=4&&data[1995]?0:dt,riding||surfing?0:data[p+7],Math.min(1,data[p+8]*3),data[p+15],i===0&&!riding?data[7]:remote?data[pose]:i===1&&localPlayers===2?data[2407]:0)
    if(remote||i<localPlayers){
      a.ride(riding?centaur.saddleY:0,centaur?.root.rotation.y||0,facing)
      a.root.position.y+=data[remote?pose:i===0?7:2407]+(surfing?surfLift(data[3250+i*3])+data[3381+i*8]:0)
    }
    if(i>=4 && map!==3 && data[p+4]>0){
      const e=2200+4*(i-4),phase=data[e];
      if(phase===2 || phase===3){
        a.breachPose(phase,data[e+1],data[10]);
        root.position.y+=data[e+2];
      }
    }
    if(i>=4&&root.position.y===0)root.position.y-=schoolMagic.immersion(data[p],data[p+1])
    if(i>=4 && data[1995] && data[1850]===11)a.screamPose(data[1857])
    a.status(data[p+10],data[p+11],data[p+9])
    if(i>=4&&(data[p+10]>0||data[p+11]>0)&&Math.random()<dt*4)
      effects.sparks(data[p],1.4,data[p+1],data[p+10]>0?0x88eeff:0xd666ff,2)
  }
  divers?.(data,actors,dt)
  pilgrims?.(data,actors,dt)
  regent?.(data,actors,dt)
  newt?.(data)
  riptide?.(data)
  if(map===4&&data[3436])actors[3+data[3436]].root.visible=false
  if(!wandTrails)wandTrails=summonTrails(scene,ground)
  if(!divineView)divineView=divineArt(scene,ground,online?.creations??localCreations,sound)
  divineView(data,actors)
  if(sealMask!==data[24]){sealMask=data[24];arena.setGates(sealMask)}
}
function notify(title,subtitle,seconds=2.6){
  notice=[title,subtitle];noticeTime=seconds
}
function events(){
  // A dragon milestone can unlock several levels and spells in one frame.
  let playedLevelCue=false
  for(let i=0;i<data[12];i++){
    const p=800+8*i
    const type=data[p],who=data[p+1],x=data[p+2],z=data[p+3],tx=data[p+4],tz=data[p+5],size=data[p+6],id=data[p+7]
    const school=who>=0&&who<4?data[38+16*who]:hero
    const color=id>=7?'#ffcd70':heroes[school].color
    const origin=new T.Vector3(x,1.16,z),end=new T.Vector3(tx,1.22,tz)
    if(type===0&&data[1850]>=2&&((Math.abs(tx-data[1851])<.03&&Math.abs(tz-data[1852])<.03)||(map===4&&data[3233]===9&&Math.abs(tx-data[3415])<.03&&Math.abs(tz-data[3416])<.03)))end.y=map===3?(data[1875]===2?2.9:1.45):2.45*data[1992]
    switch(type){
    case 0:{
      if(guardians)for(let i=0;i<4;i++){
        const q=3110+i*20
        if(data[q+5]&&Math.hypot(tx-data[q],tz-data[q+1])<.12)end.y=keeperPoint(castTarget,45+i).y
      }
      if(map!==3 && size<=1){
        // A ray to a zombie partway over a sill meets its elevated torso.
        for(let j=0;j<44;j++){
          const e=2200+4*j;
          if(data[e]!==3)continue;
          const actor=96+j*16;
          if(Math.abs(tx-data[actor])<.15 && Math.abs(tz-data[actor+1])<.15){end.y+=data[e+2];break;}
        }
      }
      if(map===4&&who===-1&&size===1.75){
        origin.y=.38
        effects.ray(origin,end,'#ffcd70',.055,0)
        effects.sparks(end.x,end.y,end.z,'#79faff',10)
        break
      }
      if(who===0&&(data[1971]&&data[2451]===0||data[7]>0)&&data[8]<0&&(firstPerson||!partnerCamera))
        mountedSightPoint(end,Math.hypot(tx-x,tz-z))
      if(who===1&&partnerCamera&&firstPerson&&(data[1971]&&data[2451]===1||data[2407]>0)&&data[2408]<0)
        mountedSightPoint(end,Math.hypot(tx-x,tz-z),partnerCamera)
      if(who>=0)(firstPerson&&who===0?hands:firstPerson&&who===1&&partnerHands?partnerHands:actors[who]).tip.getWorldPosition(origin)
      // Target slots follow the local renderer's seat order, just like who.
      const target=online?2532+who:who===1&&partnerCamera?2408:8
      const hit=who<0||(data[target]>=0&&size===1)
      if(id&&who<(online?data[2438]:localPlayers)){
        if(hit)effects.sparks(end.x,end.y-.07,end.z,heroes[school].color,7)
        break
      }
      effects.ray(origin,end,color,.022*size,school)
      if(size===3)effects.fan(origin,end,color,.024,school)
      if(hit||!online&&who>0)effects.sparks(end.x,end.y-.07,end.z,color,who===0?10:4)
      if(online||who<=0||who===1&&partnerCamera)effects.spellCast(heroes[school].spells[id].kind,school,origin,end,color,size,hit)
      break
    }
    case 1:case 10:
      if(map===4)arena.plunge(x,z,Math.min(2.3,size))
      if(map===4&&type===10&&id===0&&who>=0&&who<4&&(data[3383+8*who]||data[3384+8*who])){
        // Sky light travels down from the ray. Avoid camera shake on each
        // pulse, especially when four instruments are playing at once.
        const dive=size>=8
        effects.ray(new T.Vector3(x,dive?10:7.8,z),new T.Vector3(x,.13,z),'#ffda92',dive?.28:.13)
        effects.sparks(x,.32,z,0x7ff5ed,dive?45:12)
        if(dive&&who===0)shake=.13
        break
      }
      if(id&&who>=0&&who<(online?data[2438]:localPlayers)){
        const kind=heroes[school].spells[id].kind
        if(kind==='sentry'){
          effects.spellArea('burst',school,x,z,size,color)
          effects.sparks(x,1,z,color,18)
        }else if(type===10){shake=.14;sound('boom')}
        else if(!['storm','sanctuary','vortex'].includes(kind)&&size>2)sound('boom')
        break
      }
      effects.circle(x,z,color,size)
      effects.spellArea(heroes[school].spells[id].kind,school,x,z,size,color)
      if(['ward','freeze','repel','heal','curse','haste'].includes(heroes[school].spells[id].kind))effects.runes.add(x,z,size,color,1.25,school)
      if(type===10){effects.ray(new T.Vector3(x,22,z),origin,color,.27);shake=.14}
      if(size>2&&!['storm','vortex','sanctuary'].includes(heroes[school].spells[id].kind))sound('boom')
      break
    case 2:
      if(map===4)arena.plunge(x,z,1.3)
      if(map===4&&size===2){
        effects.sparks(x,1,z,0xffcb6e,33);sound('learn')
        notify('Ivory key','One free chest draw for each wizard',3.5)
      }else{effects.sparks(x,1,z,0xabff71,13);sound('fall')}
      break
    case 3:if(!who){shake=.1;sound('hurt')}break
    case 4:
      if(online&&who>0)break
      if(who===1&&localPlayers===2){
        secondSpell=id;secondNotice=heroes[secondHero].spells[id];secondNoticeTime=3.9
        notify('Player 2 · '+secondNotice.name,'New spell learned',3.6)
        if(id>=7){opening=1;sound('chest')}
        break
      }
      spell=id;showSpell(id)
      if(id>=7)notify('Rare spell  ·  '+heroes[hero].spells[id].name,heroes[hero].spells[id].description,3.6)
      else notify('Level '+data[1960]+'  ·  '+heroes[hero].spells[id].name+' learned','Health and mana restored',3.6)
      if(id>=7){opening=1;sound('chest')}
      break
    case 5:{
      let hint=size===1?'Survive together  ·  Earn shards to open the seals':'The dead return'
      if(map===4){
        if(data[3456]&&size===data[3458]){
          yaw=secondYaw=0;pitch=secondPitch=-.12;shake=0
          notify('Cycle '+(data[3456]+1)+'  ·  The Salt Wake','The dead remember. Defeat the six again to break the clock.',4.3)
          sound('round');break
        }
        if(data[3412]===3&&data[3457])hint=size===data[3457]+1?'Survive two waves on the salt':(data[3456]?'Last wave before the final reckoning':'Last wave before the keeper arrives')
        else if(size===1)hint='Jump the star tide or stand on a brass dial'
        else if(size===2)hint='Beyond the Indigo Loom, a relic strengthens every spell'
        else if(data[3412]===3&&size%3===2)hint='Jump twice to slam into the salt'
        else if(size===6)hint='Release focus to sprint out of a swarm'
        else if(size%4===0)hint='Lure the horde across the Ink Regent’s brushstroke'
        else if(size===3)hint='Jump a Bell Diver’s ring on a dial to return it'
      }
      notify('Wave '+size,hint);sound('round');break
    }
    case 6:if(id<0){mirrors?.cross(x,z,tx,tz);effects.sparks(tx,1,tz,0x9efaff,18)}else effects.ray(origin,end,color,.09);sound('blink');break
    case 7:
      effects.circle(x,z,color,1.2);sound('revive')
      if(id===1){
        const seat=online?(who===0?online.seat:who===online.seat?0:who):who
        notify((online?.room.players[seat]?.name||'Player '+(seat+1))+' revived','Full health restored')
      }
      break
    case 8:if(online&&who>0)break;opening=1;notify('Arcane power','Spell damage  +'+Math.round((size-1)*100)+'%');sound('chest');break
    case 9:if(id&&who>=0&&who<(online?data[2438]:localPlayers))break;effects.runes.add(x,z,size,color,Math.max(.65,heroes[school].spells[id].duration),school);effects.circle(x,z,color,size);break
    case 11:{
      const gates=maps[map].gates,other=map===0?[0,0,5,4,3,2][id]:0
      const tip=map===4&&['','Follow the loom north to the Star Archive','The Well of Hours lies north','Claim the relic for +50% spell damage','Claim a shield for the party'][id]
      const hint=tip||(other&&(data[24]&(1<<(other-1)))?'Walk through the mirror to '+gates[other-1].name:'New routes and spawn points')
      notify(gates[id-1].name+' opened',hint);sound('gate');effects.circle(x,z,color,4);break
    }
    case 21:notify(chambers[id],id?'The broken seal restores 35 health':'Find Aster before the drowned bell tolls',3);break
    case 22:notify(id===5?'A familiar figure':'The trail continues',clues[id],4.2);sound('gate');break
    case 23:notify(data[1875]===2?'Aster, the Twice-Risen':'The bellkeeper',data[1875]===2?'Watch his mirror and strike when it breaks':'Break Aster’s hold on the dead');sound('boom');break
    case 24:sound('gather',3,size);break
    case 25:sound('cast',3,.4,['pierce','nova','vortex'][id]);break
    case 26:sound('learn');break
    case 28:{
      levelView??=levelCelebration(scene,ground)
      levelView.start(who,id)
      if(online&&who>0)break
      const reward=id%2?'Primary damage ×'+size+'  ·  Max HP and mana +20%  ·  ':
        id<=8?heroes[school].spells[2+id/2].name+' learned  ·  ':''
      notify((localPlayers===2?'Player '+(who+1)+' · ':'')+'Level '+id,reward+'Health and mana restored',3.8)
      if(!playedLevelCue){sound('learn');playedLevelCue=true}
      break
    }
    case 29:
      if(online&&who>0)break
      if(map===4)notify(id?'Brine':'Dismounted',id?'Jump the tide for an eight-second charge':'Brine waits here',2.7)
      else notify(id?'The Rowan Guide':'Dismounted',id?'Ride through zombies to knock them back':'Your guide waits here',2.7)
      sound(id?'mount':'dismount');break
    case 30:notify(meadow.gates[id-1].name,'The path is open',2.7);sound('gate');break
    case 31:sound('gate');break
    case 32:notify('The path is clear',id<3?'+'+size+' shards for '+meadow.gates[id].name:'Enter the dungeon at the ruined arch',3.1);break
    case 27:aster?.reflect();sound('mirrorReturn');break
    case 33:sound('jump');break
    case 16:
      if(map===4){
        if(data[1990]===6)notify('The Last Hour  ·  6 / 6','Jump again at the peak to slam the clock and stun it',3)
        else notify(guardianName(4,data[1990]),'Court of the eclipse  ·  '+data[1990]+' / 6',1.9)
        sound('courtEntry',data[1990]);shake=.16;break
      }
      notify(guardianName(map,data[1990])+' roars','',size||1.65);sound(data[1990]===5?'fatherWake':data[1990]===4?'motherWake':'dragonWake',map);shake=Math.max(shake,.21);break
    case 17:
      if(map===4&&data[3232]){
        sound('courtTell',data[3233],size);break
      }
      sound('dragonInhale',map,size);break
    case 18:if(map===4&&data[3232])sound('courtStrike',data[3233],size);else sound('dragonFire',map,size);shake=.07;break
    case 19:if(!who){if(hitMark<=.06)sound('contact');hitMark=.16}break
    case 20:{
      if(map===4&&data[1990]===6){sound('courtClear',6);shake=.26;break}
      if(map===4&&data[1990]===5){
        sound('courtClear',5);shake=.16;break
      }
      const reward=map===4?['','','','Starfire doubles your skiff’s impact','Dials rewind spell cooldowns'][data[1990]]:''
      notify(guardianName(map,data[1990])+' slain',size+' shards'+(reward?'  ·  '+reward:' dropped'),3.6)
      if(map===4)sound('courtClear',data[1990]);else sound('dragonSlain',map)
      shake=.16;break
    }
    case 34:{
      const gift=data[1990]===1?'Dials stun nearby enemies':'Jump a tide to ride a star skiff'
      notify(guardianName(map,data[1990])+(map===4?' vanquished':' takes flight'),size+' shards  ·  '+(map===4?gift:'Returns next wave'),3.5)
      if(map===4)sound('courtClear',data[1990]);else sound('dragonFled',map)
      break
    }
    case 35:notify((map===4?guardianName(4,size)+' in ':'Wingbeats over ')+maps[map].gates[id].name,'Guardian encounter '+size+' of '+(map===4?6:3),4);break
    case 36:
      if(map===4){sound('courtStir',data[1990]);break}
      if(map===1){sound('quake');sound('hordeScream',map);break}
      if(data[1990]===4)notify('The horde flees','A shadow sweeps over the lair',size)
      else notify('The horde screams','The ground is shaking',size)
      sound('hordeScream',map);break
    case 37:if(map===4){sound('courtRise',data[1990]);break}
      if(map===1){sound('eruption',data[1990]);break}
      notify(data[1990]===5?'Big Daddy swoops in':'Big Mamma descends','Watch the sky',size);sound('motherArrival',map);break
    case 42:
      court?.strike(who,x,z,size,data)
      arena.plunge?.(x,z,size)
      effects.sparks(x,.34,z,0xffdead,21)
      if(!who||!online){shake=Math.max(shake,.13);sound('orrerySaltStrike')}
      break
    case 41:{
      const distance=Math.hypot(x-data[32],z-data[33])
      if(distance<14){sound('boom');shake=Math.max(shake,.19*(1-distance/14))}
      break
    }
    case 38:if(data[1850]===14)notify('Tail whip','Get clear of the ring',1);sound('dragonClaw',map,size,data[1990]===5?'father':'mother');break
    case 39:if(map===4)sound('courtLand',data[1990]);else sound('motherLanded',map,size,data[1990]===5?'father':'mother');shake=Math.max(shake,data[1990]===5?.48:.37);break
    case 14:sound('gather',school,size);break
    case 40:schoolMagic.event(data,p,null,firstPerson&&(!online||!who));break
    case 15:{
      if(id){
        const model=firstPerson&&(!online||!who)?(who===0?hands:partnerHands):actors[who]
        model?.tip.getWorldPosition(origin)
        schoolMagic.event(data,p,origin,firstPerson&&(!online||!who))
      }
      sound('cast',school,size,heroes[school].spells[id].kind);break
    }
    case 13:if(online&&who>0)break;if(hitMark<=.06)sound('contact');hitMark=.16;break
    case 12:notify(id===6?'Altar of shelter':'Ancient relic',id===6?(map===4?'Party restored  ·  100 shield for three minutes':'Party restored  ·  100 shield for two minutes'):'Spell damage  +50%');sound('learn');break
    }
  }
}
function simulate(dt,time){
  if(map===3&&meadowScene!==!!data[1980]){start(true);return}
  const device=pad?padId:keyboardId
  if(meadowScene&&tutorialDevice!==device){tutorialDevice=device;arena.refreshSigns?.()}
  const keyboard=bindings(keyboardId),controller=bindings(padId)
  const held=a=>Number(keys.has(keyboard[a]))
  const padHeld=a=>buttons[Number(controller[a].slice(3))]
  const focus=held('focus')||padHeld('focus')||(keys.has('KeyC')&&actionFor('KeyC',keyboardId)==='focus')
  yaw+=(held('lookRight')-held('lookLeft')+padLook[0])*(focus?1.54:2.86)*dt
  pitch=clamp(pitch+(held('lookUp')-held('lookDown')-padLook[1])*dt*(focus?.92:1.77),-.72,.5)
  const x=held('right')-held('left')+padMove[0],z=held('forward')-held('back')-padMove[1]
  const overhead=!online&&localPlayers===2&&!firstPerson
  // Bit 256 inverts the camera default without changing the input packet.
  const overrideAim=map!==3&&autoAim!==0&&(autoAim===1)!==overhead
  const overrideFocus=map===3?!padHeld('focus'):overrideAim
  if(overhead){
    if(Math.hypot(...padLook)>.18){yaw=Math.atan2(padLook[0],-padLook[1]);overheadMouse=false}
    else if(overheadMouse){mouseRay.setFromCamera(mousePoint,camera);if(mouseRay.ray.intersectPlane(aimFloor,aimPosition))yaw=Math.atan2(aimPosition.x-data[32],data[33]-aimPosition.z)}
    else if(Math.hypot(x,z)>.18)yaw=Math.atan2(x,z)
    pitch=0
  }
  const s=Math.sin(yaw),c=Math.cos(yaw),mx=overhead?x:c*x+s*z,mz=overhead?-z:s*x-c*z
  let p2x=0,p2z=0,p2slot=-1,p2action=0
  if(localPlayers===2){
    const partner=bindings(padId,1)
    const held2=a=>secondButtons[Number(partner[a].slice(3))]
    const [x,z]=secondMove,[lookX,lookZ]=secondLook
    if(overhead){
      if(Math.hypot(lookX,lookZ)>.18)secondYaw=Math.atan2(lookX,-lookZ)
      else if(Math.hypot(x,z)>.18)secondYaw=Math.atan2(x,-z)
      secondPitch=0;p2x=x;p2z=z
    }else{
      secondYaw+=lookX*(secondFocus?1.54:2.86)*dt
      secondPitch=clamp(secondPitch-lookZ*(secondFocus?.92:1.77)*dt,-.72,.5)
      p2x=Math.cos(secondYaw)*x-Math.sin(secondYaw)*z
      p2z=Math.sin(secondYaw)*x+Math.cos(secondYaw)*z
    }
    p2slot=secondPending>=0?secondPending:held2('primary')?0:-1
    p2action=(map!==3&&data[2442]>=0?secondFlags&~2:secondFlags)|(secondFocus?(overrideAim?260:4):0)|(held2('sprint')?8:0)|(held2('use')?128:0)
    secondFlags=0;secondPending=-1;secondNoticeTime=Math.max(0,secondNoticeTime-dt)
  }
  if(time>queuedUntil)pending=-1
  const alternateCast=keyboard.primary==='Mouse0'&&keys.has('KeyZ')&&actionFor('KeyZ',keyboardId)
  const basic=padHeld('primary')||alternateCast==='basic'||alternateCast==='primary'
  const wardHeld=map!==3&&(held('use')||padHeld('use')||wardClickAt>=0)
  const slot=pending>=0?pending:basic?0:held('primary')&&!(wardClickAt>=0&&keyboard.primary==='Mouse0')?(keyboardId==='laptop'?laptopSpell:0):-1
  let action=(focus&&overrideFocus?256:0)|(map!==3&&data[2051]>=0?flags&~2:flags)|(wardHeld?128:0)|(focus?4:0)|(padHeld('sprint')||held('sprint')?8:0)
  if(action&2&&data[25]>=0&&(data[25]<=5||data[25]===13)&&map!==3){
    const cost=data[25]===0?(map===4&&data[3274]?0:400):maps[map].gates[data[25]===13?5:data[25]-1].cost
    if(data[2]<cost)notify('Need '+(cost-data[2])+' more shards',map===4?'Collect teal shards or catch a tide on a dial':'Collect teal shards',1.5)
  }
  flags=0
  if(online){
    // A delayed Use press must still refer to the prompt the player saw.
    if(action&2)action|=(data[25]<0?15:data[25]+1)<<10
    online.input(mx,mz,yaw*32768/Math.PI,pitch,slot,action|(firstPerson?0:512),slot>=0&&pending<0)
    pending=-1
    return focus
  }
  const steps=Math.ceil(dt/.025)
  for(let i=0;i<steps;i++){
    const chosen=i===0?slot:-1
    if(localPlayers===2){core.secondInput(dt/steps,p2x,p2z,Math.sin(secondYaw),-Math.cos(secondYaw),secondPitch,i===0?p2slot:-1,p2action);p2action&=396}
    if(data[1971]&&data[2451]===0){
      const ray=gameplayRay(focus,dt,firstPerson)
      core.advance(dt/steps,mx,mz,s,-c,pitch,chosen,action|64,
        ray.x,ray.z,Math.sin(ray.heading),-Math.cos(ray.heading),ray.height,Math.tan(pitch))
    }else core.advance(dt/steps,mx,mz,s,-c,pitch,chosen,action)
    watch?.observe(data)
    action&=396
    if(map===3&&meadowScene!==!!data[1980]){saveCareer();start(true);return}
    if(pending>=0&&data[14+pending]>0)pending=-1
    if(data[12]){
      // Release rays must originate at this simulation tick's extended wrist.
      for(let j=0;j<data[12];j++)if(data[800+j*8]===15){
        syncActors(0)
        if(firstPerson)poseHands(focus)
        break
      }
      events()
    }
    if(data[9]||data[1870]||data[1871])break
  }
  drawGround(dt,focus,overhead)
}
function drawGround(dt,focus,overhead){
  for(let seat=0;!overhead&&seat<localPlayers;seat++){
    if(!data[2452+seat])continue
    const at=32+16*seat
    const turn=Math.atan2(data[at+2],-data[at+3])-(seat?secondYaw:yaw)
    const follow=1-Math.exp(-dt*12)
    const delta=Math.atan2(Math.sin(turn),Math.cos(turn))*follow
    if(seat)secondYaw+=delta
    else yaw+=delta
    const id=data[seat?2408:8],boss=id===44,p=id>44?3110+(id-45)*20:boss?1851:96+16*id
    const y=id>44?keeperPoint(castTarget,id).y:boss?(map===3?(data[1875]===2?2.9:1.45):2.45*data[1992]):data[2202+4*id]+(data[p+6]===2?1.85:1.22)
    const range=Math.hypot(data[p]-data[at],data[p+1]-data[at+1])
    const height=(firstPerson?1.64:2)+data[seat?2407:7]+(data[1971]&&data[2451]===seat?.48:0)
    const elevation=y-height+ground(data[p],data[p+1])-ground(data[at],data[at+1])
    const desired=clamp(Math.atan2(elevation,range+(firstPerson?0:2.08)),-.55,.45)
    if(seat)secondPitch+=(desired-secondPitch)*follow
    else pitch+=(desired-pitch)*follow
  }
  saveCareer()
  updateEndlessRecord()
  const still=data[2438]===1&&data[3505]>0
  syncActors(still?0:dt);render(still?0:dt,focus)
  if(data[1870]){
    if(timedStory())for(let i=4;i<actors.length;i++)if(actors[i])actors[i].root.visible=false
    presentStoryBeat();return
  }
  if(data[1871]){if(map===4)page('victory');else startPursuit();return}
  if(data[9]){
    sound('over');page('over')
  }
}
// Feed the same eye offset, boom compression and shoulder convergence to the
// renderer and mounted targeting. Reuse a small record across simulation substeps.
const gameplayView={x:0,z:0,height:0,heading:0,boom:0,ratio:1}
function gameplayRay(focus,dt,eyes){
  const lift=map===4?surfLift(data[3250]):0
  const surf=lift/.37,altitude=map===4?data[3381]:0
  const view=gameplayView,riding=!!data[1971]&&data[2451]===0,s=Math.sin(yaw),c=Math.cos(yaw)
  if(eyes){
    const forward=riding?s*Math.sin(centaur.root.rotation.y)-c*Math.cos(centaur.root.rotation.y):0
    const lean=riding?.45*clamp((forward-.15)/.7,0,1):0
    const bob=riding?centaur.bob*.46:Math.sin(data[10]*10)*.018*data[39]
    view.x=c*lean;view.z=s*lean;view.height=1.64+(riding?.66:0)+bob
    view.heading=yaw;view.ratio=1;view.boom=boom
  }else{
    // The coiled tail opens to its full span at speed. Pull out along
    // the same aiming ray and let the camera ease back as the crest fades.
    const wake=map===4&&riding?clamp(Math.min(8-data[1977],data[1977])*1.64,0,1):0
    const rideDistance=map===4?6.17+1.54*wake:5.05
    const desired=riding?(focus?2.68:rideDistance):(focus?2.08:3.7+2.15*surf),shoulder=riding?(focus?.82:1.10):(focus?.62:.86)
    const dx=-s*desired+c*shoulder,dz=c*desired+s*shoulder,height=(focus?2.0:2.46)+(riding?.48+centaur.bob*.36:0)
    // At the Orrery the near wall cuts away at the player's shoulder.
    const max=(altitude>5||tideSight)?1:cameraClearance(data[32],data[33],dx,dz,height,arena.blocks,map===1?36:23)
    view.boom=Math.min(max*desired,boom+dt*8);view.ratio=view.boom/desired
    view.x=dx*view.ratio;view.z=dz*view.ratio
    view.height=height-(1-view.ratio)*.37-pitch*view.boom*.59
    view.heading=yaw-Math.atan(shoulder*view.ratio/13)
  }
  if(altitude>0){
    const t=altitude/8
    view.height+=altitude+(eyes?0:t*5.7)
    if(!eyes){view.x-=s*t*2.8;view.z+=c*t*2.8}
  }
  view.height+=data[7]+lift
  // Keep the solo shoulder camera below even the lowest vault ribs on a jump.
  if(!eyes&&map===3&&!meadowScene)view.height=Math.min(view.height,4.35)
  return view
}
function placeCamera(view){
  const quake=map!==3&&data[1850]===11?Math.sin(Math.PI*data[1857]):0
  camera.position.set(data[32]+view.x+.075*quake*Math.sin(data[10]*31),
    view.height+(Math.random()-.5)*shake+.105*quake*Math.sin(data[10]*43),data[33]+view.z)
}
function poseHands(focus){
  const view=gameplayRay(focus,0,true)
  placeCamera(view)
  camera.rotation.set(map===4?pitch-(pitch+1.36)*data[3381]/8:pitch,-view.heading,0,'YXZ')
  hands.update(camera,data[10],data[39],focus,summoningHands(data,data,0))
  if(partnerCamera){
    partnerFrame(data,secondFrame)
    const riding=!!data[1971]&&data[2451]===1
    const s=Math.sin(secondYaw),c=Math.cos(secondYaw)
    const forward=riding?s*Math.sin(centaur.root.rotation.y)-c*Math.cos(centaur.root.rotation.y):0
    const lean=riding?.45*clamp((forward-.15)/.7,0,1):0
    const bob=riding?centaur.bob*.46:Math.sin(data[10]*10)*.018*data[55]
    partnerCamera.position.set(data[48]+c*lean,1.64+data[2407]+(riding?.66:map===4?surfLift(data[3253])+data[3389]:0)+bob,data[49]+s*lean)
    partnerCamera.rotation.set(map===4?secondPitch-(secondPitch+1.36)*data[3389]/8:secondPitch,-secondYaw,0,'YXZ')
    partnerHands.update(partnerCamera,data[10],data[55],secondFocus,summoningHands(secondFrame,data,1))
  }
}
const castOrigin=new T.Vector3(),castFocus=new T.Vector3(),castTarget=new T.Vector3()
// A free shot follows the same crosshair ray as mounted target acquisition.
function mountedSightPoint(point,distance,eye=camera){
  eye.getWorldDirection(point)
  let along=distance/Math.max(.01,Math.hypot(point.x,point.z))
  if(point.y<-.001)along=Math.min(along,(eye.position.y-.08)/-point.y)
  return point.multiplyScalar(Math.max(.02,along)).add(eye.position)
}
function showCasting(dt){
  const stage=data[28],caster=firstPerson?hands:actors[0]
  if(stage){
    caster.tip.getWorldPosition(castOrigin)
    caster.focusAnchor.getWorldPosition(castFocus)
    if(stage===1){
      const kind=heroes[hero].spells[data[27]].kind
      effects.gatherLight(castOrigin,castFocus,kind,hero,data[29],data[27]>=7)
    }
    if(data[8]===44&&data[3422])castTarget.set(data[3415],2.45*data[1992],data[3416])
    else if(data[8]===44)castTarget.set(data[1851],map===3?(data[1875]===2?2.9:1.45):2.45*data[1992],data[1852])
    else if(data[8]>44)keeperPoint(castTarget,data[8])
    else if(data[8]>=0){
      const p=96+16*data[8]
      castTarget.set(data[p],1.22,data[p+1])
    }else if(data[1971]&&data[2451]===0||data[7]>0)mountedSightPoint(castTarget,12)
    else castTarget.set(data[32]+data[34]*12,1.64+Math.tan(pitch)*12,data[33]+data[35]*12)
  }
  castArt.update({time:data[10],dt,stage,phase:data[29],kind:heroes[hero].spells[data[27]].kind,
    hero,slot:data[27],origin:castOrigin,focus:castFocus,target:castTarget,firstPerson})
}
// The Pyre shader raises vertices after Three tests the flat mesh bounds.
// Cull each complete rig at its rendered height, including both split views.
const mountainViews=[new T.Frustum(),new T.Frustum()],mountainMatrix=new T.Matrix4()
const mountainBounds=new T.Sphere(),mountainHidden=[]
// On a crowded dial a companion's cape can fill one player's sights.
// Retain remote players and restore each companion before drawing the next eye.
const sightBlockers=[],eyeAxis=new T.Vector3()
function clearSight(lens,shoulder=false){
  for(const root of sightBlockers)root.visible=true
  sightBlockers.length=0
  if(!lens)return
  const alert=data[3427]||data[3233]||data[3263]
  if(shoulder&&!alert)return
  lens.getWorldDirection(eyeAxis)
  const scale=Math.hypot(eyeAxis.x,eyeAxis.z)||1
  for(let i=data[2438];i<data[2439];i++){
    const root=actors[i]?.root
    if(!root?.visible)continue
    const x=root.position.x-lens.position.x,z=root.position.z-lens.position.z
    const along=(x*eyeAxis.x+z*eyeAxis.z)/scale
    if(along<-.25||along>(shoulder?5.2:alert?3.85:3))continue
    if(Math.abs(x*eyeAxis.z-z*eyeAxis.x)>(alert?.74:.53)*scale)continue
    const h=lens.position.y+along*eyeAxis.y/scale-ground(root.position.x,root.position.z)
    if(h<-.12||h>2.4)continue
    root.visible=false;sightBlockers.push(root)
  }
}
function prepareMountainActor(root){
  root.traverse(o=>{if(o.isMesh)o.frustumCulled=false})
}
function mountainView(view,eye){
  eye.updateMatrixWorld()
  view.setFromProjectionMatrix(mountainMatrix.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
}
function cullMountainActor(root,radius,dual){
  if(!root?.visible)return
  const pos=root.position
  mountainBounds.center.copy(pos)
  mountainBounds.center.y+=ground(pos.x,pos.z)+1
  mountainBounds.radius=radius
  if(mountainViews[0].intersectsSphere(mountainBounds)||dual&&mountainViews[1].intersectsSphere(mountainBounds))return
  root.visible=false
  mountainHidden.push(root)
}
let lastShadow,shadowSize,shadowTime
function render(dt,focus){
  if(descent&&data[1871])return
  if(descent&&data[1990]===6&&data[1850]===7)descent.warmEnding(renderer,data[3456])
  if(descent&&data[3413]){
    sizeFilm(false);overhead?.enabled(false)
    get('hurt').style.opacity=0
    noticeTime=spellNoticeTime=0
    descent.draw(renderer,film,data,dt,innerWidth/innerHeight)
    clearHUD();courtTitle(data)
    return
  }
  if(aster){
    aster.speak(asterVoice());aster.update(data,dt);mirrorBolts.update(data)
    if(data[1878]>0&&!mirrorWarning)sound('mirrorOpen')
    mirrorWarning=data[1878]>0
  }
  else if(court||dragonRig)syncGuardian(dt)
  const duo=Boolean(partnerCamera),split=duo&&firstPerson,shared=duo&&!firstPerson
  const reveal=data[3505]>0&&!duo
  const eyes=firstPerson&&!reveal
  sceneLens.aspect=innerWidth/innerHeight
  const movie=realmMovie?.(map,data,sceneLens,notify)
  sizeFilm(split&&!movie)
  overhead?.enabled(shared&&!movie)
  camera.aspect=innerWidth/(innerHeight*(split?2:1))
  camera.fov=shared?55:camera.fov+((focus?48:61)-camera.fov)*(dt?Math.min(1,dt*12):1)
  camera.updateProjectionMatrix()
  let visibleBody=true
  if(movie){
    sceneLens.layers.enable(6);sceneLens.layers.enable(7)
  }else if(shared){
    camera.layers.enable(7);overhead.update(camera,data,dt)
    if(map===4)camera.position.y+=Math.max(data[3381],data[3389])
  }else{
    camera.layers.disable(7)
    if(split){
      partnerCamera.aspect=camera.aspect
      partnerCamera.fov+=((secondFocus?48:61)-partnerCamera.fov)*(dt?Math.min(1,dt*12):1)
      partnerCamera.updateProjectionMatrix()
    }
    if(eyes)poseHands(focus)
    else{
      const view=gameplayRay(focus,dt,false)
      boom=view.boom;placeCamera(view);visibleBody=view.ratio>.29
      camera.rotation.set(map===4?pitch-(pitch+1.02)*data[3381]/8:pitch,-view.heading,0,'YXZ')
    }
  }
  camera.updateMatrixWorld()
  if(split)partnerCamera.updateMatrixWorld()
  const focalPixels=canvas.height*camera.projectionMatrix.elements[5]*.5
  for(let i=4;i<actors.length;i++){
    const a=actors[i]
    if(!a?.root.visible||!a.setProjection)continue
    const eye=split&&a.root.position.distanceToSquared(partnerCamera.position)<a.root.position.distanceToSquared(camera.position)?partnerCamera:camera
    a.setProjection(focalPixels,eye.matrixWorldInverse.elements,eye.position,resolution)
  }
  actors[0].root.visible=!eyes&&visibleBody
  hands.root.visible=eyes
  if(partnerHands)partnerHands.root.visible=false
  schoolMagic.update(dt,data)
  showCasting(dt)
  if(duo){
    partnerFrame(data,secondFrame)
    const caster=split?partnerHands:actors[1],stage=secondFrame[28]
    if(stage){
      caster.tip.getWorldPosition(castOrigin);caster.focusAnchor.getWorldPosition(castFocus)
      const target=secondFrame[8]
      if(target===44&&data[3423])castTarget.set(data[3415],2.45*data[1992],data[3416])
      else if(target===44)castTarget.set(data[1851],map===3?(data[1875]===2?2.9:1.45):2.45*data[1992],data[1852])
      else if(target>44)keeperPoint(castTarget,target)
      else if(target>=0&&target<44){const p=96+target*16;castTarget.set(data[p],1.22,data[p+1])}
      else castTarget.set(data[48]+Math.sin(secondYaw)*12,1.64+data[2407]+Math.tan(secondPitch)*12,data[49]-Math.cos(secondYaw)*12)
    }
    partnerCast.update({time:data[10],stage,phase:secondFrame[29],kind:heroes[secondHero].spells[secondFrame[27]].kind,
      hero:secondHero,slot:secondFrame[27],origin:castOrigin,focus:castFocus,target:castTarget,firstPerson:split})
  }else{
    for(let i=1;i<(data[2439]||(map===3?1:4));i++){
      const a=actors[i].root
      direction.copy(a.position).sub(camera.position)
      if(direction.x**2+direction.z**2<1.45)a.visible=false
    }
  }
  shake=Math.max(0,shake-dt*.5);opening=Math.max(0,opening-dt*.76)
  animateChest?.(data[10],Math.min(1,opening*3),data)
  arena.update(data[10],dt);effects.update(dt,data,heroes[hero].color,canvas.height,map===1&&movie)
  mirrors?.update(data,dt);guardians?.update(data,dt)
  arena.erupt?.(data,dt)
  if(panicCast.length){
    const panic=data[1850]===11&&data[1990]===4
    if(panic){
      for(const actor of actors)if(actor)actor.root.visible=false
      dragonRig.root.visible=false
    }
    for(let i=0;i<panicCast.length;i++){
      const a=panicCast[i]
      a.root.visible=panic
      if(!panic)continue
      const t=data[1857]*2.15-.04*i,side=i<2?-1:1,run=Math.max(0,t-1.12)
      const angle=side*(Math.PI-.42)
      a.root.position.set((i-2)*1.03+Math.sin(angle)*run*6.3,0,(i%2?.3:1.25)-Math.abs(i-2)*.31+Math.cos(angle)*run*6.3)
      a.root.rotation.y=angle*T.MathUtils.smoothstep(t,.89,1.23)
      a.update(data[10]+t*.8,dt,run>0?1:0,0,0,0);a.panicPose(t)
    }
  }
  if(movie){
    hands.root.visible=false
    if(partnerHands)partnerHands.root.visible=false
    for(let i=0;i<data[2439];i++)actors[i].root.visible=map!==2&&!panicCast[0]?.root.visible&&data[36+i*16]>0
  }
  const rise=movie?0:shared?Math.max(ground(data[32],data[33]),ground(data[48],data[49])):ground(data[32],data[33])
  const secondRise=split&&!movie?ground(data[48],data[49]):0
  const preview=online&&motionEnabled&&eyes&&!movie&&!focus&&screen==='play'
  const eyeX=camera.position.x,eyeZ=camera.position.z
  if(preview){
    previewMotion.update(online,data,dt,core.canLean)
    camera.position.x+=previewMotion.dx;camera.position.z+=previewMotion.dz
  }else previewMotion.reset()
  camera.position.y+=rise
  if(split)partnerCamera.position.y+=secondRise
  if(!split||movie){
    for(let i=0;i<4;i++){
      const pov=i===0&&eyes&&!movie
      wandTrails?.show(data,i,pov?hands:actors[i],pov)
    }
  }
  levelView?.update(actors,dt,movie,eyes,split)
  get('hurt').style.opacity=duo?0:Math.min(1,data[41]*2.6)
  renderer.info.reset()
  // Reuse the fixed directional light map briefly under GPU pressure.
  // Refresh immediately on a resize, split view, camera cut or scene change.
  const shadows=renderer.shadowMap
  const reuse=resolution<=.85&&!movie&&!duo&&screen==='play'&&lastShadow===scene&&
    shadowSize===resolution&&Math.abs(data[10]-shadowTime)<.048
  if(reuse)shadows.autoUpdate=false
  else{
    lastShadow=movie||duo?null:scene
    shadowTime=data[10]
    shadowSize=resolution
  }
  if(screen==='play')gpuBudget?.begin()
  try{
    if(map===1||map===4){
      const dual=split&&!movie
      mountainView(mountainViews[0],movie?sceneLens:camera)
      if(dual)mountainView(mountainViews[1],partnerCamera)
      for(const actor of actors)if(actor)cullMountainActor(actor.root,3.5*Math.max(1,actor.root.scale.y),dual)
      if(movie&&map===4&&[2,7,9].includes(data[1850])){
        // Avoid looking through the back of a nearby rider on the crane.
        for(const actor of actors){
          const root=actor?.root
          if(!root?.visible)continue
          const p=root.position
          const radius=data[3426]<.26?5.2:2.5
          if((p.x-sceneLens.position.x)**2+(p.z-sceneLens.position.z)**2<radius*radius){
            mountainHidden.push(root);root.visible=false
          }
        }
      }
      if(dragonRig)cullMountainActor(dragonRig.root,13*(data[1992]||1),dual)
    }
    tideSight?.aim(camera,movie||eyes||shared?null:actors[0].root,rise)
    court?.eye(eyes&&!movie?0:-1)
    if(map===4&&!shared&&!split&&!movie)clearSight(camera,!eyes)
    if(movie){
      if(film)film.draw(scene,map,sceneLens)
      else renderer.render(scene,sceneLens)
    }else if(split){
      renderSplit(renderer,film,scene,meadowScene?4:map,viewportCameras,i=>{
        court?.eye(i)
        if(map===4)clearSight(viewportCameras[i])
        actors[0].root.visible=i!==0;actors[1].root.visible=i!==1
        hands.root.visible=i===0;partnerHands.root.visible=i===1
        wandTrails?.show(data,0,i===0?hands:actors[0],i===0)
        wandTrails?.show(data,1,i===1?partnerHands:actors[1],i===1)
      })
      actors[0].root.visible=false;actors[1].root.visible=true
      hands.root.visible=true;partnerHands.root.visible=false
    }else if(film)film.draw(scene,meadowScene?4:map)
    else renderer.render(scene,camera)
  }finally{
    if(sightBlockers.length)clearSight(null)
    for(const root of mountainHidden)root.visible=true
    mountainHidden.length=0
    if(reuse)shadows.autoUpdate=true
    gpuBudget?.end()
    camera.position.y-=rise
    // Keep the rendered matrix for HUD projection, including terrain rise.
    // The next gameplay camera update starts from the confirmed position.
    if(preview){camera.position.x=eyeX;camera.position.z=eyeZ}
    if(split)partnerCamera.position.y-=secondRise
  }
  if(movie){clearHUD();if(map===4)courtTitle(data);get('hurt').style.opacity=0;noticeTime=0;return}
  let point=null
  if(!duo&&data[2452]&&data[8]===44){
    lockPoint.set(data[1851],map===3?(data[1875]===2?2.9:1.45):2.45*data[1992]+ground(data[1851],data[1852]),data[1852]).project(camera)
  }else if(!duo&&data[8]>44){
    point=keeperPoint(lockPoint,data[8]).project(camera)
  }else if(!duo&&data[8]>=0&&data[8]<44){
    const p=96+16*data[8],lift=data[2202+4*data[8]]+ground(data[p],data[p+1])
    point=projection.set(data[p],lift+(data[p+6]===2?3:2.04),data[p+1]).project(camera)
    if(data[2452])lockPoint.set(data[p],lift+(data[p+6]===2?1.85:1.22),data[p+1]).project(camera)
  }
  if(recount&&noticeTime<=0&&screen==='play')recount(data,notify,voiceLine)
  noticeTime-=dt;spellNoticeTime-=dt;hitMark=Math.max(0,hitMark-dt)
  if(duo){
    drawCoopHUD(data,secondFrame,map,[keyboardSeat&&keyboardId==='laptop'?laptopSpell:spell,secondSpell],
      split,camera,projection,notice,noticeTime,showFPS?fps:0,[keyboardSeat?keyboardId:padId,padId],
      [{spell:spellNotice,time:spellNoticeTime},{spell:secondNotice,time:secondNoticeTime}],watch?.witness)
  }else drawHUD(data,hero,map,yaw,spell,laptopSpell,pad,noticeTime>0?notice:null,point,showFPS?fps:0,hitMark,noticeTime,spellNotice,spellNoticeTime,data[2452]?lockPoint:null,online?{camera,project:projection,players:online.room.players,seat:online.seat}:undefined,watch?.witness)
  levelView?.banners(camera,eyes,split)
}
let last=performance.now()
function frame(time){
  const elapsed=(time-last)/1000
  last=time
  readPad()
  readSummon()
  if(mousePress&&time-mousePress.at>=chordWindowMs)commitMousePress()
  const dt=clamp(elapsed,.001,.075)
  // setDrawingBufferSize clears the canvas. Resize before the draw so a
  // scale change never presents an empty world behind the HUD.
  if(screen==='play'){
    const measured=frameBudget.sample(elapsed,resolution,gpuBudget?.pressure)
    if(measured&&scene){
      fps=measured.fps
      if(measured.scale!==resolution){
        resolution=measured.scale;shadowBudget(scene,resolution);resize()
      }
    }
  }
  if(online)networkFrame(dt,time)
  if(screen==='play'&&!online){
    if(flight){
      const result=flight.draw(dt,flightInput(),firstPerson,showFPS?fps:0)
      if(result==='won'){chapter=3;start(false,true)}
      if(result==='veil')chapter=4
      if(result==='complete')page('victory')
      if(result==='lost')page('lost')
    }else simulate(dt,time)
  }
  const storyDt=Math.min(.08,elapsed)
  if(bookPreview&&!document.hidden)bookPreview.update(storyDt)
  if(screen==='story'||screen==='pursuit')schoolMagic?.clear()
  if(!online&&screen==='story'&&timedStory()){
    const beat=data[1870]
    core.advance(storyDt,0,0,0,0,0,-1,0)
    if(data[12])events()
    if(beat!==data[1870])presentStoryBeat()
  }
  if(screen==='story'){
    const dt=storyDt;storyTime=online?storyTicks/30:storyTime+dt
    arena.update(data[10]+storyTime,dt);aster.speak(asterVoice());aster.update(data,dt)
    castArt.update({stage:0});mirrorBolts.update(data)
    effects.update(dt,data,heroes[hero].color,canvas.height)
    effects.shield.mesh.visible=false
    storyCast[0].root.visible=true
    storyCast[0].update(data[10]+storyTime,dt,0,0,0)
    hands.root.visible=false
    storyCamera(camera,aster,storyCast,data[1870],storyTime,arena.blocks,data)
    if(film)film.draw(scene,3);else renderer.render(scene,camera)
    if(!online&&!timedStory()&&storyTime>=7.5)act('story-next')
  }
  if(screen==='pursuit'){
    const done=!online&&crossing.draw(storyDt)
    if(film)film.draw(scene,3);else renderer.render(scene,camera)
    if(done)start(false,true)
  }
  soundscape(screen,map,data,yaw,session,flight?.race,!!online)
  requestAnimationFrame(frame)
}
sizeHUD()
if(location.hash==='#sky'){map=3;chapter=2}
if(location.hash==='#adventure')map=3
if(location.hash==='#coop')localPlayers=2
// Only the bundled offline edition accepts this fixed-format native handoff.
// Leave the final Start click to the player so audio and mouse capture work.
const nativeChoice=location.protocol==='file:'&&/^#astral-([0-3])-([1-4])-([0-3])-([01])-([01])$/.exec(location.hash)
if(nativeChoice){
  map=Number(nativeChoice[1])
  if(map===3)chapter=Number(nativeChoice[2])
  firstPerson=nativeChoice[4]==='1'
  cpuFill=nativeChoice[5]==='1'
  page('choose')
  confirmWizard(0,Number(nativeChoice[3]))
}else page(['#choose','#adventure','#coop','#sky'].includes(location.hash)?'choose':'home')
if(location.hash==='#god-mode'){
  openSection('guides')
  openSection('book')
  bookPreview.playground(true)
  setFocus(0)
}
requestAnimationFrame(frame)
