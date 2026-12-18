// Original looping arrangements. Channels store the sustained and rhythmic
// stems independently so the game can change their balance without a restart.
import {mkdirSync,writeFileSync} from 'node:fs'
import {realms,arrangeRealm} from './arrange-realms.mjs'
import {arrangeBroodmother} from './arrange-broodmother.mjs'
import {arrangeWayfarer} from './arrange-wayfarer.mjs'
import {arrangeStormflight} from './arrange-stormflight.mjs'
import {arrangeTempest} from './arrange-tempest.mjs'
import {orrery,arrangeOrrery} from './arrange-orrery.mjs'
import {packScore} from '../Web/scoreCodec.mjs'

const rate=24000,tau=2*Math.PI
// Wayfarer keeps its original seed and arrangement for the opening screen.
const arrangements=[...realms.map((realm,index)=>({...realm,seed:271+index,bars:24})),
  {name:'wayfarer',bpm:138,meter:4,bars:16,seed:274},
  {name:'broodmother',title:'When the Mountain Takes Wing',bpm:156,meter:4,bars:32,seed:803},
  {name:'stormflight',title:'Run the Thunderhead',bpm:178,meter:4,bars:48,seed:971},
  {name:'tempest',title:'Crown of Lightning',bpm:188,meter:4,bars:32,seed:972},
  orrery]
