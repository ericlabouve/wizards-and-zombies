// Build with node Astra/Art/realms-audio.mjs. No network, TTS or audio tools.
// Each packed score byte stores two IMA nibbles, one for each independent
// music stem. Unreal decodes the active and retiring pairs on demand.
import {readFileSync,writeFileSync,mkdirSync,renameSync} from 'node:fs'
import assert from 'node:assert/strict'
import {packScore,unpackStems} from '../../Web/scoreCodec.mjs'
import {minuteVoices} from './minute.mjs'
import {instruments,chamber} from './procession.mjs'
const read=key=>readFileSync(new URL('../../Web/'+key,import.meta.url))
const moduleFromWeb=key=>import('data:text/javascript;base64,'+read(key).toString('base64'))
const {cues,instructions,splitLine}=await moduleFromWeb('embersTrial.js')
const {sin,cos,tanh,exp,PI,min,max,abs,sqrt,round,floor}=Math
const rate=24000,tau=PI*2
const files=new Map()
function store(name,buffer,packed=false){
  assert(!files.has(name)&&/^[a-z0-9]+$/.test(name)&&name.length<32,name)
  const size=buffer.length,n=packed?size:size/2
  assert(n>0&&Number.isInteger(n))
  const out=Buffer.alloc(36+4*Math.ceil(size/4))
  out.write(name,0,'ascii')
  out.writeUInt32LE(n+(packed?0x80000000:0),32)
  buffer.copy(out,36)
  files.set(name,out)
}
function rms(signal){
  let p=0
  for(const x of signal)p+=x*x
  return sqrt(p/signal.length)
}
function pcm(signal,level){
  const body=Buffer.alloc(signal.length*2),gain=level/rms(signal)
  assert(gain>0&&Number.isFinite(gain))
  for(let i=0;i<signal.length;i++)body.writeInt16LE(round(32640*tanh(signal[i]*gain)),2*i)
  return body
}
const recordings=read('Audio/story.adpcm'),speech=JSON.parse(read('Audio/story.json'))
// Sable's native voice is mastered separately so the original browser
// production and the other three performances stay byte-identical.
const veil=JSON.parse(readFileSync(new URL('./Voice/story.json',import.meta.url)))
const veilRecordings=readFileSync(new URL('./Voice/story.adpcm',import.meta.url))
assert.equal(speech.rate,rate)
assert.equal(veil.rate,rate)
const lines=JSON.parse(read('adventureStory.js').toString().match(/const lines=(\[[\s\S]*?\])/)[1])
const actors=['Elara','Orren','Ivara','Sable']
function voice(id,line,hero=false){
  for(const [wizard,speaker] of (hero?actors:['Aster']).entries()){
    const [off,n]=(speaker==='Sable'?veil:speech).table[speaker][line]
    const audio=speaker==='Sable'?veilRecordings:recordings
    assert(off+n<=audio.length)
    const data=new Float32Array(n*2)
    unpackStems(audio.subarray(off,off+n),data.subarray(0,n),data.subarray(n))
    chamber(data,speaker,rate)
    store('v0'+id+(hero?'w'+wizard:''),pcm(data,.159))
  }
}
lines.forEach((line,i)=>voice('ar'+(i+1),line,i===1||i===4))
;['Take the other gate. We’ll cut him off at the summit.','That’s the storm peak. I know a shorter way.',
  'The white herd knows the way. Fly!','No more gates, Aster. It’s over.',
  'We lost his trail. Back to the summit!','The storm’s too strong. Fall back!']
  .forEach((line,i)=>voice('af'+(i+1),line,true))
