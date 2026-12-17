// Progress is the scene preparation checklist, not elapsed time. Three's
// counter spans the life of the page, including spellbook previews.
const get=id=>document.getElementById(id)
const panel=get('loading'),title=get('loading-title'),stage=get('loading-stage')
const bar=get('loading-progress'),percent=get('loading-percent')
let completed=0,batch=null

function show(phase,label,value){
  panel.dataset.phase=phase
  if(stage.textContent!==label)stage.textContent=label
  bar.value=value
  percent.textContent=value+'%'
}

function advance(phase,label,value){
  batch=null
  show(phase,label,value)
}

function assetsProgress(){
  if(!batch||panel.hidden||!batch.total)return
  const done=completed-batch.start
  const total=batch.total+batch.extras
  const count=done+batch.extras-batch.pending
  // A model can enqueue additional texture work during decoding.
  const value=Math.max(bar.value,10+Math.floor(60*count/total))
  const label=done===batch.total&&batch.pending?'Loading '+batch.pendingName:'Loading assets'
  show('assets',label+' · '+count+' / '+total,value)
}

export const loading={
  check(){
    title.textContent='Entering the veil'
    advance('check','Checking game availability…',0)
  },
  begin(name){
    title.textContent=name
    advance('scene','Building the scene',5)
  },
  assets(chest,voices){
    const tasks=[chest,voices].filter(Boolean)
    const current=batch={start:completed,total:0,extras:tasks.length,pending:tasks.length,
      pendingName:voices?'dialogue':'the chest'}
    show('assets','Loading assets',10)
    for(const task of tasks)task.then(()=>{
      if(batch!==current)return
      current.pending--
      if(current.pending)current.pendingName=task===voices?'the chest':'dialogue'
      assetsProgress()
    },()=>{}) // The arena loader handles rejections.
  },
  progress(url,loaded,total){
    completed=loaded
    if(!batch)return
    batch.total=total-batch.start
    assetsProgress()
  },
  lighting(){advance('lighting','Preparing lighting',70)},
  shaders(){advance('shaders','Compiling shaders',78)},
  frame(){advance('frame','Rendering the first frame',92)},
  ready(room){
    if(!room)return advance('ready','Ready',100)
    if(room.phase==='play'&&!room.loadingScene)return advance('ready','Party ready',100)
    const total=room.players.length
    const ready=room.players.filter(p=>p.ready&&p.online).length
    advance('party','Waiting for the party · '+ready+' / '+total+' ready',96+Math.floor(3*ready/total))
  }
}
