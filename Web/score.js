import vesper from './Audio/vesper.adpcm'
import cinder from './Audio/cinder.adpcm'
import moonwell from './Audio/moonwell.adpcm'
import wayfarer from './Audio/wayfarer.adpcm'
import reliquary from './Audio/reliquary.adpcm'
import starling from './Audio/starling.adpcm'
import broodmother from './Audio/broodmother.adpcm'
import stormflight from './Audio/stormflight.adpcm'
import tempest from './Audio/tempest.adpcm'
import {embeddedBytes} from './embeddedBytes.js'
import {unpackStems} from './scoreCodec.mjs'

export const menuTrack=3, motherTrack=6, flightTrack=7, tempestTrack=8
export const realmTrack=(map,meadow=false)=>map===3?(meadow?5:4):map
const library=[vesper,cinder,moonwell,wayfarer,reliquary,starling,broodmother,stormflight,tempest],buffers=[]
let voice,retiring,mode=2
try{const saved=localStorage.getItem('nightwardMusic');if(saved!==null&&['0','1','2'].includes(saved))mode=Number(saved)}catch{}
export const musicName=()=>['Off','Soft','Full'][mode]
export function changeMusic(){
  mode=(mode+2)%3
  try{localStorage.setItem('nightwardMusic',String(mode))}catch{}
}
export function prepareScore(ctx,map){
  if(!buffers[map]){
    const bytes=embeddedBytes(library[map])
    const bed=ctx.createBuffer(1,bytes.length,24000),drums=ctx.createBuffer(1,bytes.length,24000)
    unpackStems(bytes,bed.getChannelData(0),drums.getChannelData(0))
    buffers[map]=[bed,drums]
  }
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
  prepareScore(ctx,map)
  const time=ctx.currentTime
  // A second transition can occur while the previous realm is still fading.
  fade(retiring,time,.022)
  retiring=voice
  fade(retiring,time,.35)
  const group={map,lanes:[]}
  for(const buffer of buffers[map]){
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    const lane={source,gain,target:0,ended:false}
    group.lanes.push(lane)
    gain.gain.value=0;source.buffer=buffer;source.loop=true
    source.connect(gain).connect(bus);source.start(time+.025)
    source.onended=()=>{
      source.disconnect();gain.disconnect();lane.ended=true
      if(retiring===group&&group.lanes.every(part=>part.ended))retiring=undefined
    }
  }
  voice=group
}
export function scoreFrame(ctx,bus,map,playing,paused,intensity){
  if(!voice||voice.map!==map)play(ctx,bus,map)
  const volume=[0,.40,.78][mode]*(paused?.35:playing?1:.80)
  const levels=[volume,map===menuTrack?volume*.55:playing&&!paused?volume*(.40+.47*intensity):0]
  voice.lanes.forEach((lane,i)=>{
    if(lane.target===levels[i])return
    lane.target=levels[i]
    lane.gain.gain.setTargetAtTime(lane.target,ctx.currentTime,mode===0?.035:i===0?.18:.45)
  })
}
