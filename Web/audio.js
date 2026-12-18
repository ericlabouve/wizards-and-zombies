import {tideMusic} from './tideMusic.js'
import {createOrreryAudio} from './orreryAudio.js'
import {connectVoices,pauseVoice} from './storyVoices.js'
import {scoreFrame,prepareScore,menuTrack,realmTrack,motherTrack,flightTrack,tempestTrack} from './score.js'
import dragonCall from '../Content/Data/dragon-wake.pcm'
import ascent from '../Content/Data/dragon-ascent.pcm'
import scream from '../Content/Data/horde-scream.pcm'
import descent from '../Content/Data/mother-descent.pcm'
import landing from '../Content/Data/mother-landing.pcm'
import claw from '../Content/Data/mother-claw.pcm'
import {embeddedBytes} from './embeddedBytes.js'
let audio, master, noise, mix, musicBus, reflections, fieldBus
const encounterSamples={dragonWake:dragonCall,dragonFled:ascent,hordeScream:scream,
  motherArrival:descent,motherLanded:landing,dragonClaw:claw}
const encounterLevel={dragonWake:.96,dragonFled:.78,hordeScream:.87,
  motherArrival:.76,motherLanded:.83,dragonClaw:.73}
let courtAudio,courtDucker,tideScore
function orrery(){
  return courtAudio??=createOrreryAudio(audio,master,reflections,noise,courtDucker.gain)
}
let nearestThreat=0
let muted=false
export function wake(){
  if(!window.AudioContext)return
  if(!audio){
    audio=new AudioContext()
    master=audio.createGain()
    master.gain.value=.55
    mix=audio.createDynamicsCompressor()
    mix.threshold.value=-13;mix.knee.value=12;mix.ratio.value=3
    master.connect(mix);mix.connect(audio.destination)
    const musicDucker=audio.createGain()
    // Independent envelopes keep a wand release or line of dialogue
    // from cancelling the musical dip underneath an attack warning.
    courtDucker=audio.createGain()
    musicBus=audio.createGain();musicBus.connect(courtDucker).connect(musicDucker).connect(master)
    fieldBus=audio.createGain();fieldBus.gain.value=0;fieldBus.connect(master)
    reflections=audio.createGain();reflections.gain.value=.14
    // Short, decorrelated room reflections leave the direct spell transient intact.
    for(const [seconds,pan] of [[.083,-.62],[.146,.55]]){
      const delay=audio.createDelay(.25),colour=audio.createBiquadFilter(),position=audio.createStereoPanner()
      delay.delayTime.value=seconds;colour.type='lowpass';colour.frequency.value=2300
      position.pan.value=pan;reflections.connect(delay).connect(colour).connect(position).connect(master)
    }
    connectVoices(audio,master,musicDucker,reflections)
    if(muted||document.hidden)master.gain.value=0
    noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
    const a=noise.getChannelData(0)
    for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
  }
  if(audio.state==='suspended')audio.resume().catch(()=>{})
}
export function prepareFlightAudio(){
  if(!audio)return
  prepareScore(audio,flightTrack)
  prepareScore(audio,tempestTrack)
}
export function prepareAudio(map,meadow=false){
  if(!audio)return
  courtAudio?.stop()
  tideScore?.stop()
  if(map===4){orrery();tideScore??=tideMusic(audio,musicBus)}
  prepareScore(audio,realmTrack(map,meadow))
  const surface=meadow?3:map===3?0:map
  sample('step'+surface);sample('room'+surface);sample('groan')
  if(map!==3){
    if(map!==4)prepareScore(audio,motherTrack,true)
    sample('hoof'+surface)
    for(const cue of Object.keys(encounterSamples))sample(cue)
  }
  if(meadow){sample('bird0');sample('bird1')}
}
export function mute(){
  muted=!muted
  if(muted){courtAudio?.stop();tideWash(Infinity);tideScore?.stop()}
  if(master)master.gain.setTargetAtTime(muted||document.hidden?0:.55,audio.currentTime,.025)
  return muted
}
function note(freq,end,length,volume,delay=0,type='sine'){
  if(!audio||muted)return
  const t=audio.currentTime+delay
  const v=audio.createGain()
  v.gain.setValueAtTime(0,t)
  v.gain.linearRampToValueAtTime(volume,t+.012)
  v.gain.exponentialRampToValueAtTime(.0001,t+length)
  v.connect(master);v.connect(reflections)
  const o=type==='noise'?audio.createBufferSource():audio.createOscillator()
  if(type==='noise'){
    const f=audio.createBiquadFilter()
    f.type='bandpass'
    f.frequency.setValueAtTime(freq,t)
    f.frequency.exponentialRampToValueAtTime(end,t+length)
    o.buffer=noise
    o.connect(f).connect(v)
  }else{
    o.type=type
    o.frequency.setValueAtTime(freq,t)
    o.frequency.exponentialRampToValueAtTime(end,t+length)
    o.connect(v)
  }
  o.onended=()=>{o.disconnect();v.disconnect()}
  o.start(t);o.stop(t+length)
}
// Cap dense co-op bursts without dropping the first tap of either cue.
let lastPuff=-1,lastCatch=-1
const lastImpact={jab:-1,hook:-1}
function ringBell(delay){
  // A slightly detuned pair of partials gives the bell its beating sustain.
  note(830,827,1.18,.105,delay)
  note(838,835,.92,.071,delay)
  note(1342,1338,.55,.065,delay)
  note(2170,2160,.28,.046,delay)
  note(3700,1210,.089,.15,delay,'noise')
}
// The volume follows time to contact, including when the player changes
// direction. Only one filter and source are needed for a whole crossing.
let wash
export function tideWash(seconds){
  if(!audio)return
  const time=audio.currentTime
  if(!(seconds>0&&seconds<4)||muted||document.hidden){
    if(wash){
      wash.level.gain.setTargetAtTime(0,time,.102)
      wash.source.stop(time+.64)
      wash=null
    }
    return
  }
  if(!wash){
    const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),level=audio.createGain()
    level.gain.value=0;filter.frequency.value=160
    source.buffer=noise;source.loop=true
    source.connect(filter).connect(level).connect(fieldBus)
    source.onended=()=>{source.disconnect();filter.disconnect();level.disconnect()}
    source.start()
    wash={source,filter,level,next:0}
  }
  if(time<wash.next)return
  const amount=(1-seconds*.25)**2
  wash.next=time+.045
  wash.level.gain.setTargetAtTime(.214*amount,time,.087)
  wash.filter.frequency.setTargetAtTime(160+2180*amount,time,.095)
}
export function sound(event,tone=0,duration=.25,kind='bolt'){
  if(event.startsWith('court')||event.startsWith('diver')||event.startsWith('orrery')){
    if(audio?.state==='running'&&!muted&&!document.hidden)orrery().cue(event,tone,duration)
    return
  }
  if(event==='quake'||event==='eruption'||event==='rootSnap'){
    if(!audio||muted)return
    if(event==='rootSnap'){
      for(let j=0;j<6;j++)note(930+j*135,86,.13+j*.04,.23,j*.069,'noise')
      note(146,36,.66,.24,.12,'triangle')
    }else if(event==='quake'){
      for(let j=0;j<7;j++)note(103+j*19,36,.65,.13+.028*j,.30*j,'noise')
      note(61,33,2.15,.32)
    }else{
      note(86,28,2.67,tone===5?.54:.41,.4)
      note(2750,160,2.2,.41,.50,'noise')
      for(let j=0;j<12;j++)note(430+j*113,76,.37,.13,.47+j*.16,'noise')
    }
    return
  }
  if(event==='jab'||event==='hook'){
    if(!audio||muted||audio.currentTime-lastImpact[event]<.035)return
    lastImpact[event]=audio.currentTime
    const side=event==='jab'?-1:1
    // Render one sample per hand and vary playback slightly across a flurry.
    spatial(event,.52,side*.28,1+.061*Math.sin(audio.currentTime*144.3))
    return
  }
  if(event==='bell'){ringBell(0);return}
  if(event==='knockout'){
    if(!audio||muted)return
    spatial('hook',.69,0,.75,.045)
    note(123,34,.58,.29,.065,'triangle')
    note(640,87,.48,.38,.082,'noise')
    ringBell(.34);ringBell(.56)
    return
  }
  if(event==='catch'){
    if(!audio||muted||audio.currentTime-lastCatch<.032)return
    lastCatch=audio.currentTime
    // Two bright pitches and the quick metallic overtone of a struck coin.
    note(1175,1175,.13,.145)
    note(1760,1763,.36,.13,.058)
    note(3536,3510,.113,.052,.058)
    return
  }
  if(event==='puff'){
    if(!audio||muted||audio.currentTime-lastPuff<.035)return
    lastPuff=audio.currentTime
    // A soft air burst and a short, round pop leave space for quick taps.
    note(1650,265,.17,.35,0,'noise')
    note(266,99,.115,.125,.006,'triangle')
    return
  }
  if(event==='split'){
    // A rising glass note breaks into diverging echoes over a bass drop.
    note(195,1100,.48,.29,0,'noise')
    note(110,42,1.08,.26,.09,'triangle')
    for(const side of [-1,1]){
      note(622,622+side*246,.66,.087,.08)
      note(1244,1244+side*392,.43,.062,.146)
      note(311,311+side*29,1.06,.09,.22,'triangle')
    }
    return
  }
  if(event==='motherWake'||event==='fatherWake'||Object.hasOwn(encounterSamples,event)){
    if(!audio||muted)return
    const parent=event==='motherWake'||event==='fatherWake',cue=parent?'dragonWake':event
    const pitch=cue==='dragonWake'?([.97,.85,1.08][tone]||1)*(event==='fatherWake'?.60:parent?.77:1):kind==='father'?.80:1
    if(kind==='father'&&cue==='motherLanded')note(94,31,1.38,.38,0,'triangle')
    // Leave the first talon impact audible before the larger throat opens.
    spatial(cue,encounterLevel[cue],0,pitch,parent?.16:0)
    return
  }
  if(event.startsWith('dragon')){
    const root=[59,46,72][tone]||59
    if(event==='dragonSlain'){
      note(root*.75,root*1.2,.33,.28,0,'triangle')
      note(root*1.6,root*.32,1.2,.24,.21,'sawtooth')
      note(710,95,1.45,.53,.08,'noise')
    }else if(event==='dragonInhale'){
      note(220,2100,duration,.39,0,'noise');note(root*.75,root*1.8,duration,.13,0,'triangle')
    }else if(event==='dragonFire'){
      for(let i=0;i<Math.ceil(duration/.5);i++)note(920+i*61,180,.57,.47,i*.5,'noise')
      note(root*1.6,root*.6,duration,.24,0,'triangle')
    }
    return
  }
  if(event==='mirrorOpen'){
    note(659,660,.7,.12);note(988,990,.8,.10,.15);note(1318,1320,.95,.08,.33)
  }
  if(event==='mirrorReturn'){
    note(1864,740,.21,.19);note(740,1245,.27,.12,.13,'triangle')
  }
  if(event==='vial'){
    note(2100,1950,.13,.13);note(780,440,.18,.08,.16);note(180,82,.26,.12,.26)
  }
  if(event==='transfigure'){
    note(46,92,2.2,.25,0,'triangle');note(69,138,1.9,.13,.2,'triangle')
    note(180,1200,1.6,.26,0,'noise');note(146.8,73.4,1.1,.2,1.1)
  }
  if(event==='mount'||event==='dismount'){
    const ride=event==='mount',pitches=ride?[392,494,587]:[494,392]
    pitches.forEach((pitch,i)=>note(pitch,pitch*1.005,.28,.115,i*.075,'triangle'))
  }
  if(event==='summonBell'){
    const f=[0,880,659,523][tone]
    note(f,f*.998,.47,.16);note(f*2.01,f*2,.29,.08,.01,'triangle')
    if(tone===1)note(420,2500,.93,.16,.055,'noise')
    return
  }
  if(event==='select')note(520,370,.16,.13)
  if(event==='round'||event==='learn'){
    const scale=event==='learn'?[440,554,659,880]:[110,164.81,220,261.6]
    scale.forEach((f,i)=>note(f,f*1.003,1.6,.21,i*.12,'triangle'))
  }
  if(event==='gather'){
    const base=[293.66,155.56,220,196][tone]
    note(base*.62,base*1.52,duration,.12,0,'triangle')
    note(230,1650,duration,.20,0,'noise')
  }
  if(event==='cast'){
    if(musicBus&&!muted){
      const t=audio.currentTime,g=musicBus.gain
      g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(.72,t+.025)
      g.setTargetAtTime(1,t+.055,.14)
    }
    const root=[293.66,155.56,220,196][tone]||220
    if(['ward','heal','sanctuary','haste'].includes(kind)){
      note(root,root*.997,.49,.22);note(root*1.5,root*1.5,.68,.16,.045,'triangle')
    }else if(['curse','vortex','drain'].includes(kind)){
      note(root*1.6,root*.51,.53,.19,0,'triangle');note(1050,180,.48,.27,0,'noise')
    }else if(['meteor','storm','cone','repel','nova'].includes(kind)){
      note(root*.83,44,.43,.28);note(1840,160,.44,.38,0,'noise')
    }else{
      note(root*2.9,root*.62,.25,.20);note(4200,430,.29,.38,0,'noise')
    }
  }
  if(event==='revive'){note(247,330,.42,.15);note(392,494,.58,.13,.12)}
  if(event==='boom'){note(130,25,.65,.42);note(660,80,.8,.6,0,'noise')}
  if(event==='fall')note(420,65,.28,.23,0,'noise')
  if(event==='hurt'){note(98,32,.35,.55,0,'triangle');note(800,160,.27,.5,0,'noise')}
  if(event==='gate'){note(115,41,.9,.42,0,'noise');note(147,147,.8,.11,.16,'triangle')}
  if(event==='chest'){[262,330,392,523].forEach((f,i)=>note(f,f*.99,.85,.15,i*.055,'triangle'))}
  if(event==='contact'){note(460,92,.14,.19,0,'noise');note(95,72,.12,.16)}
  if(event==='gust')note(520,1450,.74,.13,0,'noise')
  if(event==='thunder'){note(3900,98,.35,.30,0,'noise');note(130,28,.72,.24,.09,'triangle')}
  if(event==='jump')note(460,170,.12,.15,0,'noise')
  if(event==='blink')note(420,2300,.35,.5,0,'noise')
  if(event==='over')[196,164,110,82].forEach((f,i)=>note(f,f*.98,2,.3,i*.28))
}

