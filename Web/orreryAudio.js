// The Sea Above Us rocks in six eighths. Enter on the simulation event
// (never wait for a downbeat), then answer in the score's F sharp minor.
const eighth=60/225
const {min,max,cos,sin}=Math
const notes=[185,277.18,440,554.37,739.99,880,1108.73]

// Alongside the HUD instructions, identify each windup by rhythm AND
// register. Leave a gap after each pattern for the strike.
// Each pair gives a fraction of the windup and a frequency.
const calls=[null,
  [[0,370],[.36,554],[.72,740]],                         // jump the toll
  [[0,139],[.13,139],[.67,92]],                         // paired hammer blows
  [[0,494],[.55,247]],                                  // receding water
  [[0,440],[.25,330],[.5,440],[.75,330]],               // escapement
  [[0,988],[.11,880],[.22,740],[.33,554],[.44,440]],    // falling points
  [[0,185],[.38,185],[.56,185],[.69,185],[.79,185]],    // midnight accelerates
  [[0,185],[.2,277],[.4,370],[.6,554],[.8,740]],      // sun climbs
  [[0,740],[.2,554],[.4,370],[.6,277],[.8,185]],      // moon falls
  [[0,220],[.14,660],[.44,277],[.58,554],[.84,370]]  // two voices converging
]

