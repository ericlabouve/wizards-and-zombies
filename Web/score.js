import vesper from './Audio/vesper.adpcm'
import cinder from './Audio/cinder.adpcm'
import moonwell from './Audio/moonwell.adpcm'
import wayfarer from './Audio/wayfarer.adpcm'
import reliquary from './Audio/reliquary.adpcm'
import starling from './Audio/starling.adpcm'
import broodmother from './Audio/broodmother.adpcm'
import stormflight from './Audio/stormflight.adpcm'
import tempest from './Audio/tempest.adpcm'
import orrery from './Audio/orrery.adpcm'
import {embeddedBytes} from './embeddedBytes.js'
import {unpackStems} from './scoreCodec.mjs'

export const menuTrack=3, motherTrack=6, flightTrack=7, tempestTrack=8
const orreryTrack=9
export const realmTrack=(map,meadow=false)=>map===3?(meadow?5:4):map===4?orreryTrack:map
const library=[vesper,cinder,moonwell,wayfarer,reliquary,starling,broodmother,stormflight,tempest,orrery],buffers=[]
let voice,retiring,localStart,mode=2
try{const saved=localStorage.getItem('nightwardMusic');if(saved!==null&&['0','1','2'].includes(saved))mode=Number(saved)}catch{}
export const musicName=()=>['Off','Soft','Full'][mode]
export function changeMusic(){
  mode=(mode+2)%3
  try{localStorage.setItem('nightwardMusic',String(mode))}catch{}
}
// Only hosted pages have /music/ links. Local files and older bundles keep
// their embedded bytes and the original synchronous playback path.
const inline='data:audio/x-nightward-score;base64,'
const pending=new Map(),retryAt=[]
async function loadScore(map,url,priority){
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),90000)
  try{
    const response=await fetch(url,{mode:'same-origin',priority,signal:controller.signal})
    if(!response.ok||response.headers.get('content-type')!=='audio/x-nightward-score')throw Error('Score unavailable')
    const data=await response.arrayBuffer()
    if(!data.byteLength)throw Error('Empty score')
    // A late response must never start playback in a different scene.
    library[map]=new Uint8Array(data)
    return true
  }catch{
    retryAt[map]=performance.now()+5000
    return false
  }finally{
    clearTimeout(timeout)
  }
}
export function fetchScore(map,priority='low'){
  const src=library[map]
  if(!mode)return false
  if(typeof src!=='string'||!src.startsWith('/music/'))return true
  // Audio startup and repeated lobby selections can share a single transfer.
  if(pending.has(map))return pending.get(map)
  if(performance.now()<(retryAt[map]??0))return false
  const request=loadScore(map,src,priority).finally(()=>pending.delete(map))
  pending.set(map,request)
  return request
}
export function prepareScore(ctx,map,background=false){
  if(buffers[map])return true
  const src=library[map]
  if(typeof src==='string'&&src.startsWith('/music/')){
    fetchScore(map,background?'low':'auto')
    return false
  }
  const bytes=embeddedBytes(typeof src==='string'&&src.startsWith(inline)?src.slice(inline.length):src)
  const bed=ctx.createBuffer(1,bytes.length,24000),drums=ctx.createBuffer(1,bytes.length,24000)
  unpackStems(bytes,bed.getChannelData(0),drums.getChannelData(0))
  buffers[map]=[bed,drums]
  library[map]=null
  return true
}
function fade(group,time,seconds){
  if(!group)return
  for(const lane of group.lanes){
    if(lane.ended)continue
    const volume=lane.gain.gain
    if(volume.cancelAndHoldAtTime)volume.cancelAndHoldAtTime(time)
    else{
      const current=volume.value
      volume.cancelScheduledValues(time)
      volume.setValueAtTime(current,time)
    }
    volume.linearRampToValueAtTime(0,time+seconds)
    lane.source.stop(time+seconds+.005)
  }
}
function play(ctx,bus,map){
  const time=ctx.currentTime
  // A second transition can occur while the previous realm is still fading.
  fade(retiring,time,.022)
  retiring=voice
  fade(retiring,time,.35)
  const group={map,start:time+.025,lanes:[]}
  for(const buffer of buffers[map]){
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    const lane={source,gain,target:0,ended:false}
    group.lanes.push(lane)
    gain.gain.value=0;source.buffer=buffer;source.loop=true
    source.connect(gain).connect(bus);source.start(group.start)
    source.onended=()=>{
      source.disconnect();gain.disconnect();lane.ended=true
      if(retiring===group&&group.lanes.every(part=>part.ended))retiring=undefined
    }
  }
  voice=group
}
export function scoreFrame(ctx,bus,map,playing,paused,intensity,arrange){
  // Leave the previous loop playing until both new stems can start together.
  if((!voice||voice.map!==map)&&prepareScore(ctx,map))play(ctx,bus,map)
  const volume=[0,.40,.78][mode]*(paused?.35:playing?1:.80)
  // The ensemble is bundled locally and can play while the recorded
  // shore is streaming. A missing download must never silence a fight.
  const local=map===orreryTrack&&voice?.map!==orreryTrack&&arrange
  if(local){
    localStart??=ctx.currentTime+.025
    arrange(localStart,[volume,0])
  }else localStart=undefined
  if(!voice)return
  // The Orrery carries the low string ostinato on the percussion stem.
  const rhythm=voice.map===orreryTrack?.23+.68*intensity:.40+.47*intensity
  const levels=[volume,voice.map===menuTrack?volume*.55:playing&&!paused?volume*rhythm:0]
  if(voice.map===orreryTrack&&arrange)arrange(voice.start,levels)
  // A pause, mute or victory closes the live group. Don't let the bare
  // first-shore recording surface underneath those screens.
  else if(local||voice.map===orreryTrack)levels.fill(0)
  voice.lanes.forEach((lane,i)=>{
    if(lane.target===levels[i])return
    lane.target=levels[i]
    lane.gain.gain.setTargetAtTime(lane.target,ctx.currentTime,mode===0?.035:voice.map===orreryTrack&&!lane.target?.055:i===0?.18:.45)
  })
}