// To render just the Orrery soundtrack: node Tools/compose-score.mjs orrery --web-only
const selection=process.argv.slice(2).find(arg=>arg!=='--web-only'),webOnly=process.argv.includes('--web-only')
mkdirSync('Web/Audio',{recursive:true})
if(!webOnly)mkdirSync('Content/Data/Score',{recursive:true})
for(const score of arrangements){
  if(selection&&score.name!==selection)continue
  const beat=60/score.bpm, frames=Math.round(score.bars*score.meter*beat*rate)
  const bed=new Float32Array(frames), drums=new Float32Array(frames)
  let seed=score.seed
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  function voice(track,voiceType,start,midi,beats,level){
    const f=440*2**((midi-69)/12),n=Math.ceil(beats*beat*rate)
    let dest=Math.round(start*beat*rate)%frames, lp=0
    const phase=random()*tau
    for(let i=0;i<n;i++){
      const t=i/rate,q=i/n,a=tau*f*t
      const edge=Math.min(1,i/160,(n-i)/240)
      let y=0
      if(voiceType==='kick'){
        const b=tau*(52*t+3.25*(1-Math.exp(-t*52)))
        y=Math.tanh(1.95*Math.sin(b))*Math.exp(-t*12)+.43*(2*random()-1)*Math.exp(-t*210)
      }else if(voiceType==='snare'){
        const noise=2*random()-1
        lp+=.54*(noise-lp)
        const b=tau*(186*t+.65*(1-Math.exp(-t*85)))
        y=(.76*Math.sin(b)+.36*Math.sin(1.82*b))*Math.exp(-t*29)+(noise-.34*lp)*1.38*Math.exp(-t*17)
      }else if(voiceType==='hats'||voiceType==='crash'){
        const white=2*random()-1
        lp+=.55*(white-lp)
        y=(white-lp+.074*Math.sin(27381*t)*Math.sin(18417*t))*Math.exp(-t*(voiceType==='crash'?3.9:40))
      }else if(voiceType==='reese'){
        // A moving pair of detuned low strings under the galloping bows.
        const b=a+.54*Math.sin(2*a)*Math.exp(-8*t)
        y=Math.tanh(.86*Math.sin(b)+.48*Math.sin(a*1.011)+.39*Math.sin(2*b)+.2*Math.sin(3.004*a))
          *Math.min(1,t/.012,(n-i)/(rate*.035))*(.82+.18*Math.exp(-14*t))
      }else if(voiceType==='fiddle'){
        const vibrato=(1-Math.exp(-6*t))*.058*Math.sin(32*t+phase)
        const b=a+vibrato+.048*Math.exp(-32*t)
        const env=Math.min(1,t/.022,(n-i)/(rate*.042))
        lp=.85*lp+.15*(random()*2-1)
        y=(.82*Math.sin(b)+.34*Math.sin(2*b)+.37*Math.sin(3*b)+.14*Math.sin(4*b)+.12*Math.sin(5*b)+.08*Math.sin(7*b)+lp*.095)*env*(.83+.17*Math.exp(-t*14))
      }else if(voiceType==='woodflute'){
        const breath=Math.min(1,t*26)*Math.min(1,(n-i)/(rate*.06))
        const flutter=.035*Math.sin(28*t+phase)*Math.min(1,t*4)
        const b=a+.20*Math.exp(-t*46)+flutter
        lp=.64*lp+.36*(random()*2-1)
        y=(.89*Math.sin(b)+.20*Math.sin(2*b)+.092*Math.sin(3*b)+lp*(.032+.21*Math.exp(-t*36)))*breath
      }else if(voiceType==='whistle'||voiceType==='reedpipe'){
        const reed=voiceType==='reedpipe',b=a+.063*Math.sin(30*t+phase)*Math.min(1,t*8)+.13*Math.exp(-t*40)
        lp=.65*lp+.35*(random()*2-1)
        const wind=lp*(.046+.20*Math.exp(-t*38))
        y=(Math.sin(b)+(reed?.15:.23)*Math.sin(2*b)+(reed?.37:.065)*Math.sin(3*b)+(reed?.13:.018)*Math.sin(5*b)+wind)*Math.min(1,t/.022,(n-i)/(rate*.043))
      }else if(voiceType==='lute'||voiceType==='cittern'){
        const steel=voiceType==='cittern',a2=a*1.0018+.18,ring=Math.exp(-t*(steel?2.6:3.9)),bright=Math.exp(-t*9)
        y=((Math.sin(a)+.45*Math.sin(a2))*.68+(.38*Math.sin(2*a)+.27*Math.sin(3*a)+.12*Math.sin(5*a))*bright)*ring
        if(steel)y+=.19*Math.sin(2*a2)*Math.exp(-t*5.8)
        y*=Math.min(1,(n-i)/(rate*.042))
      }else if(voiceType==='roundbass'){
        const b=a+.075*Math.exp(-t*26)
        y=(.82*Math.sin(b)+.44*Math.sin(2*b)+.17*Math.sin(3*b)*Math.exp(-6*t))*Math.min(1,t/.012,(n-i)/(rate*.049))*Math.exp(-3*t)
      }else if(voiceType==='shaker'||voiceType==='hammer'||voiceType==='wood'){
        const white=random()*2-1
        lp+=.24*(white-lp)
        if(voiceType==='shaker')y=(white-lp)*.61*Math.exp(-t*30)
        if(voiceType==='wood')y=(Math.sin(1.4*a)+.52*Math.sin(3.34*a))*Math.exp(-t*54)+.15*white*Math.exp(-t*98)
        if(voiceType==='hammer')y=(.49*Math.sin(a)+.24*Math.sin(a*2.73)+.22*Math.sin(a*4.04))*Math.exp(-t*25)+.16*white*Math.exp(-t*118)
      }else if(voiceType==='spiccato'){
        const stroke=Math.min(1,t/.012,(n-i)/(rate*.028))*Math.exp(-3*q)
        lp=.74*lp+.26*(random()*2-1)
        const b=a+.15*Math.exp(-t*52)
        y=stroke*(Math.sin(b)+.59*Math.sin(2.001*b)+.34*Math.sin(3*b)+.20*Math.sin(5.004*b)+.20*lp*Math.exp(-t*25))
      }else if(voiceType==='warDrum'){
        lp=.81*lp+.19*(random()*2-1)
        const b=a+7.2*(1-Math.exp(-t*36))
        y=(Math.sin(b)+.45*Math.sin(1.46*b)*Math.exp(-t*3)+.21*Math.sin(2.38*b)*Math.exp(-t*7))*Math.exp(-t*6)
          +lp*.88*Math.exp(-t*25)
      }else if(voiceType==='bow'){
        const env=Math.min(1,t/.55,(1-q)*beats*beat/.65)
        y=(Math.sin(a+.018*Math.sin(31*t))+ .37*Math.sin(a*2.003+phase)+ .14*Math.sin(a*3))*.72*env*(.90+.1*Math.sin(3.4*t+phase))
      }else if(voiceType==='horn'){
        const attack=Math.min(1,t/.045),release=Math.min(1,(n-i)/(rate*.085))
        const a2=a+.028*Math.sin(t*32)*Math.min(1,t*3)
        y=(Math.sin(a2)+.48*Math.sin(2*a2)+.24*Math.sin(3*a2)+.11*Math.sin(4*a2))*attack*release*(.87+.13*Math.exp(-3*q))
      }else if(voiceType==='reed'){
        lp=.92*lp+.08*(random()*2-1)
        y=(Math.sin(a+.09*Math.sin(29*t))+.21*Math.sin(2*a)+.12*Math.sin(3*a)+lp*.55)*Math.min(1,t/.08)*Math.exp(-1.8*q)
      }else if(voiceType==='bell'||voiceType==='iron'){
        const metal=voiceType==='iron'
        y=Math.sin(a)*Math.exp(-3*q)+.53*Math.sin(a*(metal?2.71:2.01))*Math.exp(-8*q)+.24*Math.sin(a*(metal?4.27:3.94))*Math.exp(-13*q)
      }else if(voiceType==='skin'){
        lp=.7*lp+.3*(random()*2-1)
        y=Math.sin(a+14*(1-Math.exp(-t*28)))*Math.exp(-t*8)+lp*.9*Math.exp(-t*20)
      }else{
        y=(Math.sin(a)+.44*Math.sin(2*a)+.25*Math.sin(3*a)*Math.exp(-8*q))*Math.exp(-5*q)
      }
      track[dest]+=edge*y*level
      if(++dest===frames)dest=0
    }
  }
  if(score.name==='wayfarer')arrangeWayfarer(voice,bed,drums)
  else if(score.name==='broodmother')arrangeBroodmother(voice,bed,drums)
  else if(score.name==='stormflight')arrangeStormflight(voice,bed,drums)
  else if(score.name==='tempest')arrangeTempest(voice,bed,drums)
  else if(score===orrery)arrangeOrrery(voice,bed,drums,rate,random)
  else arrangeRealm(score,voice,bed,drums)
  // Circular echoes carry ringing notes across the loop seam.
  const PCM=Buffer.alloc(frames*4)
  for(let i=0;i<frames;i++){
    const echo=delay=>bed[(i+frames-Math.round(delay*rate))%frames]
    // The web decoder starts from a zero predictor. Meet it smoothly at both
    // ends of each realm loop without adding a silent frame between bars.
    const seam=score.name==='wayfarer'?1:Math.min(1,i/64,(frames-1-i)/64)
    PCM.writeInt16LE(Math.round(seam*30000*Math.tanh(bed[i]+.22*echo(.181)+.13*echo(.322)+.08*echo(.478))),i*4)
    PCM.writeInt16LE(Math.round(seam*30000*Math.tanh(drums[i])),i*4+2)
  }
  if(!webOnly)writeFileSync('Content/Data/Score/'+score.name+'.pcm',PCM)
  writeFileSync('Web/Audio/'+score.name+'.adpcm',packScore(PCM))
  console.log(score.title||score.name, (frames/rate).toFixed(1)+' seconds')
}
