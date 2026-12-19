// Native score additions. All notes, samples and animal calls are rendered
// locally, once, when baking the bank. Keys are MIDI semitones.
const {sin,cos,PI,exp,tanh,round,max,min}=Math
const tau=PI*2
export function instruments(rate){
  const tones={}
  let seed=314161
  function make(name,key,length,attack,tone){
    const data=new Float32Array(round(rate*length)),hz=440*2**((key-69)/12)
    let air=0,thud=0
    for(let i=0;i<data.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      air+=.64*(seed/2147483648-1-air)
      thud+=.044*(air-thud)
      const t=i/rate
      data[i]=tone(t,hz*t*tau,air,thud)*min(1,i/32,(data.length-i)/512)
    }
    tones[name]={key,attack,buffer:{data,hz:rate}}
  }
  make('box',74,5,.003,(t,p,h)=>
    (.46*sin(p)+.16*sin(2.005*p)+.07*sin(2.997*p))*exp(-1.67*t)+
    (.21*sin(4.14*p)+.09*sin(5.921*p)+.07*sin(p*7.13))*exp(-7*t)+h*.71*exp(-73*t))
  make('abbot',48,6,.087,(t,p,h,l)=>{
    const a=p+.076*sin(29*t),b=p*1.002+.044*sin(25*t)
    return (.28*sin(a)+.19*sin(b*2)+.11*sin(a*3)+.09*sin(a*4)+.05*sin(b*6)+.045*sin(b*8))*(.91+.09*sin(3*t))+l*.23
  })
  make('viola',58,5,.108,(t,p,h,l)=>{
    const a=p+.31*sin(33*t)*(1-exp(-6*t))+.042*sin(8*t)
    return (.26*sin(a)+.147*sin(1.997*a)+.101*sin(3*a)+.11*sin(4*a)+.035*sin(7*a)+.06*sin(5*a)+.018*sin(a*9)+.1*l+.017*h)*(.73+.24*sin(6*t)+.32*exp(-9*t))
  })
  make('clavecin',63,3,.002,(t,p,h,l)=>
    (.38*sin(p)+.28*sin(1.003*p)+.16*sin(2.996*p)+.064*sin(4.006*p))*exp(-2.73*t)+
    (.18*sin(2*p)+.138*sin(6.003*p)+.14*sin(5*p)+.114*sin(8.004*p))*exp(-5*t)+.48*(h-l)*exp(-61*t))
  make('blade',54,3,.01,(t,p)=>{
    const e=exp(-5*t)
    return (.62*sin(p+2.4*e*sin(p*2))+.26*sin(2.005*p+.44*sin(16*t))+.09*sin(5.005*p))*(.6+.33*e+.07*sin(21*t))*exp(-.51*t)
  })
  make('motor',35,3,.004,(t,p)=>{
    const e=exp(-5*t),f=p+1.35*(1-exp(-77*t))
    return tanh(1.6*sin(f)+.81*sin(2*f+e*sin(4*f))+.6*e*sin(5*f))*(.45+.32*e)*exp(-1.5*t)
  })
  make('reef',46,7,.24,(t,p)=>{
    const a=p+.83*sin(t*1.79)+.327*sin(12.1*t)
    return .29*sin(a+.6*sin(a*2.005)*sin(2.34*t))+.158*sin(2.004*a)+.115*sin(a*2.999)+.063*sin(a*4.01)*sin(t*6)
  })
  make('ice',72,4,.012,(t,p)=>.51*sin(p+.72*exp(-5*t)*sin(3.007*p))*exp(-1.92*t)+.14*sin(p*1.003+.31*sin(9*t))*exp(-1.32*t))
  make('war',38,2.4,.005,(t,p,h,l)=>{
    const a=p+9.3*(1-exp(-37*t))
    return (sin(a)+.36*sin(a*1.516)+.13*sin(a*3.33))*exp(-6.8*t)+2.58*l*exp(-8*t)+.98*h*exp(-60*t)
  })
  make('snare',51,1.4,.002,(t,p,h,l)=>.52*sin(p+3.31*(1-exp(-51*t)))*exp(-19*t)+1.24*(h-l)*exp(-11*t))
  return tones
}