voice('af7','Keep up, little bones!')
voice('af8','Vyr! Tear the sky out from under them!')
;[...cues.map(row=>row[2]),...instructions,splitLine].forEach((line,i)=>voice('ad'+(i+1),line))
assert.equal(files.size,56)
const dialogue=files.size
function song(name,bed,pulse){
  const count=bed.length,raw=Buffer.alloc(4*count)
  assert.equal(count,pulse.length)
  // Include a quiet rhythmic ostinato in the first stem. The second adds
  // syncopation and weight as enemies get close.
  for(let i=0;i<count;i++)bed[i]+=.34*pulse[i]
  // Each loop starts with fresh IMA predictor history. Taper both sides of
  // the seam to zero over 4 ms, avoiding a click without shifting the beat.
  const tail=rate*.004
  for(let i=0;i<tail;i++){
    const gain=.5-.5*cos(PI*i/tail)
    bed[i]*=gain;bed[count-1-i]*=gain
    pulse[i]*=gain;pulse[count-1-i]*=gain
  }
  const a=pcm(bed,.117),b=pcm(pulse,.078)
  for(let i=0;i<count;i++){
    raw.writeInt16LE(a.readInt16LE(2*i),4*i)
    raw.writeInt16LE(b.readInt16LE(2*i),4*i+2)
  }
  store(name,Buffer.from(packScore(raw)),true)
}
const catalog=['vesper','cinder','moonwell','starling','reliquary','stormflight','tempest','broodmother','wayfarer']
for(const name of catalog){
  const original=read('Audio/'+name+'.adpcm')
  const bed=new Float32Array(original.length),pulse=new Float32Array(original.length)
  unpackStems(original,bed,pulse)
  song(name,bed,pulse)
}
const voices={...minuteVoices(rate),...instruments(rate)}
// Responses to the existing browser suite. Each row defines tempo, metre,
// tonic, melody instrument, ground instrument, bass degrees, answering motif
// and the syncopated strike pattern. The opening and answer exchange octaves
// in the second phrase. All notes are performed by Nightward's own ensemble.
const pages={
  undercroft:[92,4,38,'abbot','choir',[0,-2,-5,-7,-4,-5,-2,0],[12,7,8,14,12,10,7,3],[0,2.5]],
  psalm:[141,6,38,'viola','abbot',[0,3,2,-2,0,7,5,-1],[12,19,15,14,20,19,14,10],[0,1.5,3,4.5,5]],
  ember:[124,5,36,'blade','motor',[0,1,3,1,0,6,5,1],[7,8,12,13,15,12,7,6],[0,1,2.5,3.5]],
  furnace:[162,4,35,'blade','viola',[0,0,5,3,6,5,1,0],[12,15,18,19,18,15,13,6],[0,.75,1.5,2,3,3.5]],
  foxglove:[118,3,40,'whistle','felt',[0,3,7,5,0,8,3,-2],[19,20,19,15,12,14,10,7],[0,1.5,2.5]],
  bramble:[145,5,36,'clavecin','viola',[0,7,8,3,5,3,-2,0],[15,14,12,7,18,19,20,14],[0,1,2.5,3,4]],
  maw:[169,6,34,'motor','abbot',[0,6,0,1,0,6,-2,-1],[12,19,13,12,15,18,24,23],[0,.5,1.5,2.5,3,4,5,5.5]],
  braid:[108,3,41,'box','viola',[0,7,5,2,9,5,2,-5],[12,16,19,21,17,14,12,11],[0,2]],
  ledger:[89,4,37,'ice','choir',[0,-5,0,8,7,-2,5,1],[12,15,19,20,22,19,13,7],[0,1.75,3]],
  covenant:[133,4,35,'abbot','blade',[0,3,7,6,0,5,6,-1],[7,10,13,15,18,19,24,22],[0,1,1.5,2.75,3]],
  banish:[155,5,35,'blade','choir',[0,7,0,-1,0,8,6,-2],[7,10,13,15,24,22,18,19],[0,.5,1.5,2,3.5,4]],
  updraft:[182,4,40,'ice','motor',[0,3,7,5,8,7,3,5],[12,14,15,19,24,26,22,19],[0,1,1.5,2,2.75,3]],
  wyrm:[188,4,39,'blade','motor',[0,1,8,6,0,1,-2,0],[19,20,15,12,10,12,13,7],[0,.5,1,1.5,2,3,3.5]],
  college:[134,3,42,'clavecin','felt',[0,-2,-5,5,7,3,5,-1],[19,24,22,19,15,14,12,10],[0,1.5,2]],
  interval:[119,6,40,'whistle','box',[0,3,5,0,-2,5,7,0],[15,19,24,22,19,17,12,14],[0,2,3,5]],
  shadow:[138,4,37,'viola','reef',[0,-1,0,1,-5,-2,0,-1],[12,19,13,12,7,14,19,15],[0,.5,1.5,2.5,3]],
  mirror:[152,5,37,'blade','clavecin',[0,1,0,-1,7,6,3,1],[15,19,14,7,12,13,19,12],[0,1,1.75,2.5,3,4]],
  gloves:[169,4,38,'blade','motor',[0,0,3,0,5,8,7,5],[12,12,15,12,19,17,15,7],[0,.75,1,1.5,2,3,3.5]],
  knuckle:[171,4,38,'viola','blade',[0,-2,0,7,5,-2,3,1],[19,19,15,12,14,17,22,19],[0,.5,1,2,2.5,3]],
  wake:[91,3,43,'felt','choir',[0,4,5,-5,0,9,5,-5],[12,16,19,21,19,14,12,7],[0,2]]
}
function play(name,[bpm,meter,tonic,lead,pad,roots,melody,beats]){
  const tick=rate*60/bpm,bars=16,n=round(tick*bars*meter)
  const bed=new Float32Array(n),pulse=new Float32Array(n),wet=new Float32Array(n)
  function note(voice,pitch,at,span,gain,rhythm=false){
    const {buffer:{data},key,attack}=voices[voice]
    const speed=2**((pitch-key)/12)
    const start=round(at*tick),length=min(round(span*tick),floor((data.length-1)/speed))
    const rise=min(.49*length,rate*attack),fall=min(.47*length,.26*rate)
    for(let i=0;i<length;i++){
      const read=i*speed,k=floor(read),v=read-k
      const u=(start+i)%n
      const s=(data[k]*(1-v)+data[k+1]*v)*gain*min(1,i/rise,(length-i)/fall)
      if(rhythm)pulse[u]+=s
      else {bed[u]+=s;wet[u]+=s}
    }
  }
  const battle=beats.length>3
  for(let i=0;i<bars;i++){
    const t=i*meter,root=tonic+roots[i%8],raising=i>=8
    const pitch=tonic+melody[(i+2*(i>>3))%8]
    const scale=lead==='whistle'||lead==='ice'||lead==='box'?12:0
    note(pad,root+12,t,meter+.25,.31)
    note('reef',root,t,meter+.6,.39)
    if(i%4===0)note('bronze',57,t,2.1,.125)
    if(i%4===3||raising)note('choir',root+19,t+.04,meter,.16)
    note(lead,pitch+scale,t,meter*.76,.32)
    if(i%4!==3)note(lead,tonic+melody[(i+3)%8]+scale,t+meter*.64,meter*.43,.24)
    if(i%2===0)note('box',root+31,t+meter*.5,2.6,.12)
    if(i%2)note(battle?'viola':'felt',root+19,t+meter*.28,meter*.86,.115)
    if(battle||raising)for(let j=0;j<2*meter;j++){
      const harmonics=[0,7,12,15,12,7]
      const pitch=root+harmonics[(i+j)%6]+(battle?0:12)
      note(battle?'motor':'clavecin',pitch,t+j*.5,.64,j%2?.102:.16)
    }
    for(const [j,beat] of beats.entries()){
      note(j%3?'frame':'war',33+j%3*3,t+beat,1.37,j?.26:.45,true)
      if(battle&&beat>=1&&j%2)note('snare',49+i%3,t+beat+.025,.91,.27,true)
      if(j%2===1)note('bronze',68,t+beat+.25,1.32,.108,true)
    }
    if(i%4===3)for(let j=0;j<3;j++)note('frame',42-j*3,t+meter-1+j/3,.77,.18+j*.045,true)
  }
  for(const [offset,amount] of [[.47,.12],[1.5,.14],[2.82,.061]]){
    let delay=round(offset*tick),y=0
    for(let i=0;i<n;i++){y+=.36*(wet[i]-y);bed[(i+delay)%n]+=amount*y}
  }
  song(name,bed,pulse)
}
for(const [name,chart] of Object.entries(pages))play(name,chart)
// Field beds, impacts and calls, rendered once under the same deterministic seed.
let seed=0xade181
const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1)
const envelope=(t,start,span)=>t<start||t>start+span?0:sin(PI*(t-start)/span)**2
function field(name,seconds,f,rmsLevel=.106){
  const n=round(rate*seconds),data=new Float32Array(n)
  let hiss=0,wind=0,rumble=0
  for(let i=0;i<n;i++){
    hiss+=.39*(noise()-hiss)
    wind+=.056*(hiss-wind)
    rumble+=.009*(wind-rumble)
    data[i]=f(i/rate,hiss,wind,rumble)*min(1,i/140,(n-i)/426)
  }
  store(name,pcm(data,rmsLevel))
}
function bell(t,hz){
  if(t<0)return 0
  const p=tau*hz*t
  return ((sin(p)+.64*sin(p*2.01)+.3*sin(p*1.004))*exp(-1.4*t)+.37*sin(3.61*p)*exp(-5*t))*min(1,t*160)
}
function drip(t,hz){
  return t<=0?0:sin(tau*hz*t*(1+1.42*t))*min(1,t*170)*exp(-28*t)
}
field('xabbey',15,(t,h,w,r)=>.81*r+.15*w+.034*bell(t-2,145)+.028*bell(t-3.26,216)+.016*bell(t-8.8,291)+
  .041*drip(t-4.3,691)+.045*drip(t-11.8,712)+.045*drip(t-11.94,1200))
