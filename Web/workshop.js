import {spellDetails} from './spellDetails.mjs'
import {spellAtLevel,levelCap} from '../Server/power.mjs'
import {selectGeneration,thinkingNames} from '../Server/generationSettings.mjs'

const dictateSeconds=30
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
const controls=`
  <div class="book-route"><button data-action="lab-exit">‹ Spellbook</button><i></i><button data-action="lab-toggle"></button></div>
  <h2>God Mode</h2>
  <div class="forge">
    <div class="lab-base" hidden><span></span><button data-action="lab-clear">Cancel edit</button></div>
    <textarea aria-label="Describe a spell" maxlength="200" rows="2" placeholder="Summon a silver stag that freezes nearby enemies…"></textarea>
    <div class="lab-settings">
      <label>Model<select aria-label="Model"></select></label>
      <label>Thinking<select aria-label="Thinking"></select></label>
    </div>
    <div class="lab-actions">
      <button data-action="lab-voice"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10a7 7 0 0 0 14 0m-7 7v5m-4 0h8"/></svg><span>Dictate</span></button>
      <button data-action="lab-create">Create spell</button>
    </div>
    <output aria-live="polite"></output>
  </div>
  <section class="lab-scale" aria-label="Spell scaling" hidden>
    <div class="lab-level">
      <label for="preview-level">Preview level <strong aria-hidden="true">19</strong></label>
      <button data-action="lab-lower" aria-label="Lower preview level">−</button>
      <input id="preview-level" type="range" min="1" max="19" value="19">
      <button data-action="lab-higher" aria-label="Raise preview level">+</button>
      <span></span>
    </div>
    <dl class="lab-stats">
      <div><dt>Current / Max</dt><dd><progress aria-label="Current power against maximum"></progress></dd></div>
      <div><dt>Mana</dt><dd></dd></div>
      <div><dt>Duration (s)</dt><dd></dd></div>
      <div><dt title="Average damage per second to one enemy if every hit lands">DPS</dt><dd></dd></div>
      <div><dt>Radius (m)</dt><dd></dd></div>
    </dl>
  </section>
  <div class="lab-heading">Saved on this device <span></span></div>
  <div class="lab-list"></div>
  <div class="lab-review" hidden>
    <div class="lab-heading" aria-live="polite"></div>
    <div class="lab-actions"><button data-action="lab-compare"></button><button data-action="lab-discard">Discard edit</button><button data-action="lab-accept">Accept edit</button></div>
  </div>
  <div class="lab-actions lab-edit"><button data-action="lab-restore" hidden>Restore name</button><button data-action="lab-fork">Edit spell</button><button data-action="lab-delete" hidden>Remove</button></div>`

