// One minute past noon. The child's call is A G# F# on the beach,
// answered in reverse on the return, then harmonized in major at sunrise.
// Render these acoustic colours once in the bank, never on the game thread.
const {PI,sin,exp,min,max}=Math
export function minuteVoices(rate){
  const tones={}
  let seed=8511
  function voice(id,key,length,attack,f){
    const data=new Float32Array(Math.ceil(rate*length)),step=2*PI*440*2**((key-69)/12)
    let air=0,body=0
    for(let i=0;i<data.length;i++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0
      air+=.44*(seed/2147483648-1-air)
      body+=.066*(air-body)
      data[i]=f(i/rate,step*i/rate,air,body)*min(1,i/30,(data.length-i)/510)
    }
    tones[id]={key,attack,buffer:{data,hz:rate}}
  }
  // The faint lip of air before pitch arrives makes the answer audible
  // through the string desk without a piercing high-frequency transient.
  voice('whistle',69,4.2,.1,(t,p,air,body)=>{
    const breath=1-exp(-10*t)
    const a=p+.38*exp(-24*t)+.18*breath*sin(t*31)+.115*sin(t*5.31)
    return (.44*sin(a)+.11*sin(2*a)+.041*sin(3*a)+.019*sin(5*a)
      +(.1+.22*exp(-16*t))*(air-body))*(.77+.11*sin(t*5)+.047*sin(t*32))
  })
  voice('felt',61,5,.009,(t,p,air,body)=>{
    const a=p+.064*(1-exp(-49*t))
    return (.3*sin(a)+.22*sin(1.0027*a)+.074*sin(.999*a))*exp(-1.05*t)
      +(.24*sin(2.001*a)+.138*sin(3.004*a)+.051*sin(4.009*a))*exp(-2.5*t)
      +(.08*sin(6.024*a)+.041*sin(8.073*a))*exp(-6.3*t)+.43*body*exp(-44*t)
  })
  voice('choir',57,6,.37,(t,p,air,body)=>{
    // Sustained low Oo opens to Ah. Independent breath and pitch drift.
    let y=0
    for(let v=-1;v<=1;v++){
      const a=p*(1+.0037*v)+.18*sin((30+v*2.5)*t+v)+.21*sin((4.2-v)*t)
      const open=.5-.5*sin(2.8*t+v-.3)
      y+=(.123*sin(a)+.093*sin(2*a)+open*(.114*sin(3*a)+.052*sin(4*a))
        +.019*sin(6*a)+.018*sin(9*a))*(.83+.16*sin((3.7+v)*t+v))
    }
    return y+.081*body
  })
  voice('frame',36,2.4,.003,(t,p,air,body)=>{
    const a=p+9*(1-exp(-22*t))
    return (.69*sin(a)+.263*sin(1.48*a)+.22*sin(2.09*a))*exp(-5*t)
      +(.24*sin(3.07*a)+1.12*body)*exp(-11*t)+1.22*air*exp(-54*t)
  })
  voice('bronze',60,2.8,.007,(t,p,air,body)=>
    ((air-body)*(.71+.16*sin(37*t))+.066*sin(5.73*p)+.051*sin(8.037*p)+.041*sin(11.67*p))*exp(-3.98*t)
      +.24*body*exp(-1.54*t))
  return tones
}

// A second four-bar stem restores the live ebb and flow that a single
// rendered loop lost. All voices here are unpitched. The pulse can grow
// under any bar in the parent movement, even during a change of harmony.
export function pressureEvents(score,bar){
  const {meter:m,hits,zone,round,echo}=score
  const events=[]
  function tap(time,part,key,span,volume){
    events.push({beat:bar*m+time,part,key,span,volume})
  }
  const taps=hits??[[0,m/2],[0,m/3,2*m/3],[0,2,4],[0,m/2]][zone]
  tap(0,'frame',34,3.94,.36)
  for(const [i,t] of taps.entries()){
    if(i)tap(t+.026,'frame',i%2?40:36,2.61,.21)
    const next=taps[i+1]??m
    const reply=t+.5*(next-t)
    tap(reply,zone===2||round===5?'iron':'rim',52+(i%3)*2,.92,.11)
    if(echo||bar===2)tap(reply+.26,'air',65,.6,.14)
  }
  if(!bar)tap(.053,'bronze',55,6,.128)
  if(bar===3){
    for(let i=0;i<4;i++)tap(m-2+i*.5,'hide',46-i*2,1.63,.08+i*.048)
    tap(m-.5,'bronze',64,3,.081)
  }
  return events
}