// Opening credits and four second movements. Each has its own progression,
// lead phrase, orchestration and rhythmic signature. Shared thirds let the
// coast chimes ring across the edit to the next room.
const pieces={
  title:[6,155,'FDABMFUCDFEATBFC',[[73,69],[66],[64,66],[62],[64,59],[61],[66,68],[65],[69,66],[61],[64,68],[69,73],[71,69],[66],[61,57],[56]]],
  strand:[6,201,'DFAEIBFCBFEDADBC',[[66,69,73],[69,66],[64,61],[59,56,59],[61,64],[66],[69,68,66],[65],[66,71],[69,66],[64,59,56],[54,57],[61,64,69],[73,69],[66,62],[61]]],
  deep:[9,170,'MBDFGBCUBAGDIETF',[[64],[62,59],[57,54],[61],[62,67],[66,62],[61],[56,54],[59,62],[64],[67,62],[66,69],[64,61],[59],[54,59],[57]]],
  escapement:[8,268,'FCFMDEAJBFGCFDMC',[[54,61,66],[65,61],[57,54],[52,56],[57,62],[59,56],[57,61,64],[63],[62,66,71],[69,66],[67,62],[61],[57,61,66],[69,66],[64,56],[53]]],
  frost:[5,142,'DBIETGBCDFBMDEUC',[[74,69],[66],[61,64],[59],[62,66],[67,71],[69,66],[65],[69,66],[61],[59,62],[64],[66,62],[59],[56,54],[53]]]
}
const triads={X:[45,49,54],H:[40,47,55],F:[42,49,57],D:[38,45,54],A:[45,52,61],E:[40,47,56],B:[35,42,50],C:[37,44,53],M:[37,44,52],J:[35,42,51],T:[38,45,54],I:[37,45,52],G:[43,50,59],U:[37,44,54]}
export function overture(id){
  const [meter,bpm,changes,line]=pieces[id]
  return {id,meter,bpm,changes:changes.repeat(2),line,zone:Object.keys(pieces).indexOf(id)-1}
}
export function stanza({id,meter:m,changes,line},bar){
  const e=[],k=bar%16,second=bar>=16,[r,f,t]=triads[changes[bar]],theme=line[k]
  const n=(at,part,key,span,volume)=>e.push({beat:bar*m+at,part,key,span,volume})
  const play=(part,notes,amt,up=0)=>notes.forEach((key,i)=>n(.06+i*m/notes.length,part,key+up,m/notes.length+.57,amt))
  const walk=(part,steps,keys,span,amt)=>steps.forEach((at,i)=>n(at,part,keys[i%keys.length],span,amt*(i%2?.8:1)))
  n(.04,id==='deep'?'reef':'keel',r>40?r-12:r,m+.48,id==='escapement'?.116:.2)
  if(id==='title'){
    play(second?'viola':'box',theme,.31)
    n(.26,'choir',t,6.8,second?.17:.082)
    walk('felt',[0,1.5,3,4,5],[r,f,r+12,t,f+12],4.5,.174)
    if(k%4===0)n(.12,'buoy',r,9,.126)
    if(second)walk('box',[2,3,5],[t+12,f+24,t+12],5,.099)
  }else if(id==='strand'){
    play(second?'viola':'whistle',theme,.324)
    walk('gut',[0,1,2,3,4.5,5],[r,f,t,r+12,f+12,t+12],3.5,.234)
    walk('frame',[0,3,5],[34,40,38],2.67,.251)
    n(.41,'strings',t,m,.175)
    if(second)walk('rim',[1,2,4,5],[55,60,57,55],1,.137)
  }else if(id==='deep'){
    play(second?'choir':'reef',theme,.241)
    n(1.23,'glass',f+12,7,.117)
    walk('ice',[.5,2,5.5,6.5],[t+12,f+24,r+24,f+12],4.43,.138)
    n(0,'war',33,4,.188)
    if(second)walk('gut',[0,3,6,7.5],[r,f,r+12,t],3.8,.231)
  }else if(id==='escapement'){
    play(second?'horn':'blade',theme,.207)
    walk('motor',[0,1.5,3,4.5,5,7],[r,r+12,f,r,f,t-12],1.54,.255)
    walk('press',[0,3,5,6.5],[36,38],2,.26)
    walk('snare',[2,6],[50,53],1.84,.158)
    if(second)walk('clavecin',[.5,1.5,2.5,3.5,4.5,5.5,6.5,7.5],[t+12,r+24,f+12,r+12],2.2,.167)
  }else{
    play(second?'strings':'felt',theme,.301)
    walk('box',[1.54,3,4],[f+12,t+12,f+24],4,.129)
    n(.42,'viola',t,5,.169)
    if(second)n(.09,'choir',r+24,5.66,.153)
    if(k%4===0)n(.13,'bronze',47,5,.107)
  }
  return e
}

