// Standalone audio regression using Chrome's silent offline signal graph.
// No user saves, physical output or game window are involved.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
const {rate,table}=JSON.parse(readFileSync('Web/Audio/story.json','utf8'))
const captions=JSON.parse(readFileSync('Web/adventureStory.js','utf8').match(/const lines=(\[[\s\S]*?\])/)[1])
const heroes=JSON.parse(readFileSync('Web/magic.json','utf8')).map(h=>h.name)
for(const [index,line] of captions.entries()){
  const readers=index===1||index===4?heroes:['Aster']
  for(const name of readers){
    const entry=table[name]?.[line]
    assert(entry,name+' has no dialogue for '+line)
    assert(entry[1]*2/rate<=[7.5,7.5,7.5,7.5,1.75,2.4,2.6,2.65,2.6,2.15][index])
  }
}
const {cues,instructions,splitLine}=await import('data:text/javascript;base64,'+readFileSync('Web/embersTrial.js').toString('base64'))
for(const line of [...instructions,splitLine]){
  const entry=table.Aster[line]
  assert(entry&&entry[1]*2/rate<=(line===splitLine?3.15:5))
}
for(const [scene,duration,line] of cues){
  const entry=table.Aster[line]
  assert(entry&&entry[1]*2/rate<(scene==='gloves'?4.8:duration),scene+' is missing its voice or cuts it off')
}
const js=await build({entryPoints:['Web/storyVoices.js'],bundle:true,format:'iife',
  globalName:'dialogue',write:false,loader:{'.adpcm':'base64'}})
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
  const page=await browser.newPage()
  await page.addScriptTag({content:js.outputFiles[0].text})
  const stats=await page.evaluate(async({rate,table})=>{
    const {connectVoices,voiceLength,voiceLine,stopVoice,pauseVoice}=dialogue
    const context=new OfflineAudioContext(1,rate*2,rate)
    const room=context.createGain(),music=context.createGain()
    connectVoices(context,context.destination,music,room)
    const starts=[]
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(time,offset){
      starts.push([this.buffer,offset])
      start.call(this,time,offset)
    }
    let min=1,peak=0,count=0
    for(const [speaker,lines] of Object.entries(table)){
      for(const [line,[,size]] of Object.entries(lines)){
        voiceLine(speaker,line)
        voiceLine(speaker,line)
        if(starts.length!==++count)throw Error('Voice triggered twice or missing for '+line)
        const [clip]=starts.at(-1)
        if(clip.length!==size*2||clip.sampleRate!==rate||Math.abs(clip.duration-voiceLength(speaker,line))>.001)
          throw Error('Incorrect clip length '+line)
        let energy=0
        for(const x of clip.getChannelData(0)){
          energy+=x*x
          peak=Math.max(peak,Math.abs(x))
        }
        min=Math.min(min,Math.sqrt(energy/clip.length))
      }
    }
    stopVoice()
    const first=Object.keys(table.Aster)[0]
    voiceLine('Aster',first)
    const task=context.suspend(.5)
    const render=context.startRendering()
    await task
    const jaw=dialogue.asterVoice()
    pauseVoice(true)
    if(dialogue.asterVoice()!==0)throw Error('Jaw moving during pause')
    pauseVoice(false)
    if(Math.abs(jaw-dialogue.asterVoice())>.001)throw Error('Jaw out of sync on resume')
    const offset=starts.at(-1)[1]
    await context.resume()
    const speech=(await render).getChannelData(0)
    const power=samples=>Math.sqrt(samples.reduce((a,x)=>a+x*x,0)/samples.length)
    return {count,peak,min,offset,jaw,early:power(speech.slice(0,rate/2)),late:power(speech.slice(rate/2))}
  },{rate,table})
  // The duel now starts on ready, with no spoken instructions.
  assert.equal(stats.count,24+8*heroes.length)
  assert(stats.min>.025&&stats.peak<=1)
  assert(stats.early>.02&&stats.late>.02&&Math.abs(stats.offset-.5)<.01)
  assert(stats.jaw>0 && stats.jaw<=1)
  console.log('Offline cutscene dialogue passed',stats)
}finally{await browser.close()}
