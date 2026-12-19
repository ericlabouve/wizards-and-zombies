import {artStudio,direction,refineDirection,judgeDirection,weaknesses,evidence} from './artReview.mjs'
import {appendFile,readFile} from 'node:fs/promises'
import {dirname,join} from 'node:path'
import {readIdea} from './requests.mjs'
import {fitAnimation} from './fitAnimation.mjs'
import {creation} from './creation.mjs'
import {baseModels,recallModel,selectGeneration,timeLimit} from './generationSettings.mjs'
import {canReuse,callsByName} from './recallGuard.mjs'
import {reviewPrompt,reviewLibrary,screenText,approvedSpell} from './spellReview.mjs'
import {creationPrompt} from './creationPrompt.mjs'
import {referenceImages} from './referenceImages.mjs'
import {compileSpell} from './spellCompiler.mjs'

// Only the personal launcher's scoped ChatGPT OAuth session may supply
// credentials. Resolve it again for a repair, in case the session expired.
export async function planAccess(personalPlan){
  let token
  try{token=await personalPlan()}catch{throw Error('plan')}
  if(typeof token!=='string'||!token||/\s|^sk-/i.test(token))throw Error('plan')
  return token
}

// Distinguish a model rejecting images from a quota error or refusal. Never
// silently retry without the reference material.
function imageInputError(error){
  if(['unsupported_image','unsupported_image_format','invalid_image','invalid_image_format','invalid_image_data','invalid_image_url'].includes(error?.code))return true
  return ['invalid_request_error','unsupported_value','invalid_value'].includes(error?.code??error?.type)&&
    /(?:input_image|image inputs?|image_url)/i.test(error?.message??'')&&/not support|unsupported|does not accept/i.test(error.message)
}

async function infer(personalPlan,options,instructions,data,request,onProgress,signal,images=[]){
  const reviewing=instructions===reviewPrompt||instructions===judgeDirection
  const content=[{type:'input_text',text:JSON.stringify(data)}]
  for(const {data:image_url} of images)content.push({type:'input_image',image_url,detail:'high'})
  const input=[{role:'user',content}]
  const token=await planAccess(personalPlan)
  signal.throwIfAborted()
  const result=await request('https://api.openai.com/v1/responses',{
    method:'POST',signal,redirect:'error',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({model:options.model,instructions,store:false,stream:true,
      ...(options.effort==='default'?{}:{reasoning:{effort:options.effort}}),input})
  })
  if(!result.ok){
    if(images.length&&result.status===400){
      const error=(await result.json().catch(()=>null))?.error
      if(imageInputError(error))throw Error('vision')
    }else await result.body?.cancel()
    throw Error([401,402,403,429,503].includes(result.status)?'plan':'Model unavailable')
  }
  let line='',source='',complete=false,refused=false
  function readEvent(s){
    if(!s.startsWith('data:'))return
    const payload=s.slice(5).trim()
    if(!payload||payload==='[DONE]')return
    const event=JSON.parse(payload)
    if(event.type==='response.failed'||event.type==='error'||event.type==='response.incomplete'){
      const error=event.response?.error??event.error??event
      if(typeof error.code==='string'&&error.code.startsWith('subscription_sharing_'))throw Error('plan')
      if(images.length&&!source&&!refused&&imageInputError(error))throw Error('vision')
      throw Error('Incomplete response')
    }
    if(event.type==='response.output_text.delta'){
      if(!reviewing&&!source&&event.delta)onProgress(1)
      if(typeof event.delta!=='string')throw Error('Invalid stream')
      source+=event.delta
      if(reviewing&&source.length>2048)throw Error('Oversize review')
      if(source.length>32768)throw Error('Oversize creation')
    }
    if(event.type==='response.refusal.delta'||event.type==='response.refusal.done')refused=true
    if(event.type==='response.completed'){
      if(event.response?.status&&event.response.status!=='completed')throw Error('Incomplete response')
      if(event.response?.output?.some(item=>item.content?.some(part=>part.type==='refusal')))refused=true
      complete=true
    }
  }
  for await(const chunk of result.body.pipeThrough(new TextDecoderStream())){
    const lines=(line+chunk).split('\n')
    line=lines.pop()
    if(line.length>262144)throw Error('Oversize event')
    for(const s of lines)readEvent(s)
  }
  if(line)readEvent(line)
  if(!complete)throw Error('Incomplete response')
  if(refused)throw Error('off_topic')
  if(instructions===judgeDirection)return weaknesses(source)
  if(reviewing)return approvedSpell(source)
  if(!source.trim())throw Error('Empty response')
  return source.trim().replace(/^\x60\x60\x60(?:js|javascript)?\s*|\s*\x60\x60\x60$/gi,'')
}