export function createOrreryAudio(ctx,master,reflections,noise,music){
  // Harmonics share a single oscillator and envelope. The second, slightly
  // mistuned rim is reserved for the three real bells.
  const wave=partials=>ctx.createPeriodicWave(new Float32Array(partials.length),new Float32Array(partials))
  const brass=wave([0,1,.51,.21,.29,.085,.02,.138,.04,.02,.095])
  const reed=wave([0,1,.09,.37,.06,.11,.02,.031])
  const pearl=wave([0,1,.19,.024,.11,.016,.032])
  const voices=new Set()
  const recent=new Map()
  let group,priority,offset=0,heldBy,lastChord
  function dip(name,volume,hold){
    const t=ctx.currentTime
    const level=music.value
    music.cancelScheduledValues(t)
    music.setValueAtTime(level,t)
    music.setTargetAtTime(volume,t,.017)
    music.setTargetAtTime(1,t+hold,.17)
    heldBy=name
  }
  function release(voice){
    if(!voices.delete(voice))return
    const t=ctx.currentTime,g=voice.level.gain
    const hold=g.value
    g.cancelScheduledValues(t)
    g.setValueAtTime(voice.at>=t?0:hold,t)
    g.linearRampToValueAtTime(0,t+.018)
    voice.source.stop(t+.02)
  }
  function silence(name){
    for(const v of voices)if(v.name===name)release(v)
    if(heldBy===name)dip(null,1,.07)
  }
  // Include pending notes in the budget. A distant chord may lose its
  // upper harmonics but cannot displace a jump or dodge warning.
  function play(wave,f,end,length,volume,delay=0,attack=.007,pan=0){
    if(voices.size>=16){
      let victim
      for(const v of voices)if(v.priority<priority&&(!victim||v.priority<victim.priority))victim=v
      if(!victim)return
      release(victim)
    }
    const at=ctx.currentTime+delay
    const source=wave?ctx.createOscillator():ctx.createBufferSource()
    const level=ctx.createGain(),filter=wave?null:ctx.createBiquadFilter()
    if(filter){
      source.buffer=noise
      source.loop=true
      filter.type='bandpass'
      filter.Q.value=.87
      source.connect(filter).connect(level)
    }else{
      source.setPeriodicWave(wave)
      source.connect(level)
    }
    const hz=(filter||source).frequency
    hz.setValueAtTime(f,at)
    hz.exponentialRampToValueAtTime(end,at+length)
    const output=pan?ctx.createStereoPanner():level
    if(pan){output.pan.value=pan;level.connect(output)}
    const gain=level.gain
    // A source displaced in this same audio quantum must never inherit
    // the default gain of one while its scheduled envelope is cancelled.
    gain.value=0
    gain.setValueAtTime(0,at)
    gain.linearRampToValueAtTime(volume,at+min(attack,length*.86))
    gain.exponentialRampToValueAtTime(.0001,at+length)
    output.connect(master);output.connect(reflections)
    const voice={source,level,at,name:group,priority}
    voices.add(voice)
    source.onended=()=>{
      voices.delete(voice)
      source.disconnect();filter?.disconnect();level.disconnect()
      if(pan)output.disconnect()
    }
    if(filter){
      offset=(offset+.381966)%1
      source.start(at,offset)
    }else source.start(at)
    source.stop(at+length+.01)
  }
  function bell(f,length,volume,delay=0){
    play(brass,f,f*.997,length,volume,delay)
    play(pearl,2.037*f,2.018*f,.75*length,.49*volume,delay)
  }
  function fall(f,volume=.26){
    play(brass,f,42,.72,volume)
    play(null,1790,123,.51,.33)
  }
  function warning(kind,duration){
    const rhythm=calls[kind]
    if(!rhythm)return
    const f=kind===3?1200:kind===5?540:165
    play(null,f,kind===3?190:2600,duration,.195,0,duration*.78)
    for(const [beat,pitch] of rhythm){
      const len=min(.51,duration*(1-beat))
      play(kind===5?pearl:brass,pitch*1.04,pitch,len,.174,duration*beat)
    }
    // A plunging glissando carries the ebb above the low string part.
    if(kind===3)play(reed,494,178,duration*.83,.143,.032,duration*.45)
    if(kind===6)play(reed,69,138,duration,.19,0,duration*.8)
  }
  function strike(kind,span){
    if(kind===1){
      bell(185,1.3,.22)
      play(null,1700,109,span,.33)
    }else if(kind===2){
      fall(198,.34)
      play(brass,444,263,.37,.15,.062)
    }else if(kind===3){
      play(null,279,2970,span,.48,0,.092)
      play(reed,175,51,.81,.22)
    }else if(kind===9){
      play(reed,196,784,span,.18,.005,span*.4)
      play(reed,784,196,span,.18,.005,span*.4)
      play(null,1950,190,.47,.22,.51*span)
      bell(392,.87,.16,.56*span)
    }else if(kind===4||kind===6){
      const midnight=kind===6
      if(midnight)bell(92,1.55,.22)
      play(null,384,2810,span,.228,0,span*.65)
      play(reed,midnight?277:185,midnight?92:370,span,.111,0,span*.53)
      for(let i=0;i<4;i++)play(brass,847,219,.133,.095,i*span/4)
    }else if(kind===7||kind===8){
      const sun=kind===7
      play(null,sun?370:2260,sun?3322:136,span,.32,0,.032)
      play(reed,sun?185:370,sun?739:92,span,.17,0,.044)
      bell(sun?554.37:138.59,1.18,.19,.042)
    }else if(kind===5){
      for(let i=0;i<3;i++){
        play(pearl,[880,740,554][i],87,.39,.18,.065*i)
        play(null,3380,310,.33,.24,.065*i)
      }
    }
  }
  function cue(event,tone=0,duration=.25,pan=0){
    const t=ctx.currentTime
    const gap=t-recent.get(event)
    if(gap<.06&&(event!=='orreryChord'||tone===lastChord))return
    if(event==='orreryChord'){
      if(gap<.38)silence(event)
      lastChord=tone
    }
    recent.set(event,t)
    group=event
    priority=1
    if(event==='rumble'){
      priority=2
      play(reed,69,185,.84,.098,0,.28,pan)
      play(null,95,840,1.48,.16,0,.67,pan)
      for(let i=0;i<3;i++)play(pearl,370,185,.45,.095,[0,.56,.96][i],.013,pan)
    }else if(event==='glassBreak'){
      priority=2
      play(null,2500,165,.8,.39,0,.004,pan)
      play(brass,125,34,.72,.24,.015,.012,pan)
      for(let i=0;i<5;i++)play(pearl,notes[i+2]*2,notes[i+1],.54,.038,i*.044,.005,pan)
      if(tone)bell(notes[5],1.25,.123,.11)
    }else if(event==='snap'){
      play(reed,174,65,.57,.15,0,.145,pan)
      play(null,75,720,.62,.16,0,.205,pan)
    }else if(event==='ascent'){
      dip(event,.71,.83)
      play(null,170,2400,.76,.18,0,.44,pan)
      play(reed,138.59,554.37,.93,.135,0,.22,pan)
      for(let i=0;i<4;i++)bell(notes[i+1],1.07,.093,.08+i*.074)
    }else if(event==='dive'){
      fall(138,.29)
      play(null,1570,82,.7,.32)
      for(let i=0;i<4;i++)bell(notes[4-i],1.25,.117,.045*i)
    }else if(event==='sounding'){
      const f=notes[tone%notes.length]
      play(pearl,f*1.5,f,.32,.134,0,.004,pan)
      play(null,600,87,.41,.13,0,.015,pan)
    }else if(event==='orrerySaltStrike'){
      play(null,1480,223,.26,.33)
      play(reed,126,44,.26,.16)
      play(pearl,1108,369,.38,.057,.05)
    }else if(event==='orreryDescent'&&tone===5){
      // Steam dissipates over the healing scene. The entire pitched
      // cadence belongs to the music bus so Music Off still works.
      priority=2
      play(null,230,2180,2.1,.108,0,.64,-.37)
      play(null,1770,330,2.5,.086,.24,1.02,.48)
    }else if(event==='orreryDescent'&&tone===4){
      // Reverse the impact under the first two seconds of the rewind.
      // Leave room for the six resurrections and their spoken lines.
      priority=2
      dip(event,.63,1.6)
      play(null,2260,105,2,.23,0,.8)
      play(brass,41,185,2.1,.147,0,1.82)
    }else if(event==='orreryDescent'&&tone===3){
      dip(event,.29,5.2)
      priority=2
      play(null,396,1930,2.36,.33,0,.79)
      play(brass,195,62,2.25,.17,0,.37)
      for(const side of [-1,1]){
        play(null,144,1125,2.7,.26,1.83,.42,.76*side)
        play(reed,119+side,35,2.17,.105,2.12,.18,side*.33)
      }
      // Hull shears off. The dial hits the flats under a shower of salt.
      for(const delay of [2.37,2.57,3.05,3.71]){
        play(null,2370,127,.5,.24,delay)
        play(brass,108,39,.6,.137,delay)
      }
      play(null,89,2880,1.39,.35,3.69,.18)
      play(pearl,554,554,2.74,.09,4.09,.19)
    }else if(event==='orreryDescent'){
      dip(event,.34,5.2)
      const sea=tone===1
      play(reed,sea?92:138,35,4.9,.18,0,.39)
      for(const side of [-1,1]){
        play(null,160,sea?2120:1100,2.6,.24,.49,.66,.77*side)
        play(brass,sea?208:310,sea?46:66,3.34,.12,1.44,.18,.45*side)
      }
      for(let j=0;j<7;j++){
        const f=sea?277:185
        play(pearl,f*(1+j*.42),f*.8,.94,.084,1.76+j*.37,.035,j%2?.64:-.64)
      }
      play(null,180,1920,1.27,.21,3.82,.63)
    }else if(event==='whaleSong'){
      dip(event,.43,5.85)
      // Paired portamenti with a faint upper partial, followed by the spray.
      play(reed,98,203,2.52,.201,0,.69,-.37)
      play(pearl,197,398,2.61,.112,.06,.74,-.33)
      play(reed,201,73,3.15,.243,1.85,.61,.18)
      play(brass,372,145,3.25,.077,1.87,.73,.14)
      play(null,270,2400,1.85,.32,4.05,.34,.34)
      play(null,1060,114,1.94,.17,4.22,.23,.41)
      for(let i=0;i<6;i++)play(pearl,notes[i],notes[i],.88,.086,4.32+.22*i,.01,.24)
    }else if(event==='pearlNote'||event==='orreryMemory'){
      const f=notes[tone-1]
      play(pearl,f,f,.8,.21)
      play(brass,f*2,f*2,.27,.11,.02)
    }else if(event==='pearlChord'){
      for(const n of [277.18,370,554.37,739.99,1108.73])bell(n,1.52,.115,.18)
    }else if(event==='courtTell'){
      priority=3
      dip(event,.61,duration)
      warning(tone,max(.1,duration))
    }else if(event==='courtStrike'){
      silence('courtTell')
      priority=2
      strike(tone,max(.12,duration))
    }else if(event==='courtClear'){
      priority=2
      silence('courtTell');silence('courtStrike')
      // Close the first four victories on the dominant. On the fifth
      // the same cadence rises into F sharp major at sunrise.
      if(tone===6){
        dip(event,.8,3)
        play(null,1130,52,2,.33)
        for(let i=0;i<7;i++)bell(740*Math.pow(2,-i/3),1.8,.17,.05+i*(.47-.034*i))
        play(reed,185,46.25,2.84,.25,0,.05)
        return
      }
      const dawn=tone===5
      dip(event,.72,dawn?1.85:1.15)
      play(null,1210,83,1.4,.32)
      play(reed,92.5,92.5,1.8,.21,0,.048)
      const answer=dawn?[370,554,740,830.61,932.33,1109,1479.98]:[370,554,493.88,415.3,554]
      answer.forEach((f,i)=>play(pearl,f,f*.999,1.65,.166,.072+i*eighth))
      if(dawn){
        bell(185,2.14,.19,.072+6*eighth)
        // The crack passes overhead, and the answering chimes travel
        // up the seven threads as the horizon comes into view.
        play(null,154,3820,1.68,.2,0,1.46)
        play(null,1740,68,1.8,.29,1.73)
        play(reed,92.5,92.5,4.64,.22,1.77,.19)
        for(const f of [185,277.18,466.16])play(reed,f,f*1.002,4.78,.091,2.04,.71)
        answer.forEach((f,i)=>play(pearl,f*1.5,f*1.501,1.61,.116,3.87+i*.221))
      }
    }else if(event==='courtStir'){
      // The court hushes the horde, then draws the next figure down.
      play(reed,69,92.5,2.15,.19,0,1.6)
      for(let i=0;i<3;i++)play(brass,277,267,.86,.132,i*.63)
    }else if(event==='courtRise'){
      play(null,337,2380,3,.22,0,2.61)
      play(reed,tone===5?277:370,69,3,.142,0,2.58)
      for(let i=0;i<4;i++)play(pearl,notes[5-i],notes[5-i]*.985,1.06,.116,i*eighth*2)
    }else if(event==='courtLand'){
      // Entry is emitted on this same frame. Only land supplies the hit.
      fall(116,.32)
    }else if(event==='courtEntry'){
      const root=[0,185,164.81,246.94,138.59,92.5,69.295][tone]||185
      bell(root,1.88,.198,.068)
      play(reed,root*1.5,root*1.5,1.4,.131,eighth,.056)
    }else if(event==='diverGather'){
      priority=3
      // A hinged helmet closes. Leave the last eighth of the windup
      // almost silent before the low toll.
      const span=max(.1,duration)
      dip(event,.68,span)
      play(reed,69,139,span,.167,0,span*.7)
      play(null,310,3400,span,.207,0,span*.72)
      for(const beat of [0,.41,.61])play(brass,313,147,.23,.137,span*beat)
    }else if(event==='diverRelease'){
      silence('diverGather')
      priority=3
      bell(139,1.57,.27)
      play(pearl,413,406,.85,.11)
      play(null,1720,119,.69,.34)
    }else if(event==='diverReverse'){
      silence('diverRelease')
      play(null,260,2200,.37,.26)
      for(const [i,f] of [370,554,740,1109].entries())play(pearl,f*.83,f,.71,.149,i*.064)
      fall(112,.185)
    }else if(event==='orreryWake'){
      priority=3
      bell(185,1.65,.202)
      play(pearl,555,554,.96,.151,.128)
      play(null,2640,230,.22,.12)
    }else if(event==='orreryJump'){
      priority=4
      dip(event,.57,.245)
      play(pearl,1109,1109,.246,.181)
      play(pearl,1480,1480,.32,.173,.088)
      play(null,3800,2150,.097,.184)
    }else if(event==='orreryChord'){
      // One glass sweep for the entire reflected volley. Companions
      // who share a dial hear the same chord exactly once.
      if(tone===5)priority=2
      const count=tone===5?7:min(5,1+tone)
      play(null,750,3770,.35,.185)
      for(let i=0;i<count;i++){
        const f=notes[i]
        play(pearl,f,f*.999,tone===5?1.74:.97,.172-i*.009,i*(tone===5?.083:.051))
      }
    }else if(event==='crestClear'){
      play(pearl,493.88,554,.306,.14,0,.009,pan)
      play(pearl,740,740,.69,.12,.095,.013,pan)
      if(tone)play(reed,185,370,.61,.129,0,.28,pan)
    }else if(event==='crestBlock'){
      play(brass,330,185,.42,.153,0,.006,pan)
    }else if(event==='inkDraw'){
      priority=3
      dip(event,.62,duration)
      play(null,1790,356,duration,.32,0,duration*.69,pan)
      for(const beat of [0,.22,.59]){
        play(reed,147,74,.33,.21,duration*beat,.018,pan)
        play(pearl,345,830,.235,.178,duration*beat,.024,pan)
      }
    }else if(event==='inkSlash'){
      priority=2
      play(null,4270,130,.39,.43,0,.052,pan)
      play(reed,830,139,.26,.17,0,.022,pan)
    }else if(event==='inkBreak'){
      play(brass,554,220,.26,.163,0,.01,pan)
      play(pearl,740,740,.59,.12,.081,.01,pan)
    }else if(event==='berth'){
      play(null,710,150,.38,.22)
      play(pearl,554,370,.41,.11)
    }
  }

  // Even in split screen there is just one skiff wake. Use actual distance
  // travelled so the spray dies down when a pilot runs up against the quay.
  let wake
  function launch(){
    const foam=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),spray=ctx.createGain()
    const keel=ctx.createOscillator(),hum=ctx.createGain()
    foam.buffer=noise;foam.loop=true
    filter.type='bandpass';filter.Q.value=.72;filter.frequency.value=360
    keel.setPeriodicWave(pearl);keel.frequency.value=138.59
    spray.gain.value=hum.gain.value=0
    foam.connect(filter).connect(spray).connect(master)
    keel.connect(hum).connect(master)
    foam.onended=()=>{foam.disconnect();filter.disconnect();spray.disconnect()}
    keel.onended=()=>{keel.disconnect();hum.disconnect()}
    foam.start();keel.start()
    wake={foam,filter,spray,keel,hum,next:0}
  }
  function dock(){
    const t=ctx.currentTime
    wake.spray.gain.setTargetAtTime(0,t,.031)
    wake.hum.gain.setTargetAtTime(0,t,.031)
    wake.foam.stop(t+.2);wake.keel.stop(t+.2)
    wake=null
  }
  const seats=[{},{}]
  let previous=-1,hunt=0,ink=0,passage=0,caught=0
  function frame(d,yaw,online){
    const age=d[10],duo=d[2438]===2&&!online
    const dt=age-previous
    const fresh=previous<0||dt<0||dt>.5
    previous=age
    if(d[3281]>6&&passage!==d[3280])cue('whaleSong')
    // Match each witness's note on the chart, in any discovery order.
    const found=d[3283]&~caught
    if(found&&!fresh){
      for(let j=0;j<7;j++)if(found&(1<<j))cue('pearlNote',j+1)
      if(d[3283]===127)cue('pearlChord')
    }
    passage=d[3280];caught=d[3283]
    let speed=0,afloat=false
    for(let i=0;i<(duo?2:1);i++){
      const p=32+16*i,s=seats[i],ride=d[3250+3*i]
      const outcome=d[2147+i],x=d[p],z=d[p+1]
      if(!fresh&&outcome&&outcome!==s.outcome){
        const pan=duo?(i?.36:-.36):0
        if(outcome===-2)cue('crestClear',ride,0,pan)
        if(outcome===-3)cue('crestBlock',0,0,pan)
        // Positive results already arrive from the shared dial and damage
        // already has a hurt sound. Never replay them from the snapshot.
      }
      const at=3380+i*8,air=d[at],pan=duo?(i?.42:-.42):0
      if(!fresh){
        if(air&&!s.air)cue('ascent',0,0,pan)
        if(d[at+3]>s.burst)cue('dive',0,0,pan)
        if(d[at+4]>s.pulse)cue('sounding',Math.floor((12-air)/1.25),0,pan)
      }
      s.air=air;s.pulse=d[at+4];s.burst=d[at+3]
      if(ride>0||air>0){
        afloat=true
        if(!fresh&&dt>0)speed=max(speed,Math.hypot(x-s.x,z-s.z)/dt)
      }
      s.outcome=outcome;s.x=x;s.z=z
    }
    if(afloat){
      if(!wake)launch()
      const t=ctx.currentTime
      if(dt>0&&t>=wake.next){
        const power=min(1,speed/10.5)
        wake.next=t+.046
        wake.spray.gain.setTargetAtTime(.034+.17*power,t,.083)
        wake.filter.frequency.setTargetAtTime(390+power*(1580+240*sin(age*9.4)),t,.09)
        wake.keel.frequency.setTargetAtTime(138.59+power*46.41,t,.115)
        wake.hum.gain.setTargetAtTime(.014+.042*power,t,.107)
      }
    }else if(wake){
      dock()
      if(!fresh&&d[36]>0)cue('berth')
    }

    // Cancel a pending attack on a stun, kill or other interruption.
    // Re-enter a live warning if we resumed midway through a windup.
    if(d[1850]!==4||!d[3232])silence('courtTell')
    else if(fresh&&d[1857]<.78)cue('courtTell',d[3233],(d[3233]>=7?2.2:d[1990]===5&&d[3233]!==2?1.12:1.52)*(1-d[1857]))
    let drawing=0
    for(let q=3205;q<3232;q+=9)if(d[q]&&d[q+1]===1)drawing=q
    if(!drawing)silence('diverGather')
    else if(fresh&&d[drawing+2]<d[3203]*.78)cue('diverGather',1,d[3203]-d[drawing+2])

    if(d[3427]!==hunt){
      hunt=d[3427]
      const x=d[3429]-d[32],z=d[3430]-d[33]
      const pan=duo?0:.58*(x*cos(yaw)+z*sin(yaw))/max(1,Math.hypot(x,z))
      if(hunt===2)cue('rumble',0,0,pan)
      if(hunt===3)cue('glassBreak',d[3435],0,pan)
      if(hunt===5)cue('snap',0,0,pan)
    }
    const phase=d[3262]?d[3263]:0
    if(phase!==ink||fresh){
      silence('inkDraw')
      const dx=d[3267]-d[32],dz=d[3268]-d[33]
      const pan=duo?0:.45*(dx*cos(yaw)+dz*sin(yaw))/max(1,Math.hypot(dx,dz))
      if(phase===1&&d[3264]<.8)cue('inkDraw',0,max(.1,d[3272]*(1-d[3264])),pan)
      if(!fresh&&phase===2)cue('inkSlash',0,0,pan)
      if(!fresh&&phase===3&&ink===1)cue('inkBreak',0,0,pan)
      ink=phase
    }
  }
  function stop(){
    if(previous===-1&&!voices.size&&!wake)return
    if(heldBy)dip(null,1,.07)
    for(const v of voices)release(v)
    if(wake)dock()
    recent.clear()
    previous=-1;ink=hunt=passage=caught=0
  }
  return {cue,frame,stop}
}
