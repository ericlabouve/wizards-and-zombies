export const presets={laptop:'Laptop',mouse:'Laptop with mouse',xbox:'XBox'}
export const actions={
  forward:'Forward',left:'Strafe left',back:'Back',right:'Strafe right',lookUp:'Look up',lookLeft:'Look left',lookDown:'Look down',lookRight:'Look right',
  godPrev:'Previous God spell',godNext:'Next God spell',summon:'God Mode (hold)',primary:'Primary cast',focus:'Focus aim',ward:'Defensive spell',special:'Equipped spell',jump:'Jump',sprint:'Sprint',use:'Interact',prev:'Previous spell',next:'Next spell',book:'Spellbook',pause:'Pause'
}
export function actionName(action,id){
  if(id==='xbox'&&action==='summon')return 'God Mode · tap / hold'
  if(id==='xbox'&&action==='focus')return 'Focus / Lock on'
  if(id==='laptop'&&action==='primary')return 'Cast selected spell'
  if(id==='laptop'&&action==='special')return 'Quick special'
  if(id==='mouse'&&action==='primary')return 'Basic spell'
  return actions[action]
}
const keyboard={forward:'KeyW',left:'KeyA',back:'KeyS',right:'KeyD',lookUp:'ArrowUp',lookLeft:'ArrowLeft',lookDown:'ArrowDown',lookRight:'ArrowRight',
  primary:'Mouse0',focus:'Mouse2',ward:'KeyQ',special:'KeyE',jump:'Space',sprint:'ShiftLeft',use:'KeyF',prev:'KeyT',next:'KeyR',book:'Tab',pause:'KeyP'}