field('xpyre',14,(t,h,w,r)=>{
  const blast=envelope(t,1,5)+envelope(t,7,4.4)
  return r*(.6+blast)+w*.17+h*.11*(noise()>.996?13:1)+blast*.035*sin(249*t+.27*sin(31*t))
})
field('xwood',17,(t,h,w,r)=>{
  const bird=(s,f)=>envelope(t,s,.34)*sin(tau*f*(t-s)*(1-.38*(t-s)))
  return (.64+.27*cos(1.48*t))*(.29*w+.46*r+.04*h)+.026*(bird(2,1369)+bird(2.5,1010)+bird(12,1582)+bird(12.3,1402))
})
field('xmeadow',13,(t,h,w,r)=>.38*r+.23*w+.014*sin(2830*t+.41*cos(55*t))*envelope(t,5,3)+
  .021*sin(4120*t+sin(14*t))*envelope(t,7,2)+.013*sin(7080*t+sin(13*t))*envelope(t,7.2,1.8))
field('xcavern',14,(t,h,w,r)=>.65*r+.2*w+.14*drip(t-1,680)+.07*drip(t-1.16,680)+.11*drip(t-4,1070)+
  .05*drip(t-4.28,1070)+.12*drip(t-8.6,946)+.04*drip(t-9.01,946)+.04*bell(t-10.34,96))
