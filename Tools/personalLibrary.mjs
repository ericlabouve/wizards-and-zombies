// Only the authenticated loopback launcher mounts this handler. A single
// owner of the game port serializes mutations after the request bodies arrive.
import {readFileSync,renameSync,writeFileSync} from 'node:fs'
import {createHash,randomUUID} from 'node:crypto'
import {readSpells} from '../Web/spellLibrary.mjs'

function record(value){
  if(value===null)return null
  const [item]=readSpells([value])
  if(!item?.spellId||!!item.pending!==!!value.pending)throw Error('Invalid saved spell')
  return item
}

export function personalLibrary(path){
  let entries=[],revision=randomUUID()
  try{
    const file=JSON.parse(readFileSync(path,'utf8'))
    if(file.version!==1||!Array.isArray(file.entries)||file.entries.length>60)throw Error('Invalid spell library')
    entries=file.entries.map(record)
    if(new Set(entries.map(e=>e.spellId)).size!==entries.length)throw Error('Duplicate spell IDs')
  }catch(error){if(error.code!=='ENOENT')throw error}

  function persist(next){
    const tmp=path+'.'+randomUUID()+'.tmp'
    writeFileSync(tmp,JSON.stringify({version:1,entries:next}),{flag:'wx',mode:0o600,flush:true})
    renameSync(tmp,path)
    entries=next
    revision=randomUUID()
  }
  // A local artist can queue a reviewed alternative while the old build is
  // running. Import only after this launcher owns its port. Never substitute
  // for a spoken request, apply an edit automatically, or replace newer work.
  let checked=false
  function checkReview(){
    const pathToReview=path+'.review'
    let raw
    try{raw=readFileSync(pathToReview,'utf8')}catch(error){if(error.code==='ENOENT')return;throw error}
    const {spellId,sha256,cast}=JSON.parse(raw)
    const current=entries.find(e=>e.spellId===spellId)
    if(!current||current.pending||createHash('sha256').update(JSON.stringify(current.cast)).digest('hex')!==sha256)return
    const updated=record({...current,pending:{cast,model:'Nightward',effort:'Studio',
      transcript:current.transcript,revision:'Studio review · alternate animation',requestTitle:true}})
    persist(entries.map(e=>e===current?updated:e))
    renameSync(pathToReview,pathToReview+'.imported-'+randomUUID())
  }

  const handler=async(req,reply)=>{
    if(req.headers['content-type']?.split(';')[0]!=='application/json')return reply(415)
    const chunks=[]
    let bytes=0
    for await(const chunk of req){
      if((bytes+=chunk.length)>4*1024*1024)return reply(413)
      chunks.push(chunk)
    }
    let body,changes
    try{
      body=JSON.parse(Buffer.concat(chunks).toString())
      if(!Array.isArray(body.changes)||body.changes.length>120)return reply(400)
      changes=body.changes.map(([old,next])=>[record(old),record(next)])
    }catch{return reply(400)}
    if(!checked){
      checked=true
      try{checkReview()}catch{console.warn('Could not import the queued animation for review.')}
    }
    if(!changes.length&&body.revision===revision)return reply(204)

    // Never replace another tab's library wholesale. Match the exact old
    // record before editing or removing it. A retried commit is idempotent.
    let next=entries.slice(),conflict=false,dirty=false
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
    for(const [before,after] of changes){
      if(!before&&!after||before&&after&&before.spellId!==after.spellId)return reply(400)
      const id=(before||after).spellId
      const index=next.findIndex(e=>e.spellId===id)
      const current=next[index]??null
      if(same(current,after))continue
      if(!same(current,before)){conflict=true;continue}
      if(!after)next.splice(index,1)
      else if(index>=0)next[index]=after
      else{
        // A legacy browser may have imported the very same asset before IDs existed.
        if(body.migrate&&next.some(e=>same(e.cast,after.cast)&&same(e.pending,after.pending)&&e.digest===after.digest))continue
        next.unshift(after)
      }
      dirty=true
    }
    if(next.length>60)return reply(409,JSON.stringify({full:true}),'application/json')
    if(dirty)persist(next)
    return reply(200,JSON.stringify({revision,entries,conflict}),'application/json')
  }
  // Both front ends share one writer. Reference identity protects edits
  // against a browser tab changing the original during a long generation.
  handler.current=()=>({entries,revision})
  handler.update=(before,after)=>{
    if(before&&!entries.includes(before))throw Error('Spell changed. Refresh and try again.')
    const item=record(after)
    if(before&&item&&before.spellId!==item.spellId)throw Error('Unexpected spell ID')
    if(!before&&(!item||entries.length>=60||entries.some(e=>e.spellId===item.spellId)))throw Error('Library full or duplicate ID')
    persist(before?entries.flatMap(e=>e!==before?[e]:item?[item]:[]):[item,...entries])
    return item
  }
  return handler
}
