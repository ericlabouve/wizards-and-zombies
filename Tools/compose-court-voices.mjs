// Regenerate from the project root with node Tools/compose-court-voices.mjs.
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
const rate=24000,cache=studio+'/readings',directory='Web/Audio'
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

const {testimony,rewind}=await import('data:text/javascript;base64,'+readFileSync('Web/courtStory.js').toString('base64'))
const voices={'Bell Prior':'bm_daniel','Last Hour':'bm_george','Shore child':'af_bella','Last Astronomer':'bf_emma'}
const table={},buffers=[]
let start=0
for(const [key,[speaker,...lines]] of Object.entries(testimony)){
  const limit=rewind.includes(key)?key==='return'?3.75:1.89:key==='5out'?6.4:key==='woods'?3.8:4.31
  for(const text of lines){
    const voice=voices[speaker]
    let a=await render(text,voice,.98)
    if(a.length/rate>limit*1.06)a=await render(text,voice,Math.min(1.32,a.length/rate/limit))
    const speed=Math.max(a.length/rate/limit,1)
    const b=encode(a,speed)
    console.log(key,speed.toFixed(2),text)
    ;(table[speaker]??={})[text]=[start,b.length,1]
    start+=b.length
    buffers.push(b)
  }
}
writeFileSync(directory+'/court.adpcm',Buffer.concat(buffers))
writeFileSync(directory+'/court.json',JSON.stringify({rate,table},null,2)+'\n')