export function workshop(el,god,preview){
  const {models,jobs,changes}=god.workshop,store=god.workshop
  const pages=el.querySelector('.pages'),panel=document.createElement('div')
  const queue=document.createElement('div')
  panel.className='pages lab'
  panel.innerHTML=store.shared?controls.replace('Saved on this device','Shared on this computer'):controls
  const header=pages.querySelector('.spell-head').cloneNode(true)
  const copyright=document.createElement('span')
  copyright.textContent='Copyright'
  copyright.title='Shows the copyright notice after creation'
  header.append(copyright)
  panel.querySelector('.lab-list').before(header)
  pages.replaceWith(panel)
  queue.className='lab-queue'
  queue.setAttribute('aria-live','polite')
  el.querySelector('.theatre').append(queue)
  const find=s=>panel.querySelector(s),button=name=>find('[data-action="lab-'+name+'"]')
  const prompt=find('textarea'),note=find('output'),list=find('.lab-list')
  const placeholder=prompt.placeholder
  const slider=find('#preview-level'),power=find('.lab-stats progress')
  const metrics=Array.from(panel.querySelectorAll('.lab-stats dd')).slice(1)
  let level=slider.valueAsNumber
  const [model,effort]=panel.querySelectorAll('select')
  const metadata=entry=>entry.model?(models.find(m=>m.id===entry.model)?.name||entry.model)+' · '+(thinkingNames[entry.effort]||entry.effort):'Model and thinking unknown'
  let selected,editingView=false,base,recognition,stopTimer,admin=false,closed=false,confirming=false,notice=''
  const settings=store.settings
  for(const m of models)model.add(new Option(m.name,m.id))
  model.value=settings.model
  function levels(value){
    const chosen=models.find(m=>m.id===model.value)
    effort.replaceChildren(...chosen.levels.map(level=>new Option(thinkingNames[level],level)))
    effort.value=(selectGeneration(models,model.value,value)||selectGeneration(models,model.value)).effort
  }
  levels(settings.effort)
  model.onchange=()=>levels(effort.value)
  prompt.oninput=()=>{notice='';refreshControls()}
  function refreshControls(){
    const active=jobs.filter(j=>!j.done).length
    const full=!base&&store.spells.length+jobs.filter(j=>!j.done&&!j.base).length>=60
    const blocked=!god.hasPlan||active>=3||full
    button('toggle').textContent='In game · '+(god.enabled?'On':'Off')
    button('create').textContent=base?'Preview changes':'Create spell'
    button('create').disabled=blocked||!prompt.value.trim()||!!recognition
    button('voice').disabled=!recognition&&(blocked||!Recognition)
    button('voice').querySelector('span').textContent=recognition?'Stop':'Dictate'
    prompt.disabled=!god.hasPlan||!!recognition
    model.disabled=effort.disabled=!god.hasPlan
    note.textContent=notice||(!god.hasPlan?'Preview only. Run npm run personal to create spells with your ChatGPT plan.':
      full?'Library full · 60 spells saved or in progress.':
      active===3?'All three spell slots are busy.':
      !Recognition?'Voice unavailable in this browser. Type a spell instead.':
      active+' / 3 in progress · Your browser may send speech to its provider.')
    prompt.placeholder=base?'Describe the change. Preview it before accepting.':placeholder
    find('.lab-base').hidden=!base
    find('.lab-base span').textContent=base?'Editing '+base.cast.name:''
    find('.lab-edit').hidden=!selected||!!selected.pending||!!base
    find('.lab-review').hidden=!selected?.pending
    if(selected?.pending){
      find('.lab-review .lab-heading').textContent=editingView?'Edit preview · '+metadata(selected.pending):'Original · In use'
      button('compare').textContent=editingView?'Show original':'Preview edit'
    }
    const needsName=selected&&!selected.original&&!selected.requestTitle
    button('restore').textContent=needsName?'Restore name':'Restore request'
    button('restore').hidden=!selected?.digest||!selected.model||(!needsName&&!!selected.transcript)||!!base
    button('fork').disabled=!god.hasPlan||jobs.some(j=>!j.done&&j.base===selected)
    button('delete').hidden=!admin
    button('delete').textContent=confirming?'Confirm removal':'Remove'
  }
  function showPreview(play){
    const entry=editingView?selected?.pending:selected
    find('.lab-scale').hidden=!entry
    if(entry){
      const current=spellAtLevel(entry.cast,level),full=spellAtLevel(entry.cast,19)
      power.max=full.cost
      power.value=current.cost
      find('.lab-level strong').textContent=String(level)
      const nextLevel=level+1+level%2
      find('.lab-level span').textContent=current.cost===full.cost?'Full power':'Next upgrade · Lv '+nextLevel
      const stats=spell=>[spell.cost,spell.duration,spellDetails(spell).damage/spell.duration,spell.radius]
      const maximum=stats(full)
      stats(current).forEach((value,i)=>{
        const format=n=>String(Number(n.toFixed(i===2?1:2)))
        const cap=document.createElement('span')
        cap.textContent=' / '+format(maximum[i])
        metrics[i].replaceChildren(format(value),cap)
      })
    }
    preview(entry,play,level)
  }
  // The slider only changes the training simulation. Recast once the
  // thumb settles, so dragging never starts a chorus of summons.
  slider.onkeydown=event=>{
    if(event.key==='Escape')slider.blur()
    event.stopPropagation()
  }
  function setLevel(play){
    const previous=level
    level=slider.valueAsNumber
    find('.lab-level strong').textContent=String(level)
    if(levelCap(level)!==levelCap(previous)){
      Array.from(list.children).forEach((row,i)=>updateRow(row,store.spells[i]))
      showPreview(play)
    }else if(play)showPreview(true)
  }
  slider.oninput=()=>setLevel(false)
  slider.onchange=()=>showPreview(true)
  function select(entry,play=false,showEdit=!!entry?.pending){
    confirming=false
    if(entry!==selected&&base)base=null
    selected=entry
    editingView=showEdit
    showPreview(play)
    Array.from(list.children).forEach((row,i)=>{
      row.setAttribute('aria-pressed',!!entry&&store.spells[i]===entry)
      if(store.spells[i].pending)updateRow(row,store.spells[i])
    })
    list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
    refreshControls()
  }
  function updateRow(row,entry){
    const spell=spellAtLevel(entry===selected&&editingView?entry.pending.cast:entry.cast,level)
    row.querySelector('.lab-mana').textContent=String(spell.cost)
    const role=row.querySelector('.lab-role')
    role.replaceChildren()
    for(const category of spellDetails(spell).categories){
      const badge=document.createElement('b')
      badge.className='book-category'
      badge.dataset.kind=category
      badge.textContent=category
      role.append(badge)
    }
  }
  function renderList(){
    list.replaceChildren()
    for(const [index,entry] of store.spells.entries()){
      const row=document.createElement('button')
      row.dataset.action='lab-select-'+index
      row.setAttribute('aria-pressed',entry===selected)
      row.className='spell-entry'
      row.innerHTML='<i></i><span class="spell-title"><strong></strong><small></small></span><span class="lab-role"></span><span class="lab-mana"></span><span>None</span>'
      const flag=document.createElement('span')
      flag.className='lab-copyright'
      flag.textContent=entry.original?'Yes':entry.pending?.original?'Edit only':'No'
      flag.title=entry.original?'Copyright notice on creation':entry.pending?.original?'Only the pending edit triggered the notice':'No copyright notice'
      row.append(flag)
      row.style.setProperty('--ink',entry.cast.palette[0])
      row.style.setProperty('--spark',entry.cast.palette[1])
      row.querySelector('strong').textContent=entry.cast.name
      row.querySelector('small').textContent=entry.pending?'Edit ready · '+metadata(entry):metadata(entry)
      if(entry.pending)row.classList.add('has-edit')
      updateRow(row,entry)
      list.append(row)
    }
    if(!list.children.length)list.textContent=store.shared?'No shared spells yet.':'No spells saved in this browser yet.'
    if(!selected&&store.shared&&store.spells.length)select(store.spells[0])
    if(base&&!store.spells.includes(base))base=null
    if(selected&&!store.spells.includes(selected)){
      const revised=store.spells.find(e=>e.pending&&e.cast===selected.cast||e.spellId&&e.spellId===selected.spellId)
      select(revised||store.spells[0],!!revised?.pending)
    }
  }
  let prior,refreshTimer
  function updateBars(){
    clearTimeout(refreshTimer)
    let active=false
    jobs.forEach((j,i)=>{
      if(j.done||!j.clock)return
      active=true
      const card=queue.children[i]
      const {stage,percent}=j.clock.snapshot()
      const bar=card.querySelector('progress')
      bar.dataset.stage=stage
      bar.value=percent
    })
    if(active)refreshTimer=setTimeout(updateBars,250)
  }
  function refresh(){
    find('.lab-heading span').textContent=store.syncStatus||store.spells.length+' / 60'
    if(store.spells!==prior){prior=store.spells;renderList()}
    queue.replaceChildren()
    for(const [i,j] of jobs.entries()){
      const card=document.createElement('div')
      const label=document.createElement('strong')
      label.textContent=j.entry?.cast.name||j.title||j.text
      card.append(label)
      if(!j.done){
        const bar=document.createElement('progress')
        bar.max=100
        bar.setAttribute('aria-label',label.textContent)
        card.append(bar)
      }else{
        if(j.message){
          const detail=document.createElement('span')
          detail.textContent=j.message
          card.append(detail)
        }
        const pick=document.createElement('button')
        const ready=store.spells.includes(j.entry)
        if(j.retryable){
          const recover=document.createElement('button')
          recover.textContent='Restore text'
          recover.dataset.action='lab-retry-'+i
          card.append(recover)
        }
        pick.dataset.action='lab-result-'+i
        pick.textContent=ready?(j.entry.pending?'Review edit':'Select spell'):'Dismiss'
        if(!j.flash)card.append(pick)
        card.className=ready?'ready':'failed'
      }
      queue.append(card)
    }
    updateBars()
    refreshControls()
  }
  function stopDictation(){
    const r=recognition
    clearTimeout(stopTimer)
    // Ask for a final transcript. Keep the last interim text if the browser
    // fails to deliver its end event after stopping capture.
    stopTimer=setTimeout(()=>{if(recognition===r){r.onend();r.abort()}},2000)
    try{r.stop()}catch{r.onend()}
  }
  function dictate(){
    if(recognition)return stopDictation()
    const r=recognition=new Recognition()
    const initial=prompt.value.trim()
    const finish=message=>{
      if(recognition!==r)return
      clearTimeout(stopTimer)
      recognition=null
      notice=message
      refreshControls()
    }
    notice='Opening microphone…'
    refreshControls()
    r.lang='en-US';r.interimResults=true;r.continuous=true
    r.onstart=()=>{
      if(recognition!==r)return
      const deadline=performance.now()+dictateSeconds*1000
      function tick(){
        if(recognition!==r)return
        const ms=deadline-performance.now()
        if(ms<=0)return stopDictation()
        const seconds=Math.ceil(ms/1000)
        notice='Listening · '+seconds+'s left'
        note.textContent=notice
        stopTimer=setTimeout(tick,Math.ceil(ms-(seconds-1)*1000))
      }
      tick()
    }
    r.onresult=e=>{
      if(recognition!==r)return
      const words=Array.from(e.results,a=>a[0].transcript).join(' ').trim()
      prompt.value=(initial+' '+words).trim().slice(0,200)
    }
    r.onerror=()=>finish('Microphone unavailable. Type a spell instead.')
    r.onend=()=>finish(prompt.value===initial?'No words heard. Try again.':'Check your words, then create the spell.')
    try{r.start()}catch{r.onerror()}
  }
  async function handle(action){
    if(!action.startsWith('lab-'))return
    const name=action.slice(4)
    if(button(name)?.disabled)return
    if(name!=='delete'){confirming=false;notice=''}
    if(name==='lower'||name==='higher'){
      slider.value=String(level+(name==='lower'?-1:1))
      if(level!==slider.valueAsNumber)setLevel(true)
    }
    if(name==='toggle')god.toggle()
    if(name==='compare'&&selected?.pending)select(selected,true,!editingView)
    if((name==='accept'||name==='discard')&&selected?.pending){
      const accept=name==='accept'
      const result=store.decide(selected,accept)
      if(result){
        select(result,true)
        notice=accept?'Edit accepted. The updated spell is ready to use.':'Edit discarded. The original spell is unchanged.'
      }else notice='Could not save this decision. Check browser storage.'
    }
    if(name==='restore'){
      const text=prompt.value.trim()
      const rename=!selected.original&&!selected.requestTitle
      const restored=text&&await store.restoreRequest(selected,text)
      if(closed)return
      if(restored){
        prompt.value=''
        select(restored)
        notice=rename?'Restored the original name and request.':'Restored the original request.'
      }else{
        notice=text?'No match. Use the original request exactly.':'Type the original request above, then choose '+button('restore').textContent+'.'
        prompt.focus()
      }
    }
    if(name==='voice')dictate()
    if(name==='create'){
      store.build(prompt.value.trim(),selectGeneration(models,model.value,effort.value),base)
      prompt.value=''
      base=null
    }
    if(name==='fork'||name==='clear'){
      base=name==='fork'?selected:null
      if(!base)prompt.value=''
      prompt.focus()
    }
    if(name.startsWith('select-'))select(store.spells[Number(name.slice(7))],true)
    if(name.startsWith('retry-')){
      const job=jobs[Number(name.slice(6))]
      if(!job?.retryable)return
      if(prompt.value.trim()||recognition)notice='Finish the current request first.'
      else if(job.base&&(!store.spells.includes(job.base)||job.base.pending))notice='The original spell has changed.'
      else{
        if(job.base)select(job.base)
        base=job.base
        prompt.value=job.text
        store.dismiss(job)
        prompt.focus()
      }
    }
    if(name.startsWith('result-')){
      const job=jobs[Number(name.slice(7))]
      if(store.spells.includes(job.entry))select(job.entry,!!job.entry.pending)
      store.dismiss(job)
    }
    if(name==='delete'&&admin&&selected){
      if(!confirming){
        confirming=true
        notice='Remove '+selected.cast.name+(store.shared?' from the shared library for everyone on this computer?':' from this browser?')
      }else{
        const entry=selected
        confirming=false
        notice=await store.remove(entry)?'Removed '+entry.cast.name+'.':'Removal failed. Check owner access and browser storage.'
      }
    }
    refreshControls()
  }
  changes.addEventListener('change',refresh)
  store.owner().then(ok=>{if(!closed){admin=ok;refreshControls()}})
  refresh()
  select(store.spells[0])
  return {handle,get dictating(){return !!recognition},dispose(){
    closed=true
    clearTimeout(refreshTimer)
    changes.removeEventListener('change',refresh)
    clearTimeout(stopTimer)
    const r=recognition
    recognition=null
    r?.abort()
    queue.remove()
    panel.replaceWith(pages)
  }}
}
