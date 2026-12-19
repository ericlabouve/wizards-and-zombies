// Reuse the expedition's live ensemble, its complete score and the spoken lines.
// Run from Nightward with node Astra/Art/audio.mjs. No browser, TTS or network.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {minuteVoices,colour,pressureEvents,specialCue} from './minute.mjs'
import {fauna,instruments,courtBar,overture,stanza,chamber} from './procession.mjs'
const root=fileURLToPath(new URL('../../',import.meta.url))
const web=root+'Web/'
const mod=file=>import('data:text/javascript;base64,'+readFileSync(web+file).toString('base64'))
const {unpackStems}=await mod('scoreCodec.mjs')
const {movement,writeBar}=await mod('tideBook.js')
const {tideVoices}=await mod('tideMusicVoices.js')
const testimony=readFileSync(root+'Astra/Source/Astral/Lines.inl','utf8').split('\n')
  .filter(s=>s.includes('TEXT(')).map(s=>[...s.matchAll(/TEXT\(("(?:[^"\\]|\\.)*")\)/g)].map(m=>JSON.parse(m[1])))
const {exp,sin,min,max,PI,round}=Math
const rate=24000
const files=new Map()
// Fixed-size, null-padded ASCII names followed by the mono sample count and PCM.
// Align all clip starts on a four-byte boundary.
function add(name,signal,level=0){
  assert(!files.has(name)&&/^[a-z0-9]+$/.test(name)&&name.length<32,name)
  const n=signal.length
  let power=0
  for(let i=0;i<n;i++)power+=signal[i]*signal[i]
  const rms=Math.sqrt(power/n)
  assert(rms>.00001&&Number.isFinite(rms),name)
  const out=Buffer.alloc(36+(n+(n%2))*2)
  out.write(name,0,'ascii')
  out.writeUInt32LE(n,32)
  const gain=level?level/rms:1
  for(let i=0;i<n;i++){
    const value=signal[i]*gain
    out.writeInt16LE(round(32640*(level?Math.tanh(value):min(1,max(-1,value)))),36+i*2)
  }
  files.set(name,out)
}
const {table,rate:sourceRate}=JSON.parse(readFileSync(root+'Astra/Art/court-speech.json'))
assert.equal(sourceRate,rate)
const source=readFileSync(root+'Astra/Art/court-speech.adpcm')
for(const [id,speaker,a,b] of testimony){
  const lines=a===b?[a]:[a,b]
  for(const [n,line] of lines.entries()){
    assert(table[speaker]?.[line], 'Rebuild the new reading with node Astra/Art/speech.mjs: '+id)
    const [start,length]=table[speaker][line]
    assert(start>=0&&start+length<=source.length)
    // These two stems store consecutive halves of a single voice.
    const audio=new Float32Array(2*length)
    unpackStems(source.subarray(start,start+length),audio.subarray(0,length),audio.subarray(length))
    chamber(audio,speaker,rate)
    add('v'+n+id,audio,.159)
  }
}
const speechCount=files.size
const voices=tideVoices({
  createBuffer(channels,n,hz){
    assert.equal(channels,1)
    const data=new Float32Array(n)
    return {data,hz,getChannelData:()=>data}
  }
})
Object.assign(voices,minuteVoices(rate),instruments(rate))
// Give the first crossing its own four new themes straight away, then
// introduce the browser suite as the second movement after three minutes.
const alternates=['strand','deep','escapement','frost']
function render(name,d,drumsOnly=false){
  const firstZone=d?.[3456]===0?d[3412]:undefined
  const fresh=(firstZone!==undefined&&!alternates.includes(name))||name==='title'
  const score=fresh?overture(alternates[firstZone]??name):d?movement(d):specialCue(name)
  const boss=score.round&&!score.scene
  if(score.scene==='clear')score.bpm=360*score.changes.length/(score.round===5?6.8:4.6)
  const tick=rate*60/score.bpm
  const bars=drumsOnly?4:score.changes.length*(boss?2:1)
  const n=round(score.meter*bars*tick)
  const track=new Float32Array(n),send=new Float32Array(n)
  if(score.recorded&&!drumsOnly){
    const master=readFileSync(web+'Audio/orrery.adpcm')
    const drums=new Float32Array(n)
    assert.equal(n,master.length)
    unpackStems(master,track,drums)
    for(let i=0;i<n;i++)track[i]=.6*track[i]+.26*drums[i]
  }
  for(let bar=0;bar<bars;bar++){
    const base=d&&!fresh&&!drumsOnly?writeBar(score,bar):[]
    const phrase=drumsOnly?pressureEvents(score,bar):boss?courtBar(score,bar,base):
      fresh?stanza(score,bar):base.concat(colour(score,bar,base))
    for(const e of phrase){
      const voice=voices[e.part],{data,hz}=voice.buffer
      const speed=2**((e.key-voice.key)/12)*hz/rate
      const start=round(e.beat*tick),span=min(round(e.span*tick),Math.floor((data.length-1)/speed))
      const gain=e.volume*(e.accent&&!score.round?.11:1)
      const dry=['press','wire','hide','rim','frame','bronze','war','snare','motor'].includes(e.part)
      const rise=min(.46*span,voice.attack*rate),fall=min(.43*span,.271*rate)
      for(let j=0;j<span;j++){
        const cursor=j*speed,lo=Math.floor(cursor)
        const x=data[lo]+(data[lo+1]-data[lo])*(cursor-lo)
        const t=start+j
        if(t>=n&&score.scene)break
        const y=x*gain*min(1,j/rise,(span-j)/fall)
        track[t%n]+=y
        if(!dry)send[t%n]+=y
      }
    }
  }
  const wide=score.zone===1||score.scene==='heal'
  for(const [time,gain] of wide?[[1.5,.205],[3,.184],[5,.098]]:[[.455,.119],[1.5,.151]]){
    const delay=round(time*tick)
    let filter=0
    for(let i=0;i<n;i++){
      filter+=(send[i]-filter)*.4
      if(i+delay<n||!score.scene)track[(i+delay)%n]+=gain*filter
    }
  }
  // Down through the surf, then up out of it. Cross the waterline at
  // the sky cut, land a low boom when the glass ship splits.
  if(['film1','film2','film3'].includes(name)){
    let a=0,b=0,c=0,seed=1743
    for(let i=0;i<n;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const x=i/n,t=i/rate
      a+=.032*(seed/2147483648-1-a)
      b+=.28*(a-b)
      c+=.009*(b-c)
      if(name==='film1')track[i]+=(b*.159+c*.52)*sin(PI*x)**2+.023*sin(t*510-19*t*t)*sin(PI*x)
      if(name==='film2'){
        const crest=max(0,1-Math.abs(x-.333)*3)
        track[i]+=(b*.37+c*.56)*crest+.018*sin(t*207+31*t*t)*crest
      }
      if(name==='film3')track[i]+=(.8*b+.09*sin(t*315+13*(1-exp(-6*t))))*exp(-1.76*t)+b*.32*sin(PI*x)
    }
  }
  if(score.scene){
    for(let i=0;i<n;i++)track[i]*=min(1,(n-i)/5600)
  }
  if(drumsOnly){
    // Align every four bars. The fractional sample rounding error is
    // absorbed by the short fade at each end of the percussion stem.
    for(let i=0;i<72;i++){track[i]*=i/72;track[n-1-i]*=i/72}
    add(name,track,.105)
  }else{
    add(name,track,score.round&&!score.scene?.146:.122)
    if(d&&!score.scene&&!alternates.includes(name))render('pulse'+name,d,true)
  }
}
for(let echo of [0,1]){
  for(let j=0;j<4;j++)render('shore'+echo+j,{3412:j,3456:echo})
  for(let j=1;j<=6;j++){
    render('court'+echo+j,{1850:3,1990:j,3456:echo})
    render('clear'+echo+j,{1850:j<=2?9:7,1990:j,3456:echo})
  }
}
for(let end of [4,5])render('film'+end,{3413:end,3414:0})
for(const name of ['film1','film2','film3','flight','noon','title'])render(name)
alternates.forEach((id,j)=>render(id,{3412:j,3456:0}))
const stems=[...files.keys()].filter(id=>id.startsWith('pulse')).length
const songCount=files.size-speechCount-stems

// Short diegetic cues. Sources decay before the next event, even during rapid fire.
let seed=5127
function effect(name,duration,voice){
  const n=round(duration*rate),audio=new Float32Array(n)
  let dust=0,bass=0
  for(let i=0;i<n;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    dust+=.4*(seed/2147483648-1-dust)
    bass+=.07*(dust-bass)
    const t=i/rate
    audio[i]=voice(t,dust,bass)*min(1,i/96,(n-i)/980)
  }
  add('s'+name,audio,.136)
}
function chime(t,hz){
  if(t<0)return 0
  const p=2*PI*t*hz
  return exp(-2.9*t)*(sin(p)+.61*sin(p*1.004)+.31*sin(p*2.021)+.18*sin(p*3.11))*(1-exp(-110*t))
}
function peal(name,keys,step,tail=1.24){
  effect(name,step*(keys.length-1)+tail,t=>keys.reduce((v,f,i)=>v+chime(t-step*i,f),0))
}
peal('door',[185,277,554],.081)
peal('wave',[138.59,207.65,277.18],.139)
peal('level',[277,369,554,659,831],.083)
peal('pearl',[1109,1661],.071,.56)
peal('toll',[92.5,138.59,185],.041,1.8)
peal('key',[554,831,1109],.096)
peal('heal',[369,554,739],.17)
effect('tide',2.31,(t,d,b)=>sin(PI*t/2.31)*(b+d*.052+sin(t*91)*.047))
effect('rift',1.49,(t,d,b)=>sin(PI*t/1.49)*(b+.04*sin(276*t+373*t*t)+d*.14))
effect('hurt',.38,(t,d,b)=>exp(-9*t)*(.46*sin(t*371+9*(1-exp(-59*t)))+b*2.9+d*.13))
effect('fall',.65,(t,d,b)=>exp(-5.9*t)*(.12*sin(t*166)+b*2+d*.17))
effect('hit',.186,(t,d,b)=>exp(-15*t)*(d*.35+b+.21*sin(760*t-1090*t*t)))
effect('crack',.93,(t,d,b)=>exp(-6*t)*(d*.28+b+sin(273*t+3*sin(63*t))*.18)+chime(t-.035,1390)*.032)
effect('breath',1.3,(t,d,b)=>sin(PI*t/1.3)*(b+d*.11+.024*sin(t*279+320*t*t)))
effect('burst',1.36,(t,d,b)=>exp(-3.8*t)*(b+.24*d+.12*sin(t*283+13*(1-exp(-31*t)))))
effect('step',.21,(t,d,b)=>exp(-14*t)*(b+d*.34))
effect('jump',.381,(t,d,b)=>exp(-6*t)*(b+d*.17+.03*sin(452*t+1153*t*t)))
for(const [i,hz] of [660,263,392,175].entries()){
  effect('cast'+i,.53,(t,d,b)=>{
    const f=hz*2*PI*(t-.81*t*t)
    return exp(-6.4*t)*(sin(f)*.137+sin(f*1.998)*.051+sin(f*.51)*.08+b+d*(i===1?.45:.11))
  })
}
fauna(add,rate)
const header=Buffer.alloc(12)
header.write('AUD1');header.writeUInt32LE(rate,4);header.writeUInt32LE(files.size,8)
const folder=root+'Astra/Content/AstraData/'
mkdirSync(folder,{recursive:true})
writeFileSync(folder+'Tide.pcm',Buffer.concat([header,...files.values()]))
console.log({speechCount,songCount,stems,cues:files.size-speechCount-songCount-stems})
