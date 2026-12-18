import {tideVoices} from './tideMusicVoices.js'

// The Sea Above Us, 48 bars at 75 dotted quarters a minute. Same harmony
// as Tools/arrange-orrery.mjs. Each column is a moving part, low to high.
const eighth=60/225,bar=6*eighth
const chords={
  F:[42,49,57,61],D:[38,45,54,61],A:[45,52,61,64],E:[40,47,56,59],
  B:[35,42,50,57],C:[37,44,53,59],M:[37,44,52,59],G:[35,42,51,61],
  T:[38,45,54,59],I:[37,45,52,57],X:[45,49,54,61]
}
const sequence='FDAEBXDC'+'FDIGBFTC'+'DEFITBMC'+'FEDABXTC'+'DEFITBMC'+'FEDMBDCC'

// Each breath is one bar, each group of eight one phrase. A low answer
// falls from A through G sharp to F sharp at the shore. Under the water
// the glass line turns the same three notes upwards and lets them hang.
const shore=[
  [57,56,54],[49,54],[52,57,61],[59,56],[54,52,50],[49,54],[54,57,62],[61,56],
  [57,61,66],[64,62],[61,59,57],[54,51],[50,54,57],[61,57],[59,57,54],[53,49],
  [54,57,61],[59,56],[57,56,54],[52,49],[47,50,54],[57,54],[52,56,59],[61,53],
  [54,49],[47],[45,49],[52],[54,52,50],[49],[47,54],[53],
  [54,57,61],[64,59],[61,64,66],[61,57],[59,57,54],[50,54],[52,56,61],[59,56],
  [57,56,54],[52,47],[45,49,54],[52],[50,54,57],[54,50],[49,53,56],[49]
]
const glass=[
  [66,68,69],[73],[76,73],[71],[69,71,74],[73],[71,69],[68],
  [66,68,69],[73,74],[76,73],[75],[78,76],[73],[74,73,71],[68],
  [69,73],[71,76],[78],[76,73],[74,73],[71],[68,71],[73],
  [73],[71,68],[69],[73,76],[78],[73,69],[71,69],[68],
  [69,73,74],[76],[78,76],[73],[71,73,74],[78,74],[76,73],[71,68],
  [66,68,69],[71],[73,69],[68],[66,64,62],[66],[65,68],[61]
]
const height=[0,1,2,3,2,1]
const {max,min,floor}=Math

