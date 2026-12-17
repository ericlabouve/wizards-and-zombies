import {readSpells} from './spellLibrary.mjs'

// Only personal-launcher pages opt in. The browser remains a playable cache.
// Queue per-record changes durably so closing a tab cannot lose an edit.
export function sharedLibrary(library,apply,status){
  const prefix=library+'.outbox.',migrated=library+'.imported'
  let revision='',running=false,again=false
  const pending=()=>Object.keys(localStorage).filter(k=>k.startsWith(prefix)).sort()
  function enqueue(changes,migrate=false){
    if(!changes.length&&!migrate)return
    const key=prefix+Date.now()+'-'+crypto.randomUUID()
    localStorage.setItem(key,JSON.stringify({changes,migrate}))
  }
  function write(previous,entries){
    const old=new Map(previous.map(e=>[e.spellId,e]))
    const changes=[]
    for(const entry of entries){
      const before=old.get(entry.spellId)||null
      old.delete(entry.spellId)
      if(JSON.stringify(before)!==JSON.stringify(entry))changes.push([before,entry])
    }
    for(const removed of old.values())changes.unshift([removed,null])
    if(!changes.length)return
    enqueue(changes)
    queueMicrotask(sync)
  }
  async function flush(){
    do{
      again=false
      const key=pending()[0]
      const body=key?localStorage.getItem(key):JSON.stringify({changes:[],revision})
      if(!body)continue
      const res=await fetch('/spell-library',{method:'POST',headers:{'Content-Type':'application/json'},
        body,signal:AbortSignal.timeout(12000),cache:'no-store'})
      if(res.status===204){status('');continue}
      if(res.status===409){status('Library full · awaiting sync');return}
      if(!res.ok)throw Error('Could not sync library')
      const result=await res.json()
      if(result.conflict){
        // Keep a recovery copy of a stale edit, without reviving a deleted spell.
        localStorage.setItem(library+'.conflict',body)
      }
      if(key)localStorage.removeItem(key)
      if(pending().length){again=true;continue}
      const entries=readSpells(result.entries)
      apply(entries)
      revision=result.revision
      status(result.conflict?'Conflicting edit saved locally':'')
    }while(again)
  }
  async function sync(){
    if(running){again=true;return}
    running=true
    try{
      if(navigator.locks)await navigator.locks.request(library+'.sync',flush)
      else await flush()
    }catch{status('Offline · retrying sync')}
    finally{running=false}
  }
  function start(entries){
    try{
      if(!localStorage.getItem(migrated)){
        for(const entry of entries)entry.spellId||=crypto.randomUUID()
        if(entries.length){
          localStorage.setItem(library,JSON.stringify(entries))
          enqueue(entries.slice().reverse().map(entry=>[null,entry]),true)
        }
        localStorage.setItem(migrated,'1')
      }
      sync()
      window.addEventListener('focus',sync)
      setInterval(()=>{if(!document.hidden)sync()},5000)
    }catch{status('Storage unavailable')}
  }
  return {start,write}
}
