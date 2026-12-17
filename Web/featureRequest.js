import {grounds,wizards,readIdea} from '../Server/requests.mjs'

const store='nightwardIdeas'
const options=(name,items)=>items.map(x=>'<label><input type="checkbox" name="'+name+'" value="'+x+'"> '+x+'</label>').join('')
export function showRequests(hosted){
  const box=document.createElement('dialog')
  box.className='panel idea'
  box.setAttribute('aria-labelledby','idea-title')
  box.innerHTML='<form><div class="kicker">Nightward</div><h2 id="idea-title">Feature Request</h2>'+
    '<label>What would you like to add?<textarea required autofocus name="idea" maxlength="2500" rows="4" placeholder="Describe your idea…"></textarea></label>'+
    '<label>Game mode <small>Optional</small><select name="mode"><option value="">Any mode</option>'+Object.keys(grounds).map(x=>'<option>'+x+'</option>').join('')+'</select></label>'+
    '<fieldset><legend>Wizards <small>Optional</small></legend>'+options('wizards',wizards)+'</fieldset>'+
    '<fieldset><legend>Levels <small>Optional</small></legend>'+Object.entries(grounds).map(([mode,items])=>'<div data-mode="'+mode+'">'+options('levels',items)+'</div>').join('')+'</fieldset>'+
    '<p role="status">'+(hosted?'Goes to the game owner for private review.':'Offline copy · Saved on this device only. Export to share with the owner.')+'</p>'+
    '<div class="actions"><button type="button">Close</button>'+'<button type="button" id="export-ideas"'+(hosted?' hidden':'')+'>Export all</button>'+
    '<button class="primary">'+(hosted?'Submit':'Save locally')+'</button></div></form>'
  const form=box.querySelector('form'),status=form.querySelector('p'),submit=form.querySelector('.primary')
  const saved=()=>JSON.parse(localStorage.getItem(store)||'[]')
  const download=form.querySelector('#export-ideas')
  if(hosted)fetch('/features/owner',{method:'POST'}).then(r=>r.json()).then(info=>{
    download.hidden=!info.owner
  }).catch(()=>{})
  download.onclick=async()=>{
    try{
      let items
      if(hosted){
        const result=await fetch('/features/export',{method:'POST'})
        if(!result.ok)throw Error()
        items=(await result.text()).split('\n').filter(Boolean).map(s=>JSON.parse(s))
      }else items=saved()
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([JSON.stringify(items,null,2)],{type:'application/json'}))
      a.download='nightward-requests.json'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),5000)
    }catch{status.textContent='Could not export requests.'}
  }
  form.querySelector('button').onclick=()=>box.close()
  form.elements.mode.onchange=()=>{
    for(const group of form.querySelectorAll('[data-mode]')){
      group.hidden=!!form.elements.mode.value&&group.dataset.mode!==form.elements.mode.value
      if(group.hidden)for(const input of group.querySelectorAll('input'))input.checked=false
    }
  }
  form.onsubmit=async e=>{
    e.preventDefault()
    if(submit.disabled)return
    const data=new FormData(form)
    const item=readIdea({idea:data.get('idea'),mode:data.get('mode'),wizards:data.getAll('wizards'),levels:data.getAll('levels')})
    if(!item){status.textContent='Please describe your idea.';return}
    submit.disabled=true
    try{
      if(hosted){
        status.textContent='Sending…'
        const result=await fetch('/features',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(item)})
        if(result.status!==201)throw Error()
      }else localStorage.setItem(store,JSON.stringify([...saved(),item]))
      status.textContent=hosted?'Thank you. Your request was submitted.':'Saved on this device. Use Export all to share.'
      form.reset()
      form.elements.mode.onchange()
    }catch{status.textContent=hosted?'Request unsent. Check your connection and try again.':'Storage unavailable. Copy your idea before closing.'}
    finally{submit.disabled=false}
  }
  box.onclose=()=>box.remove()
  document.body.append(box)
  box.showModal()
}