// A transition matched to the lens cuts played during each fall, a 12-second glide,
// and a quiet, looping major-mode coda after restoration. Each fall
// borrows the sound of the next place before the new ground appears.
const bridges={
  film1:[[54,61,66],[50,57,66],[47,54,62],[47,54,66]],
  film2:[[47,54,62],[43,50,59],[37,44,53],[42,49,57]],
  film3:[[42,49,58],[37,44,56],[45,52,61],[38,45,54]],
  flight:[[42,49,57],[38,45,54],[45,52,61],[40,47,56],[35,42,50],[38,45,54],[37,44,54],[37,44,53]],
  noon:[[42,49,58],[39,46,54],[35,42,51],[37,44,53],[42,49,58],[35,42,51],[39,46,54],[37,44,54],
        [35,42,51],[42,49,58],[37,44,53],[39,46,54],[35,42,51],[37,44,53],[42,49,58],[42,49,58]]
}
export function specialCue(name){
  const changes=bridges[name],bars=changes.length
  const duration=name==='noon'?32:name==='flight'?12:name==='film2'?14:10.5
  return {id:name,changes,meter:6,bpm:360*bars/duration,scene:name==='noon'?null:name}
}
export function colour(score,k,bar){
  const events=[]
  const {id,meter:m,scene,zone,echo,round}=score
  function note(time,part,key,span,volume){
    events.push({beat:k*m+time,part,key,span,volume})
  }
  function call(keys,part,gain){
    keys.forEach((key,i)=>note(.045+i*m/keys.length,part,key,m/keys.length+.53,gain*(1-i*.08)))
  }
  if(bridges[id]){
    const [root,fifth,third]=score.changes[k]
    const sky=id==='flight',sun=id==='noon',clock=id==='film2'
    note(.04,'keel',root>40?root-12:root,6.55,.139)
    note(.06,'choir',third,6.97,.194)
    note(.2,clock?'wire':'strings',fifth,6.32,.141)
    if(sun){
      const descant=[[70,68,66],[66],[63,66],[68],[70,73],[75,73],[70,66],[68],
                     [63,66],[70,68,66],[65,68],[70],[71,70],[68,65],[66],[61]]
      if(k!==15)call(descant[k],k<8?'felt':'whistle',.201)
      for(let i of [0,2,3,4.5])note(i+.19,'gut',[root+12,third,fifth+12,third+12][[0,2,3,4.5].indexOf(i)],4,.113)
      if(k===14)note(.025,'buoy',42,11,.146)
    }else if(sky){
      const arc=[[66,69,73],[74,73],[69,73,76],[76,71],[71,74,78],[78,76,74],[73,68],[65,68,73]]
      call(arc[k],'whistle',.216)
      for(let i=0;i<6;i++)note(i,'gut',[root+12,fifth+12,third,third+12,fifth+12,third][i],3.9,.173)
      note(0,'frame',37,3.84,.22)
      note(3,'hide',42,2.37,.188)
      note(4.5,'rim',53,1.24,.139)
    }else{
      const melody={film1:[[69,68],[66,62],[59,62],[66]],film2:[[66,62],[59,55],[56,53],[54]],film3:[[73,70],[68,65],[64,61],[62]]}
      call(melody[id][k],clock?'horn':id==='film1'?'glass':'felt',.244)
      if(!k)note(.01,'bronze',54,7,.148)
      if(clock)for(let i=0;i<=k;i++)note(6*i/(k+1),'press',35,2.05,.149)
      if(k===3)note(0,'buoy',root,6.2,.172)
      if(clock){
        const arch=[[54,59,62,66,71,74],[74,78,83,78,74,71],[73,68,65,61,65,68],[66,69,73,78,73,69]]
        arch[k].forEach((pitch,i)=>note(.12+i,'ice',pitch,3.5,.168))
        note(0,'viola',[62,74,68,66][k],6.3,.204)
        note(0,'war',34,4.7,.222)
      }else if(id==='film1')note(.75,'reef',fifth,5.57,.247)
      else note(.24,'box',third+12,4.35,.135)
    }
    return events
  }
  if(scene){
    if(scene==='rise'){
      if(k>=1)note(.05,'choir',[49,54,52,59,49,54,59,49,54,49][k],6.33,.159)
      if(k===1||k===7)note(.19,'bronze',52,6,.14)
      if(k===9)call([66,68,69],'felt',.213)
    }else if(scene==='heal'){
      if(k===0||k===5)call(k?[70,68,66]:[69,68,66],'felt',.185)
      if(k>=2)note(.03,'choir',[0,0,63,61,56,58,54][k],6.52,.183)
      if(k===5)note(.07,'bronze',56,8,.126)
    }else if(scene==='clear')note(.1,'felt',k&&round===5?70:66,6,.154)
    return events
  }
  const keel=bar.find(e=>e.part==='keel')
  if(round){
    const bass=keel.key
    const lead=bar.find(e=>e.part==='strings'||e.part==='horn')
    if(k%4===0)note(.03,'bronze',55,6,.072)
    if(k%4===3)note(m-1.1,'frame',37,3,.124)
    if(k>=8||round===6||echo)note(.15,'choir',bass+24,m+.61,round===6?.193:.145)
    if(lead&&k%2===0)note(m*.63,'felt',lead.key+12,m*.92,.116)
  }else{
    if(k%8===0)call(echo?[66,68,69]:[69,68,66],zone===2?'hammer':'felt',.113)
    if(keel&&k%8>=4)note(.18,'choir',keel.key+24,m+.5,.111)
    if(k%8===6||k%8===7){
      const fragment=score.line[k]
      call(fragment.map(key=>key<60?key+12:key),zone===1?'whistle':'felt',.125)
    }
  }
  return events
}
