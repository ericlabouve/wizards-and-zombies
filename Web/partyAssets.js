import {loadChest} from './effects.js'
import {prepareVoices} from './storyVoices.js'
import {fetchScore,musicName,realmTrack,motherTrack,flightTrack,tempestTrack} from './score.js'
import {actorImages} from './actors.js'
import {portraits} from './illustratedGrips.js'
import floor from './Art/abbey-floor.jpg'
import floorNormal from './Art/abbey-floor-normal.jpg'
import abbey from './Art/abbey-horizon.jpg'
import forestFloor from './Art/forest-floor.jpg'
import forestEarth from './Art/forest-earth.webp'
import forest from './Art/forest-horizon.jpg'
import wall from './Art/stone-wall.jpg'
import wallNormal from './Art/stone-wall-normal.jpg'
import iron from './Art/rusty-iron.jpg'
import ironNormal from './Art/rusty-iron-normal.jpg'
import bark from './Art/tree-bark.jpg'
import barkNormal from './Art/tree-bark-normal.jpg'
import stone from './Art/carved-stone.jpg'
import stoneNormal from './Art/carved-stone-normal.jpg'
import foliage from './Art/foliage.png'
import rock from './Art/forest-schist.jpg'
import rockNormal from './Art/forest-schist-normal.jpg'
import flora from './Art/meadow-flora.png'
import elder from './Art/elder-bark.jpg'
import elderNormal from './Art/elder-bark-normal.jpg'
import trail from './Art/meadow-trail.jpg'
import trailNormal from './Art/trail-earth.webp'
import turf from './Art/meadow-turf.jpg'
import pasture from './Art/pasture-earth.webp'
import meadow from './Art/meadow-horizon.jpg'
import skyline from './Art/meadow-skyline.webp'
import sign from './Art/meadow-sign.jpg'
import oak from './Art/woodland-bark-01.jpg'
import pine from './Art/woodland-bark-02.jpg'
import oakLeaves from './Art/woodland-crown-01.webp'
import pineLeaves from './Art/woodland-crown-02.webp'
import centaur from '../Content/Data/centaur.jpg'
import scales from '../Content/Data/dragon.jpg'
import scalesNormal from '../Content/Data/dragon_normal.jpg'
import skin from './Art/grasp-skin.jpg'
import relief from './Art/grasp-relief.jpg'
import implementsArt from './Art/implement-surfaces.png'
import gems from './Art/mineral-inclusions.png'

// Reuse the renderer's bundled URLs. Only fetch what's used on entry to this
// destination, including the selected party and this device's hand style.
function resources(map,chapter,ids,grip){
  const survival=map!==3,ground=survival||chapter===1
  const jobs=[survival?loadChest:prepareVoices]
  if(ground||chapter>=3)jobs.push(foliage,stone,stoneNormal)
  if(survival){
    jobs.push(wall,centaur,iron,bark,wallNormal,ironNormal,barkNormal)
    if(map===0)jobs.push(floor,abbey,floorNormal)
    if(map===2)jobs.push(forestFloor,forest,forestEarth,trail,trailNormal)
    jobs.push(...actorImages(4),...actorImages(5),...actorImages(6))
  }else if(chapter!==2){
    jobs.push(flora,turf,meadow)
    if(ground)jobs.push(trail,pasture,trailNormal,skyline,sign,...actorImages(4))
    else jobs.push(floor,floorNormal,...actorImages(6))
  }
  if(map!==0&&(ground||chapter>=3))jobs.push(rock,rockNormal)
  if(map===2||map===3&&chapter!==2)jobs.push(oakLeaves,pineLeaves,oak,pine,elder,elderNormal)
  if(survival||chapter===2)jobs.push(scales,scalesNormal)
  if(ground)jobs.push(...(grip<0?[skin,relief,implementsArt,gems]:[portraits[grip]]))
  else jobs.push(...actorImages(-1))
  for(const id of ids)jobs.push(...actorImages(id))
  const tracks=survival?[realmTrack(map),motherTrack]:ground?[realmTrack(map,true)]:[flightTrack,tempestTrack]
  if(musicName()!=='Off')for(const track of tracks)jobs.push(()=>fetchScore(track))
  // Embedded art arrived with the page. Count each hosted URL only once.
  return new Set(jobs.filter(job=>typeof job==='function'||job?.startsWith('/art/')))
}

// Pin the selected images until TextureLoader has consumed them. Matching
// its CORS mode lets Chrome coalesce a pending request when Start is pressed.
// Never make these speculative jobs part of the scene's loading barrier.
const images=new Map()
let timer,key,queue=[],busy=0,progress=null
export const lobbyProgress=()=>progress&&{...progress}
function changed(){
  window.dispatchEvent(new Event('nightward-progress'))
}
function warmImage(url){
  if(images.has(url))return images.get(url).ready
  const image=new Image()
  const ready=new Promise(resolve=>{
    image.crossOrigin='anonymous'
    image.fetchPriority='low'
    image.onload=()=>resolve(true)
    image.onerror=()=>resolve(false)
    image.src=url
  }).then(ok=>{
    image.onload=image.onerror=null
    if(!ok&&images.get(url)?.image===image)images.delete(url)
    return ok
  })
  images.set(url,{image,ready})
  return ready
}
async function run(job,batch){
  let ok=false
  try{
    ok=await (typeof job==='function'?job():warmImage(job))
  }catch{
    // Optional downloads may fail. The scene loaders can retry on entry.
  }finally{
    busy--
    // A previous selection may still be loading, even after switching back.
    if(batch===progress){
      if(ok)batch.done++
      else batch.failed++
      changed()
    }
    pump()
  }
}
function pump(){
  while(busy<3&&queue.length){
    busy++
    run(queue.shift(),progress)
  }
}
export function stopWarming(keepImages=false){
  clearTimeout(timer)
  key=null;queue=[]
  if(!keepImages)images.clear()
  if(progress){progress=null;changed()}
}
export function warmLobby(map,chapter,ids,grip){
  if(!foliage.startsWith('/art/'))return stopWarming()
  const link=navigator.connection
  const skipped=!!link?.saveData||['slow-2g','2g'].includes(link?.effectiveType)
  const next=[map,chapter,grip,musicName()!=='Off',skipped,...ids].join()
  if(next===key)return
  clearTimeout(timer)
  key=next;queue=[]
  const jobs=skipped?new Set():resources(map,chapter,ids,grip)
  progress={total:jobs.size,done:0,failed:0,skipped}
  if(skipped)images.clear()
  else timer=setTimeout(()=>{
    queue=[...jobs]
    for(const url of images.keys())if(!jobs.has(url))images.delete(url)
    pump()
  },500)
  changed()
}
