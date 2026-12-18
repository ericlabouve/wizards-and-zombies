// The Sea Above Us. Six eighths per bar, with two slow, rocking pulses.
// The falling answer in bars 1–2 comes back in the horns under the high bells.
export const orrery={name:'orrery',title:'The Sea Above Us',bpm:225,meter:6,bars:48,seed:1297}

// Open voicings, from the cello up. The fourth note carries the colour
// through a change of bass, especially the C sharp shared by F#m, D and A.
const Fsm=[42,49,57,61],D=[38,45,54,61],A=[45,52,61,64],E=[40,47,56,59],
  Bm=[35,42,50,57],Csh=[37,44,53,59],Csm=[37,44,52,59],Bs=[35,42,51,61],
  D6=[38,45,54,59],AoverC=[37,45,52,57],FsoverA=[45,49,54,61]

// After the chord, alternate MIDI pitch and duration in eighth notes.
const cradle=[
  [Fsm,66,1,73,2,71,2,68,1],
  [D,69,3.5,66,1.5,64,1],
  [A,64,1,71,2,69,1.5,68,.5,66,1],
  [E,68,3,64,2,61,1],
  [Bm,66,1,73,2,74,2,73,1],
  [FsoverA,69,2,68,1,66,2,64,1],
  [D,62,2,66,1,69,2,68,1],
  [Csh,68,3,65,2,61,1]
]
const rise=[
  [Fsm,66,1,73,2,71,1,68,1,69,1],
  [D,69,2,73,1,76,2,74,1],
  [AoverC,73,2,69,1,71,1.5,73,.5,76,1],
  [Bs,75,3,71,1,66,2],
  [Bm,74,1,78,2,76,1,74,1,73,1],
  [Fsm,73,2,69,1,68,2,66,1],
  [D6,66,1,74,2,73,1,71,1,69,1],
  [Csh,68,2,65,1,61,1,65,1,68,1]
]
const crest=[
  [D,69,1,76,2,74,2,71,1],
  [E,71,2,68,1,76,2,74,1],
  [Fsm,73,1,78,2,80,1,81,1,80,1],
  [AoverC,76,3,73,2,69,1],
  [D6,74,1,78,2,76,1.5,74,.5,73,1],
  [Bm,71,2,69,1,66,1,69,1,71,1],
  [Csm,73,2,68,1,64,1,68,1,71,1],
  [Csh,73,3,77,2,80,1]
]
const vault=[
  [Fsm,81,4,80,1,78,1],
  [E,76,3,71,3],
  [D,73,2,74,1,69,3],
  [A,71,2,73,1,76,3],
  [Bm,78,4,76,1,74,1],
  [FsoverA,73,3,69,2,66,1],
  [D6,62,1,69,2,71,2,74,1],
  [Csh,73,2,71,1,68,2,65,1]
]
const returnHome=[
  [Fsm,66,1,73,2,71,2,68,1],
  [E,68,2,64,1,59,2,64,1],
  [D,66,1,73,2,69,2,66,1],
  [Csm,64,3,61,3],
  [Bm,59,1,66,2,69,2,68,1],
  [D,66,3,62,3],
  [Csh,61,3,65,2,68,1],
  [Csh,73,3,68,2,65,1]
]
// On the reprise the upper line climbs past the earlier high point, then
// descends two octaves to meet the opening glass notes.
const highWater=[
  ...crest.slice(0,3),
  [AoverC,76,2,73,1,81,2,83,1],
  [D6,85,3,83,2,81,1],
  [Bm,78,2,74,1,76,2,78,1],
  [Csm,80,2,76,1,73,1,71,1,68,1],
  [Csh,73,2,71,1,68,2,65,1]
]
const bars=[...cradle,...rise,...crest,...vault,...highWater,...returnHome]