field('xsky',13,(t,h,w,r)=>.79*r+.34*w+.044*h+(.54*r+.41*w+.09*h)*envelope(t,2.1,4.6)+
 .018*sin(t*701+6*sin(5*t))*envelope(t,7,2.5))
field('xcollege',12,(t,h,w,r)=>.39*r+.13*w+.05*h*(noise()>.997?27:1)+.013*bell(t-6.1,164)+.009*bell(t-7.65,212))
field('xwind',1.7,(t,h,w,r)=>(.66*r+.72*w+.12*h)*envelope(t,0,1.7))
field('xthunder',2.85,(t,h,w,r)=>.83*(w+.61*h)*exp(-16*t)+3*r*exp(-1.36*t)+.38*sin(510*t/(1+1.95*t))*exp(-3.72*t))
field('xstone',.94,(t,h,w,r)=>(r+.31*w+.21*h)*exp(-8*t)+.12*sin(t*817/(1+5*t))*exp(-10*t))
field('xwing',1.1,(t,h,w,r)=>(r+.41*w+.034*h)*envelope(t,0,.71)+.06*envelope(t,.16,.82)*sin(444*t-172*t*t))
field('xflame',1.48,(t,h,w,r)=>((1.59*r+.67*w+.18*h)*(1+.16*sin(39*t))+.32*h*exp(-10*t))*min(1,(1.48-t)*2.3))
field('xclaw',.45,(t,h,w,r)=>exp(-9*t)*(h*.38+w+.12*sin(4077*t/(1+7*t))))
field('xroot',1.5,(t,h,w,r)=>r*exp(-1.76*t)+.17*w+.28*h*(noise()>.992?11:.1)*exp(-3*t)+.19*sin(t*889/(1+2*t))*exp(-4*t))
field('xglove',.24,(t,h,w,r)=>exp(-31*t)*(h*.72+1.2*r+.86*sin(t*1214/(1+15*t))))
field('xpuff',.27,(t,h,w,r)=>w*envelope(t,0,.27)+.04*sin(1812*t-1830*t*t)*exp(-11*t))
field('xstrike',.18,(t,h,w,r)=>exp(-34*t)*(.25*h+.79*sin(t*972/(1+10*t))+.41*r))
field('xring',.58,t=>.62*bell(t,1232)+bell(t-.065,1664))
// Short, raspy intake, followed by three distinct open-throated roars.
for(const [id,hz,dur] of [['hiss',109,.85],['drake',81,2.15],['mother',63,2.56],['father',48,3.1],['groan',34,2.52]]){
  let p=0
  field('x'+id,dur,(t,h,w,r)=>{
    const u=t/dur
    p+=tau*hz/rate*(.68+.65*envelope(t,0,dur*.52)+.29*envelope(t,dur*.36,dur*.4)+.068*sin(42*t)+.29*r)
    const throat=tanh(3.1*sin(p+.38*sin(p*.516))+1.5*w)
    const grit=(.21*sin(3.4*p)+.11*sin(6.2*p))*(.6+.39*sin(9*t))
    const air=id==='hiss'?.3:.97
    return (.4*air*throat+grit*air+.61*w+(.38-air*.22)*h)*min(1,u*9)*(1-u**2)*(.84+.16*sin(47*t))
  },.14)
}
// A splitting root resonates through the hollow trunk. Three slightly
// detuned cavities answer an aperiodic pulse, plus the high squeal of
// tearing wood. No samples or external sound libraries.
function chamberMode(decay){
  const r=exp(-1/(rate*decay))
  let y=0,z=0
  return (v,hz)=>{
    const angle=tau*hz/rate
    const result=v*(1-r)*sin(angle)*2+2*r*cos(angle)*y-r*r*z
    z=y;y=result
    return result
  }
}
{
  let phase=0,growl=0
  const low=chamberMode(.0035),mid=chamberMode(.0024),high=chamberMode(.0014)
  field('xbough',2.05,(t,h,w,r)=>{
    const pressure=min(1,t*7)*min(1,(2.05-t)*1.81)
    const jaw=min(1,t*2.3)*min(1,(2.05-t)*.97)
    phase+=tau/rate*(42+18*jaw+13*envelope(t,.11,.83)+r*47+sin(t*50)*1.4)
    growl+=tau/rate*(441+157*envelope(t,.16,.72)-t*71+296*w)
    const source=tanh(6.1*sin(phase)+1.1*sin(phase*.667)+1.4*w+1.8*h)
    const resonances=1.06*low(source,224+244*jaw)+.71*mid(source,823+71*jaw)+.36*high(source,1497-292*jaw)
    const wood=sin(growl+.8*sin(phase*.33))*(.06*envelope(t,.05,.95)+.03*envelope(t,.81,.7))+.028*h
    return pressure*((.044*source+resonances+.14*w)*(.85+.16*sin(9.7*t)+.1*sin(t*23))+wood)
  },.133)
}
field('xtread',.61,(t,h,w,r)=>{
  const grit=(noise()>.985?1.25:.15)*h*exp(-9*t)
  const body=sin(tau*93*t/(1+2.71*t))*exp(-11*t)
  return grit+(w*.71+r*2.8)*exp(-6.1*t)+body*.71
})
{
  const snap=chamberMode(.0027),fiber=chamberMode(.005)
  field('xbranch',.83,(t,h,w,r)=>{
    const splinter=noise()>.996?14:1
    const snapAt=offset=>t<offset?0:exp(-151*(t-offset))
    const strike=.49*splinter*h*(.9*exp(-6*t)+.33*envelope(t,.29,.32)+
      4*snapAt(.036)+2*snapAt(.123)+4*snapAt(.37)+2*snapAt(.523))
    return .081*strike+.63*snap(strike,715+246*t)+.83*fiber(strike,254+61*t)+.29*r
  })
}
field('xblossom',1.32,(t,h,w,r)=>{
  const bells=.16*bell(t,493)+.15*bell(t-.094,623)+.11*bell(t-.2,750)
  return (h*.13+w*.48+r*1.28)*exp(-4.9*t)+bells*min(1,(1.32-t)*2.2)
})
const header=Buffer.alloc(12)
header.write('AUD2');header.writeUInt32LE(rate,4);header.writeUInt32LE(files.size,8)
const folder=new URL('../Content/AstraData/',import.meta.url)
mkdirSync(folder,{recursive:true})
const buffer=Buffer.concat([header,...files.values()])
const pending=new URL('.Realms-'+process.pid+'.tmp',folder)
writeFileSync(pending,buffer)
renameSync(pending,new URL('Realms.pcm',folder))
console.log({dialogue,scores:catalog.length+Object.keys(pages).length,clips:files.size,totalBytes:buffer.length})
