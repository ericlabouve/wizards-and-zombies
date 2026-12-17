// The workshop owns the artwork. A profile owns only its ordered list of
// learned spell IDs and its current selection. Neither goes on the wire.
export function godLoadout(player,history){
  const key='nightwardGodSpells.'+player
  let saved
  try{saved=JSON.parse(localStorage[key])}catch{}
  const byId=new Map(history.filter(h=>h.spellId).map(h=>[h.spellId,h]))
  const ids=Array.isArray(saved?.ids)?[...new Set(saved.ids.filter(id=>byId.has(id)))]:[]
  const entries=ids.map(id=>byId.get(id))
  const index=Math.max(0,ids.indexOf(saved?.selected))
  function select(entry){
    if(!entry?.spellId)return false
    if(!ids.includes(entry.spellId))ids.push(entry.spellId)
    try{
      localStorage[key]=JSON.stringify({ids,selected:entry.spellId})
      return true
    }catch{return false}
  }
  return {entries,index,select}
}

// Distinguish a released tap from a hold even if the microphone fails or
// stops itself. A press that began outside gameplay never becomes a cast.
export function godButtons(){
  let down=false,direction=0,since=null
  return (active,buttons,layout,now)=>{
    const pressed=action=>!!buttons?.[Number(layout[action].slice(3))]
    const next=pressed('summon')
    const step=Number(pressed('godNext'))-Number(pressed('godPrev'))
    let event
    if(!active||!buttons)since=null
    else if(next&&!down)since=now
    else if(next&&since!==null&&now-since>=300){
      since=null
      event='hold'
    }else if(!next&&down){
      event=since!==null&&now-since<300?'tap':'release'
      since=null
    }else if(step&&step!==direction)event=step
    down=next
    direction=step
    return event
  }
}
