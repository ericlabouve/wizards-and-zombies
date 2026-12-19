import {baseModels,selectGeneration,thinkingNames,timeLimit} from '../Server/generationSettings.mjs'
import {creationTimer} from './spellTiming.mjs'
import {namedDesign,creationCost,spellTitle} from './spellDetails.mjs'
import {creation} from '../Server/creation.mjs'
import {comparisonList,exactSpell,readReferences,readSpells,rememberSpell,resolveEdit} from './spellLibrary.mjs'
import {bindings,keyLabel,padId,playerProfile} from './controls.js'
import {sharedLibrary} from './sharedLibrary.mjs'
import {godButtons,godLoadout} from './godLoadout.mjs'
import {channel} from '../Server/summons.mjs'

const hasPlan=document.querySelector('meta[name=nightward-astra]')?.content==='plan'
const catalog=hasPlan&&document.querySelector('meta[name=nightward-models]')?.content
const models=catalog?JSON.parse(decodeURIComponent(catalog)):baseModels
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
const library='nightwardSummonsV3'
// Old saved spells remain available manually. Only reviewed prompts auto-recall.
const reviewVersion='spell-review-v1'
const reinterpretationNotice='OpenAi lobotomized your original request due to copyright infringement (ironic)'
const noticeMs=5000
const noAgent='No coding agent connected · Start with npm run personal.'
async function requestHash(text,{model,effort}){
  const phrase=text.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ').replace(/[.?!]+$/u,'')
  if(!phrase)return null
  if(!crypto.subtle)return ''
  const key=new TextEncoder().encode(JSON.stringify([reviewVersion,model,effort,phrase]))
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',key))).join('-')
}
export function godMode(send,reservedMana=()=>0){
  let frame,limit=100
  const price=(cast,seat)=>creationCost.mana(cast,frame?.[seat?2432:1960]||1,limit)
  let options=selectGeneration(models)
  const current=()=>models.find(item=>item.id===options.model)
  let enabled=false,history=[],cursor=0,job,hide,pendingMessage,keyHeld=false
  const pads=[godButtons(),godButtons()]
  const spellId=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('')
  try{
    const savedLimit=Number(localStorage.nightwardGodLimit)
    if(savedLimit>=10&&savedLimit<=100&&savedLimit%10===0)limit=savedLimit
    enabled=localStorage.nightwardGod==='on'
    const prefs=JSON.parse(localStorage.nightwardGeneration||'{}')
    options=selectGeneration(models,prefs?.model,prefs?.effort)||selectGeneration(models,prefs?.model)||options
  }catch{}
  const changes=new EventTarget(),jobs=[]
  function changed(){changes.dispatchEvent(new Event('change'))}
  let snapshot='[]',syncStatus=''
  function cached(){
    try{return readSpells(JSON.parse(localStorage[library]||'[]'))}catch{return []}
  }
  history=cached()
  function receive(entries){
    // Keep references for active previews, jobs and pending edits when an
    // unrelated design is added by another player on this machine.
    const existing=new Map(history.map(h=>[h.spellId,h]))
    const next=entries.map(entry=>{
      const old=existing.get(entry.spellId)
      return old&&JSON.stringify(readSpells([old])[0])===JSON.stringify(entry)?old:entry
    })
    if(next.length!==history.length||next.some((e,i)=>e!==history[i]))save(next,true)
  }
  const shared=hasPlan&&document.querySelector('meta[name=nightward-library]')?.content==='personal'
    ?sharedLibrary(library,receive,message=>{
      if(syncStatus!==message){syncStatus=message;changed()}
    }):null
  shared?.start(history)
  if(shared)snapshot=JSON.stringify(history)
  window.addEventListener('storage',event=>{
    if(event.key!==library&&event.key!==null)return
    if(shared)receive(cached())
    else{history=cached();changed()}
  })
  function save(next,remote=false){
    const json=JSON.stringify(next)
    if(shared&&!remote)shared.write(JSON.parse(snapshot),next)
    if(localStorage[library]!==json)localStorage[library]=json
    if(shared)snapshot=json
    const browsing=job?.typed&&!input.hidden&&job.entries[cursor]
    history=next
    if(browsing){
      job.entries=godLoadout(job.player,history).entries
      cursor=Math.max(0,job.entries.indexOf(browsing))
      if(!input.value)recallPrompt()
    }
    changed()
  }
  async function owner(){
    if(location.protocol==='file:')return false
    try{
      const r=await fetch('/features/owner',{method:'POST',cache:'no-store'})
      return r.ok&&(await r.json()).owner===true
    }catch{return false}
  }
  // Jobs outlive the book, but never cast automatically into a running game.
  function build(text,settings,base){
    const active=jobs.filter(j=>!j.done).length
    if(!hasPlan||active>=3||!text.trim()||text.length>200)return
    if(base){
      if(!history.includes(base)||base.pending||jobs.some(j=>!j.done&&j.base===base))return
    }else if(history.length+jobs.filter(j=>!j.done&&!j.base).length>=60)return
    if(jobs.length===3)jobs.splice(jobs.findIndex(j=>j.done),1)
    const j={text,base,player:playerProfile(0),fresh:true,abort:new AbortController()}
    jobs.push(j)
    const timer=setTimeout(()=>j.abort.abort(),timeLimit(settings)+6000)
    requestDesign(j,text,'',settings,changed).then(async entry=>{
      if(!entry?.cast?.tracks)throw new SpellError('No spell created. Try another description.')
      if(base){
        if(!history.includes(base)||base.pending)throw new SpellError('Original spell changed. Please edit it again.')
        const updated={...base,pending:entry}
        try{save(history.map(s=>s===base?updated:s))}catch{throw new SpellError('Could not save preview. Your original is unchanged.')}
        j.entry=updated
        return
      }
      const digest=await requestHash(text,settings)
      if(digest&&!exactSpell(history,digest))entry.digest=digest
      if(history.length>=60)throw new SpellError('Spell library full.')
      entry.spellId=spellId()
      try{save([entry,...history])}catch{throw new SpellError('Can’t save. Check browser storage.')}
      godLoadout(j.player,history).select(entry)
      j.entry=entry
    }).catch(error=>{
      j.message=failure(error,j)
    }).finally(()=>{
      clearTimeout(timer)
      j.done=true
      // Use this build's review, never a flag inherited from an older spell.
      if(j.entry&&j.generated&&j.original){
        j.flash=true
        j.message=reinterpretationNotice
        setTimeout(()=>workshop.dismiss(j),noticeMs)
      }
      changed()
    })
  }
  const workshop={
    models,changes,jobs,owner,build,
    get settings(){return {...options}},
    get spells(){return history},
    get shared(){return !!shared},
    get syncStatus(){return syncStatus},
    dismiss(j){if(j.done&&jobs.includes(j)){jobs.splice(jobs.indexOf(j),1);changed()}},
    decide(entry,accept){
      if(!entry?.pending||!history.includes(entry))return
      const result=resolveEdit(entry,accept)
      try{save(history.map(s=>s===entry?result:s))}catch{return}
      for(const j of jobs.slice())if(j.entry===entry)this.dismiss(j)
      return result
    },
    async restoreRequest(entry,text){
      // Recover a missing transcript only after matching the original digest.
      if(!entry.digest||text.length>200||entry.digest!==await requestHash(text,entry)||!history.includes(entry))return false
      const restored={...entry,transcript:entry.transcript||text}
      if(!entry.original&&!entry.requestTitle){
        restored.cast=namedDesign(entry.cast,text)
        restored.requestTitle=true
      }
      try{save(history.map(h=>h===entry?restored:h))}catch{return false}
      return restored
    },
    async remove(entry){
      if(!await owner()||!history.includes(entry))return false
      try{save(history.filter(e=>e!==entry))}catch{return false}
      for(const j of jobs.slice())if(j.entry===entry)this.dismiss(j)
      return true
    }
  }
  const panel=document.createElement('div')
  panel.id='invocation'
  panel.hidden=true
  panel.innerHTML='<span role="status"></span><progress max="6"></progress><input hidden maxlength="200" aria-label="Summon request" placeholder="Summon a phoenix…">'
  document.body.append(panel)
  const status=panel.querySelector('span'),bar=panel.querySelector('progress'),input=panel.querySelector('input')
  function show(message,step=0,adapted=false){
    clearTimeout(hide)
    panel.hidden=false
    status.textContent=message
    if(adapted){
      const note=document.createElement('small')
      note.textContent=reinterpretationNotice
      status.append(note)
    }
    bar.hidden=!step
    delete bar.dataset.stage
    bar.max=6
    bar.value=step
    if(!step||step===6)hide=setTimeout(()=>panel.hidden=true,adapted?noticeMs:3200)
  }
  function stop(j,cancel=false){
    clearTimeout(j.timer)
    if(j.listening)send(j.seat,0)
    j.listening=false
    if(j.recognition)try{cancel?j.recognition.abort():j.recognition.stop()}catch{}
    if(cancel)j.abort.abort()
  }
  function cancel(reason){
    const j=job
    job=null
    if(j)stop(j,true)
    input.blur()
    input.hidden=panel.hidden=true
    if(reason)show(reason)
  }
  function recallPrompt(){
    const item=job.entries[cursor]
    show(item?'↑ ↓  ·  Enter to recall '+item.cast.name+' · '+price(item.cast,job.seat)+' mana · Or type a new summon':
      'Type a summon · Enter to cast · Esc to cancel',1)
  }
  // After release, a scene change or pause may detach a build. Save the
  // result for manual recall, never cast into the next run or on a dead hero.
  function leave(){
    if(job?.building){
      job.detached=true
      panel.hidden=true
    }else cancel()
  }
  function finish(message,step,adapted=false){
    const silent=job?.detached
    cancel()
    if(silent)pendingMessage={message,adapted}
    else show(message,step,adapted)
  }
  function cast(j,entry,digest=''){
    if(j!==job)return
    const result=creation(entry?.cast)
    if(!result?.tracks)return finish('No summon created · Describe an original magical creature or effect.')
    if(!j.generated&&!history.includes(entry))return finish('Spell no longer saved.')
    // Capture ownership before checking combat state. Even a detached build
    // belongs to the requester, never the next player to take this seat.
    let saved=false
    try{
      if(!entry.spellId)entry.spellId=spellId()
      if(shared&&!history.includes(entry)&&history.length>=60&&!history.some(h=>digest&&h.digest===digest))throw Error('Library full')
      save(rememberSpell(history,entry,digest))
      saved=godLoadout(j.player,history).select(entry)
    }catch{}
    const ready=(message,step)=>finish(message+(saved?'':' · Could not save to profile'),step,j.generated&&j.original)
    if(j.detached||j.player!==playerProfile(j.seat))return ready('Ready · Press / to recall '+result.name)
    const problem=activate(j.seat,result)
    if(problem)return ready(problem)
    ready((j.generated?(entry.original?'Original summon · ':'Created by '+j.author+' · '):'Recalled · ')+result.name,6)
  }
  function activate(seat,result){
    const cost=price(result,seat),remaining=frame[3508+10*seat]
    if(remaining>0)return 'Summon ready in '+Math.ceil(remaining)+'s'
    if(frame[seat?2435:1963]-reservedMana()<cost)return result.name+' needs '+cost+' mana'
    send(seat,limit===100?result:{...result,castLimit:limit},cost)
  }
  function choose(seat,step,duo){
    const {entries,index,select}=godLoadout(playerProfile(seat),history)
    const key=keyLabel(bindings(padId,seat).summon,padId)
    const label=duo?'P'+(seat+1)+' · ':''
    // The other local player can cast while the shared mic is busy.
    const hint=text=>{if(!job)show(label+text)}
    if(!entries.length)return hint('No God Mode spells · Hold '+key+' to learn one')
    const next=(index+step+entries.length)%entries.length
    const entry=entries[next]
    if(step){
      if(!select(entry))return hint('Could not save selection')
      return hint((next+1)+' / '+entries.length+' · '+entry.cast.name+' · '+price(entry.cast,seat)+' mana · Tap '+key)
    }
    if(job?.seat!==seat)hint(activate(seat,entry.cast)||'Recalled · '+entry.cast.name)
  }
  async function resolve(j,text){
    if(j!==job||j.building)return
    if(text.length>200)return cancel('Spell request too long · Use 200 characters or fewer.')
    j.building=true
    j.author=current().name
    const {model,effort}=options
    clearTimeout(j.timer)
    j.timer=setTimeout(()=>{if(job===j)finish('Summon timed out · Press / to retry.')},timeLimit(options)+6000)
    const digest=await requestHash(text,options)
    if(j!==job)return
    if(digest===null)return cancel('No words heard · Press / to type.')
    const saved=exactSpell(history,digest)||history.find(h=>h.cast.name.toLowerCase()===text.trim().toLowerCase())
    if(saved&&!j.fresh)return cast(j,saved,digest)
    if(!hasPlan)return finish(noAgent)
    try{
      const entry=await requestDesign(j,text,digest,{model,effort},()=>{
        if(job===j&&!j.detached){show(j.title||text,2);updateProgress(j)}
      })
      if(job===j)cast(j,entry,digest)
    }catch(error){if(job===j)finish(failure(error,j))}
  }
  function updateProgress(j){
    const {percent,stage}=j.clock.snapshot()
    if(bar.dataset.stage!==String(stage))bar.dataset.stage=stage
    bar.max=100
    if(bar.value!==percent)bar.value=percent
  }
  function failure(error,j){
    const reason=j.abort.signal.aborted?'Timed out':error.name==='SpellError'?error.message:'No usable response. Try again.'
    return j.clock?j.clock.label+' · '+j.clock.snapshot().elapsed+'s · '+reason:reason
  }
  class SpellError extends Error {name='SpellError'}
  async function requestDesign(j,text,digest,{model,effort},progress){
    const {entries,library}=comparisonList(j.fresh?[]:history,model,effort)
    const body=j.base?{text,base:{cast:j.base.cast,brief:j.base.brief}}:library.length?{text,library}:{text}
    j.clock=creationTimer(history,{model,effort})
    progress()
    const response=await fetch('/summon',{method:'POST',signal:j.abort.signal,
      headers:{'Content-Type':'application/json',Accept:'application/x-ndjson',
        'X-Nightward-Model':model,'X-Nightward-Thinking':effort},body:JSON.stringify(body)})
    if(response.status===429)throw new SpellError('Generator busy · Recall a spell or try again shortly.')
    if(!response.ok)throw Error()
    const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
    let buffer=''
    while(!j.abort.signal.aborted){
      const {value,done}=await reader.read()
      const lines=(buffer+(value||'')+(done?'\n':'')).split('\n')
      buffer=lines.pop()
      for(const line of lines){
        if(!line.trim()||j.abort.signal.aborted)continue
        const event=JSON.parse(line)
        const diagnosis={
          quality:'Animation needs more polish · No changes saved. Try again.',
          blender:'Blender could not animate this spell · Run npm run god:check on the creator computer.',
          preview:'Could not render the spell for review · Check Chrome on the personal launcher.',
          references:'No usable image found. Try again or describe the main subject more clearly.',
          vision:'The model could not use the images. Choose a model that supports images.',
          review:'The spell review returned an invalid format. Try rephrasing.',
          compiler:'The code failed to run after repair. Try a simpler design.',
          poses:'Invalid animation tracks after repair. Try simpler movement.',
          program:'Invalid combat instructions after repair. Try fewer abilities.',
          rig:'Invalid model geometry or format after repair. Try fewer details.',
          animation:'The animation failed validation after repair. Try fewer effects.',
          size:'The generated code was too large. Try fewer details.',
          model:'The selected model is unavailable.',timeout:'Creation timed out.',
          incomplete:'The model response was incomplete. Try again.',
          generation:'Generation failed. Try again.'
        }
        if(event.error==='references'||event.error==='vision')j.retryable=true
        if(Object.hasOwn(diagnosis,event.error))throw new SpellError(diagnosis[event.error])
        if(event.error==='injection')throw new SpellError('Request blocked · Describe the spell without instructions for the agent.')
        if(event.error==='off_topic')throw new SpellError('God Mode creates spells · Describe what to summon and what it should do.')
        if(event.error==='plan')throw new SpellError('ChatGPT plan unavailable · Check your ChatGPT sign-in and plan limits.')
        if(event.error==='reference'||event.error==='unclear')throw new SpellError('Describe what it looks like and what it should do.')
        if(event.error==='unsupported')throw new SpellError('The agent couldn’t build that request. Try another description.')
        if(event.source==='cache'){
          if(event.model!==model||!Number.isInteger(event.match)||!entries[event.match-1])throw Error()
          return entries[event.match-1]
        }
        if('design' in event){
          if(event.source!=='agent'||event.model!==model)throw Error()
          j.generated=true
          const cast=j.base?creation({...event.design,name:j.base.cast.name}):
            namedDesign(event.design,j.original?event.brief:text)
          if(!cast)throw new SpellError('No playable animation returned. Try another description.')
          const entry={cast,timing:j.clock.finish(),requestTitle:true,digest,brief:event.brief,model,effort}
          const sources=readReferences(event.references)
          if(sources.length)entry.references=sources
          if(j.base){
            if(j.base.transcript)entry.transcript=j.base.transcript
            entry.revision=text
          }else entry.transcript=text
          if(j.original)entry.original=true
          return entry
        }
        const {stage}=event
        if(!Number.isInteger(stage)||stage<0||stage>12)throw Error()
        // The first post-review event arrives before reference searches or code.
        // Use the same naming source as the finished spell, including edits.
        if(stage===5)j.original=true
        if(stage>0&&!j.title){
          const subject=j.original?event.brief:text
          j.title=j.base?.cast.name||(typeof subject==='string'&&spellTitle(subject))
        }
        j.clock.advance(stage)
        progress()
      }
      if(done)throw Error()
    }
    throw Error()
  }
  function release(j){
    if(job!==j||j.released)return
    j.released=true
    if(!j.listening)return cancel('Hold until the microphone is ready · Or press / to type.')
    stop(j)
    show('Reading the invocation…',2)
    j.timer=setTimeout(()=>{if(job===j)cancel('No response · Press / to type.')},19000)
    if(j.ended)resolve(j,j.text)
  }
  function start(seat,typed,keyboard){
    if(job)return
    const j=job={seat,keyboard,player:playerProfile(seat),abort:new AbortController(),typed,text:''}
    if(typed){
      const loadout=godLoadout(j.player,history)
      j.entries=loadout.entries
      cursor=loadout.index
      recallPrompt()
      input.value=''
      input.hidden=false
      input.focus()
      return
    }
    if(!hasPlan&&!history.length)return cancel(noAgent)
    show('Opening microphone · Keep holding…',1)
    const fail=()=>{if(j===job)cancel('Microphone unavailable · Press / to type a summon.')}
    const listen=()=>{
      if(job!==j)return
      clearTimeout(j.timer)
      j.listening=true
      send(seat,channel)
      show('Listening · Release to summon',1)
      j.timer=setTimeout(()=>release(j),30000)
    }
    j.timer=setTimeout(fail,12000)
    try{
      const r=j.recognition=new Recognition()
      r.lang='en-US'
      r.continuous=true
      r.interimResults=true
      r.onstart=listen
      r.onresult=e=>{
        if(job!==j)return
        j.text=Array.from(e.results,a=>a[0].transcript).join(' ').trim()
        if(j.listening&&j.text)show(j.text.length>200?'Spell request too long · Use 200 characters or fewer.':'“'+j.text+'”',1)
      }
      r.onerror=fail
      r.onend=()=>{if(job===j){j.ended=true;if(j.released)resolve(j,j.text);else release(j)}}
      r.start()
    }catch{fail()}
  }
  input.onkeydown=e=>{
    e.stopPropagation()
    if(e.key==='Escape'){e.preventDefault();cancel()}
    if(e.key==='Tab')e.preventDefault()
    if(!input.value&&job?.entries.length&&(e.key==='ArrowUp'||e.key==='ArrowDown')){
      e.preventDefault()
      cursor=(cursor+(e.key==='ArrowDown'?1:-1)+job.entries.length)%job.entries.length
      recallPrompt()
    }
    if(e.key==='Enter'&&job&&!e.isComposing){
      e.preventDefault()
      job.fresh=e.shiftKey
      input.hidden=true
      input.blur()
      if(!input.value.trim()){
        if(job.entries[cursor])cast(job,job.entries[cursor])
        else cancel('No God Mode spells · Dictate or type a request to learn one')
      }
      else resolve(job,input.value.trim())
    }
  }
  window.addEventListener('blur',leave)
  window.addEventListener('pagehide',()=>cancel())
  return {
    workshop,
    get enabled(){return enabled},
    get hasPlan(){return hasPlan},
    get limit(){return limit===100?'Auto · by level':limit+' mana'},
    get model(){return current().name},
    get thinking(){return thinkingNames[options.effort]},
    get multipleModels(){return models.length>1},
    get multipleLevels(){return current().levels.length>1},
    get help(){
      return 'Your browser may send speech to its provider. '+(hasPlan?
        'New spells require a Wikimedia image search and an image-capable model. Shift+Enter rebuilds. Keep app credits off for included usage only.':
        'Recall only. Start with npm run personal to connect your ChatGPT plan.')
    },
    cycle(field,direction=1){
      const next=(items,value)=>items[(items.indexOf(value)+direction+items.length)%items.length]
      if(field==='god-limit'){
        limit=next([10,20,30,40,50,60,70,80,90,100],limit)
        try{localStorage.nightwardGodLimit=String(limit)}catch{}
        return
      }
      if(field==='god-model'){
        const model=next(models,current())
        options=selectGeneration(models,model.id,options.effort)||selectGeneration(models,model.id)
      }else if(field==='god-thinking'){
        options=selectGeneration(models,options.model,next(current().levels,options.effort))
      }
      try{localStorage.nightwardGeneration=JSON.stringify(options)}catch{}
    },
    toggle(){
      cancel()
      pendingMessage=null
      enabled=!enabled
      try{localStorage.nightwardGod=enabled?'on':'off'}catch{}
    },
    cancel:leave,
    update(active,data,key,first,second,typed=false){
      frame=data
      const now=performance.now()
      const available=active&&enabled
      if(!available){
        if(job||!panel.hidden)leave()
      }else{
        if(job&&data[36+16*job.seat]<=0)leave()
        if(job?.clock&&!job.detached)updateProgress(job)
        if(pendingMessage){show(pendingMessage.message,0,pendingMessage.adapted);pendingMessage=null}
      }
      for(let i=0;i<2;i++){
        const live=available&&data[36+16*i]>0
        const event=pads[i](live,i?second:first,bindings(padId,i),now)
        if(!live)continue
        const type=i===0&&typed
        const keyboard=i===0&&key&&!keyHeld
        if(type||keyboard||event==='hold'){
          if(job?.detached)show('Still building · Recall with / once ready.')
          else if(!job){
            const remaining=data[3508+i*10]
            if(remaining>0)show('Summon ready in '+Math.ceil(remaining)+'s')
            else start(i,type,keyboard)
          }
        }else if(job?.seat===i&&!job.typed&&(job.keyboard?!key:event==='release'))release(job)
        else if(event==='tap'||typeof event==='number')choose(i,event==='tap'?0:event,!!second)
      }
      keyHeld=key
    }
  }
}