// Each court has its own rhythm section, call and response. Twenty seconds
// into a duel use the relative voices instead of starting the opening over.
export function courtBar(score,bar,base){
  const {meter:m,round,echo}=score,k=bar%16
  const half=bar>=16,voice=base.find(e=>e.part==='horn'||e.part==='strings')
  const [r,f,t]=triads[score.changes[k]],h=t+12
  const high=half!==echo
  const e=base.filter(ev=>!['wire','vowel','iron','hammer','rim'].includes(ev.part))
  for(const a of e)if(a.part!=='hide')a.volume*=half?.54:.77
  const n=(at,part,key,span,volume)=>e.push({beat:bar*m+at,part,key,span,volume})
  function run(part,steps,notes,span,gain){
    steps.forEach((at,i)=>n(at,part,notes[i%notes.length],span,gain*(i%2?.81:1)))
  }
  function beat(voice,keys,vol){run(voice,score.hits,keys,2.7,vol)}
  if(round===1){
    n(.03,'abbot',r,m+.6,.34)
    n(.06,'abbot',high?h:t,m+.2,.203)
    run('buoy',[0,3],[r,f],6.7,.219)
    beat('war',[32,38,35],.246)
    if(k%2)run('rim',[1.5,2,4.5,5,5.5],[43,48,52],1.25,.192)
    if(high)run('choir',[.19,3.12],[h,t],3.58,.237)
  }
  if(round===2){
    run('reef',[0,3.5],[r,h-12],4.73,.304)
    run('ice',[0,2.5,3.5,5,5.5,6],[h,f+24,h+7,h,t,f+12],2.6,.179)
    beat('motor',[r,f,t],.224)
    if(high)run('snare',[1,3.5,5.5,6.5],[44,49,51,52],1.1,.19)
  }
  if(round===3){
    beat('war',[32,39,34,44],.349)
    run('horn',[0,3,6],[r,r+12,t],3.21,.306)
    run('wire',[1,2,4,5,7,8],[f,r+12,t],1.4,.171)
    if(high)run('viola',[.13,3.13,6.13],[t,h,f+12],3.06,.288)
    if(k%2)run('rim',[6,7,7.5,8,8.5],[44,46,48],1.4,.19)
  }
  if(round===4){
    // Dawn climbs over the first half of each bar. Dusk mirrors her.
    run('blade',[0,.75,1.5,3],[r+12,f+12,h,f+24],1.56,.226)
    run('ice',[4,4.75,5.5,7],[f+24,h,f+12,r+12],1.84,.309)
    beat('motor',[r,f,r+12,t],.28)
    run('snare',high?[2,5.5,6,7.5]:[2,6],[51,47],1.5,.239)
    if(half)n(.14,'abbot',t,m,.211)
  }
  if(round===5){
    for(let i=0;i<14;i++){
      const notes=high?[t,h,f+12,h,r+24,r+12,t]:[r+12,t,f+12,t+12,f+12,t,r+12]
      n(i*.5,'clavecin',notes[i%7],1.67,i%2?.107:.212)
    }
    run('iron',[0,2,4,5,6],[48,50],1.3,.22)
    run('viola',[0,4],[voice?.key??t,f],4.31,.29)
  }
  if(round===6){
    beat('war',[28,31,35,32,37,39],.33)
    n(.08,'abbot',r,12.58,.252)
    run('choir',[0,6],[t,h],6.86,.283)
    run('strings',[0,3,6,9],high?[r+24,h,f+24,h]:[r+12,t,f+12,t],3.43,.25)
    run('frame',[0,1,2,3,6,7,8,9,10.5],[43,41,38,35],1.5,.187)
    if(high)run('wire',Array.from({length:12},(_,i)=>i),[r,f,r+12,t],1.35,.21)
    if(k%4===3)n(6,'bronze',47,7,.197)
  }
  if(half&&k%8===6)beat('bronze',[48,59,53],.11)
  if(high&&k%4===3)n(m-1,'frame',32,3,.211)
  return e
}

