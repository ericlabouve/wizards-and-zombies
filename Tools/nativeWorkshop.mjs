// Only mounted by the authenticated personal launcher. No bearer, transcript,
// artwork or code ever travels through the party relay during creation.
import {randomUUID} from 'node:crypto'
import {renameSync,unlinkSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {nativeSpell} from '../Astra/Art/local-spells.mjs'
import {designRequest,requestHash,SpellError} from '../Web/designRequest.mjs'
import {exactSpell,resolveEdit} from '../Web/spellLibrary.mjs'
import {namedDesign} from '../Web/spellDetails.mjs'
import {selectGeneration,timeLimit} from '../Server/generationSettings.mjs'

export function nativeWorkshop({library,dir,models,ticket,origin,transport=fetch}){
  const jobs=[]
  let exported=''
  const summon=(path,init)=>transport(origin+path,{...init,redirect:'error',
    headers:{...init.headers,Origin:origin,'X-Nightward-Native':ticket}})
  function publish(){
    const {entries,revision}=library.current()
    if(exported!==revision){
      const file=join(dir,'native-spells.json'),tmp=file+'.'+randomUUID()
      try{
        writeFileSync(tmp,JSON.stringify({version:1,spells:entries.map(nativeSpell)}),{mode:0o600,flag:'wx'})
        renameSync(tmp,file)
        exported=revision
      }catch(error){
        // The library mutation or job submission already succeeded. Do not
        // encourage a second submission. The next poll retries this export.
        if(error.code!=='EEXIST')try{unlinkSync(tmp)}catch{}
        return {entries,cacheError:true}
      }
    }
    return {entries,revision}
  }
  async function build(j,settings,hash){
    const timer=setTimeout(()=>j.abort.abort(),timeLimit(settings)+6000)
    try{
      const {entries}=library.current()
      let entry=!j.base&&exactSpell(entries,hash)
      if(!entry)entry=await designRequest(entries,summon,j,j.text,j.base?'':hash,settings,()=>{})
      if(!entry?.cast?.tracks)throw new SpellError('No animation returned.')
      if(j.base){
        library.update(j.base,{...j.base,pending:entry})
        j.result=j.base.spellId
      }else if(entry.spellId){
        const latest=library.current().entries
        const saved=exactSpell(latest,hash)
        if(saved)entry=saved
        else{
          if(!latest.includes(entry))throw new SpellError('The spell changed. Please retry.')
          // Persist the reviewed paraphrase for subsequent local recall.
          // Preserve the original digest, pending artwork and running edits.
          const updated=library.update(entry,{...entry,aliases:[hash,...(entry.aliases||[])].slice(0,8)})
          for(const edit of jobs)if(edit.base===entry)edit.base=updated
        }
        j.result=entry.spellId
      }else{
        const existing=exactSpell(library.current().entries,hash)
        j.result=(existing||library.update(null,{...entry,spellId:randomUUID()})).spellId
      }
      j.title=entry.cast.name
    }catch(error){
      j.error=j.abort.signal.aborted?'Creation timed out.':error instanceof SpellError?error.message:'Could not save this spell. Check the library and retry.'
    }finally{
      clearTimeout(timer)
      j.done=true
      delete j.abort
      delete j.base
    }
  }
  async function command({action='status',id,text,model,effort,revision,job,profile}){
    let {entries,revision:current}=library.current()
    let base=entries.find(e=>e.spellId===id),preview,selected
    if(action==='dismiss'){
      const i=jobs.findIndex(j=>j.key===job&&j.done)
      if(i>=0)jobs.splice(i,1)
    }else if(action!=='status'){
      if(id&&(!base||current!==revision))throw new SpellError('The library changed. Refresh before editing.')
      if(action==='create'){
        const settings=selectGeneration(models,model,effort)
        if(!settings||typeof text!=='string'||!text.trim()||text.length>200)throw new SpellError('Check your model and spell request.')
        const hash=await requestHash(text,settings)
        if(!hash)throw new SpellError('Please describe a spell.')
        // Hashing yields to other submissions. Check the live roster here
        // and reserve a place before the first request to the generator.
        const latest=library.current()
        if(base&&current!==latest.revision)throw new SpellError('The library changed. Refresh before editing.')
        const active=jobs.filter(j=>!j.done)
        if(active.length>=3)throw new SpellError('All three slots are busy.')
        if(!base&&!exactSpell(latest.entries,hash)&&latest.entries.length+active.filter(j=>!j.edit).length>=60)
          throw new SpellError('Spell library full. Remove a spell before creating another.')
        if(base&&(base.pending||jobs.some(j=>j.base===base)))throw new SpellError('Review the current edit first.')
        if(jobs.length>=3)jobs.splice(jobs.findIndex(j=>j.done),1)
        const j={key:randomUUID(),profile:String(profile||'').slice(0,256),text:text.trim(),base,edit:id||'',fresh:!!base,abort:new AbortController()}
        jobs.push(j)
        void build(j,settings,hash)
      }else if(!base)throw new SpellError('Select a spell first.')
      else if(action==='remove')library.update(base,null)
      else if(action==='restore'){
        if(!base.digest||typeof text!=='string'||text.length>200||await requestHash(text,base)!==base.digest)
          throw new SpellError('Type the original request exactly.')
        const rename=!base.original&&!base.requestTitle
        library.update(base,{...base,transcript:base.transcript||text,...(rename?{cast:namedDesign(base.cast,text),requestTitle:true}:{})})
        selected=id
      }else if(base.pending&&action==='preview')preview=nativeSpell({...base.pending,spellId:id})
      else if(base.pending&&['accept','discard'].includes(action)){
        library.update(base,resolveEdit(base,action==='accept'))
        selected=id
      }else throw new SpellError('Unavailable operation.')
    }
    const state=publish()
    const restorable=state.entries.filter(e=>e.digest&&!e.pending&&(!e.transcript||!e.requestTitle&&!e.original))
    return {models,...(state.cacheError?{cacheError:true}:{revision:state.revision}),preview,selected,
      pending:state.entries.filter(e=>e.pending).map(e=>e.spellId),
      restore:restorable.map(e=>e.spellId),
      rename:restorable.filter(e=>!e.requestTitle&&!e.original).map(e=>e.spellId),
      jobs:jobs.map(j=>({key:j.key,title:j.title||j.text,percent:j.done?100:j.clock?.snapshot().percent||0,
        edit:j.edit,profile:j.profile,done:!!j.done,error:j.error||'',retry:j.error?j.text:'',result:j.result||'',notice:!!j.original}))}
  }
  return {ticket,command,async handle(req,reply){
    const chunks=[]
    let size=0
    for await(const chunk of req){
      if((size+=chunk.length)>4096)return reply(413)
      chunks.push(chunk)
    }
    try{
      const data=JSON.parse(Buffer.concat(chunks).toString())
      return reply(200,JSON.stringify(await command(data)),'application/json')
    }catch(error){
      return reply(400,JSON.stringify({error:error instanceof SpellError?error.message:'Library unavailable. Refresh and try again.'}),'application/json')
    }
  }}
}