// Four diffuse returning paths inside the vault. Run the end of the loop
// through the network first, so the room is already ringing on frame one.
function vaultEcho(stem,rate,level){
  const delays=[1109,1499,1879,2237].map(length=>new Float32Array(length))
  const lp=new Float64Array(4)
  for(let i=stem.length-4*rate;i<2*stem.length;i++){
    const k=i%stem.length
    let sum=0
    for(let j=0;j<4;j++){
      const line=delays[j]
      lp[j]+=.38*(line[i%line.length]-lp[j])
      sum+=lp[j]
    }
    for(let j=0;j<4;j++){
      const line=delays[j]
      line[i%line.length]=stem[k]*.42+.817*(lp[j]-.5*sum)
    }
    if(i>=stem.length)stem[k]+=level*(lp[0]+lp[2]-lp[1]-lp[3])
  }
}

// Build a band-limited waveform for each written pitch. Low bows keep
// their woody upper register. The choir projects an open vowel without
// the high edge of the string section.
function ensemble(rate,beat,random){
  const tables=new Map(),size=1024,tau=2*Math.PI
  function waveform(note,singing,hz){
    const key=note+(singing?128:0)
    if(tables.has(key))return tables.get(key)
    const samples=new Float32Array(size)
    let energy=0
    for(let h=1;h<=48&&h*hz<7300;h++){
      const f=h*hz
      const band=(mid,width)=>1/(1+((f-mid)/width)**2)
      const amp=singing
        ? (.18+band(680,135)+.71*band(1180,121)+.39*band(2650,192))/h**.95
        : (.58+.5*band(480,210)+.39*band(1160,270)+1.1*band(2510,740))/h**.98
      const start=1.2*Math.sin(h*1.74)
      for(let i=0;i<size;i++)samples[i]+=amp*Math.sin(tau*h*i/size+start)
      energy+=amp*amp
    }
    for(let i=0;i<size;i++)samples[i]/=Math.sqrt(energy)
    tables.set(key,samples)
    return samples
  }
  return function section(stem,at,pitch,duration,gain,singing=false){
    const hz=440*2**((pitch-69)/12),samples=waveform(pitch,singing,hz)
    const n=Math.ceil(duration*beat*rate),players=singing?6:5
    for(let p=0;p<players;p++){
      const lag=random()*.028
      let index=Math.round((at*beat+lag)*rate)%stem.length
      const start=random()*tau,vibrato=tau*(4.6+random()*1.15)/rate
      const step=hz*size/rate*(1+.002*(p-.5*(players-1)))
      const attack=Math.min(n*.3,(singing?.22:.062)*rate)
      const release=Math.min(n*.49,(singing?.26:.11)*rate)
      const level=gain/Math.sqrt(players)
      let phase=random()*size
      for(let i=0;i<n;i++){
        const id=phase|0,frac=phase-id
        const y=samples[id]*(1-frac)+frac*samples[(id+1)%size]
        const amp=Math.min(1,i/attack,(n-i)/release)
        stem[index]+=level*y*amp*(.91+.09*Math.sin(start+i*.00028))
        phase+=step*(1+.0032*Math.sin(start+vibrato*i))
        if(phase>=size)phase-=size
        if(++index===stem.length)index=0
      }
    }
  }
}

