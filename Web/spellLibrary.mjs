import {readTiming} from './spellTiming.mjs'
import {creation,firstBurstDelay} from '../Server/creation.mjs'

const validHash=value=>typeof value==='string'&&/^\d{1,3}(?:-\d{1,3}){31}$/.test(value)
const validBrief=value=>typeof value==='string'&&value.length<=240&&!!value.trim()
const validId=value=>typeof value==='string'&&/^[\w.-]{1,100}$/.test(value)
const limit=60,aliasLimit=8

// These links can come from local storage. Limit them to Commons raster file
// pages and never retain image data in a spell, recall payload or game frame.
export function readReferences(input){
  if(!Array.isArray(input))return []
  const sources=[]
  for(const item of input.slice(0,2)){
    const {concept,url}=item??{}
    if(typeof concept!=='string'||concept.length>48||!/^[a-z]+(?:[- ][a-z]+){0,4}$/i.test(concept))continue
    if(typeof url!=='string'||url.length>2048||
      !/^https:\/\/commons\.wikimedia\.org\/wiki\/File:(?:[a-z0-9_!*'().~-]|%[a-f0-9]{2})+\.(?:jpe?g|png)$/i.test(url))continue
    sources.push({concept,url})
  }
  return sources
}

export function readSpells(entries,allowEdits=true){
  if(!Array.isArray(entries))return []
  const history=[]
  for(const item of entries.slice(0,limit)){
    const cast=creation(item?.cast)
    if(!cast?.tracks)continue
    const record={cast,digest:validHash(item.digest)?item.digest:''}
    if(validId(item.spellId))record.spellId=item.spellId
    // These are local display fields. Never include them in comparisonList or
    // a subsequent artist request, which use only the reviewed brief.
    for(const key of ['transcript','revision']){
      if(validBrief(item[key])&&item[key].length<=200)record[key]=item[key]
    }
    const sources=readReferences(item.references)
    if(sources.length)record.references=sources
    const timing=readTiming(item.timing)
    if(timing)record.timing=timing
    if(item.requestTitle===true)record.requestTitle=true
    if(item.original===true)record.original=true
    if(validId(item.model)&&validId(item.effort)){
      if(validBrief(item.brief))record.brief=item.brief
      record.model=item.model
      record.effort=item.effort
    }
    if(Array.isArray(item.aliases)){
      const aliases=item.aliases.filter(validHash).slice(0,aliasLimit)
      if(aliases.length)record.aliases=aliases
    }
    if(allowEdits&&item.pending){
      const [pending]=readSpells([item.pending],false)
      if(pending&&pending.cast.name===record.cast.name)record.pending=pending
    }
    history.push(record)
  }
  if(!allowEdits)return history
  // Earlier workshop edits were separate "Name - Change" rows with no
  // request digest. Reconcile only unambiguous pairs, preserving both designs.
  const edits=new Map()
  for(const candidate of history){
    if(!candidate.requestTitle||candidate.digest||candidate.aliases||candidate.pending)continue
    const matches=history.filter(item=>item.digest&&!item.pending&&candidate.cast.name.startsWith(item.cast.name+' - '))
    if(matches.length===1){
      const [base]=matches
      edits.set(base,edits.has(base)?null:candidate)
    }
  }
  for(const [base,candidate] of edits){
    if(!candidate)continue
    const cast=creation({...candidate.cast,name:base.cast.name})
    if(!cast)continue
    base.pending={...candidate,cast}
    history.splice(history.indexOf(candidate),1)
  }
  return history
}

// The active record owns the original request and any exact recall aliases.
// Only the asset and generation metadata are replaced on approval.
export function resolveEdit(entry,accept){
  const {pending,...base}=entry
  if(!pending||!accept)return base
  const result={...pending,digest:base.digest}
  if(base.spellId)result.spellId=base.spellId
  if(base.transcript)result.transcript=base.transcript
  if(base.aliases)result.aliases=base.aliases
  if(base.original)result.original=true
  return result
}

export function exactSpell(history,digest){
  return digest&&history.find(h=>h.digest===digest||h.aliases?.includes(digest))
}

// Retain this particular ordering for the lifetime of a request. A match
// identifies one existing local design, never executable content from a model.
export function comparisonList(history,model,effort){
  const entries=history.filter(h=>h.brief?h.model===model&&h.effort===effort:!!h.digest)
  const library=entries.map(h=>({name:h.cast.name,spell:h.brief||'',burst:firstBurstDelay(h.cast.program)}))
  return {entries,library}
}

export function rememberSpell(history,entry,digest){
  const previous=digest&&history.find(h=>h.digest===digest)
  if(previous?.spellId)entry.spellId=previous.spellId
  const rest=history.filter(h=>h!==entry&&(!digest||h.digest!==digest))
  // A forced redraw of an alias removes just that association from the old spell.
  // Redrawing the primary request replaces the entire record, including aliases.
  if(digest){
    for(const old of rest){
      if(!old.aliases?.includes(digest))continue
      old.aliases=old.aliases.filter(d=>d!==digest)
      if(!old.aliases.length)delete old.aliases
    }
    if(entry.digest!==digest){
      if(!entry.digest)entry.digest=digest
      else entry.aliases=[digest,...(entry.aliases||[]).filter(d=>d!==digest)].slice(0,aliasLimit)
    }
  }
  return [entry,...rest].slice(0,limit)
}
