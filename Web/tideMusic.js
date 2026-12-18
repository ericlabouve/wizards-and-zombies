import {tideVoices} from './tideMusicVoices.js'
import {movement,writeBar} from './tideBook.js'

const {max,min,floor}=Math
const melody=[.78,.46,.74,.51,.68,.54]

// Finite stereo reflections keep the harp close on the first shore and
// hang the choir above the water. Every return closes with the dry group.
function ensemble(ctx,bus,score,start){
  const output=ctx.createGain(),send=ctx.createGain(),notes=new Set()
  output.gain.value=0
  output.connect(bus)
  const beat=60/score.bpm
  const wide=score.zone===1||score.scene==='heal'
  for(const [time,level,pan] of wide?[[1.5,.205,-.67],[3,.184,.65],[5,.098,-.38]]:
      [[.455,.119,-.42],[1.5,.151,.49]]){
    const delay=ctx.createDelay(3),filter=ctx.createBiquadFilter()
    const gain=ctx.createGain(),side=ctx.createStereoPanner()
    delay.delayTime.value=time*beat;gain.gain.value=level
    side.pan.value=pan;filter.frequency.value=wide?2050:1420
    send.connect(delay).connect(filter).connect(gain).connect(side).connect(output)
  }
  return {output,send,notes,id:score.id,beat,start,nextBar:0,queue:[],target:0}
}

function play(ctx,bank,group,e,pressure,late=0){
  const instrument=bank[e.part]
  const power=e.accent?pressure:1
  if(!power||group.notes.size>=20)return
  const at=max(group.start+e.beat*group.beat,ctx.currentTime+.002),pitch=2**((e.key-instrument.key)/12)
  const length=min(e.span*group.beat,instrument.buffer.duration/pitch-.008)-late
  if(length<=.01)return
  const source=ctx.createBufferSource(),gain=ctx.createGain(),side=ctx.createStereoPanner()
  source.buffer=instrument.buffer;source.playbackRate.value=pitch
  if(e.part==='glass'||e.part==='wire'){
    source.detune.setValueAtTime(e.part==='glass'?-25:13,at)
    source.detune.linearRampToValueAtTime(0,at+min(length*.25,.145))
  }
  const peak=e.volume*power,attack=min(instrument.attack,length*.46)
  const a=gain.gain
  a.setValueAtTime(0,at)
  a.linearRampToValueAtTime(peak,at+attack)
  a.linearRampToValueAtTime(.94*peak,at+length-min(length*.43,.271))
  a.linearRampToValueAtTime(0,at+length)
  side.pan.value=e.pan
  source.connect(gain).connect(side).connect(group.output)
  if(e.part!=='press'&&e.part!=='wire'&&e.part!=='hide'&&e.part!=='rim')side.connect(group.send)
  group.notes.add(source)
  source.onended=()=>{
    source.disconnect();gain.disconnect();side.disconnect()
    group.notes.delete(source)
    if(group.retired&&!group.notes.size)group.output.disconnect()
  }
  source.start(at,late*pitch)
  source.stop(at+length+.005)
}

export function tideMusic(ctx,bus){
  const bank=tideVoices(ctx)
  let group
  function stop(fade=.012){
    if(!group)return
    const now=ctx.currentTime
    group.retired=true
    group.output.gain.setTargetAtTime(0,now,fade)
    for(const note of group.notes)note.stop(now+fade*6)
    if(!group.notes.size)group.output.disconnect()
    group=null
  }
  function frame(start,levels,d,tension){
    const level=levels[0],now=ctx.currentTime
    const score=level&&movement(d)
    if(!score){
      // The existing passage and fall effects carry the unmetered cuts.
      levels[0]*=d[3281]>0&&!d[3412]&&!d[3456]?.23:0
      levels[1]=0
      stop()
      return
    }
    const {recorded,round,zone,scene,progress,meter}=score
    const length=meter*60/score.bpm
    const clock=recorded?start:scene?now-progress*score.changes.length*length:now+.008
    const enter=!group||group.id!==score.id||recorded&&group.start!==start||scene&&Math.abs(group.start-clock)>.38
    if(enter){
      stop(.044)
      group=ensemble(ctx,bus,score,clock)
    }
    const elapsed=max(0,now-group.start),index=floor(elapsed/length)
    const state=d[1850],battle=!!round&&!scene
    const mini=!!d[3262]||d[3427]>0&&d[3427]<7
    const warning=state===4||d[3262]&&d[3263]===1
    const lowCall=warning&&(d[3233]===2||d[3233]===6)
    const reveal=state===11||state===12
    const blend=reveal?.62:d[3282]>0?.69:1
    // Only the first beach uses the original recording. Other movements
    // have independent keys and tempos; never fade the loop back on pause.
    levels[0]*=recorded?melody[floor(index%48/8)]*blend:0
    levels[1]*=recorded?(.77+.13*tension)*blend:0
    const wounded=battle&&d[1855]<.36*d[1856]
    const gain=scene?(scene==='clear'?.95:scene==='heal'?1.57:1.31):
      battle?(score.echo?1.73:1.62)+(wounded?.09:0):
      recorded?1.19:zone===2?1.29:1.48
    const coda=scene==='heal'?min(1,max(0,(1-progress)*9)):1
    const volume=level*gain*blend*coda*(lowCall?.37:warning?.57:1)
    if(group.target!==volume){
      group.target=volume
      group.output.gain.setTargetAtTime(volume,now,warning?.032:battle?.043:.095)
    }

    // The frame runs at 10 Hz. Drop missed notes after a stall. A court
    // entrance interrupts the old queue even halfway through a measure.
    const until=elapsed+.283
    if(group.nextBar<index){group.nextBar=index;group.queue.length=0}
    while(group.nextBar*length<until)group.queue.push(...writeBar(score,group.nextBar++))
    const pressure=warning?0:battle?(wounded?1:.74):mini?1:max(0,tension)*.42
    while(group.queue.length&&group.queue[0].beat*group.beat<until){
      const e=group.queue.shift(),late=elapsed-e.beat*group.beat
      if(late<=.034)play(ctx,bank,group,e,pressure)
      // Resume a sustained film chord even halfway through its bar.
      // Skip expired attacks, including all percussion before a seek.
      else if(enter&&scene&&e.span>=3&&e.part!=='hide')play(ctx,bank,group,e,pressure,late)
    }
  }
  return {frame,stop}
}