const controller={primary:'Pad7',focus:'Pad6',ward:'Pad4',special:'Pad5',jump:'Pad0',sprint:'Pad10',use:'Pad2',prev:'Pad14',next:'Pad15',summon:'Pad3',godPrev:'Pad12',godNext:'Pad13',pause:'Pad9'}
const mouse={
  forward:'KeyW',left:'KeyA',back:'KeyS',right:'KeyD',
  primary:'Mouse0',focus:'WheelFocus',ward:'Mouse2',special:'MouseBoth',
  jump:'Space',sprint:'ShiftLeft',use:'KeyF',prev:'KeyQ',next:'KeyE',book:'Tab',pause:'KeyP'
}
keyboard.summon=mouse.summon='KeyG'
function withSummon(id,layout){
  if(!layout)return layout
  if(id==='xbox'){
    // Retire the old book shortcut. Preserve intentional rebindings, including
    // a D-pad direction already used for another action.
    const {book,...pad}=layout
    if(book==='Pad3'&&pad.summon==='Pad11')delete pad.summon
    for(const action of ['summon','godPrev','godNext']){
      if(pad[action])continue
      pad[action]=[controller[action],'Pad11','Pad8','Pad1',...Object.values(controller)]
        .find(key=>!Object.values(pad).includes(key))
    }
    return pad
  }
  if(layout.summon)return layout
  const codes=Array.from('GHJKLUIOYXASDFBRPQETW',letter=>'Key'+letter)
  const free=codes.find(k=>!Object.values(layout).includes(k))
  return {...layout,summon:free}
}
const defaults={laptop:{...keyboard,next:'Tab',book:'KeyB'},mouse,xbox:controller}
export const isPad=id=>id==='xbox'
export const normalCode=code=>code==='ShiftRight'?'ShiftLeft':code
const padLabels=['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS click','RS click','D-pad ↑','D-pad ↓','D-pad ←','D-pad →']
export function keyLabel(code,id){
  if(code?.startsWith('Pad')){
    const index=Number(code.slice(3))
    return index===8?'View / Back':index===9?'Menu / Start':padLabels[index]
  }
  if(code==='MouseBoth')return 'LMB + RMB'
  if(code==='WheelFocus')return 'Wheel ↑ / ↓'
  if(id==='laptop'&&code==='Mouse0')return 'Click'
  if(id==='laptop'&&code==='Mouse2')return 'Secondary click'
  return ({Mouse0:'LMB',Mouse1:'MMB',Mouse2:'RMB',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',ShiftLeft:'Shift',BracketLeft:'[',BracketRight:']',Minus:'−',Equal:'=',Backslash:'\\',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Backquote:'`'})[code]||code?.replace(/^Key|^Digit/,'')||''
}
function validCode(id,code){
  if(typeof code!=='string')return false
  if(isPad(id))return /^Pad(?:[0-9]|1[0-5])$/.test(code)
  if(id==='mouse'&&(code==='MouseBoth'||code==='WheelFocus'))return true
  if(/^Mouse[012]$/.test(code))return true
  return /^(Key[A-Z]|Arrow(Up|Down|Left|Right)|Space|Tab|ShiftLeft|Bracket(Left|Right)|Semicolon|Quote|Comma|Period|Slash|Minus|Equal|Backslash|Backquote|Enter|Backspace)$/.test(code)&&!['KeyM','KeyN','KeyV'].includes(code)
}
// Older saves include every default binding, even if the user only changed
// the trackpad. Keep explicit overrides first, then fill any displaced keys.
function upgradeMouse(layout){
  const updated={},used=new Set()
  const names=Object.keys(mouse)
  for(const name of names){
    if(layout[name]!==keyboard[name]){
      updated[name]=layout[name]
      used.add(layout[name])
    }
  }
  for(const name of names){
    if(!updated[name]&&!used.has(mouse[name])){
      updated[name]=mouse[name]
      used.add(mouse[name])
    }
  }
  const free=Object.values(mouse).filter(code=>!used.has(code))
  for(const name of names)if(!updated[name])updated[name]=free.shift()
  return updated
}
let layouts=Object.fromEntries(Object.entries(defaults).map(([id,bindings])=>[id,{...bindings}]))
export let preset='laptop',keyboardId='laptop',padId='xbox'
let saved,secondXbox,localProfile,profileKey='nightwardControls'
try{saved=JSON.parse(localStorage.nightwardControls||'null')}catch{}
if(saved){
  const legacy=id=>id==='xone'||id==='x360'
  const selected=legacy(saved.preset)?'xbox':saved.preset
  if(Object.hasOwn(presets,selected))preset=selected
  if(['laptop','mouse'].includes(saved.keyboardId))keyboardId=saved.keyboardId
  for(const [id,base] of Object.entries(defaults)){
    const candidates=id==='xbox'?['xbox',saved.preset,saved.padId,'xone','x360'].filter(k=>k==='xbox'||legacy(k)):[id]
    const names=Object.keys(base)
    for(const key of candidates){
      const stored=withSummon(id,saved.layouts?.[key])
      const proposed=stored&&{...stored,jump:stored.jump??stored.dash}
      if(proposed&&names.every(a=>validCode(id,proposed[a]))&&new Set(names.map(a=>proposed[a])).size===names.length){
        layouts[id]=Object.fromEntries(names.map(a=>[a,proposed[a]]));break
      }
    }
  }
  if(saved.layouts?.mouse&&(!saved.mouseGestures||saved.mouseGestures===true)){
    // The first gesture preset stored even untouched defaults. Only swap
    // that exact pair once so later remaps survive future reloads.
    const layout=layouts.mouse
    if(!saved.mouseGestures)layouts.mouse=upgradeMouse(layout)
    else if(layout.primary==='Mouse2'&&layout.ward==='Mouse0'){
      layout.primary=mouse.primary
      layout.ward=mouse.ward
    }
    save()
  }
  if(!saved.trackpadDefaults&&saved.layouts?.laptop){
    const old=layouts.laptop
    for(const [action,key,click] of [['primary','KeyZ','Mouse0'],['focus','KeyC','Mouse2']]){
      if(old[action]===key&&!Object.values(old).includes(click))old[action]=click
    }
    save()
  }
  if(!saved.laptopCycle&&saved.layouts?.laptop){
    const layout=layouts.laptop
    if(layout.book==='Tab'){
      if(!Object.values(layout).includes('KeyB'))layout.book='KeyB'
      else if(layout.next==='KeyR'){layout.book='KeyR';layout.next='Tab'}
    }
    if(layout.next==='KeyR'&&!Object.values(layout).includes('Tab'))layout.next='Tab'
    save()
  }
  if(legacy(saved.padId)||legacy(saved.preset)||saved.layouts?.x360||saved.layouts?.xone)save()
}
// Each local controller starts with the pre-existing Xbox settings. Subsequent
// changes and resets belong only to the selected player.
function validLayout(id,layout){
  if(!layout)return false
  const keys=Object.keys(defaults[id])
  return keys.every(a=>validCode(id,layout[a]))&&new Set(keys.map(a=>layout[a])).size===keys.length
}
const previousPad=withSummon('xbox',saved?.secondXbox)
secondXbox={...(validLayout('xbox',previousPad)?previousPad:layouts.xbox)}
function save(){
  try{localStorage[profileKey]=JSON.stringify({preset,keyboardId,padId,layouts,secondXbox:localProfile?undefined:secondXbox,trackpadDefaults:true,laptopCycle:true,mouseGestures:2})}catch{}
}
// Party names are unique within a room. Keep preferences on the player's
// device and never key them by the wizard, controller index or network seat.
export function useControlProfile(name=''){
  const key=name?'nightwardControls.online.'+name.normalize('NFKC').toLowerCase():'nightwardControls'
  if(profileKey===key)return
  profileKey=key
  if(!name){
    ;({preset,keyboardId,layouts}=localProfile)
    localProfile=null
    return
  }
  localProfile??={preset,keyboardId,layouts}
  let profile
  try{profile=JSON.parse(localStorage[key])}catch{}
  preset=Object.hasOwn(presets,profile?.preset)?profile.preset:localProfile.preset
  keyboardId=['laptop','mouse'].includes(profile?.keyboardId)?profile.keyboardId:localProfile.keyboardId
  layouts={}
  for(const id of Object.keys(defaults)){
    const stored=withSummon(id,profile?.layouts?.[id])
    layouts[id]={...(validLayout(id,stored)?stored:localProfile.layouts[id])}
  }
}
// Each device has two local identities and one identity per named party profile.
export const playerProfile=seat=>seat===1?'local.2':localProfile?profileKey.slice('nightwardControls.'.length):'local.1'
export const bindings=(id,seat=0)=>seat===1&&isPad(id)?secondXbox:layouts[id]
export function usePreset(id){
  if(!Object.hasOwn(presets,id))return
  preset=id
  if(isPad(id))padId=id
  else keyboardId=id
  save()
}
export function assign(action,code,seat=0){
  const layout=bindings(preset,seat)
  code=normalCode(code)
  if(!Object.hasOwn(layout,action)||!validCode(preset,code))return false
  const other=Object.keys(layout).find(a=>layout[a]===code)
  if(other)layout[other]=layout[action]
  layout[action]=code;save();return true
}
export function resetPreset(seat=0){
  if(seat===1&&isPad(preset))secondXbox={...controller}
  else layouts[preset]={...defaults[preset]}
  save()
}
export function actionFor(code,id,seat=0){
  const layout=bindings(id,seat)
  code=normalCode(code)
  return Object.keys(layout).find(a=>layout[a]===code)||
    (code==='KeyZ'&&layout.primary==='Mouse0'?(id==='laptop'?'basic':'primary'):
     id==='laptop'&&code==='KeyC'&&layout.focus==='Mouse2'?'focus':null)
}