// A fresh build gets no prior generated code or compiler output. Both can
// contain untrusted strings, including an exception message chosen by a script.
const repairPrompt=creationPrompt+'\n\nRepair a failed build by writing a fresh generator. Check syntax, explicit return, valid part indices, field ranges and visible non-static tracks. Preserve expressive detail and use a looping animation for repeated actions. Use only the listed shapes, all dimensions positive even on joints. Never use sphere (use orb) or capsule. Derive part indices from parts.push(...)-1, ensure all parent indices precede children, use only 9 or 12 values per part. Keep data within 48 KiB.'

// Callers generating a new design without a library still receive just the asset.
export async function astra(...args){
  return (await resolveSpell(...args)).design
}

export async function resolveSpell(personalPlan,input,request=fetch,onProgress=()=>{},cancel,options=selectGeneration(baseModels),models=baseModels,studio=artStudio){
  const limit=AbortSignal.timeout(timeLimit(options))
  const signal=cancel?AbortSignal.any([cancel,limit]):limit
  if(input?.type!=='input_text')throw Error('off_topic')
  const text=screenText(input.text)
  signal.throwIfAborted()
  const library=reviewLibrary(input.library)
  // A variation is always a new creation. Only canonical animation data
  // can reach the artist, never a prior generator or arbitrary metadata.
  const base=input.base===undefined?null:creation(input.base?.cast)
  if(input.base!==undefined&&(!base?.tracks||library.length))throw Error('unsupported')
  const reviewer=library.length?recallModel(models,options):options
  const data=library.length?{request:text,library}:{request:text}
  if(base)data.base={
    name:screenText(base.name,48),spell:input.base.brief?screenText(input.base.brief,240):'',
    duration:base.duration,program:base.program
  }
  const {spell,original,match,references}=await infer(personalPlan,reviewer,reviewPrompt,data,request,onProgress,signal)
  signal.throwIfAborted()
  // A name alone is enough only if unique and the request has passed review.
  // All other reuse requires the model's explicit decision and the timing check.
  const named=library.filter(entry=>callsByName(text,entry))
  const saved=named.length===1?named[0]:library[match-1]
  if(named.length<=1&&saved&&canReuse(text,spell,saved)){
    return {source:'cache',model:options.model,match:library.indexOf(saved)+1}
  }
  // A cache hit above is usable without the creator toolchain.
  await studio?.prepare?.()
  if(original)onProgress(5,undefined,spell)
  // Look up reviewed concepts on the host. No generated code gets network
  // access. A cache hit above requires neither search nor a vision model.
  if(options.vision===false)throw Error('vision')
  if(!references.length)throw Error('references')
  onProgress(6)
  const images=await referenceImages(references,signal,request)
  if(!images.length)throw Error('references')
  onProgress(7)
  // Artist and repair use identical inline pixels. Only the local spellbook
  // gets the attribution links, never HTML, remote prompts or image bytes.
  const sources=images.map(({concept,url})=>({concept,url}))
  const benchmark=studio?await studio.reference():[]
  const referencesForArt=[...images,...benchmark]
  const generate=instructions=>infer(personalPlan,options,instructions+(studio?direction:''),
    base?{spell,base}:{spell},request,onProgress,signal,referencesForArt)
  // One repair within the same deadline. Only a compiler or validation error
  // can trigger another model call. Declines and transport failures stop here.
  for(let attempt=0;attempt<2;attempt++){
    signal.throwIfAborted()
    const source=await generate(attempt?repairPrompt:creationPrompt)
    if(/^REFUSE\b/i.test(source))throw Error('off_topic')
    onProgress(2)
    let raw,reason='compiler'
    try{raw=await compileSpell(source,{signal})}
    catch{signal.throwIfAborted()}
    if(raw!==undefined){
      if(raw===null)return {design:null,source:'agent',model:options.model}
      if(raw?.unavailable)throw Error(['reference','references','off_topic','injection'].includes(raw.unavailable)?raw.unavailable:'unsupported')
      onProgress(3)
      const {design,reason:issue}=fitAnimation(raw)
      reason=issue
      if(design?.tracks){
        const polished=studio?await refineArt({design,spell,personalPlan,options,request,onProgress,
          signal,studio,benchmark,referencesForArt}):design
        return {design:polished,source:'agent',model:options.model,brief:spell,references:sources}
      }
    }
    if(attempt)throw Object.assign(Error('Invalid creation'),{reason})
    onProgress(4,reason)
  }
}

