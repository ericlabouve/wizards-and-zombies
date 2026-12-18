import stormflight from './Art/Selection/stormflight.webp'
import starling from './Art/Selection/starling.webp'
import meadow from './adventureMeadowLayout.json'
import abbey from './Art/Selection/level0.webp'
import mountPyre from './Art/Selection/level1.webp'
import orrery from './Art/Selection/level4.webp'
import grove from './Art/Selection/level2.webp'
import elara from './Art/Selection/hero0.webp'
import orren from './Art/Selection/hero1.webp'
import ivara from './Art/Selection/hero2.webp'
import sable from './Art/Selection/hero3.webp'
import duo01 from './Art/Selection/duo01.webp'
import duo02 from './Art/Selection/duo02.webp'
import duo03 from './Art/Selection/duo03.webp'
import duo12 from './Art/Selection/duo12.webp'
import duo13 from './Art/Selection/duo13.webp'
import duo23 from './Art/Selection/duo23.webp'
import trio012 from './Art/Selection/trio012.webp'
import trio013 from './Art/Selection/trio013.webp'
import trio023 from './Art/Selection/trio023.webp'
import trio123 from './Art/Selection/trio123.webp'
import quartet from './Art/Selection/quartet.webp'
import heroes from './magic.json'
import maps from './endlessMaps.js'
const levels=[abbey,mountPyre,grove,starling,orrery,stormflight]
const art=document.getElementById('selectionArt'),scene=document.getElementById('selectionLevel')
let figure=document.getElementById('selectionHero')
const party=document.getElementById('selectionParty')
let pair=document.getElementById('selectionPair')
const captions=[...document.querySelectorAll('#partyCaptions .party-caption')]
const portraits={0:elara,1:orren,2:ivara,3:sable}
const paintings={'01':duo01,'02':duo02,'03':duo03,'12':duo12,'13':duo13,'23':duo23,
  '012':trio012,'013':trio013,'023':trio023,'123':trio123,'0123':quartet}
let previousMap=-1

// Reuse the decoded image node itself. In particular, do not assign src
// again on a hosted page whose resources require cache revalidation.
const cache=new Map()
let queue=[],running=0
function portrait(key,visible){
  if(cache.has(key)){
    const image=cache.get(key)
    if(visible)image.fetchPriority='high'
    return image
  }
  const image=new Image()
  cache.set(key,image)
  image.alt=''
  image.decoding='async'
  image.fetchPriority=visible?'high':'low'
  image.dataset.ready='pending'
  image.src=portraits[key]||paintings[key]
  if(!visible)running++
  image.decode().then(()=>{
    image.dataset.ready='true'
  }).catch(()=>{
    // An abandoned request must not invalidate a later retry.
    image.dataset.ready='failed'
    if(cache.get(key)===image)cache.delete(key)
  }).finally(()=>{
    if(!visible){running--;pump()}
  })
  return image
}
function pump(){
  if(document.hidden)return
  while(running<2&&queue.length)portrait(queue.shift(),false)
}
document.addEventListener('visibilitychange',pump)
export function warmPortraits(count,picks=[],gathering=false){
  queue=[]
  // Release unrelated portraits after locking a large roster, and all
  // menu art when the arena starts. No cached image owns a player name.
  if(!count||count>=3&&!gathering){
    for(const [key,image] of cache){
      if(key.length===count)continue
      image.removeAttribute('src')
      cache.delete(key)
    }
    if(!count)return
  }
  const link=navigator.connection
  if(link?.saveData||['slow-2g','2g'].includes(link?.effectiveType))return
  const singles=Object.keys(portraits)
  if(count>=3){
    const current=[...picks].sort().join('')
    // During arrival the party can change size. Prioritize just this lineup.
    queue=[current]
    if(count===3&&!gathering)queue.push(...Object.keys(paintings).filter(k=>k.length===3&&k!==current))
  }else if(count===2){
    // Favor pairings containing the wizards already chosen by this party.
    const score=key=>picks.reduce((n,id)=>n+Number(key.includes(String(id))),0)
    const pairs=Object.keys(paintings).filter(key=>key.length===2).sort((a,b)=>score(b)-score(a))
    queue=pairs.filter(key=>score(key)>0).concat(singles,pairs.filter(key=>score(key)===0))
  }else queue=singles
  queue=queue.filter(key=>!cache.has(key))
  pump()
}
function display(element,key){
  const next=portrait(key,true)
  if(next!==element){
    next.id=element.id
    next.hidden=false
    element.replaceWith(next)
  }
  return next
}
export function preview(active,picks,map,players=null){
  art.hidden=!active
  document.body.classList.toggle('choosing',active)
  if(!active)return
  if(map!==previousMap){scene.src=levels[map];previousMap=map}
  const ids=picks.filter(id=>id>=0&&id<heroes.length)
  const place=map===5?'Storm Peak':map===3?meadow.name:maps[map].name
  party.hidden=ids.length<2
  figure.hidden=ids.length!==1
  if(ids.length<2){
    if(ids.length)figure=display(figure,String(ids[0]))
    art.setAttribute('aria-label',ids.length?(picks[0]===ids[0]?'':'Player 2, ')+heroes[ids[0]].name+' in '+place:place)
    return
  }
  // Duos mirror to follow seat order. Larger groups keep the composition
  // fixed and move the player names to match the wizards in the painting.
  const key=[...ids].sort().join('')
  const order=ids.length===2?ids:[...key].map(Number)
  pair=display(pair,key)
  pair.style.transform=ids.length===2&&ids[0]>ids[1]?'scaleX(-1)':'none'
  pair.dataset.painting=key
  party.classList.toggle('group',ids.length>2)
  const roster=[]
  captions.forEach((label,i)=>{
    const id=order[i]
    label.hidden=id===undefined
    if(label.hidden){
      delete pair.dataset['p'+(i+1)]
      return
    }
    const name=players?players.find(p=>p.hero===id).name:'Player '+(i+1)
    pair.dataset['p'+(i+1)]=String(id)
    label.firstElementChild.textContent=name
    label.firstElementChild.title=name
    label.lastElementChild.textContent=heroes[id].name
    label.style.setProperty('--school',heroes[id].color)
    roster.push(name+', '+heroes[id].name)
  })
  art.setAttribute('aria-label',roster.join(' · ')+' in '+place)
}