export function arrangeOrrery(voice,bed,drums,rate,random){
  const beat=60/orrery.bpm,tau=2*Math.PI,{sin,exp,min}=Math
  const sectionVoice=ensemble(rate,beat,random)
  if(bars.length!==orrery.bars)throw Error('Orrery phrase count')
  // Special voices are rendered offline. The low bell has a pair of
  // beating primes, a hum one octave below and a fading minor-third tierce.
  function render(stem,kind,start,note,length,gain){
    if(kind==='choir'||kind==='strings')return sectionVoice(stem,start,note,length,gain,kind==='choir')
    const freq=440*2**((note-69)/12),seed=tau*random()
    const n=Math.round(length*beat*rate)
    let k=Math.round(start*beat*rate)%bed.length,low=0,air=0
    for(let i=0;i<n;i++){
      const t=i/rate,q=i/n,p=tau*freq*t,tail=(n-i)/rate
      let y=0
      if(kind==='bell'){
        const strike=exp(-7.6*q),hum=exp(-2.88*q)
        y=(.64*sin(p)+.27*sin(p*1.0023)+.25*sin(.4991*p))*hum
          +(.19*sin(p*1.197)+.43*sin(p*2.006)+.16*sin(p*2.987))*strike
          +(.12*sin(p*4.13)+.17*sin(p*5.39))*exp(-t*16)
      }else if(kind==='glass'){
        const a=p+.068*exp(-36*t)
        y=(.7*sin(a)+.24*sin(a*1.004))*exp(-3.7*q)
          +(.24*sin(2.006*p)+.216*sin(3.989*p)+.21*sin(6.17*p))*exp(-13*t)
      }else if(kind==='cello'){
        const vib=.047*sin(29*t+seed)*min(1,5*t),a=p+vib+.18*exp(-22*t),b=p*1.0046-vib
        low+=.18*(random()*2-1-low)
        y=(.71*sin(a)+.38*sin(b)+.49*sin(2*b)+.24*sin(3*a)+.23*sin(4*a)+.13*sin(6*b)
          +.091*sin(7*a)+.1*sin(9*b)+low*(.078+.16*exp(-14*t)))
          *min(1,t/.055,tail/.077)*(.87+.13*sin(Math.PI*q))
      }else if(kind==='swell'){
        low+=.22*(random()*2-1-low)
        air+=.04*(low-air)
        y=(air*1.1+(low-air)*.63)*sin(Math.PI*q)**2
      }else if(kind==='thunder'){
        const a=p+6.6*(1-exp(-t*23))
        low+=.09*(random()*2-1-low)
        y=(sin(a)+.41*sin(a*1.414)+.27*sin(a*2.184))*exp(-4*t)
          +low*(.93*exp(-t*9)+.24*exp(-t*3))
      }
      stem[k]+=gain*y*min(1,i/99,(n-i)/390)
      if(++k===bed.length)k=0
    }
  }

  for(const [bar,[[root,fifth,third,top],...line]] of bars.entries()){
    const start=bar*6,section=Math.floor(bar/8),phrase=bar%8
    const storm=section===2||section===4,opening=section===0,ebb=section===5
    const lift=section===3,turn=phrase===7&&!ebb
    const play=(kind,at,note,len,gain)=>render(bed,kind,start+at,note,len,gain)
    const hit=(kind,at,note,len,gain)=>voice(drums,kind,start+at,note,len,gain)
    const sing=(kind,at,note,len,gain)=>voice(bed,kind,start+at,note,len,gain)
    const draw=opening?.7+phrase*.04:ebb?1-phrase*.052:1
    let position=0
    for(let i=0;i<line.length;i+=2){
      const pitch=line[i],span=line[i+1],at=position
      const accent=span>=2?1:.85
      if(opening||ebb){
        play('glass',at,pitch,span+2.46,.186*accent)
        if(i===0||span>=2)play('bell',at+.021,pitch+12,span+4.6,.056*accent)
        if((opening&&bar>=4)||(ebb&&phrase<4))sing('woodflute',at+.074,pitch,span*.967,.071*accent)
      }else if(lift){
        play('choir',at,pitch-12,span+.55,.134*accent)
        play('bell',at+.07,pitch,span+2.75,.078*accent)
      }else{
        sing('woodflute',at,pitch,span*.973,(storm?.049:.086)*accent)
        play('strings',at,pitch,span+.18,(storm?.121:.077)*accent)
        play('cello',at+.044,pitch-12,span+.045,.069*accent)
        if(span>=2)play('glass',at,pitch,span+2.4,.078)
        if(storm){
          hit('horn',at+.017,pitch-12,span*.943,.118*accent)
          if(section===4){
            render(drums,'strings',start+at+.037,pitch-12,span+.14,.107*accent)
            if(pitch>=81&&span>=2)play('bell',at+.036,pitch,7,.063)
          }
        }
      }
      position+=span
    }
    if(position!==6)throw Error('Orrery rhythm in bar '+(bar+1))

    // Each harmony breathes into the next, even under the martial passage.
    const bass=root<38?root:root-12
    play('cello',0,bass,6.18,.117*draw)
    play('choir',.03,third,6.66,.066*draw)
    play('choir',.184,fifth,6.22,.056*draw)
    if(lift||storm||bar%4===0)play('choir',.25,top,6.13,lift?.094:.054)
    if(!(bar%4))play('bell',0,root+12,14,storm?.091:.125)
    if(phrase>=4||storm)play('strings',.09,third,6.42,storm?.069:.045)
    if(storm)play('strings',.21,top,6.13,.05)
    const harp=[root+12,fifth+12,third+12,top+12,third+12,fifth+12]
    for(let j=0;j<6;j++){
      if((opening||ebb)&&j%3===0)continue
      const pitch=harp[j]-(j>=2?12:0)
      sing('lute',j+.024,pitch,1.67,(j%3===0?.089:.068)*draw)
      if(lift||section===1)play('glass',j+.516,pitch+12,1.18,.04)
    }
    if(turn||phrase===3)render(bed,'swell',start+2.85,0,5.7,turn?.146:.078)
    if(lift||bar===39){
      sing('horn',.08,root,2.83,.109)
      sing('horn',3,fifth,2.76,.083)
    }

    // Both orchestral attacks and percussion respond to nearby enemies.
    // A slow 3+3 stroke gives way to bowed pairs against a 2+2+2 drum fill.
    const force=opening?.34+phrase*.064:ebb?.85-phrase*.081:lift?.79:storm?1:.88
    if(phrase%2===0||storm||turn)render(drums,'thunder',start,31,5.23,.39*force)
    const blows=lift&&turn?[0,2]:turn?[0,2,4,5]:storm?[0,2.5,3,4.5]:lift?[0,3,5]:[0,3]
    for(const at of blows){
      const heavy=at===0||at===3
      hit('warDrum',at,heavy?38:43,heavy?1.95:1.22,(heavy?.316:.201)*force)
      if(heavy)hit('skin',at+.042,at?48:42,1.18,.182*force)
    }
    if(storm||turn||section===1||lift){
      const ostinato=[root,fifth,root+12,third,fifth,root+12]
      for(let j=0;j<6;j++){
        const accent=j%3===0
        hit('spiccato',j,ostinato[j],accent?.97:.87,(accent?.196:.149)*force)
        if(storm||turn){
          hit('spiccato',j+.5,j%2?fifth+12:root+12,.49,.102*force)
          if(!accent)hit('shaker',j+.5,76,.48,.114*force)
        }
      }
    }
    if(storm||lift||turn){
      for(const at of [0,3]){
        hit('reese',at+.15,bass,2.59,.127*force)
        if(storm&&at===3){
          hit('snare',at,50,1.24,.146)
          hit('warDrum',at+.045,51,1.7,.241)
        }
      }
      if(phrase%4===0)hit('crash',0,73,4.6,.198)
    }
    if(lift&&turn){
      // Let the last drum decay into the pickup before the final surge.
      for(const [i,pitch] of [56,61,68,73,80].entries())play('glass',3+i*.55,pitch,2.4,.081+i*.008)
    }else if(turn){
      const rhythm=opening?[3,4.5,5,5.5]:[3,3.5,4,4.25,4.5,5,5.5,5.75]
      for(const [i,at] of rhythm.entries()){
        const strength=(i%2?.74:1)*(at-1)*.22
        hit('skin',at,55-i*2,.79,.272*strength)
        hit('snare',at+.021,52,.66,(opening?.064:.16)*strength)
        hit('warDrum',at+.044,49-i,1.2,.269*strength)
      }
    }else if(phrase%2===1){
      for(const offset of [4,5.5])hit('wood',offset,69,.42,.104*force)
    }
  }
  vaultEcho(bed,rate,.36)
  vaultEcho(drums,rate,.21)
}
