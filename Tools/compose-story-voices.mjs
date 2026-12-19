// Add --native-sable to render only the male Veilbinder for Unreal.
// Regenerate from the project root with node Tools/compose-story-voices.mjs.
// npm install --prefix .web-build/voice-studio kokoro-js@1.2.1
// Uses the q8 ONNX model at https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX
// For fully local synthesis put config.json, tokenizer.json, tokenizer_config.json
// and onnx/model_quantized.onnx from that repository in .web-build/voice-studio/model.
// The offline game includes only the short rendered utterances.
import {createRequire} from 'node:module'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {packScore} from '../Web/scoreCodec.mjs'
const studio=resolve('.web-build/voice-studio')
const require=createRequire(studio+'/package.json')
const {KokoroTTS}=require('kokoro-js')
const model=existsSync(studio+'/model/onnx/model_quantized.onnx')?studio+'/model':'onnx-community/Kokoro-82M-v1.0-ONNX'
const tts=await KokoroTTS.from_pretrained(model,{device:'cpu',dtype:'q8'})
const nativeSable=process.argv.includes('--native-sable')
const voices=nativeSable?{Sable:['am_fenrir',1.01]}:{Aster:['bm_george',1.01],Elara:['bf_emma',1],Orren:['am_michael',.98],Ivara:['af_heart',1.02],Sable:['af_bella',.98]}
const {cues,instructions,splitLine}=await import('data:text/javascript;base64,'+readFileSync('Web/embersTrial.js').toString('base64'))
const lines=JSON.parse(readFileSync('Web/adventureStory.js','utf8').match(/const lines=(\[[\s\S]*?\])/)[1])
// Duration caps leave a small margin before each timed caption advances.
const scripts=[
  [lines[0],7],[lines[2],7],[lines[3],7],[lines[5],2.28],[lines[6],2.44],
  [lines[7],2.53],[lines[8],2.47],[lines[9],2.03],
  ['Keep up, little bones!',3],
  ['Vyr! Tear the sky out from under them!',4.1,'Veer! Tear the sky out from under them!'],
  ...instructions.map(line=>[line,5]),[splitLine,3.15],
  // The glove toss cuts to the players after 4.8 s, before the full scene ends.
  ...cues.map(([scene,duration,line])=>[line,(scene==='gloves'?4.8:duration)-.15])
]
const playerLines=[
  [lines[1],7],[lines[4],1.63],
  ['Take the other gate. We’ll cut him off at the summit.',4.15],
  ['That’s the storm peak. I know a shorter way.',4.15],
  ['The white herd knows the way. Fly!',3],
  ['No more gates, Aster. It’s over.',2.27],
  ['We lost his trail. Back to the summit!',4.2],
  ['The storm’s too strong. Fall back!',4.2]
]
const rate=24000,cache=studio+'/readings',directory=nativeSable?'Astra/Art/Voice':'Web/Audio'
mkdirSync(directory,{recursive:true})
mkdirSync(cache,{recursive:true})
async function render(text,voice,speed){
  const key=createHash('sha256').update(JSON.stringify([text,voice,speed])).digest('hex')
  const file=cache+'/'+key+'.f32'
  if(existsSync(file))return new Float32Array(Uint8Array.from(readFileSync(file)).buffer)
  const audio=await tts.generate(text,{voice,speed})
  if(audio.sampling_rate!==rate)throw Error('Unexpected sample rate')
  const a=audio.audio
  let left=0,right=a.length
  while(left<right&&Math.abs(a[left])<.004)left++
  while(right>left&&Math.abs(a[right-1])<.004)right--
  if(right-left<rate*.2)throw Error('Blank reading '+text)
  const trimmed=a.slice(Math.max(0,left-720),right+1440)
  writeFileSync(file,trimmed)
  return trimmed
}
function encode(a,speed){
  // Render with a little headroom. Split into contiguous halves to reuse
  // the two-channel score codec without any odd/even sample crosstalk.
  const n=Math.floor(a.length/(speed*2)),pcm=Buffer.alloc(n*4)
  let sum=0,count=0
  for(const x of a)if(Math.abs(x)>.01){sum+=x*x;count++}
  const gain=.218/Math.sqrt(sum/count)
  for(let i=0;i<2*n;i++){
    const t=i*speed,k=Math.floor(t),f=t-k
    const v=a[k]*(1-f)+(a[k+1]??0)*f
    const fade=Math.min(1,i/120,(2*n-i)/240)
    const y=Math.tanh(v*gain)*fade
    if(!Number.isFinite(y))throw Error('Invalid waveform')
    pcm.writeInt16LE(Math.round(32300*y),4*(i%n)+(i<n?0:2))
  }
  return packScore(pcm)
}
const table={},buffers=[]
let start=0
for(const [speaker,[voice,pace]] of Object.entries(voices)){
  const entries=table[speaker]={}
  for(const [caption,max=9,words=caption] of speaker==='Aster'?scripts:playerLines){
    const text=words.replaceAll('’',"'").replace("lil'","lil")
    let speed=pace,a=await render(text,voice,speed)
    for(let pass=0;pass<2&&a.length>rate*max*1.035;pass++){
      speed=Math.min(1.49,Math.ceil(100*speed*a.length/(rate*max))/100)
      a=await render(text,voice,speed)
    }
    const factor=Math.max(1,a.length/(max*rate))
    const clip=encode(a,factor)
    entries[caption]=[start,clip.length]
    buffers.push(clip);start+=clip.length
    console.log(speaker,(clip.length*2/rate).toFixed(2),speed,factor.toFixed(2),caption)
  }
}
writeFileSync(directory+'/story.adpcm',Buffer.concat(buffers))
writeFileSync(directory+'/story.json',JSON.stringify({rate,table},null,2)+'\n')
