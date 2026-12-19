import {creationTimer} from './spellTiming.mjs'
import {namedDesign,spellTitle} from './spellDetails.mjs'
import {creation} from '../Server/creation.mjs'
import {comparisonList,readReferences} from './spellLibrary.mjs'

const reviewVersion='spell-review-v1'
export async function requestHash(text,{model,effort}){
  const phrase=text.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ').replace(/[.?!]+$/u,'')
  if(!phrase)return null
  if(!crypto.subtle)return ''
  const key=new TextEncoder().encode(JSON.stringify([reviewVersion,model,effort,phrase]))
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',key))).join('-')
}
export class SpellError extends Error {name='SpellError'}
export async function designRequest(history,fetch,j,text,digest,{model,effort},progress){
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