// Write one bar ahead. The four-bar solo passages move on each return,
// while the melody and rests stay locked to the recording's bar lines.
function write(i,zone,finale){
  const k=i%48,pass=floor(i/48),section=floor(k/8),phrase=k%8
  const [root,fifth,third,top]=chords[sequence[k]]
  const turn=(section+pass)%3,accent=height[section],events=[]
  // Twice per circuit, leave the cadence to the recording alone.
  if(phrase===7&&turn===2&&!(zone===3&&finale))return events
  const bass=root>40?root-12:root
  const lead=(floor(k/4)+pass)%4!==2
  const pan=(pass%2===0?1:-1)*(phrase<4?1:-1)
  function add(at,part,key,span,volume,side=0,rush=false){
    events.push({at:i*bar+at*eighth,part,key,span,volume,side,rush})
  }
  function sing(part,notes,level,side){
    const high=part==='glass'
    const beats=notes.length===3?[0,2,3]:notes.length===2?[0,3]:[0]
    notes.forEach((key,n)=>{
      const beat=beats[n]
      const start=beat+(high?.174:.063)
      const span=(beats[n+1]??5.9)-beat+(high?.75:.145)
      add(start,part,key,span,level*(n===1?.86:1),side)
    })
  }

  if(zone===0){
    // Salt Wake. Two slightly late hands on a gut harp, a moving bell
    // buoy and free reeds answering the recorded melody an octave below.
    if(phrase===0||phrase===4&&turn===0)add(.037,'buoy',root,11,.168,-.28*pan)
    const hands=turn===1?[0,2,3,4.5]:turn===0?[0,1.5,3,4,5]:[0,1,2.5,3.5,5]
    const voicing=turn===2?[third,top,fifth+12,third+12,top]:[root+12,fifth+12,third,top,third]
    hands.forEach((t,j)=>{
      add(t+.035+.019*(j%2),'gut',voicing[j],3.87,j===0?.159:.134,(j%2?.38:-.47)*pan)
    })
    if(lead)sing('reed',shore[k],.146,-.233*pan)
    else if(phrase%2===0)add(.29,'reed',third,4.56,.115,.21*pan)
    if(phrase%2===1)add(4.48,'air',55,.92,.138,-.36*pan,true)
  }else if(zone===1){
    // Inverted Sea. No percussion of our own. The low vowel enters on
    // alternating sides, before the gliding upper part has died away.
    if((phrase+turn)%4!==3)add(.021,'keel',bass,6.04,.186,.04*pan)
    add(.02,'vowel',third,6.68,.194,-.41*pan)
    if(phrase!==7)add(1.12,'vowel',fifth,5.82,.135,.42*pan)
    if(lead)sing('glass',glass[k],.184,.31*pan)
    else if(phrase%2===1)add(1.19,'glass',top+12,5.1,.118,-.46*pan)
    if(phrase%2===turn%2){
      add(3.46,'gut',top+12,2.3,.058,-.61*pan)
      add(4.98,'gut',third+12,2.56,.066,.627*pan)
    }
    if(phrase===7&&turn!==0)add(3.09,'glass',68,3.46,.113,.56*pan,true)
  }else if(zone===2){
    // Dead Engine. A two-bar escapement groups twelve eighths 3+3+2+2+2.
    // Low bowed wire takes over the downbeat. The pistons answer it.
    const hits=phrase%2?[0,2,4]:[0,3]
    const gears=[root,fifth,third-12]
    add(.015,'keel',bass,6.13,.239)
    if(phrase%4===0)add(.146,'buoy',root-5,8.29,.118,-.25*pan)
    for(const [n,t] of hits.entries()){
      add(t,'wire',gears[n],n===0?1.96:1.27,n===0?.229:.194,n===0?0:.146*pan)
      add(t+.042,'press',n===0?33:38,2.39,n===0?.232:.189,.052*pan,true)
      if(n||accent>=2)add(t+.524,'iron',n?third:root+12,1.31,n===1?.14:.106,(n?.51:-.43)*pan)
    }
    // When the Astronomer stands, fragments of the submerged melody
    // turn up in the machine's upper register, one octave lower.
    if(finale&&phrase<4)sing('reed',glass[k].map(p=>p-12),.157,.36*pan)
    else if(lead&&turn===2)sing('reed',shore[k],.129,.31*pan)
    else if(phrase%4!==3){
      add(.37,'wire',fifth,4.97,.147,-.25*pan)
      add(2.03,'vowel',third,4.51,.12,.34*pan)
    }
    if(phrase%2===1||turn===1){
      add(1.53,'air',61,.86,.198,.32*pan,true)
      add(5.47,'iron',top,1.18,.106,-.48*pan,true)
    }
    if(accent>0&&phrase!==7){
      add(2.54,'air',55,.84,.17,.23*pan,true)
      add(3.061,'iron',root+5,1.04,.11,-.34*pan,true)
      if(turn!==1)add(4.58,'air',51,.97,.179,-.16*pan,true)
    }
  }else{
    // The Last Hour counts twelve strokes per bar. The shore motif
    // plays backwards in glass against the machine's low strings.
    if(finale){
      for(let beat=0;beat<12;beat++){
        const strong=beat%3===0
        add(beat*.5,strong?'iron':'air',strong?fifth+12:57,strong?.88:.364,
          strong?.133:.086,(beat%2?.51:-.51)*pan,!strong)
      }
      add(.002,'wire',bass,3.16,.236)
      add(3,'wire',fifth,2.83,.206)
      add(3.02,'press',36,2.71,.206,0,true)
      sing('glass',[...shore[k]].reverse(),.134,.29*pan)
      return events.sort((a,b)=>a.at-b.at)
    }
    // First Dawn. The clock has stopped. Both earlier lines can now
    // meet in the open air, switching places with every four bars.
    const answering=(phrase>=4)!==(turn===0)
    if(lead)sing(answering?'glass':'reed',answering?glass[k]:shore[k],.137,.27*pan)
    if(phrase!==7){
      add(.018,'vowel',third,6.43,.148,-.28*pan)
      add(.053,'gut',root+12,4.22,.137,-.38*pan)
      add(2.06,'gut',fifth+12,3.25,.118,.31*pan)
      add(3.11,'gut',top,4.86,.153,.48*pan)
      if(phrase%2)add(4.53,'gut',third+12,3.71,.093,-.42*pan)
    }
  }
  return events.sort((a,b)=>a.at-b.at)
}

// The sampled stems trade places with the local ensemble. The loudest
// parts of the old strings stay behind the long notes under the sea.
const melody=[
  [.78,.46,.74,.51,.68,.54],
  [.135,.27,.23,.131,.34,.096],
  [.16,.31,.36,.184,.41,.18],
  [.62,.51,.57,.47,.71,.51]
]
const pulse=[.77,.086,.364,.413]
const local=[1.19,1.61,1.71,1.41]

