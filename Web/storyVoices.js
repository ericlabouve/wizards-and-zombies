import court from './Audio/court.adpcm'
import {table as lines} from './Audio/court.json'
import score from './Audio/story.adpcm'
import {rate,table} from './Audio/story.json'
import {embeddedBytes,fetchAsset} from './embeddedBytes.js'
import {unpackStems} from './scoreCodec.mjs'

// Captions are the cue sheet. No model, speech service or installed voices
// are required on the player's machine.
let audio,bus,duck,room,bank,courtBank,voiceEnvelope
let current,source,buffer,started=0,offset=0,paused=false,finished=false

const hosted=score.startsWith('/voices/')
let preparing
// A failed request leaves captions and their durations intact. Retry on
// the next load, never halfway through the current line.
export async function prepareVoices(){
  if(!hosted||bank)return true
  preparing??=fetchAsset(score,'audio/x-nightward-voices').then(bytes=>{
    for(const lines of Object.values(table))for(const [offset,count] of Object.values(lines)){
      if(offset+count>bytes.length)throw Error('Incomplete dialogue')
    }
    bank=bytes
    return true
  }).catch(()=>false).finally(()=>{preparing=null})
  return preparing
}

export function voiceLength(speaker,line){
  const entry=table[speaker]?.[line]??lines[speaker]?.[line]
  return entry?entry[1]*2/rate:0
}

function decode([start,count,astral]){
  const bytes=astral?(courtBank??=embeddedBytes(court)):(bank??=embeddedBytes(score))
  const data=audio.createBuffer(1,count*2,rate),samples=data.getChannelData(0)
  unpackStems(bytes.subarray(start,start+count),samples.subarray(0,count),samples.subarray(count))
  // Cache a short-window envelope of the decoded dialogue. This uses the
  // dry recording so room echo and changes in game volume never move the jaw.
  const hop=Math.round(rate/50)
  voiceEnvelope=new Float32Array(Math.ceil(samples.length/hop))
  for(let i=0;i<voiceEnvelope.length;i++){
    const start=i*hop,end=Math.min(samples.length,start+hop)
    let power=0
    for(let j=start;j<end;j++)power+=samples[j]*samples[j]
    const level=Math.sqrt(power/(end-start))
    voiceEnvelope[i]=Math.min(1,Math.max(0,(level-.009)*6.8))
  }
  return data
}

// Lead the sound slightly to let the jaw settle into a vowel. Only the
// speaker moves, even while several copies of Aster are on screen.
export function asterVoice(){return activeAster?amplitude():0}
export function courtVoice(id){
  return current?.[2]&&activeSpeaker===({1:'Bell Prior',5:'Last Astronomer',6:'Last Hour'})[id]?amplitude():0
}
function amplitude(){
  if(!source||!current||!voiceEnvelope)return 0
  const t=(offset+audio.currentTime-started+.032)*50
  const i=Math.floor(t),a=voiceEnvelope[i]||0,b=voiceEnvelope[i+1]||0
  return a+(b-a)*(t-i)
}
let activeAster=false,activeSpeaker
function attenuate(on){
  if(duck)duck.gain.setTargetAtTime(on?.38:1,audio.currentTime,on?.03:.16)
}
function begin(){
  if(!audio||!current||source||paused||finished)return
  buffer??=decode(current)
  if(offset>=buffer.duration){finished=true;return}
  started=audio.currentTime
  const reading=source=audio.createBufferSource()
  source.buffer=buffer
  source.connect(bus)
  source.onended=()=>{
    if(source!==reading)return
    reading.disconnect();source=null;finished=true;buffer=null
    attenuate(false)
  }
  attenuate(true)
  source.start(started,offset)
}
function interrupt(){
  if(!source)return
  source.onended=null
  source.stop();source.disconnect();source=null
  attenuate(false)
}

export function connectVoices(context,master,musicDucker,reflections){
  audio=context;duck=musicDucker
  bus=audio.createGain();bus.connect(master)
  room=audio.createGain();bus.connect(room);room.connect(reflections)
  begin()
}

export function stopVoice(){
  interrupt()
  current=null;buffer=null;offset=0;finished=false
}

export function voiceLine(speaker,line){
  const entry=table[speaker]?.[line]??lines[speaker]?.[line]
  if(current===entry||(!entry&&!current))return
  stopVoice()
  if(!entry||(hosted&&!bank&&!entry[2]))return
  current=entry;activeSpeaker=speaker;activeAster=speaker==='Aster'
  // Aster carries a longer room return. Keep the lead voice clear in
  // flight, when both the score and the neighbouring gusts peak.
  if(bus){
    bus.gain.value=1.16
    room.gain.value=speaker==='Aster'?.81:entry[2]?.59:.29
  }
  begin()
}

export function pauseVoice(hold){
  if(hold===paused)return
  paused=hold
  if(hold){
    if(source)offset+=audio.currentTime-started
    interrupt()
  }else begin()
}
