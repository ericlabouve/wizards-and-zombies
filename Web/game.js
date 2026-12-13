import * as T from 'three'
import {bookMarkup,openBook,categories} from './spellbook.js'
import {progress} from './checkpoint.js'
import {pursue} from './pursuit.js'
import {voiceLine,stopVoice,asterVoice} from './storyVoices.js'
import {emberChapter} from './emberChapter.js'
import {skyChapter} from './skyChapter.js'
import {createControllerSeats} from './localControllers.js'
import {embeddedBytes} from './embeddedBytes.js'
import {cameraClearance} from './cameraCollision.js'
import {createContactShadows} from './contactShadows.js'
import dungeon from './adventureLayout.json'
import meadow from './adventureMeadowLayout.json'
import {buildAdventureMeadow} from './adventureMeadow.js'
import {buildAdventureDungeon} from './adventureDungeon.js'
import {createAdventureMonster,createNecromancer} from './adventureCast.js'
import {createMirrorBolts} from './mirrorBolts.js'
import {chambers,clues,caption,storyCamera} from './adventureStory.js'
import {createDragon} from './dragon.js'
import {createCentaur} from './centaur.js'
import {createDragonLair} from './dragonLair.js'
import {preview} from './selection.js'
import {dragonNames,guardianName} from './hud.js'
import {Film,bakeReflections} from './film.js'
import {createFrameBudget,shadowBudget} from './frameBudget.js'
import {createGpuBudget} from './gpuBudget.js'
import {buildArena} from './arenas.js'
import maps from './layouts.json'
import heroes from './magic.json'
import {createWizard,createZombie,prepareUndead} from './actors.js'
import {createCastArt} from './castArt.js'
import {firstPersonGrips} from './grips.js'
import {firstPersonGrips as illustratedGrips} from './illustratedGrips.js'
import {createSchoolMagic} from './schoolMagic.js'
import {Effects,makeChest} from './effects.js'
import {sound,wake,mute,soundscape,prepareAudio,prepareFlightAudio} from './audio.js'
import {presets,actions,actionName,isPad,preset,keyboardId,padId,bindings,keyLabel,normalCode,usePreset,assign,resetPreset,actionFor} from './controls.js'
import {controlsView} from './controlsView.js'
import {changeMusic,musicName} from './score.js'
import {abbeyMirrors} from './abbeyMirrors.js'
import {forestGuardians} from './forestGuardians.js'
import {pyreHeight,pyreRelief} from './pyreHeight.js'
import {realmScenes} from './realmScenes.js'
import {renderSplit,overheadView,partnerFrame} from './coopView.js'
import {drawCoopHUD,drawHUD,sizeHUD,clearHUD,sigil} from './hud.js'