function ensemble(ctx,bus,zone,start){
  const output=ctx.createGain(),send=ctx.createGain(),notes=new Set()
  output.gain.value=0
  output.connect(bus)
  // Finite taps, without feedback. Close them with the rest of the
  // ensemble on a pause, music-off, descent or page visibility change.
  for(const [time,level,pan] of zone===1?[[3,.231,-.68],[5,.166,.65]]:[[1.5,.151,.49]]){
    const delay=ctx.createDelay(2),filter=ctx.createBiquadFilter()
    const gain=ctx.createGain(),side=ctx.createStereoPanner()
    delay.delayTime.value=time*eighth;gain.gain.value=level
    side.pan.value=pan;filter.frequency.value=zone===1?1480:990
    send.connect(delay).connect(filter).connect(gain).connect(side).connect(output)
  }
  return {output,send,notes,zone,start,nextBar:0,queue:[],target:0}
}

function play(ctx,bank,group,e,pressure){
  const instrument=bank[e.part]
  const power=e.rush?pressure:1
  if(!power||group.notes.size>=16)return
  const at=max(group.start+e.at,ctx.currentTime+.002),pitch=2**((e.key-instrument.key)/12)
  const length=min(e.span*eighth,instrument.buffer.duration/pitch-.008)
  const source=ctx.createBufferSource(),gain=ctx.createGain(),side=ctx.createStereoPanner()
  source.buffer=instrument.buffer;source.playbackRate.value=pitch
  // The glass catches its pitch slowly. The bowed wire bends the other way.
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
  side.pan.value=e.side
  source.connect(gain).connect(side).connect(group.output)
  if(e.part!=='press'&&e.part!=='wire'&&e.part!=='air')side.connect(group.send)
  group.notes.add(source)
  source.onended=()=>{
    source.disconnect();gain.disconnect();side.disconnect()
    group.notes.delete(source)
    if(group.retired&&!group.notes.size)group.output.disconnect()
  }
  source.start(at)
  source.stop(at+length+.005)
}

export function tideMusic(ctx,bus){
  const bank=tideVoices(ctx)
  let group
  function stop(){
    if(!group)return
    const now=ctx.currentTime
    group.retired=true
    group.output.gain.setTargetAtTime(0,now,.012)
    for(const note of group.notes)note.stop(now+.081)
    if(!group.notes.size)group.output.disconnect()
    group=null
  }
  function frame(start,levels,d,tension){
    const level=levels[0],now=ctx.currentTime
    // Give the unmetered falls and the final F sharp major chord the
    // whole room. The loop keeps running in silence below the cut.
    if(!level||d[3413]||d[1850]===7&&d[1990]>=5||d[3281]>0){
      levels[0]*=d[3281]>0?.23:0
      levels[1]=0
      stop()
      return
    }
    const zone=d[3426]===1?3:d[3412]|0
    const elapsed=max(0,now-start),index=floor(elapsed/bar)
    if(!group||group.start!==start||group.zone!==zone){
      stop()
      group=ensemble(ctx,bus,zone,start)
      group.nextBar=index
    }
    const state=d[1850],battle=state>=2&&state<=6
    const pressure=battle?1:tension
    const finale=battle&&(zone===2&&d[1990]===5||zone===3&&d[1990]===6)
    const tell=state===4
    const lowCall=tell&&(d[3233]===2||d[3233]===6)
    const quiet=state===7||state===12||state===9
    const blend=quiet?.38:d[3282]>0?.69:1
    const section=floor((index%48)/8)
    levels[0]*=melody[zone][section]*blend
    const drums=pulse[zone]+(zone===1?.187:.13)*pressure+(finale?.108:0)
    levels[1]*=drums*blend*(tell?.47:1)
    const volume=level*local[zone]*blend*(lowCall?.39:tell?.59:1)
    if(group.target!==volume){
      group.target=volume
      group.output.gain.setTargetAtTime(volume,now,tell?.038:volume<.5?.056:.157)
    }

    // Called by the mix update at 10 Hz. Keep a short look-ahead and
    // skip missed notes after a stall instead of firing a backlog.
    const until=elapsed+.283
    if(group.nextBar<index){group.nextBar=index;group.queue.length=0}
    while(group.nextBar*bar<until)group.queue.push(...write(group.nextBar++,zone,finale))
    while(group.queue.length&&group.queue[0].at<until){
      const e=group.queue.shift()
      if(e.at>=elapsed-.034)play(ctx,bank,group,e,tell?0:pressure)
    }
  }
  return {frame,stop}
}
