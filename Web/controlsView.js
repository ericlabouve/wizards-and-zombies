import {actions,actionName,isPad,keyLabel,presets} from './controls.js'

const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const groups={
  motion:['forward','left','back','right','jump','sprint'],
  aim:['lookUp','lookLeft','lookDown','lookRight','focus'],
  magic:['primary','ward','special','prev','next','summon','godPrev','godNext'],
  utility:['use','book','pause']
}
const groupNames={motion:'Movement',aim:'Aim',magic:'Spells',utility:'Utility'}
const category=action=>Object.keys(groups).find(group=>groups[group].includes(action))||'unused'
const fixedKeys={Escape:'Esc',Digit0:'0',KeyM:'M',KeyN:'N',KeyV:'V'}
const button=(code,label,attrs='')=>'<button type="button" data-action="'+escape(code)+'" '+attrs+'>'+label+'</button>'
const rect=(x,y,w,h,r,cls)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" class="'+cls+'"/>'
const txt=(x,y,label,cls='')=>'<text x="'+x+'" y="'+y+'" class="'+cls+'" text-anchor="middle" dominant-baseline="middle">'+escape(label)+'</text>'
const circle=(x,y,r,cls)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" class="'+cls+'"/>'
function mark(code,byCode,selected,shape,id){
  const a=byCode[code],fixed=code in fixedKeys||code.startsWith('Digit')
  return '<g data-physical="'+escape(code)+'" class="ctl-key '+(a?category(a):fixed?'fixed':'unused')+(a&&a===selected?' chosen':'')+'"'+
    (a?' data-mark="'+a+'"':'')+'><title>'+escape([keyLabel(code,id),id==='laptop'&&code==='KeyZ'&&byCode.Mouse0==='primary'&&a==='primary'?'Quick basic spell':actionName(a,id)].filter(Boolean).join(' · '))+'</title>'+shape+'</g>'
}
const letters=s=>Array.from(s,k=>'Key'+k)
function keyboard(byCode,selected,mouse){
  const rows=[
    [['Backquote',1],...Array.from('1234567890',n=>['Digit'+n,1]),['Minus',1],['Equal',1],['Backspace',1.7]],
    [['Tab',1.45],...letters('QWERTYUIOP').map(k=>[k,1]),['BracketLeft',1],['BracketRight',1],['Backslash',1.25]],
    [['CapsLock',1.8],...letters('ASDFGHJKL').map(k=>[k,1]),['Semicolon',1],['Quote',1],['Enter',1.9]],
    [['ShiftLeft',2.2],...letters('ZXCVBNM').map(k=>[k,1]),['Comma',1],['Period',1],['Slash',1],['ShiftRight',2.5]],
    [['ControlLeft',1.35],['AltLeft',1.35],['MetaLeft',1.5],['Space',5.7],['MetaRight',1.45]]
  ]
  const labels={Escape:'esc',Backspace:'delete',Tab:'tab',CapsLock:'caps',Enter:'return',ShiftLeft:'shift',ShiftRight:'shift',ControlLeft:'ctrl',AltLeft:'alt',MetaLeft:'cmd',MetaRight:'cmd',Space:'space'}
  const key=(code,x,y,width,height=27)=>{
    const label=labels[code]||keyLabel(code)
    return mark(code==='ShiftRight'?'ShiftLeft':code,byCode,selected,rect(x,y,width,height,3.5,'face')+
      txt(x+width/2,y+height*.48,label,height<20?'small':label.length>2?'small':'')+
      '<path class="keyline" d="M'+(x+4)+' '+(y+height-3.6)+'h'+(width-8)+'"/>',mouse?'mouse':'laptop')
  }
  let keys=key('Escape',10,8,37,17)
  for(let i=0;i<12;i++)keys+=mark('F'+(i+1),byCode,selected,rect(54+i*41.6,8,38,17,3,'face')+txt(73+i*41.6,16,'F'+(i+1),'small'))
  rows.forEach((row,i)=>{
    let x=10
    for(const [code,width] of row){keys+=key(code,x,32+i*32,width*36.5-3);x+=width*36.5}
  })
  const ox=420
  keys+=key('ArrowUp',ox+36.5,160,33.5,14)+key('ArrowLeft',ox,175,33.5,14)+key('ArrowDown',ox+36.5,175,33.5,14)+key('ArrowRight',ox+73,175,33.5,14)
  let touchpad=''
  if(!mouse){
    const gesture=(code,x,label)=>mark(code,byCode,selected,
      rect(x,208,92,36,5,'face')+txt(x+46,226,label,'small'),'laptop')
    touchpad=rect(179,201,199,50,8,'keyboard-bed')+gesture('Mouse0',185,'Click')+gesture('Mouse2',280,'Secondary click')
  }
  return '<svg class="ctl-keyboard" role="img" aria-label="Physical keyboard, colored by assigned action" viewBox="0 0 561 '+(mouse?198:255)+'">'+
    rect(2,2,553,193,13,'keyboard-bed')+keys+touchpad+'</svg>'+ (mouse?mouseDiagram(byCode,selected):'')
}
function mouseDiagram(byCode,selected){
  const path=(d,cls)=>'<path d="'+d+'" class="'+cls+'"/>'
  return '<svg class="ctl-mouse" role="img" aria-label="Mouse buttons, wheel, and movement for looking" viewBox="0 0 92 170">'+
    path('M46 2Q44 13 47 22T46 38','cable')+
    path('M46 32C25 32 16 47 15 68L12 100C11 126 25 145 46 146C68 145 81 126 80 100L77 66C75 44 65 32 46 32Z','mouse-body')+
    mark('Mouse0',byCode,selected,path('M43 35C26 36 19 51 18 71L17 80Q30 84 43 77Z','face')+txt(31,64,'L'))+
    mark('Mouse2',byCode,selected,path('M49 35C66 36 73 50 74 70L75 80Q61 84 49 77Z','face')+txt(62,64,'R'))+
    mark('WheelFocus',byCode,selected,rect(39,44,14,34,7,'face')+txt(46,54,'↑')+txt(46,67,'↓'),'mouse')+
    mark('MouseBoth',byCode,selected,rect(22,87,48,20,5,'face')+txt(46,97,'L + R'),'mouse')+
    mark('Mouse1',byCode,selected,rect(27,111,38,17,4,'face')+txt(46,120,'MMB','small'),'mouse')+
    '<path class="grip" d="M20 109q3 21 17 27m35-27q-3 21-17 27"/></svg>'
}
function controller(id,byCode,selected){
  const body='M143 53L188 51L212 58L295 58L322 51L364 53C386 54 401 69 412 104L441 198C449 232 427 244 401 228L351 186Q336 177 308 179L198 179Q177 177 158 191L113 227C87 243 64 230 72 198L99 107C109 73 122 56 143 53Z'
  const part=(code,shape)=>mark(code,byCode,selected,shape,id)
  let s='<svg class="ctl-pad" viewBox="0 -3 514 249" role="img" aria-label="'+presets[id]+' gamepad, shoulder controls, analog sticks, D-pad and face buttons"><defs><linearGradient id="ctl-shell" x2=".35" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#45545f"/><stop offset=".4" stop-color="#24313d"/><stop offset="1" stop-color="#18252c"/></linearGradient></defs>'
  const shoulderCaption=(x,k)=>{
    const a=byCode[k]
    return a?'<g class="ctl-callout '+category(a)+'" data-mark="'+a+'">'+txt(x,9,actions[a],'call-label')+
      '<path d="M'+x+' 15v7"/></g>':''
  }
  s+=shoulderCaption(157,'Pad6')+shoulderCaption(353,'Pad7')
  s+=part('Pad6',rect(135,27,45,34,9,'face')+txt(157,38,'LT'))+part('Pad7',rect(330,27,45,34,9,'face')+txt(353,38,'RT'))
  s+='<path class="pad-shell" fill="url(#ctl-shell)" d="'+body+'"/>'
  s+=part('Pad4',rect(126,51,61,15,6,'face')+txt(156,59,'LB','small'))+part('Pad5',rect(321,51,61,15,6,'face')+txt(351,59,'RB','small'))
  s+='<path d="M202 60l14 18h79l14-18" class="shell-seam"/>'
  s+=circle(255,74,12,'pad-logo')+'<path class="pad-seal" d="M248 69l7 12 7-12-7 4z"/>'
  function stick(x,y,code,name){
    return '<g>'+circle(x,y,25,'stick-well')+part(code,circle(x,y,18.5,'face')+circle(x,y,14,'thumb-rim')+txt(x,y+1,name,'small'))+'</g>'
  }
  s+=stick(148,104,'Pad10','LS')+stick(305,151,'Pad11','RS')+txt(148,138,'Move','stick-caption')+txt(305,184,'Look','stick-caption')
  const sx=235,ex=275,cy=103
  s+=part('Pad8',rect(sx-13,cy-6,26,12,5,'face')+'<path class="pad-symbol" d="M'+(sx-4)+' '+(cy-3)+'h6v4h-6zm3 3h5v3h-5z"/>')+
     part('Pad9',rect(ex-13,cy-6,26,12,5,'face')+'<path class="pad-symbol" d="M'+(ex-4)+' '+(cy-2.5)+'h8m-8 2.5h8m-8 2.5h8"/>')
  const dx=200,dy=152
  s+=circle(dx,dy,25,'stick-well')
  const padKey=(code,x,y,symbol)=>part('Pad'+code,rect(x-7,y-7,14,14,2,'face')+txt(x,y+.5,symbol,'small'))
  s+=padKey(12,dx,dy-13,'↑')+padKey(13,dx,dy+13,'↓')+padKey(14,dx-13,dy,'←')+padKey(15,dx+13,dy,'→')
  const xy=[[365,123],[384,104],[346,104],[365,85]],symbols=['A','B','X','Y']
  xy.forEach(([x,y],i)=>{s+=part('Pad'+i,circle(x,y,9,'face')+txt(x,y+1,symbols[i],'pad-'+symbols[i]))})
  return s+'</svg>'
}
function bindingList(bindings,selected,id){
  return '<div class="ctl-list">'+Object.entries(groups).map(([group,ids])=>{
    const present=ids.filter(a=>bindings[a])
    if(!present.length)return ''
    return '<div class="ctl-section '+group+'"><h3>'+groupNames[group]+'</h3>'+present.map(a=>{
      const k=keyLabel(bindings[a],id)
      return button('bind-'+a,'<span>'+escape(actionName(a,id))+'</span><kbd>'+escape(k)+'</kbd>',
        'class="ctl-bind'+(a===selected?' editing':'')+'" aria-label="Change '+escape(actionName(a,id))+' binding, currently '+escape(k)+'" aria-pressed="'+(a===selected)+'"')
    }).join('')+'</div>'
  }).join('')+'</div>'
}
const linked=Object.keys(actions).map(a=>{
    const row='.ctl-bind[data-action="bind-'+a+'"]',source='.ctl-key[data-mark="'+a+'"]'
    return '.ctl-panel:has('+row+':is(.focus,:hover,:focus-visible)) '+source+' .face{stroke:#fff0b9;stroke-width:2.4;fill:#5c4f34}'+
      '.ctl-panel:has('+source+':hover) '+row+'{border-color:#fff0b9;background:#b799582c}'
  }).join('')