const get=id=>document.getElementById(id)
const menu=get('menu'),canvas=get('world')
const bytes=embeddedBytes(WASM_BYTES)
const gameModule=new WebAssembly.Module(bytes)
const core=new WebAssembly.Instance(gameModule).exports
let bookPreview=null
let screen='home',hero=0,map=0,focus=0,returnTo='home',spell=2,laptopSpell=0,data,session=0
let flight=null,crossing=null,chapter=Math.min(4,progress.cleared+1)
const partyIds=()=>localPlayers===2?[hero,secondHero]:[hero]
let guideHero=0,guideMap=0
const sectionPages=['guides','settings','book','shards','help']
const menuTrail=[]
let renderer,camera,film,gpuBudget,reflections,scene,arena,effects,schoolMagic,castArt,animateChest,actors=[],sealMask=-1
let aster,mirrorBolts,mirrorWarning=false,storyTime=0
const spareMonsters=new Map()
let meadowScene=false,tutorialDevice=''
const selectedArena=()=>map===3?(meadowScene?meadow:dungeon):maps[map]
let dragonRig,dragonLair,centaur,mirrors,guardians,restoreRelief,realmMovie
const sceneLens=new T.PerspectiveCamera(53,1,.07,190)
const ground=(x,z)=>map===1?pyreHeight(x,z):0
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
let pendingBind=null,bindStatus='',flags=0,pending=-1,queuedUntil=0,drag=false,wardClickAt=-1
// A short overlap window lets either mouse button lead a two-button cast.
const chordWindowMs=85
let emberPresses=0,leftTaps=0,rightTaps=0
let mousePress=null,flightSlot=-1,flightCycle=0,partnerCycle=0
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
let firstPerson=false,illustratedHands=false,hands
let partnerCamera,partnerHands,partnerCast,overhead,filmWidth=0,filmHeight=0
const secondFrame=new Float32Array(2052)
const viewportCameras=[]
try{firstPerson=localStorage.nightwardView==='first';illustratedHands=localStorage.nightwardHandStyleV2==='illustrated'}catch{}
const perspective=()=>button('View &nbsp;·&nbsp; '+(localPlayers===2?(firstPerson?'First person · Split screen':'Third person · Shared overhead'):(firstPerson?'First person':'Third person')),'perspective','perspective')+button('First-person hands &nbsp;·&nbsp; '+(illustratedHands?'Illustrated':'Modeled'),'hand-style')
// Preserve per-arena wave records from previous releases. Boss records
// count encounters in one run, including both guardian retreats.
const record=[0,0,0],bossRecord={reached:0,defeated:0,map:0}
try{
  const waves=JSON.parse(localStorage.getItem('nightwardV1'))
  record.forEach((_,i)=>{if(Number.isSafeInteger(waves?.[i])&&waves[i]>0)record[i]=waves[i]})
  const b=JSON.parse(localStorage.getItem('nightwardBossRecord'))
  if(b&&[b.reached,b.defeated,b.map].every(Number.isInteger)&&b.reached<=5&&b.reached>=b.defeated&&b.defeated>=0&&b.map>=0&&b.map<3)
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
  if(reached>bossRecord.reached){bossRecord.reached=reached;bossRecord.map=map}
  bossRecord.defeated=Math.max(bossRecord.defeated,defeated)
  try{localStorage.setItem('nightwardBossRecord',JSON.stringify(bossRecord))}catch{}
}
function endlessRecords(){
  const {reached,defeated,map}=bossRecord
  const boss=reached?'#'+reached+' · '+guardianName(map,reached):'—'
  return '<dl class="records" aria-label="Endless Survival records">'+
    '<div><dt>Best wave</dt><dd>'+Math.max(...record)+'</dd></div>'+
    '<div><dt>Furthest boss</dt><dd>'+boss+'</dd></div>'+
    '<div><dt>Bosses defeated</dt><dd>'+defeated+' / 5</dd></div></dl>'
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
const back=()=>button('‹ Back','back')
const primary=(name,action)=>button(name,action,'primary')
function resetInput(){
  emberPresses=leftTaps=rightTaps=0
  flightSlot=-1;flightCycle=partnerCycle=0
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
  if(bookPreview){
    const current=menu.querySelector('.focus')?.dataset.action||''
    const right=direction==='ArrowRight',left=direction==='ArrowLeft',up=direction==='ArrowUp'
    const school=1+guideHero,spell=5+Number(menu.querySelector('.spell-entry[aria-pressed=true]').dataset.action.at(-1))
    if(current.startsWith('book-cast'))return setFocus(right?15:left?school:up?focus===5?school:focus-1:focus===14?16:focus+1)
    if(current.startsWith('guide-hero'))return setFocus(left||right?1+mod(focus-1+(right?1:-1),4):up?0:spell)
    if(current==='back')return setFocus(right?15:up?14:school)
    return setFocus(left?spell:focus===15?16:15)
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
function chooser(){
  const row='<div class="chooser wizard-row" aria-label="Wizards">'+heroes.map((h,id)=>
    '<button data-action="hero'+id+'" data-wizard="'+id+'" style="--tint:'+h.color+'">'+
    '<span class="seat-cursors" aria-hidden="true"><i>P1</i><i>P2</i></span>'+
    sigil(id)+'<strong>'+h.name+'</strong><span class="pick-mark" aria-hidden="true"></span></button>').join('')+'</div>'
  const labels=lobbyPicks.slice(0,localPlayers).map((id,i)=>{
    const text='Player '+(i+1)+' · '+(id<0?'Choose wizard':heroes[id].name)
    return localPlayers===1?'':'<button data-action="edit-seat-'+(i+1)+'" aria-pressed="'+(editingSeat===i)+'">'+text+'</button>'
  }).join('')
  const seats=labels?'<div class="seat-switch">'+labels+'</div>':''
  const conflict=lobbyMessage?'<p class="pick-help" role="alert">'+lobbyMessage+'</p>':''
  return '<div class="kicker">Choose your wizard</div>'+row+seats+conflict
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
function chapterOptions(){
  const row=chapters.map(([title],i)=>{
    const n=i+1,chosen=chapter===n,done=progress.has(n)
    return '<button data-action="chapter'+n+'" aria-pressed="'+chosen+'" class="'+(chosen?'selected':'')+
      '" style="--tint:#91ebff"><span>Level '+n+(done?' ✓':'')+'</span>'+title+'</button>'
  }).join('')
  const capacity=Math.round(core.startingCapacity(chapter))
  return '<div class="kicker section">Choose starting level</div><div class="chooser chapter-row" role="group" aria-label="Adventure starting level">'+row+
    '</div><div class="chapter-stats" aria-live="polite">'+(localPlayers===2?'Both wizards':'Wizard')+' · Level '+chapter+
    ' &nbsp; · &nbsp; '+capacity+' HP &nbsp; · &nbsp; '+capacity+' mana &nbsp; · &nbsp; '+core.primaryMultiplier(chapter)+
    '× attack</div><p>'+chapters[chapter-1][1]+'</p>'
}
function choosePanel(){
  const mapChoice=map===3?chapterOptions():
    '<div class="kicker section">Choose your ground</div><div class="chooser">'+maps.map((m,i)=>'<button style="--tint:'+m.color+'" class="'+(map===i?'selected':'')+'" data-action="map'+i+'">'+m.name+'</button>').join('')+'</div><p>'+maps[map].description+'</p>'
  const ready=picksReady()&&partyReady()
  return '<section class="panel'+(localPlayers===2?' party-panel':'')+'">'+chooser()+mapChoice+partyOptions()+
    '<div class="actions">'+back()+'<button class="primary" data-action="start"'+(ready?'':' disabled')+'>'+(map===3?'Begin level '+chapter:'Enter the fray')+'</button></div></section>'
}
function openSection(name,seat=0){
  const parent=screen==='play'?'pause':screen
  if(parent==='home'||parent==='pause'){
    menuTrail.length=0;returnTo=parent
    guideMap=map<3?map:0
  }
  menuTrail.push({parent,action:name})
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
function page(name,selected=0){
  if(bookPreview){
    if(name==='book')return
    bookPreview.dispose();bookPreview=null
  }
  if(name==='choose'&&screen!=='choose')resetLobby()
  if((screen==='story'||screen==='pursuit')&&screen!==name)stopVoice()
  screen=name
  preview(name==='choose',lobbyPicks[0],map===3&&chapter===2?4:map,localPlayers===2?lobbyPicks[1]:-1)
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
  if(name==='home'){
    clearHUD()
    html='<div class="home"><div class="emblem"><svg viewBox="0 0 100 100" fill="none" stroke="currentColor"><circle cx="50" cy="50" r="32"/><circle cx="50" cy="50" r="39" stroke-dasharray="1 5.126"/><path d="M50 0L57 40L90 50L57 58L50 100L43 58L10 50L43 40Z M24 24L50 35L76 24L65 50L76 76L50 65L24 76L35 50Z"/><path fill="currentColor" d="M50 31L55 46L67 50L55 54L50 69L45 54L33 50L45 46Z"/></svg></div><h1>Nightward</h1><div class="rule">Endless Vigil</div><nav>'+primary('Endless survival','choose')+primary('Adventure','adventure')+button('Guides','guides')+button('Settings','settings')+'</nav></div><footer>'+endlessRecords()+'<span>'+presets[pad?padId:keyboardId]+'</span></footer>'
  }else if(name==='choose'){
    html=choosePanel()
  }else if(name==='guides'){
    html='<section class="panel compact"><h2>Guides</h2><nav>'+button('Spellbook','book')+button('Shard guide','shards')+'</nav><div class="actions">'+back()+'</div></section>'
  }else if(name==='settings'){
    html='<section class="panel compact"><h2>Settings</h2><nav>'+perspective()+button('Controls','help')+button('Music · '+musicName(),'music')+button(muted?'Sound · Off':'Sound · On','mute')+(!inGame?button('Reset Adventure','reset-progress'):'')+'</nav><div class="actions">'+back()+'</div></section>'
  }else if(name==='reset-progress'){
    html='<section class="panel compact"><h2>Reset Adventure?</h2><p>This clears completed levels, XP and unlocked spells for all four wizards on this device. Endless records and settings stay intact.</p><div class="actions">'+button('Cancel','cancel-reset')+button('Reset Adventure','confirm-reset')+'</div></section>'
  }else if(name==='shards'){
    const gates=maps[guideMap].gates.slice().sort((a,b)=>a.cost-b.cost)
    const rows=gates.map(gate=>'<div class="row"><strong>'+gate.name+'</strong><small>'+gate.cost+' shards</small></div>').join('')
    html='<section class="panel wide"><h2>Shard guide</h2>'+guideTabs('guide-map',maps,guideMap)+
      '<p>Zombies drop 0 or 1 teal shard and brutes drop 4 or 5, with equal odds. Dragons drop 10–12, Big Mamma 50–60 and Big Daddy 75–90. The Cursed Ent drops 55. Each Survival shard comes with a blue orb worth 1 mana. In Adventure, each cave enemy has a 50% chance to drop one orb. Walk over your drops within 3 minutes. Orbs wait if your mana is full. Wave clear grants 125 shards directly.</p>'+
      '<div class="kicker section">Area unlocks</div><div class="grid">'+rows+'</div>'+
      '<p><b>Mystery chest · 400 shards per draw.</b> Learn one of your missing chest spells. After all three, each draw adds 15% of base spell damage for this run.</p>'+
      '<p>The altar, relic and centaur are free to use once you reach them. Shards last for the current run. Casting uses a separate mana pool.</p>'+
      '<div class="actions">'+back()+'</div></section>'
  }else if(name==='book'&&!inGame){
    menu.innerHTML=bookMarkup()
    menu.className='book-menu'
    bookPreview=openBook(menu.querySelector('.codex'),gameModule,careers,illustratedHands,waitImages)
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
    html=controlsView({id:preset,bindings:bindings(preset),selected:pendingBind,status:bindStatus})
  }else if(name==='story'){
    clearHUD()
    const line=caption(data[1870],h.name)
    voiceLine(line.speaker,line.line)
    html='<div class="story-sub"><h3>'+line.speaker+'</h3><p>'+line.line+'</p><div>'+button('Continue','story-next')+button('Skip scene','story-skip')+'</div></div>'
  }else if(name==='pursuit'){
    clearHUD()
    const line=localPlayers===2?'Take the other gate. We’ll cut him off at the summit.':'That’s the storm peak. I know a shorter way.'
    voiceLine(h.name,line)
    html='<div class="story-sub"><h3>'+h.name+'</h3><p>'+line+'</p>'+button('Skip scene','cross')+'<span class="tag"> · '+(progress.saved?'Level 1 saved':'Session only')+'</span></div>'
  }else if(name==='lost'){
    clearHUD()
    html='<section class="panel compact"><div class="kicker">Level 2 · Stormflight</div><h2>Aster slipped away</h2><p>'+(flight.race.reason==='timeout'?'Time ran out. Your unicorn accelerates automatically. Fire while locked on to close the gap.':'Your flight ended in the storm.')+'</p><nav>'+primary('Retry level 2','start')+button('Main menu','home')+'</nav></section>'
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
  menu.innerHTML=html;setFocus(selected);if(name==='choose')updateWizardRow()
}
const timedStory=()=>data[1875]===1||data[1875]===3
function presentStoryBeat(){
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
    aster.update(data,0);storyCamera(camera,aster,actors,10,2,arena.blocks,data)
    if(film)film.draw(scene,3);else renderer.render(scene,camera)
    startPursuit()
  }else page(beat?'story':'play')
}
function flightControls(){
  const xbox=localPlayers===2?!keyboardSeat:pad
  const keyboard='WASD fly  ·  Space drift  ·  '+(keyboardId==='mouse'
    ?'Click cast  ·  RMB defend  ·  Both cast equipped  ·  Q/E cycle'
    :'Click cast  ·  Q defend  ·  E cast equipped  ·  Tab cycle')
  const controller='Left stick fly  ·  LT drift  ·  RT cast  ·  LB defend  ·  RB cast equipped  ·  D-pad ←/→ cycle'
  return xbox?controller:localPlayers===2?keyboard+'   /   '+controller:keyboard
}
function ringFeedback(seat){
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
function flightKey(k){
  // Fast keyboard and mouse taps may begin and end between animation frames.
  if(chapter===3){
    if(k==='Mouse0'||k==='KeyF'||k==='KeyZ')emberPresses++
    if(k==='Mouse0'||k==='KeyF')leftTaps++
    if(k==='Mouse2'||k==='KeyJ')rightTaps++
  }
  if(k==='Enter'){flight.skip();return}
  if(actionFor(k,keyboardId)==='pause'){pause();return}
  if(flight.cinematic||chapter>=3)return
  const mouse=keyboardId==='mouse'
  if(k==='Tab'||k==='KeyT'||(mouse&&(k==='KeyQ'||k==='KeyE'))){
    flightCycle=k==='KeyT'||k==='KeyQ'?-1:1
  }else if(k.startsWith('Digit'))flightSlot=(Number(k[5])+9)%10
  else if(k==='KeyF'||k==='KeyZ'||k==='Mouse0')flightSlot=0
  else if(k==='KeyQ'||k==='Mouse2')flightSlot=1
  else if(k==='KeyE'||k==='MouseBoth')flightSlot=flight.race.players[0].selected
}
function flightInput(){
  const key=code=>Number(keys.has(code))
  const xbox=(move,b,cycle)=>({x:move[0],y:-move[1],left:b[6],right:b[7],drift:b[6],cast:b[7],guard:b[4],special:b[5],cycle})
  const mouse=keyboardId==='mouse'
  const keyboard={presses:emberPresses,leftTaps,rightTaps,x:key('KeyD')-key('KeyA'),y:key('KeyW')-key('KeyS'),
    drift:key('Space'),cast:key('Mouse0')||key('KeyF')||key('KeyZ'),guard:(!mouse&&key('KeyQ'))||key('Mouse2'),
    special:mouse&&chapter===2?key('MouseBoth'):key('KeyE'),cycle:flightCycle,slot:flightSlot}
  const first=(localPlayers===2?keyboardSeat:!pad)?keyboard:xbox(padMove,buttons,flightCycle)
  const inputs=localPlayers===2?[first,xbox(secondMove,secondButtons,partnerCycle)]:[first]
  flightSlot=-1;flightCycle=partnerCycle=0
  emberPresses=leftTaps=rightTaps=0
  return inputs
}
function startPursuit(){
  saveCareer()
  progress.complete(1);chapter=2
  overhead?.enabled(false)
  aster.root.visible=false;hands.root.visible=false
  if(partnerHands)partnerHands.root.visible=false
  crossing=pursue(scene,actors,partyIds().map(id=>heroes[id]),camera)
  page('pursuit')
}
function act(action,seat=editingSeat){
  if(!action||screen==='loading')return
  wake();sound('select')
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
    usePreset(action.slice(7));pendingBind=null;bindStatus='';page('help',focus)
  }else if(action.startsWith('bind-')&&Object.hasOwn(bindings(preset),action.slice(5))){
    pendingBind=action.slice(5);bindStatus='';page('help',focus)
  }else if(action==='cancel-bind'){pendingBind=null;bindStatus='';page('help',focus)}
  else if(action==='reset-controls'){resetPreset();pendingBind=null;bindStatus='Default bindings restored.';page('help',focus)}
  else if(action==='perspective'){
    firstPerson=!firstPerson
    try{localStorage.nightwardView=firstPerson?'first':'third'}catch{}
    if(!flight&&screen==='settings'&&returnTo==='pause'){core.setSharedCamera(Number(!firstPerson));schoolMagic?.view(firstPerson);render(0,false)}
    page(screen,focus)
  }else if(action==='hand-style'){
    illustratedHands=!illustratedHands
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
  else if(action==='music'){changeMusic();page(screen,focus)}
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
    else if(screen==='pause')act('resume')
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
  if(assign(pendingBind,code)){
    bindStatus=actionName(pendingBind,preset)+' → '+keyLabel(normalCode(code),preset)
    pendingBind=null
  }else bindStatus='Choose a free gameplay input or swap with another action.'
  page('help',focus);return true
}
function trigger(action,device){
  if(flight){if(action==='pause')pause();return}
  switch(action){
  case 'pause':pause();break
  case 'book':openSection('book');break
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
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return
  const k=normalCode(e.code)
  if(['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault()
  if(e.repeat||screen==='loading')return
  pad=false
  if(pendingBind){e.preventDefault();bindingInput(k);return}
  if(k==='KeyN'){wake();changeMusic();if(screen==='play')notify('Music',musicName(),1.4);else page(screen,focus);return}
  if(k==='KeyM'){muted=mute();if(screen==='settings')page(screen,focus);return}
  if(k==='KeyV'){showFPS=!showFPS;return}
  const action=actionFor(k,keyboardId)
  if(screen!=='play'){
    if(bookPreview&&(k==='Enter'||k==='Space'))e.preventDefault()
    if(bookPreview&&k.startsWith('Digit'))act('book-cast'+((Number(k[5])+9)%10))
    else if(screen==='book'&&action==='book')act('back')
    else if(screen==='pause'&&action==='pause')act('resume')
    else menuInput(k)
    return
  }
  keys.add(k)
  if(k==='Escape'){pause();return}
  if(flight){flightKey(k);return}
  if(k.startsWith('Digit'))queue((Number(k[5])+9)%10)
  else trigger(action,keyboardId)
})
window.addEventListener('keyup',e=>{
  const code=normalCode(e.code)
  keys.delete(code)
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
canvas.addEventListener('mousedown',e=>{
  if(screen!=='play')return
  pad=false;wake();if(!flight){capture();drag=true}
  const code='Mouse'+e.button
  const at=performance.now()
  if(!flight?.trial&&keyboardId==='mouse'&&(e.button===0||e.button===2)&&actionFor('MouseBoth',keyboardId)){
    if((e.buttons&3)===3){
      mousePress=null
      wardClickAt=-1
      keys.delete('Mouse0')
      keys.delete('Mouse2')
      pressMouse('MouseBoth',at)
    }else mousePress={code,at}
    return
  }
  pressMouse(code,at)
})
window.addEventListener('mouseup',e=>{
  const code='Mouse'+e.button
  // A quick single click fires on release, without waiting out the window.
  if(mousePress?.code===code)commitMousePress()
  keys.delete(code)
  if(e.button===0||e.button===2)keys.delete('MouseBoth')
  drag=e.buttons!==0
  if(e.button===0&&wardClickAt>=0){
    if(screen==='play'&&performance.now()-wardClickAt<250)trigger(actionFor('Mouse0',keyboardId),keyboardId)
    wardClickAt=-1
  }
})
window.addEventListener('mousemove',e=>{
  if(screen==='play'&&localPlayers===2&&!firstPerson){
    if(e.target===canvas){const r=canvas.getBoundingClientRect();mousePoint.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);overheadMouse=true}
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
    trigger(action,'mouse')
  }else keys.delete('WheelFocus')
},{passive:false})
window.addEventListener('contextmenu',e=>e.preventDefault())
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
  const layout=bindings(padId),oldScreen=screen
  for(let i=0;i<Math.max(secondButtons.length,controller?.buttons.length||0);i++){
    const b=controller?.buttons[i],active=buttonActive(b,i,secondButtons[i]),edge=active&&!secondButtons[i]
    secondButtons[i]=active
    if(!edge)continue
    const action=actionFor('Pad'+i,padId)
    if(oldScreen==='choose'&&i===0){confirmWizard(1,lobbyCursors[1]);continue}
    if(oldScreen==='pause'&&action==='pause'){act('resume');continue}
    if(oldScreen==='book'&&bookSeat===1&&(action==='book'||i===1)){act('resume');continue}
    if(oldScreen!=='play')continue
    if(action==='pause'){pause();continue}
    if(flight){if(i===14||i===15)partnerCycle=i===14?-1:1;continue}
    if(action==='book'){openSection('book',1);continue}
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
  const device=localPlayers===2&&keyboardSeat&&(playing||screen==='choose')?null:(localPlayers===1?controllerSeats.available[0]:seats[0])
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
    else if(pressedEdges[1]||(screen==='book'&&pressedEdges[Number(bindings(padId).book.slice(3))]))menuInput('Escape')
    else if(direction&&(newPress||now>=nextMenuStep)){
      moveMenuFocus(direction,0)
      nextMenuStep=now+(newPress?390:145)
    }
    menuDirection=direction
    return
  }
  if(firstPress<0)return
  if(flight&&pressedEdges[3]&&flight.cinematic){flight.skip();return}
  if(flight&&(pressedEdges[14]||pressedEdges[15]))flightCycle=pressedEdges[14]?-1:1
  const layout=bindings(padId)
  for(const action in layout){
    if(pressedEdges[Number(layout[action].slice(3))]){trigger(action,padId);if(screen!=='play')return}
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
  restoreRelief?.();restoreRelief=null
  mirrors?.dispose();mirrors=null
  guardians?.dispose();guardians=null;realmMovie=null
  dragonRig?.dispose();dragonRig=null
  dragonLair?.dispose();dragonLair=null
  schoolMagic?.clear();schoolMagic=null
  castArt?.dispose();castArt=null
  animateChest?.dispose();animateChest=null
  actors.forEach(a=>{a?.dispose();if(a)scene.remove(a.root)})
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
  scene=arena=effects=null
  get('hurt').style.opacity=0
}
function resize(){
  sizeHUD()
  if(!renderer)return
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
  const pixelRatio=Math.min(1.6,devicePixelRatio,Math.sqrt(2350000/(innerWidth*innerHeight)))*resolution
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
let loadingImages=false
const assetWaiters=[]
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
  preview(false,hero,map);release();resetInput();screen='loading';get('loading').hidden=false
  const airborne=map===3&&chapter>=2&&!continueAdventure
  if(!pad&&!airborne)capture()
  const id=++session
  get('loading').firstElementChild.textContent=airborne?(chapter===2?'Ascending to Storm Peak':chapter===3?'The Last Draw':'Beyond the Veil'):continueAdventure?'Entering the Flooded Vestibule':'Entering the veil'
  requestAnimationFrame(()=>requestAnimationFrame(async()=>{
    if(id!==session)return
    let releasePreviews
    try{
      if(!renderer){
        renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
        renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1
        renderer.info.autoReset=false
        gpuBudget=createGpuBudget(renderer)
        renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
        camera=new T.PerspectiveCamera(61,1,.07,190)
        if(renderer.extensions.has('EXT_color_buffer_float'))film=new Film(renderer,camera)
      }
      if(!continueAdventure&&!carry){
        secondYaw=0;secondPitch=-.12;secondSpell=2;secondNotice=null;secondNoticeTime=0;overheadMouse=false
        core.beginRun(hero,map,Math.floor(Math.random()*4294967295))
        let base=core.configureParty(localPlayers,Number(cpuFill),secondHero,Number(!firstPerson))
        if(map===3&&chapter>1){
          // Direct starts and retries use the selected chapter. Seamless
          // transitions keep the current run, and never rewrite career XP.
          const xp=core.startingXP(chapter)
          if(localPlayers===2)core.restoreSecondProgress(xp,careers[secondHero].chest)
          base=core.restoreProgress(xp,careers[hero].chest)
        }
        data=new Float32Array(core.memory.buffer,base,8192)
        spell=2;laptopSpell=0;resolution=1
      }
      if(airborne){
        meadowScene=false
        renderer.localClippingEnabled=false
        get('art').hidden=true;clearHUD();resize()
        scene=new T.Scene()
        prepareFlightAudio()
        const ids=partyIds()
        const profiles=ids.map((id,i)=>({spells:heroes[id].spells,learned:data[i?2405:5],
          level:data[i?2432:1960],attack:core.primaryMultiplier(data[i?2432:1960]),maxHp:data[37+i*16],maxMana:data[i?2436:1964]}))
        flight=chapter===2?skyChapter(scene,renderer,ids,flightControls,profiles)
          :emberChapter(scene,renderer,ids,profiles,chapter===4,()=>localPlayers===2?keyboardSeat:!pad)

        if(flight.trial)flight.trial.onCatch=ringFeedback
        await waitImages()
        flight.draw(0,[],firstPerson)
        last=performance.now();page('play')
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
        overhead=overheadView(scene,{dungeon:map===3&&!meadowScene,endless:map!==3});renderer.localClippingEnabled=true
        partnerCast=createCastArt(scene)
        camera.layers.enable(6);partnerCamera.layers.enable(7)
      }else{
        renderer.localClippingEnabled=false;camera.layers.disable(6);camera.layers.disable(7)
      }
      shadowBudget(scene,resolution)
      effects=new Effects(scene);schoolMagic=createSchoolMagic(scene);castArt=createCastArt(scene)
      animateChest=meadowScene?null:makeChest(scene,arena.chest)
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
        realmMovie=realmScenes()
        dragonRig=createDragon(scene,map);dragonLair=createDragonLair(scene,map)
        centaur=createCentaur();scene.add(centaur.root)
      }
      createContactShadows(scene,{actors,centaur,dragon:dragonRig,aster,data,arena})
      yaw=continueAdventure?Math.atan2(data[34],-data[35]):0
      shake=opening=hitMark=0;pitch=-.12;boom=3.7;sealMask=-1;noticeTime=spellNoticeTime=0
      frameBudget.reset();gpuBudget?.reset()
      get('art').hidden=true
      syncActors(.016)
      releasePreviews=prepareUndead(scene,meadowScene?[0]:map===3?[0,1,2]:[1,2])
      if(map===1)restoreRelief=pyreRelief(scene)
      await animateChest?.ready
      prepareAudio(map,meadowScene)
      await waitImages()
      reflections=bakeReflections(renderer,scene,arena.environmentTexture)
      // Three specializes materials for the active output color space and tone mapper.
      // Prepare the same linear HDR variants that the first scene draw will use.
      const previousTarget=renderer.getRenderTarget()
      try{
        if(film)renderer.setRenderTarget(film.color)
        if(dragonLair){
          dragonLair.root.visible=true;centaur.root.visible=true
          await renderer.compileAsync(scene,camera)
          dragonLair.root.visible=false;centaur.root.visible=!!data[1970]
        }
        await renderer.compileAsync(scene,camera)
      }finally{renderer.setRenderTarget(previousTarget)}
      // Submit each dormant rig once outside the camera during the loading frame.
      // This uploads its geometry, bone texture and atlas before the encounter.
      for(const monster of spareMonsters.values()){
        monster.root.visible=true;monster.root.position.y=-1000
        monster.body.frustumCulled=false
      }
      events()
      if(meadowScene)notify('Starling Meadow','Follow the signposts to the old road',3.3)
      else if(continueAdventure)notify('The Flooded Vestibule','Find Aster beneath the city',3)
      render(.016,false)
      releasePreviews?.();releasePreviews=null
      for(const monster of spareMonsters.values()){
        monster.root.removeFromParent();monster.root.visible=false
        monster.body.frustumCulled=true
      }
      await new Promise(requestAnimationFrame)
      last=performance.now()
      page('play')
    }catch(e){
      console.error(e)
      screen='error';menu.innerHTML='<section class="panel"><h2>Couldn’t start the arena</h2><p>Open this file in Chrome with graphics acceleration enabled.</p><p id="reason"></p>'+button('Main menu','home')+'</section>'
      get('reason').textContent=e.message
    }finally{releasePreviews?.();get('loading').hidden=true}
  }))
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
      a.type=type;scene.add(a.root)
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
    const riding=i<localPlayers&&i===data[2451]&&data[1971]
    a.update(data[10],data[p+10]>0||i>=4&&data[1995]?0:dt,riding?0:data[p+7],Math.min(1,data[p+8]*3),data[p+15],i===0&&!riding?data[7]:i===1&&localPlayers===2?data[2407]:0)
    if(i<localPlayers){
      a.ride(riding?centaur.saddleY:0,centaur?.root.rotation.y||0,facing)
      a.root.position.y+=data[i===0?7:2407]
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
  if(sealMask!==data[24]){sealMask=data[24];arena.setGates(sealMask)}
}
function notify(title,subtitle,seconds=2.6){
  notice=[title,subtitle];noticeTime=seconds
}
function events(){
  for(let i=0;i<data[12];i++){
    const p=800+8*i
    const type=data[p],who=data[p+1],x=data[p+2],z=data[p+3],tx=data[p+4],tz=data[p+5],size=data[p+6],id=data[p+7]
    const school=who>=0&&who<4?data[38+16*who]:hero
    const color=id>=7?'#ffcd70':heroes[school].color
    const origin=new T.Vector3(x,1.16,z),end=new T.Vector3(tx,1.22,tz)
    if(type===0&&data[1850]>=2&&Math.abs(tx-data[1851])<.03&&Math.abs(tz-data[1852])<.03)end.y=map===3?(data[1875]===2?2.9:1.45):2.45*data[1992]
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
      if(who===0&&(data[1971]&&data[2451]===0||data[7]>0)&&data[8]<0&&(firstPerson||!partnerCamera))
        mountedSightPoint(end,Math.hypot(tx-x,tz-z))
      if(who===1&&partnerCamera&&firstPerson&&(data[1971]&&data[2451]===1||data[2407]>0)&&data[2408]<0)
        mountedSightPoint(end,Math.hypot(tx-x,tz-z),partnerCamera)
      if(who>=0)(firstPerson&&who===0?hands:firstPerson&&who===1&&partnerHands?partnerHands:actors[who]).tip.getWorldPosition(origin)
      const hit=who<0||(data[who===1&&partnerCamera?2408:8]>=0&&size===1)
      if(id&&who<localPlayers){
        if(hit)effects.sparks(end.x,end.y-.07,end.z,heroes[school].color,7)
        break
      }
      effects.ray(origin,end,color,.022*size,school)
      if(size===3)effects.fan(origin,end,color,.024,school)
      if(hit||who>0)effects.sparks(end.x,end.y-.07,end.z,color,who===0?10:4)
      if(who<=0||who===1&&partnerCamera)effects.spellCast(heroes[school].spells[id].kind,school,origin,end,color,size,hit)
      break
    }
    case 1:case 10:
      if(id&&who>=0&&who<localPlayers){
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
    case 2:effects.sparks(x,1,z,0xabff71,13);sound('fall');break
    case 3:if(!who){shake=.1;sound('hurt')}break
    case 4:
      if(who===1&&localPlayers===2){
        secondSpell=id;secondNotice=heroes[secondHero].spells[id];secondNoticeTime=3.9
        notify('Player 2 · '+secondNotice.name,'New spell learned',3.6)
        if(id>=7)opening=1
        sound(id>=7?'chest':'learn');break
      }
      spell=id;showSpell(id)
      if(id>=7)notify('Rare spell  ·  '+heroes[hero].spells[id].name,heroes[hero].spells[id].description,3.6)
      else notify('Level '+data[1960]+'  ·  '+heroes[hero].spells[id].name+' learned','Health and mana restored',3.6)
      if(id>=7)opening=1
      sound(id>=7?'chest':'learn');break
    case 5:notify('Wave '+size,size===1?'Survive together  ·  Earn shards to open the seals':'The dead return');sound('round');break
    case 6:if(id<0){mirrors?.cross(x,z,tx,tz);effects.sparks(tx,1,tz,0x9efaff,18)}else effects.ray(origin,end,color,.09);sound('blink');break
    case 7:
      effects.circle(x,z,color,1.2);sound('revive')
      if(id===1)notify('Player '+(who+1)+' revived','Full health restored')
      break
    case 8:opening=1;notify('Arcane power','Spell damage  +'+Math.round((size-1)*100)+'%');sound('chest');break
    case 9:if(id&&who>=0&&who<localPlayers)break;effects.runes.add(x,z,size,color,Math.max(.65,heroes[school].spells[id].duration),school);effects.circle(x,z,color,size);break
    case 11:{
      const gates=maps[map].gates,other=map===0?[0,0,5,4,3,2][id]:0
      const hint=other&&(data[24]&(1<<(other-1)))?'Walk through the mirror to '+gates[other-1].name:'New routes and spawn points'
      notify(gates[id-1].name+' opened',hint);sound('gate');effects.circle(x,z,color,4);break
    }
    case 21:notify(chambers[id],id?'The broken seal restores 35 health':'Find Aster before the drowned bell tolls',3);break
    case 22:notify(id===5?'A familiar figure':'The trail continues',clues[id],4.2);sound('gate');break
    case 23:notify(data[1875]===2?'Aster, the Twice-Risen':'The bellkeeper',data[1875]===2?'Watch his mirror and strike when it breaks':'Break Aster’s hold on the dead');sound('boom');break
    case 24:sound('gather',3,size);break
    case 25:sound('cast',3,.4,['pierce','nova','vortex'][id]);break
    case 26:sound('learn');break
    case 28:{
      const reward=id%2?'Primary damage ×'+size+'  ·  Max HP and mana +10%  ·  ':
        id<=8?heroes[school].spells[2+id/2].name+' learned  ·  ':''
      notify((localPlayers===2?'Player '+(who+1)+' · ':'')+'Level '+id,reward+'Health and mana restored',3.8);sound('learn');break
    }
    case 29:
      notify(id?'The Rowan Guide':'Dismounted',id?'Ride through zombies to knock them back':'Your guide waits here',2.7)
      sound(id?'mount':'dismount');break
    case 30:notify(meadow.gates[id-1].name,'The path is open',2.7);sound('gate');break
    case 31:sound('gate');break
    case 32:notify('The path is clear',id<3?'+'+size+' shards for '+meadow.gates[id].name:'Enter the dungeon at the ruined arch',3.1);break
    case 27:aster?.reflect();sound('mirrorReturn');break
    case 33:sound('jump');break
    case 16:notify(guardianName(map,data[1990])+' roars','',size||1.65);sound(data[1990]===5?'fatherWake':data[1990]===4?'motherWake':'dragonWake',map);shake=Math.max(shake,.21);break
    case 17:sound('dragonInhale',map,size);break
    case 18:sound('dragonFire',map,size);shake=.07;break
    case 19:if(!who){if(hitMark<=.06)sound('contact');hitMark=.16}break
    case 20:notify(guardianName(map,data[1990])+' slain',size+' shards dropped',3);sound('dragonSlain',map);shake=.16;break
    case 34:notify(dragonNames[map]+' takes flight',size+' shards  ·  Returns next wave',3.5);sound('dragonFled',map);break
    case 35:notify('Wingbeats over '+maps[map].gates[id].name,'Guardian encounter '+size+' of 3',4);break
    case 36:
      if(map===1){sound('quake');sound('hordeScream',map);break}
      if(data[1990]===4)notify('The horde flees','A shadow sweeps over the lair',size)
      else notify('The horde screams','The ground is shaking',size)
      sound('hordeScream',map);break
    case 37:if(map===1){sound('eruption',data[1990]);break}
      notify(data[1990]===5?'Big Daddy swoops in':'Big Mamma descends','Watch the sky',size);sound('motherArrival',map);break
    case 38:sound('dragonClaw',map,size,data[1990]===5?'father':'mother');break
    case 39:sound('motherLanded',map,size,data[1990]===5?'father':'mother');shake=Math.max(shake,data[1990]===5?.48:.37);break
    case 14:sound('gather',who===1&&localPlayers===2?secondHero:hero,size);break
    case 40:schoolMagic.event(data,p,null,firstPerson);break
    case 15:{
      if(id){
        const model=firstPerson?(who===0?hands:partnerHands):actors[who]
        model?.tip.getWorldPosition(origin)
        schoolMagic.event(data,p,origin,firstPerson)
      }
      sound('cast',school,size,heroes[school].spells[id].kind);break
    }
    case 13:if(hitMark<=.06)sound('contact');hitMark=.16;break
    case 12:notify(id===6?'Altar of shelter':'Ancient relic',id===6?'Party restored  ·  100 shield for two minutes':'Spell damage  +50%');sound('learn');break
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
  const overhead=localPlayers===2&&!firstPerson
  if(overhead){
    if(Math.hypot(...padLook)>.18){yaw=Math.atan2(padLook[0],-padLook[1]);overheadMouse=false}
    else if(overheadMouse){mouseRay.setFromCamera(mousePoint,camera);if(mouseRay.ray.intersectPlane(aimFloor,aimPosition))yaw=Math.atan2(aimPosition.x-data[32],data[33]-aimPosition.z)}
    else if(Math.hypot(x,z)>.18)yaw=Math.atan2(x,z)
    pitch=0
  }
  const s=Math.sin(yaw),c=Math.cos(yaw),mx=overhead?x:c*x+s*z,mz=overhead?-z:s*x-c*z
  let p2x=0,p2z=0,p2slot=-1,p2action=0
  if(localPlayers===2){
    const held2=a=>secondButtons[Number(controller[a].slice(3))]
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
    p2action=(map!==3&&data[2442]>=0?secondFlags&~2:secondFlags)|(secondFocus?4:0)|(held2('sprint')?8:0)|(held2('use')?128:0)
    secondFlags=0;secondPending=-1;secondNoticeTime=Math.max(0,secondNoticeTime-dt)
  }
  if(time>queuedUntil)pending=-1
  const alternateCast=keyboard.primary==='Mouse0'&&keys.has('KeyZ')&&actionFor('KeyZ',keyboardId)
  const basic=padHeld('primary')||alternateCast==='basic'||alternateCast==='primary'
  const wardHeld=map!==3&&(held('use')||padHeld('use')||wardClickAt>=0)
  const slot=pending>=0?pending:basic?0:held('primary')&&!(wardClickAt>=0&&keyboard.primary==='Mouse0')?(keyboardId==='laptop'?laptopSpell:0):-1
  // Bit 256 keeps mouse and trackpad focus manual, including across substeps.
  let action=(focus&&!padHeld('focus')?256:0)|(map!==3&&data[2051]>=0?flags&~2:flags)|(wardHeld?128:0)|(focus?4:0)|(padHeld('sprint')||held('sprint')?8:0)
  if(action&2&&data[25]>=0&&(data[25]<=5||data[25]===13)&&map!==3){
    const cost=data[25]===0?400:maps[map].gates[data[25]===13?5:data[25]-1].cost
    if(data[2]<cost)notify('Need '+(cost-data[2])+' more shards','Collect teal shards or finish a wave',1.5)
  }
  flags=0
  const steps=Math.ceil(dt/.025)
  for(let i=0;i<steps;i++){
    const chosen=i===0?slot:-1
    if(localPlayers===2){core.secondInput(dt/steps,p2x,p2z,Math.sin(secondYaw),-Math.cos(secondYaw),secondPitch,i===0?p2slot:-1,p2action);p2action&=140}
    if(data[1971]&&data[2451]===0){
      const ray=gameplayRay(focus,dt,firstPerson)
      core.advance(dt/steps,mx,mz,s,-c,pitch,chosen,action|64,
        ray.x,ray.z,Math.sin(ray.heading),-Math.cos(ray.heading),ray.height,Math.tan(pitch))
    }else core.advance(dt/steps,mx,mz,s,-c,pitch,chosen,action)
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
  if(!firstPerson && data[2452] && !overhead){
    const turn=Math.atan2(data[34],-data[35])-yaw
    const follow=1-Math.exp(-dt*12)
    yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*follow
    const id=data[8],boss=id===44,p=id>44?3110+(id-45)*20:boss?1851:96+16*id
    const y=id>44?keeperPoint(castTarget,id).y:boss?(map===3?(data[1875]===2?2.9:1.45):2.45*data[1992]):data[2202+4*id]+(data[p+6]===2?1.85:1.22)
    const range=Math.hypot(data[p]-data[32],data[p+1]-data[33])
    const height=2+data[7]+(data[1971]?.48:0)
    pitch+=(clamp(Math.atan2(y-height+ground(data[p],data[p+1])-ground(data[32],data[33]),range+2.08),-.55,.45)-pitch)*follow
  }
  saveCareer()
  updateEndlessRecord()
  syncActors(dt);render(dt,focus)
  if(data[1870]){
    if(timedStory())for(let i=4;i<actors.length;i++)if(actors[i])actors[i].root.visible=false
    presentStoryBeat();return
  }
  if(data[1871]){startPursuit();return}
  if(data[9]){
    sound('over');page('over')
  }
}
// Feed the same eye offset, boom compression and shoulder convergence to the
// renderer and mounted targeting. Reuse a small record across simulation substeps.
const gameplayView={x:0,z:0,height:0,heading:0,boom:0,ratio:1}
function gameplayRay(focus,dt,eyes){
  const view=gameplayView,riding=!!data[1971]&&data[2451]===0,s=Math.sin(yaw),c=Math.cos(yaw)
  if(eyes){
    const forward=riding?s*Math.sin(centaur.root.rotation.y)-c*Math.cos(centaur.root.rotation.y):0
    const lean=riding?.45*clamp((forward-.15)/.7,0,1):0
    const bob=riding?centaur.bob*.46:Math.sin(data[10]*10)*.018*data[39]
    view.x=c*lean;view.z=s*lean;view.height=1.64+(riding?.66:0)+bob
    view.heading=yaw;view.ratio=1;view.boom=boom
  }else{
    const desired=riding?(focus?2.68:5.05):(focus?2.08:3.7),shoulder=riding?(focus?.82:1.10):(focus?.62:.86)
    const dx=-s*desired+c*shoulder,dz=c*desired+s*shoulder,height=(focus?2.0:2.46)+(riding?.48+centaur.bob*.36:0)
    const max=cameraClearance(data[32],data[33],dx,dz,height,arena.blocks,map===1?36:23)
    view.boom=Math.min(max*desired,boom+dt*8);view.ratio=view.boom/desired
    view.x=dx*view.ratio;view.z=dz*view.ratio
    view.height=height-(1-view.ratio)*.37-pitch*view.boom*.59
    view.heading=yaw-Math.atan(shoulder*view.ratio/13)
  }
  view.height+=data[7]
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
  camera.rotation.set(pitch,-view.heading,0,'YXZ')
  hands.update(camera,data[10],data[39],focus,data)
  if(partnerCamera){
    partnerFrame(data,secondFrame)
    const riding=!!data[1971]&&data[2451]===1
    const s=Math.sin(secondYaw),c=Math.cos(secondYaw)
    const forward=riding?s*Math.sin(centaur.root.rotation.y)-c*Math.cos(centaur.root.rotation.y):0
    const lean=riding?.45*clamp((forward-.15)/.7,0,1):0
    const bob=riding?centaur.bob*.46:Math.sin(data[10]*10)*.018*data[55]
    partnerCamera.position.set(data[48]+c*lean,1.64+data[2407]+(riding?.66:0)+bob,data[49]+s*lean)
    partnerCamera.rotation.set(secondPitch,-secondYaw,0,'YXZ')
    partnerHands.update(partnerCamera,data[10],data[55],secondFocus,secondFrame)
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
    if(data[8]===44)castTarget.set(data[1851],map===3?(data[1875]===2?2.9:1.45):2.45*data[1992],data[1852])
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
function render(dt,focus){
  if(aster){
    aster.speak(asterVoice());aster.update(data,dt);mirrorBolts.update(data)
    if(data[1878]>0&&!mirrorWarning)sound('mirrorOpen')
    mirrorWarning=data[1878]>0
  }
  else if(dragonRig){
    dragonRig.update(data,dt)
    if(dragonRig.root.visible)dragonRig.mouth.getWorldPosition(dragonMouth)
    dragonLair.update(data,dt,dragonMouth)
  }
  const duo=Boolean(partnerCamera),split=duo&&firstPerson,shared=duo&&!firstPerson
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
  }else{
    camera.layers.disable(7)
    if(split){
      partnerCamera.aspect=camera.aspect
      partnerCamera.fov+=((secondFocus?48:61)-partnerCamera.fov)*(dt?Math.min(1,dt*12):1)
      partnerCamera.updateProjectionMatrix()
    }
    if(firstPerson)poseHands(focus)
    else{
      const view=gameplayRay(focus,dt,false)
      boom=view.boom;placeCamera(view);visibleBody=view.ratio>.29
      camera.rotation.set(pitch,-view.heading,0,'YXZ')
    }
  }
  camera.updateMatrixWorld()
  if(split)partnerCamera.updateMatrixWorld()
  const focalPixels=canvas.height*camera.projectionMatrix.elements[5]*.5
  for(let i=4;i<actors.length;i++){
    const a=actors[i]
    if(!a?.root.visible||!a.setProjection)continue
    const eye=split&&a.root.position.distanceToSquared(partnerCamera.position)<a.root.position.distanceToSquared(camera.position)?partnerCamera:camera
    a.setProjection(focalPixels,eye.matrixWorldInverse.elements,eye.position)
  }
  actors[0].root.visible=!firstPerson&&visibleBody
  hands.root.visible=firstPerson
  if(partnerHands)partnerHands.root.visible=false
  schoolMagic.update(dt,data)
  showCasting(dt)
  if(duo){
    partnerFrame(data,secondFrame)
    const caster=split?partnerHands:actors[1],stage=secondFrame[28]
    if(stage){
      caster.tip.getWorldPosition(castOrigin);caster.focusAnchor.getWorldPosition(castFocus)
      const target=secondFrame[8]
      if(target===44)castTarget.set(data[1851],map===3?(data[1875]===2?2.9:1.45):2.45*data[1992],data[1852])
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
  animateChest?.(data[10],Math.min(1,opening*3))
  arena.update(data[10],dt);effects.update(dt,data,heroes[hero].color,canvas.height)
  mirrors?.update(data,dt);guardians?.update(data,dt)
  arena.erupt?.(data,dt)
  if(movie){
    hands.root.visible=false
    if(partnerHands)partnerHands.root.visible=false
    for(let i=0;i<data[2439];i++)actors[i].root.visible=map!==2&&data[36+i*16]>0
  }
  const rise=movie?0:shared?Math.max(ground(data[32],data[33]),ground(data[48],data[49])):ground(data[32],data[33])
  const secondRise=split&&!movie?ground(data[48],data[49]):0
  camera.position.y+=rise
  if(split)partnerCamera.position.y+=secondRise
  get('hurt').style.opacity=duo?0:Math.min(1,data[41]*2.6)
  renderer.info.reset()
  if(screen==='play')gpuBudget?.begin()
  try{
    if(movie){
      if(film)film.draw(scene,map,sceneLens)
      else renderer.render(scene,sceneLens)
    }else if(split){
      renderSplit(renderer,film,scene,meadowScene?4:map,viewportCameras,i=>{
        actors[0].root.visible=i!==0;actors[1].root.visible=i!==1
        hands.root.visible=i===0;partnerHands.root.visible=i===1
      })
      actors[0].root.visible=false;actors[1].root.visible=true
      hands.root.visible=true;partnerHands.root.visible=false
    }else if(film)film.draw(scene,meadowScene?4:map)
    else renderer.render(scene,camera)
  }finally{
    gpuBudget?.end()
    camera.position.y-=rise
    if(split)partnerCamera.position.y-=secondRise
  }
  if(movie){clearHUD();get('hurt').style.opacity=0;noticeTime=0;return}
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
  noticeTime-=dt;spellNoticeTime-=dt;hitMark=Math.max(0,hitMark-dt)
  if(duo){
    drawCoopHUD(data,secondFrame,map,[keyboardSeat&&keyboardId==='laptop'?laptopSpell:spell,secondSpell],
      split,camera,projection,notice,noticeTime,showFPS?fps:0,[keyboardSeat?keyboardId:padId,padId],
      [{spell:spellNotice,time:spellNoticeTime},{spell:secondNotice,time:secondNoticeTime}]);return
  }
  drawHUD(data,hero,map,yaw,spell,laptopSpell,pad,noticeTime>0?notice:null,point,showFPS?fps:0,hitMark,noticeTime,spellNotice,spellNoticeTime,data[2452]?lockPoint:null)
}
let last=performance.now()
function frame(time){
  const elapsed=(time-last)/1000
  last=time
  readPad()
  if(mousePress&&time-mousePress.at>=chordWindowMs)commitMousePress()
  if(screen==='play'){
    const dt=clamp(elapsed,.001,.075)
    if(flight){
      const result=flight.draw(dt,flightInput(),firstPerson,showFPS?fps:0)
      if(result==='won'){chapter=3;start(false,true)}
      if(result==='veil')chapter=4
      if(result==='complete')page('victory')
      if(result==='lost')page('lost')
    }else simulate(dt,time)
    const measured=frameBudget.sample(elapsed,resolution,gpuBudget?.pressure)
    if(measured&&scene){
      fps=measured.fps
      if(measured.scale!==resolution){
        resolution=measured.scale;shadowBudget(scene,resolution);resize()
      }
    }
  }
  const storyDt=Math.min(.08,elapsed)
  if(bookPreview&&!document.hidden)bookPreview.update(storyDt)
  if(screen==='story'||screen==='pursuit')schoolMagic?.clear()
  if(screen==='story'&&timedStory()){
    const beat=data[1870]
    core.advance(storyDt,0,0,0,0,0,-1,0)
    if(data[12])events()
    if(beat!==data[1870])presentStoryBeat()
  }
  if(screen==='story'){
    const dt=storyDt;storyTime+=dt
    arena.update(data[10]+storyTime,dt);aster.speak(asterVoice());aster.update(data,dt)
    castArt.update({stage:0});mirrorBolts.update(data)
    effects.update(dt,data,heroes[hero].color,canvas.height)
    effects.shield.mesh.visible=false
    actors[0].root.visible=true
    actors[0].update(data[10]+storyTime,dt,0,0,0)
    hands.root.visible=false
    storyCamera(camera,aster,actors,data[1870],storyTime,arena.blocks,data)
    if(film)film.draw(scene,3);else renderer.render(scene,camera)
    if(!timedStory()&&storyTime>=7.5)act('story-next')
  }
  if(screen==='pursuit'){
    const done=crossing.draw(storyDt)
    if(film)film.draw(scene,3);else renderer.render(scene,camera)
    if(done)start(false,true)
  }
  soundscape(screen,map,data,yaw,session,flight?.race)
  requestAnimationFrame(frame)
}
sizeHUD()
if(location.hash==='#sky'){map=3;chapter=2}
if(location.hash==='#adventure')map=3
if(location.hash==='#coop')localPlayers=2
page(['#choose','#adventure','#coop','#sky'].includes(location.hash)?'choose':'home')
requestAnimationFrame(frame)