// Resonant animal calls. Pitch contours, subharmonics and moving oral
// resonances are independent, so changes in size don't slow the gesture.
export function fauna(add,rate){
  let seed=17761
  function voice(name,duration,contour,formants,rough,flutter,grain){
    const n=round(rate*duration),signal=new Float32Array(n)
    const filters=formants.map(freq=>({freq,x:0,y:0,r:exp(-PI*(39+freq*.13)/rate)}))
    const predator=name==='asterion'||name==='sirocco'
    let p=0,breath=0,vibrato=0,low=0,cry=0,nose=0
    for(let i=0;i<n;i++){
      const t=i/rate,x=i/n
      const index=contour.findIndex(a=>a[0]>x)
      const [l,a,b]=contour[index-1],[h,c,d]=contour[index]
      const s=(x-l)/(h-l),v=s*s*(3-2*s)
      const pitch=(1-v)*a+v*c,env=(1-v)*b+v*d
      seed=(Math.imul(1664525,seed)+1013904223)>>>0
      const hiss=seed/2147483648-1
      breath+=.48*(hiss-breath)
      low+=.037*(breath-low)
      vibrato+=.004*(low-vibrato)
      p+=tau/rate*pitch*(1+rough*(1.46*vibrato+.08*sin(t*21.7)+.025*sin(t*96)))
      const pulse=sin(p+.29*sin(p*1.99))+rough*.72*sin(p*.499)
      const noise=grain*breath*(.4+.38*sin(p)+.25*sin(p*.504))
      const reed=tanh((1.15+rough*3)*pulse)+noise
      let out=.073*reed+.19*low+.11*sin(p*.5)
      for(const f of filters){
        const mouth=1+.33*env-.28*x+.043*sin(t*16)
        const q=2*f.r*cos(tau*f.freq*mouth/rate)*f.y-f.r*f.r*f.x+(1-f.r)*reed
        f.x=f.y; f.y=q
        out+=q*.18
      }
      // A ragged high register breaks free of the bellow. Keep irregular
      // growl bursts underneath rather than a purely pitched oscillator.
      if(predator){
        const open=env*(.65+.35*sin(9*t+sin(4.5*t)))
        cry+=tau/rate*(name==='sirocco'?820:445)*(.28+.86*open+.27*vibrato+.038*sin(71*t))
        nose+=.16*(hiss-nose)
        const rasp=sin(cry+1.7*sin(p*1.564)+1.5*nose+1.4*sin(1.498*cry))
        const gate=.35+.65*min(1,Math.abs(sin(64*t+12*vibrato)*1.61))
        out=out*.68+gate*(.68*open*rasp+1.38*nose+.23*(breath-nose))
      }else if(name!=='whale'){
        out+=.17*sin(2.003*p+.66*sin(p*1.54))+.31*breath
      }
      signal[i]=tanh(out)*env*(1-flutter*.38*(1+sin(t*93+2.91*sin(8*t))))
    }
    for(const delay of [.15,.31,.49]){
      const offset=round(rate*delay)
      for(let i=n-1;i>=offset;i--)signal[i]+=signal[i-offset]*.19
    }
    for(let i=0;i<n;i++)signal[i]*=min(1,i/120,(n-i)/2800)
    add('s'+name,signal,.157)
  }
  voice('whale',4.2,[[0,90,0],[.14,116,.8],[.35,168,.91],[.57,96,.43],[.76,72,.62],[1,70,0]],[212,510,920],.25,.12,.24)
  voice('sirocco',2.32,[[0,62,0],[.1,164,.91],[.25,277,.83],[.37,159,.6],[.59,116,.97],[.84,54,.32],[1,40,0]],[310,782,1773,2410],.92,.71,1.82)
  voice('asterion',2.71,[[0,44,0],[.11,64,.74],[.2,89,.91],[.49,129,.85],[.61,77,.6],[.82,54,.73],[1,43,0]],[181,394,583,1033],.88,.49,1.31)
  voice('dawn',1.49,[[0,166,0],[.13,224,.84],[.32,362,.98],[.51,219,.73],[.69,324,.61],[1,144,0]],[528,870,1479],.43,.35,.42)
  voice('dusk',1.75,[[0,197,0],[.16,217,.96],[.27,172,.71],[.4,212,.97],[.83,74,.46],[1,66,0]],[272,617,1063],.75,.36,.81)
}

// The bell's metal throat and the Last Hour's pre-echo are applied at
// bake time. Keep the direct speech in the foreground for intelligibility.
export function chamber(signal,speaker,rate){
  const bell=speaker==='Bell Prior',hour=speaker==='Last Hour',child=speaker==='Shore child'
  const echo=hour?.119:child?.068:bell?.047:.052
  const direct=signal.slice(),len=signal.length
  const d=round(rate*echo)
  let grain=0
  for(let i=0;i<len;i++){
    const y=direct[i]
    grain+=.38*(y-grain)
    const shimmer=bell?.21*sin(tau*i*49/rate):0
    const paths=bell?.24:hour?.186:.086
    const tail=(direct[i-d]??0)+.52*(direct[i-3*d]??0)+.36*(direct[i-4*d]??0)
    const future=hour?.19*(direct[i+d]??0):0
    signal[i]=(y*(1+shimmer)+grain*(hour?.21:0)+paths*tail+future)*min(1,i/60,(len-i)/360)
  }
}