export function controlsView({id,bindings,selected,status,seat=0,player=''}){
  const pad=isPad(id),mouse=id==='mouse',map=Object.fromEntries(Object.entries(bindings).map(([a,k])=>[k,a]))
  const alternateCast=!pad&&bindings.primary==='Mouse0'&&!map.KeyZ
  if(alternateCast)map.KeyZ='primary'
  const alternateFocus=id==='laptop'&&bindings.focus==='Mouse2'&&!map.KeyC
  if(alternateFocus)map.KeyC='focus'
  const pointer=mouse?[['Mouse','Look']]:[['Trackpad','Slide one finger to aim']]
  if(mouse&&bindings.focus==='WheelFocus')pointer.push(['Wheel ↑','Focus'],['Wheel ↓','Unfocus'])
  const fixed=pad?[['Left stick','Move'],['Right stick','Look']]:[['1–0','Cast spell slot'],['Esc','Pause'],['V','Frame rate'],['M','Mute'],['N','Music'],...pointer,...(alternateCast?[['Z',mouse?'Alternate cast':'Quick basic spell']]:[]),...(alternateFocus?[['C','Alternate focus']]:[])]
  const owner=player||'Player '+(seat+1)
  const selector=pad&&!player?'<div class="ctl-seats" role="group" aria-label="Xbox player">'+
    [0,1].map(i=>button('control-seat-'+i,'Player '+(i+1),'aria-pressed="'+(seat===i)+'"')).join('')+'</div>':''
  const prompt=selected?'Assign '+actionName(selected,id)+' · '+(pad?'Press a button on '+owner+'’s controller or choose one on the diagram.':mouse?'Press a key, scroll, or choose a diagram input. Select L + R for both buttons.':'Press a key, click the trackpad in this area, or choose a diagram input.'):'Choose an action or a highlighted input to change its binding.'
  return '<style>'+linked+'</style><section class="ctl-panel" aria-labelledby="ctl-title"><header class="ctl-head"><h2 id="ctl-title">Controls'+(player||pad?' · '+escape(owner):'')+'</h2>'+button('back','‹ Back','class="ctl-back"')+'</header>'+
    '<nav class="ctl-presets" aria-label="Control preset">'+Object.entries(presets).map(([k,label] )=>button('preset-'+k,escape(label),'aria-pressed="'+(k===id)+'"')).join('')+selector+'</nav>'+
    '<div class="ctl-layout"><div class="ctl-device"><div class="ctl-diagram'+(mouse?' with-mouse':'')+'">'+(pad?controller(id,map,selected):keyboard(map,selected,mouse))+'</div>'+
    '<div class="ctl-colors">'+Object.entries(groupNames).map(([g,n])=>'<span class="'+g+'">'+n+'</span>').join('')+'</div>'+
    '<div class="ctl-fixed">'+fixed.map(([k,v])=>'<span><kbd>'+k+'</kbd>'+v+'</span>').join('')+'</div></div>'+
    '<div class="ctl-remap">'+bindingList(bindings,selected,id)+'</div></div>'+
    '<div class="ctl-message'+(selected?' waiting':'')+'" role="status" aria-live="polite" aria-atomic="true"><div><strong>'+escape(prompt)+'</strong>'+(status?' <span>'+escape(status)+'</span>':'')+'</div>'+
    (selected?button('cancel-bind','Cancel'):'')+'</div>'+
    '<div class="ctl-tools"><span>'+(player?'Saved for '+escape(player)+' in this browser.':pad?'Saved for '+owner+' on this device.':'Saved on this device.')+'</span>'+button('reset-controls','Restore defaults')+'</div></section>'
}