// A technically valid build is a draft. Render, refine, render again and
// independently grade the actual result. Keep untrusted generator source,
// exceptions, reference pixels and review text out of the library and wire.
async function refineArt({design,spell,personalPlan,options,request,onProgress,signal,studio,benchmark,referencesForArt}){
  const render=async draft=>{
    signal.throwIfAborted()
    onProgress(10)
    // Keep the editable source keys compact between passes. Every pose
    // reviewed and the final published animation use the same Blender bake.
    const baked=studio.bake?await studio.bake(draft,signal):draft
    try{return {design:baked,poses:{data:await studio.render(baked,signal)}}}
    catch{signal.throwIfAborted();throw Error('preview')}
  }
  let {poses}=await render(design)
  let focus=['silhouette','materials','motion','choreography','fidelity']
  const ask=(instructions,data,pictures)=>infer(personalPlan,options,instructions,data,request,onProgress,signal,pictures)
  for(let pass=0;pass<2;pass++){
    onProgress(11)
    const source=await ask(creationPrompt+direction+refineDirection,
      {spell,focus,draft:design},[...referencesForArt,poses])
    if(/^REFUSE\b/i.test(source))throw Error('off_topic')
    onProgress(2)
    let raw
    try{raw=await compileSpell(source,{signal,draft:design})}
    catch{signal.throwIfAborted();focus=['compiler'];continue}
    if(raw===null||raw?.unavailable)throw Error('unsupported')
    onProgress(3)
    const {design:candidate,reason}=fitAnimation(raw)
    if(!candidate?.tracks){focus=[reason];continue}
    const baked=await render(candidate)
    const measured=evidence(baked.design)
    poses=baked.poses
    onProgress(12)
    focus=await ask(judgeDirection,{spell,measured},[...benchmark,poses])
    if(measured.tracks<2&&!focus.includes('motion'))focus.push('motion')
    if(!focus.length)return baked.design
    design=candidate
  }
  throw Error('quality')
}

export function pilotApi(deviceFile,quota,personalPlan,models=baseModels,studio=artStudio){
  const allowIdea=quota(10),allowCast=quota(12)
  const file=join(deviceFile?dirname(deviceFile):process.cwd(),'feature-requests.jsonl')
  let generating=0
  return async(req,reply,owner,res)=>{
    if(req.url==='/features/export'){
      if(!owner)return reply(403)
      try{return reply(200,await readFile(file),'application/x-ndjson')}
      catch(error){if(error.code==='ENOENT')return reply(200,'','application/x-ndjson');throw error}
    }
    if(req.url==='/features/owner')return reply(200,JSON.stringify({owner}),'application/json')
    const idea=req.url==='/features'
    const type=req.headers['content-type']?.split(';')[0]
    if(type!=='application/json')return reply(415)
    if(!idea&&!personalPlan)return reply(503)
    const options=selectGeneration(models,req.headers['x-nightward-model'],req.headers['x-nightward-thinking'])
    if(!idea&&!options)return reply(400)
    if(idea?!allowIdea():generating>=3||!allowCast())return reply(429)
    // Up to 60 compact briefs, including multibyte characters. No model code
    // or meshes need to cross the wire for a library match.
    const max=idea?16384:65536
    let size=0,value
    const parts=[]
    for await(const chunk of req){
      if((size+=chunk.length)>max)return reply(413)
      parts.push(chunk)
    }
    try{value=JSON.parse(Buffer.concat(parts).toString())}catch{return reply(400)}
    if(idea){
      const data=readIdea(value)
      if(!data)return reply(400)
      await appendFile(file,JSON.stringify(data)+'\n',{mode:0o600})
      return reply(201)
    }
    if(typeof value?.text!=='string'||!value.text.trim()||value.text.length>200)return reply(400)
    if(generating>=3)return reply(429)
    generating++
    const controller=new AbortController()
    const stream=res&&req.headers.accept==='application/x-ndjson'
    let keepAlive
    if(stream){
      res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','X-Accel-Buffering':'no'})
      // Quiet reasoning periods may outlast an intermediary's idle timeout.
      // A blank line keeps the connection open without inventing progress.
      keepAlive=setInterval(()=>{if(!res.destroyed)res.write('\n')},15000)
      res.on('close',()=>{clearInterval(keepAlive);controller.abort()})
      res.write('{"stage":0}\n')
    }
    const progress=(stage,reason,brief)=>{if(stream&&!res.destroyed)res.write(JSON.stringify({stage,reason,brief})+'\n')}
    try{
      const input={type:'input_text',text:value.text,library:value.library,base:value.base}
      const json=JSON.stringify(await resolveSpell(personalPlan,input,fetch,progress,controller.signal,options,models,studio))
      if(stream)return res.end(json+'\n')
      return reply(200,json,'application/json')
    }catch(err){
      // Send only fixed diagnostic codes, never source, provider text or exception details.
      const reason=new Map([
        ['Invalid review','review'],['Invalid art review','quality'],['Oversize review','review'],['Oversize creation','size'],
        ['Model unavailable','model'],['Empty response','incomplete'],['Incomplete response','incomplete'],
        ['Invalid stream','incomplete'],['Oversize event','incomplete']
      ]).get(err.message)
      const invalid=['quality','blender','preview','reference','references','vision','unsupported','injection','off_topic','unclear']
      const error=err.message==='plan'||invalid.includes(err.message)?err.message:
        err.name==='TimeoutError'?'timeout':err.message==='Invalid creation'?err.reason:reason||'generation'
      if(stream)return res.end(JSON.stringify({error})+'\n')
      return reply(error==='plan'?503:invalid.includes(error)?422:502,JSON.stringify({error}),'application/json')
    }finally{clearInterval(keepAlive);generating--}
  }
}