const starlingCall=[[.035,.19,2010,730,100],[.28,.24,2680,-720,65],[.73,.14,1840,490,80],[.9,.25,2260,-460,92]]
const hillAnswer=[[.07,.25,1740,630,60],[.48,.11,2190,170,65],[.65,.25,2370,-660,80]]
// A pair of perches in each trail section answers across the path. Turning
// the camera moves the call into the corresponding ear.
const perches=[[-19,13,-6,8],[-16,-9,-4,-17],[10,-17,17,-8],[7,6,19,15]]
const samples=new Map()
function sample(name){
  if(samples.has(name))return samples.get(name)
  if(Object.hasOwn(encounterSamples,name)){
    const bytes=embeddedBytes(encounterSamples[name]),pcm=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
    const buffer=audio.createBuffer(1,bytes.byteLength/2,24000),channel=buffer.getChannelData(0)
    for(let i=0;i<channel.length;i++)channel[i]=pcm.getInt16(i*2,true)/32768
    samples.set(name,buffer)
    return buffer
  }
  const groan=name==='groan',bird=name.startsWith('bird'),step=name.startsWith('step'),hoof=name.startsWith('hoof'),map=Number(name.at(-1))||0
  const punch=name==='jab'||name==='hook'
  const duration=punch?.19:bird?(map?1.12:1.38):groan?1.32:hoof?.28:step?.32:map===4?4.2:map===3?3.2:map===1?1.75:2.55,rate=24000
  const buffer=audio.createBuffer(1,Math.round(rate*duration),rate),out=buffer.getChannelData(0)
  let seed=293+map,low=0,slower=0,phase=0
  for(let i=0;i<out.length;i++){
    const t=i/rate,q=t/duration
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const noise=seed/2147483648-1
    low+=(noise-low)*.19;slower+=(low-slower)*.055
    let y
    if(punch){
      // Air movement, a brief slap and a low, rapidly falling body resonance.
      const jab=name==='jab',u=Math.max(0,t-.022)
      const rush=(low-slower)*Math.exp(-Math.abs(t-.014)*95)
      const snap=(.36*noise+low)*Math.exp(-u*97)
      const thump=Math.sin(2*Math.PI*((jab?104:77)*u+1.3*(1-Math.exp(-u*93))))
      const body=(.65*thump+1.8*slower)*Math.exp(-u*(jab?38:30))
      y=.55*rush+Math.min(1,700*u)*((jab?.77:.62)*snap+body)
    }else if(bird){
      // Each note has its own breath-length and frequency sweep. The
      // phase accumulator keeps pitch continuous across the short trills.
      const calls=map?hillAnswer:starlingCall
      y=0
      for(const [start,length,base,sweep,trill] of calls){
        const u=(t-start)/length
        if(u<0||u>1)continue
        const f=base+sweep*u+trill*Math.sin(u*13.2)
        phase+=2*Math.PI*f/rate
        const env=Math.sin(Math.PI*u)**1.65
        y=env*(.71*Math.sin(phase)+.17*Math.sin(2*phase)+.07*low)
      }
    }else if(groan){
      phase+=2*Math.PI*(72+22*Math.sin(Math.PI*q)+4*Math.sin(36*t))/rate
      const throat=Math.sin(phase+.3*Math.sin(phase*2))+.41*Math.sin(3*phase)+.22*Math.sin(5*phase)
      y=(throat*(.64+3*slower)+low*1.6)*Math.sin(Math.PI*q)**1.4*.46
    }else if(hoof){
      const clop=Math.sin(2*Math.PI*(101*t+.72*(1-Math.exp(-t*33))))*Math.exp(-t*27)
      const click=(.46*Math.sin(2*Math.PI*(map===2?570:790)*t)+.54*noise)*Math.exp(-t*91)
      const ring=map===1?.24*Math.sin(2*Math.PI*421*t)*Math.exp(-t*24):0
      y=.72*clop+(map===2?.34:.66)*click+ring
      if(map===4)y+=.33*(low-slower)*Math.exp(-27*Math.abs(t-.058))
    }else if(step&&map===4){
      const heel=Math.sin(2*Math.PI*(67*t+.69*(1-Math.exp(-t*29))))*Math.exp(-t*29)
      const splash=(low-.87*slower)*Math.exp(-23*Math.abs(t-.059))
      const drop=Math.sin(2*Math.PI*(575*t+660*t*t))*Math.exp(-82*Math.abs(t-.119))
      y=.68*heel+.55*splash+.088*drop
    }else if(step&&map===3){
      const heel=Math.sin(2*Math.PI*(54*t+.45*(1-Math.exp(-t*22))))*Math.exp(-t*30)
      const stalks=(noise-low)*(.40+.60*Math.sin(420*t)**2)*Math.exp(-Math.abs(t-.094)*28)
      y=.55*heel+.29*low*Math.exp(-t*22)+.16*stalks
    }else if(step){
      const body=Math.sin(2*Math.PI*(57*t+.65*(1-Math.exp(-t*24))))*Math.exp(-t*25)
      const grit=(map===2?noise-low:low)*Math.exp(-t*(map===2?16:32))
      const ring=map===1?Math.sin(2*Math.PI*287*t)*Math.exp(-t*26)*.22:0
      y=.7*body+.53*grit+ring
    }else if(map===4){
      // A slow wash on the outer steps. The distant chime is a C sharp,
      // the shared note of the score's opening harmonies.
      const swell=Math.sin(Math.PI*q)**2
      const surf=(slower*2.7+.33*low)*(.82+.14*Math.sin(t*6.5)+.04*Math.sin(t*23))
      const ring=Math.sin(2*Math.PI*277.18*t)+.45*Math.sin(2*Math.PI*555.6*t)
      y=surf*swell+.095*ring*(1-Math.exp(-9*t))*Math.exp(-1.35*t)
    }else if(map===3){
      const gust=(.5+.28*Math.sin(3.8*t)+.15*Math.sin(8.1*t+.6))*(slower*2.3+.55*low)
      y=gust*Math.sin(Math.PI*q)**1.3
    }else if(map===0){
      const wind=slower*3+Math.sin(2*Math.PI*(118*t+.11*Math.sin(t*4)))*.11
      const chain=Math.sin(2*Math.PI*736*t)*Math.exp(-4*t)+.6*Math.sin(2*Math.PI*1192*t)*Math.exp(-7*t)
      y=wind*Math.sin(Math.PI*q)**1.6+.27*chain
    }else if(map===1){
      const hammer=Math.sin(2*Math.PI*218*t)+.50*Math.sin(2*Math.PI*581*t)*Math.exp(-2*t)
      y=.48*hammer*Math.exp(-3.4*t)+low*.35*Math.sin(Math.PI*q)
    }else{
      const leaves=(low+4*slower)*(.48+.28*Math.sin(8*t)+.20*Math.sin(17*t))*Math.sin(Math.PI*q)**1.4
      const call=Math.sin(2*Math.PI*(439*t+4.6*Math.sin(4.1*t)))*Math.exp(-((t-.72)**2)/.09)
      y=leaves+.21*call
    }
    out[i]=y*Math.min(1,t/.006,(duration-t)/.014)
  }
  samples.set(name,buffer);return buffer
}
function spatial(name,gain,pan,pitch=1,delay=0,bus=master){
  if(muted||document.hidden||audio.state!=='running')return
  const voice=audio.createBufferSource(),level=audio.createGain(),position=audio.createStereoPanner()
  voice.buffer=sample(name);voice.playbackRate.value=pitch
  level.gain.value=gain;position.pan.value=Math.max(-1,Math.min(1,pan))
  voice.connect(level).connect(position).connect(bus)
  voice.onended=()=>{voice.disconnect();level.disconnect();position.disconnect()}
  voice.start(audio.currentTime+delay)
}
let lastCourtState=-1,lastCrossing=-1
let previousSession=-1,previousTime=0,lastX,lastZ,travel=0,left=false,nextThreat=0,nextRoom=0,nextMix=0,lastScreen='',lastMap=-1,wasRiding=false,fieldAudible=false,nextBird=0,birdSide=0
export function soundscape(screen,map,data,yaw,session,flight,online=false){
  // The party clock keeps moving under a local pause menu.
  pauseVoice(document.hidden||!(screen==='play'||screen==='story'||screen==='pursuit'||online&&screen==='pause'))
  if(!audio||!master||document.hidden)return
  const time=audio.currentTime,playing=screen==='play',meadow=!flight&&map===3&&!!data?.[1980]
  const surface=meadow?3:map===3?0:map
  const waters=map===4&&playing
  if(wash&&!waters)tideWash(Infinity)
  if(waters&&data&&!data[9]&&!muted&&audio.state==='running')orrery().frame(data,yaw,online)
  else courtAudio?.stop()
  if(!waters||muted||data?.[9]||!data)tideScore?.stop()
  const crossing=waters&&data?data[3413]:0
  const state=waters&&data?data[1850]:-1
  const cueChange=state!==lastCourtState||crossing!==lastCrossing
  lastCourtState=state;lastCrossing=crossing
  const ambience=waters&&!crossing||meadow&&playing
  if(fieldAudible!==ambience){
    fieldAudible=ambience
    fieldBus.gain.setTargetAtTime(fieldAudible?1:0,time,fieldAudible?.18:.08)
    nextBird=time+1.1;birdSide=0
  }
  if(previousSession!==session||screen!==lastScreen){lastX=lastZ=undefined;travel=0;nearestThreat=0;nextThreat=time+.55;nextRoom=time+2.7}
  const change=lastScreen!==screen||lastMap!==map
  lastMap=map;lastScreen=screen;previousSession=session
  if(playing&&data&&!flight&&!crossing){
    const x=data[32],z=data[33],riding=map!==3&&data[1971]===1
    if(riding!==wasRiding){travel=0;wasRiding=riding}
    if(waters&&data[3250]>0)travel=0
    else if(lastX!==undefined&&data[7]===0){
      const stride=Math.hypot(x-lastX,z-lastZ)
      if(stride<1)travel+=stride
      // Three closely spaced hoof strikes and a longer suspension produce a canter.
      const strideLength=riding?4.15:1.72
      if(travel>strideLength&&time-previousTime>(riding?.29:.17)){
        travel%=strideLength;left=!left;previousTime=time
        if(riding){
          spatial('hoof'+surface,.32,-.19,.89)
          spatial('hoof'+surface,.26,.13,1.06,.081)
          spatial('hoof'+surface,.37,left?-.11:.18,.98,.169)
        }else spatial('step'+surface,.31,left?-.17:.17,.92+Math.random()*.16)
      }
    }
    lastX=x;lastZ=z
    if(time>nextThreat){
      let closest=14,where=0,breed=0
      for(let i=0;i<44;i++){
        const p=96+16*i
        if(data[p+4]<=0)continue
        const dx=data[p]-x,dz=data[p+1]-z,dist=Math.hypot(dx,dz)
        if(dist<closest){closest=dist;breed=data[p+6];where=(dx*Math.cos(yaw)+dz*Math.sin(yaw))/Math.max(1,dist)}
      }
      nearestThreat=1-closest/14
      if(closest<14)spatial('groan',.10+.51*(1-closest/14)**1.3,where,(breed===2?.60:breed===1?1.05:.80)+Math.random()*.22)
      nextThreat=time+(closest<5?1.05:1.95)+Math.random()*1.45
    }
    if(meadow&&time>nextBird){
      const close=birdSide!==1,perch=perches[data[1981]]||perches[0],offset=close?0:2
      const dx=perch[offset]-x,dz=perch[offset+1]-z,range=Math.max(1,Math.hypot(dx,dz))
      const pan=.86*(dx*Math.cos(yaw)+dz*Math.sin(yaw))/range
      const gain=(close?.125:.10)*(1-.55*nearestThreat)/(1+.024*range)
      spatial(close?'bird0':'bird1',gain,pan,.93+Math.random()*.13,0,fieldBus)
      nextBird=time+(birdSide===0?1.7:4.5)+Math.random()*2.25
      birdSide=(birdSide+1)%3
    }
    if(time>nextRoom){
      spatial('room'+surface,meadow?.135:.17,Math.random()*1.8-.9,waters?1:.72+Math.random()*.35,0,ambience?fieldBus:master)
      nextRoom=time+4+Math.random()*4
    }
  }
  // Hold the outgoing score while the next scene compiles. Its first
  // playable frame crossfades directly to the music for that location.
  if(screen==='loading')return
  if(change||cueChange||time>=nextMix){
    const inArena=playing||screen==='pause'||screen==='over'||screen==='story'||screen==='victory'||screen==='lost'||screen==='pursuit'||((screen==='help'||screen==='book'||screen==='shards'||screen==='guides'||screen==='settings')&&document.getElementById('art').hidden)
    const tension=playing&&data&&data[6]<=0?Math.min(1,(data[0]-1)*.055+nearestThreat*.65+((data[1850]>=2&&data[1850]<=6)?.45:0)+Math.min(32,data[1])*.008):0
    const bossBattle=inArena&&map!==3&&map!==4&&data?.[1990]>=4&&(data[1855]>0||data[1850]===11)&&!data[9]&&!data[1871]&&screen!=='over'&&screen!=='victory'
    const track=!inArena?menuTrack:flight?(flight.gap>0?flightTrack:tempestTrack):bossBattle?(data[1990]===5||data[1850]===11?tempestTrack:motherTrack):realmTrack(map,meadow)
    // Every shore, guardian and crossing uses the same dialogue,
    // spell and warning ducks as the recorded score.
    let arrange
    if(waters&&data&&!muted&&!data[9]){
      tideScore??=tideMusic(audio,musicBus)
      arrange=(start,levels)=>tideScore.frame(start,levels,data,tension)
    }
    scoreFrame(audio,musicBus,track,playing,inArena&&!playing,(bossBattle||flight)?1:tension,arrange)
    nextMix=time+.10
  }
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){pauseVoice(true);tideWash(Infinity);courtAudio?.stop();tideScore?.stop()}
  if(master)master.gain.setTargetAtTime(document.hidden||muted?0:.55,audio.currentTime,.025)
})
