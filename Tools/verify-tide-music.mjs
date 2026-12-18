// Exercise the actual Web Audio sampler, stem codec and gain automation
// without touching the game, the player's profile or the system output.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const {outputFiles}=await build({
  stdin:{contents:`export * from './Web/tideMusic.js'
    export * from './Web/tideBook.js'
    export * from './Web/score.js'`,resolveDir:process.cwd()},
  bundle:true,write:false,format:'iife',globalName:'music',
  loader:{'.adpcm':'base64'},plugins:[{name:'omit-unrelated-recordings',setup(build){
    build.onLoad({filter:/\.adpcm$/},({path})=>path.endsWith('orrery.adpcm')?null:{contents:"export default ''"})
  }}]
})
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
  const page=await browser.newPage()
  await page.addScriptTag({content:outputFiles[0].text})
  const results=await page.evaluate(async()=>{
    const {tideMusic,movement,writeBar,scoreFrame,realmTrack,changeMusic}=music
    const clips=[]
    const push=(name,seconds,d={},step)=>clips.push({name,seconds,d,step})
    for(let cycle=0;cycle<2;cycle++){
      for(let zone=0;zone<4;zone++)push('shore'+zone+'-'+cycle,5,{3412:zone,3456:cycle,3426:zone===3?1:0})
      for(let round=1;round<=6;round++){
        const zone=[0,0,1,1,2,2,3][round]
        push('court'+round+'-'+cycle,5,{3412:zone,3456:cycle,1990:round,1856:100,1855:90},
          (d,t)=>{d[1850]=t<1.65?2:3;if(t>3)d[1855]=20})
        const seconds=round<3?2.8:round===5?6.8:round===6?3:2.1
        push('clear'+round+'-'+cycle,seconds,{3412:zone,3456:cycle,1990:round,1850:round<3?9:7},
          (d,t)=>d[1857]=t/seconds)
      }
      const seconds=cycle?14:20
      push(cycle?'heal':'revive',seconds,{3412:3,3413:cycle?5:4,3456:cycle},(d,t)=>d[3414]=t/seconds)
    }
    push('regent',4,{3412:1,3262:2})
    push('newt',4,{3412:2,3427:3})
    push('fall',2,{3413:1})
    push('reveal',3,{3412:2,1850:12,1990:4})
    push('fight',4,{3412:3,1850:3,1990:6})
    for(let i=1;i<=9;i++)push('tell'+i,1.5,{3412:3,1850:4,1990:6,3233:i})
    push('fightBack',4,{3412:3,1850:5,1990:6})
    push('seek',1.3,{3412:3,3413:5},(d,t)=>d[3414]=(12.61+t)/14)
    push('loading',2,{3413:3})
    push('full',4,{3412:3})
    push('soft',4,{3412:3})
    push('off',3,{3412:3,3413:5})
    push('resume',4,{3412:3})
    push('pause',2)
    push('wake',4)
    push('pauseAgain',2)
    const rate=24000,duration=clips.reduce((n,c)=>n+c.seconds,0)
    const ctx=new OfflineAudioContext(2,Math.round(rate*duration),rate)
    const master=ctx.createGain()
    master.gain.value=.55
    master.connect(ctx.destination)
    const live=tideMusic(ctx,master)
    let start=0,tick=0,render
    const fingerprints=new Set()
    for(const clip of clips){
      clip.start=start
      const {name,seconds}=clip
      const d=Object.assign(new Float32Array(3500),clip.d)
      for(let j=0;j<Math.round(seconds*10);j++,tick++){
        if(tick){
          const hold=ctx.suspend(tick*.10)
          if(!render)render=ctx.startRendering()
          else await ctx.resume()
          await hold
        }
        clip.step?.(d,j*.1)
        if(!j){
          if(['off','soft','resume'].includes(name))changeMusic()
          if(name.startsWith('shore')||name.startsWith('court')){
            const score=movement(d)
            const parts=[]
            for(let i=0;i<score.changes.length*2;i++){
              const events=writeBar(score,i)
              if(!events.length||events.some(e=>!Number.isFinite(e.key+e.span+e.volume+e.beat)||e.beat>=score.meter*(i+1)))
                throw Error('Invalid bar '+i+' of '+name)
              parts.push(events)
            }
            fingerprints.add(JSON.stringify([score.bpm,parts]))
          }
        }
        const pause=name.startsWith('pause')
        if(pause)live.stop()
        scoreFrame(ctx,master,realmTrack(4),!pause,pause,.46,pause?null:
          (at,levels)=>live.frame(at,levels,d,.46))
      }
      start+=seconds
    }
    await ctx.resume()
    const output=await render
    const stats={}
    for(const {name,seconds,start} of clips){
      const l=output.getChannelData(0),r=output.getChannelData(1)
      let energy=0,peak=0,stereo=0,count=0
      for(let i=Math.ceil(rate*(start+.42));i<Math.floor(rate*(start+seconds));i++){
        energy+=l[i]*l[i]+r[i]*r[i];stereo+=(l[i]-r[i])**2
        peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
        count++
      }
      stats[name]={rms:Math.sqrt(energy/count/2),peak,width:Math.sqrt(stereo/count)}
    }
    return {stats,duration,unique:fingerprints.size}
  })
  const {stats,duration,unique}=results
  console.table(Object.fromEntries(Object.entries(stats).map(([key,{rms,peak,width}])=>
    [key,{rms:rms.toFixed(4),peak:peak.toFixed(4),width:width.toFixed(4)}])))
  assert.equal(unique,20)
  for(const [name,{rms,peak,width}] of Object.entries(stats)){
    if(['off','fall','pause','pauseAgain','loading'].includes(name))assert(rms<.0004,name+' leaked music')
    else assert(rms>.004&&peak<.99&&width>.001,name+' invalid stereo mix')
  }
  for(let cycle=0;cycle<2;cycle++){
    for(let round=1;round<=6;round++){
      const zone=[0,0,1,1,2,2,3][round]
      assert(stats['court'+round+'-'+cycle].rms>stats['shore'+zone+'-'+cycle].rms,'missing dynamic lift at guardian '+round)
    }
  }
  for(let i=1;i<=9;i++)assert(stats['tell'+i].rms<Math.min(stats.fight.rms,stats.fightBack.rms)*.8,'warning masked '+i)
  assert(Math.abs(stats.soft.rms/stats.full.rms-.40/.78)<.035)
  console.log('Passed',duration,'seconds of rendered stereo including',unique,'shore and guardian arrangements')

  // Exercise the outer mix while the hosted recording is unavailable.
  // Replace only the context, the network and unrelated embedded assets.
  const hosted=await build({
    entryPoints:['Web/audio.js'],bundle:true,write:false,format:'iife',globalName:'field',
    plugins:[{name:'unavailable-stream',setup(build){
      build.onLoad({filter:/\.adpcm$/},()=>({contents:"export default '/music/unavailable.adpcm'"}))
      build.onLoad({filter:/\.pcm$/},()=>({contents:"export default 'AAA='"}))
    }}]
  })
  await page.addScriptTag({content:hosted.outputFiles[0].text})
  const mix=await page.evaluate(async()=>{
    const ctx=new OfflineAudioContext(1,10*24000,24000)
    window.AudioContext=function(){return ctx}
    let requests=0
    window.fetch=async()=>{requests++;throw Error('offline')}
    field.wake()
    field.prepareAudio(4)
    const d=new Float32Array(3500)
    d[0]=1;d[3412]=3;d[1990]=6;d[1850]=2
    let render
    for(let tick=0;tick<100;tick++){
      if(tick){
        const hold=ctx.suspend(tick/10)
        if(!render)render=ctx.startRendering()
        else await ctx.resume()
        await hold
      }
      d[10]=tick*.1
      if(tick===20||tick===40)field.mute()
      if(tick===60){d[3413]=5;d[1850]=8}
      if(tick>=60)d[3414]=(tick-60)/140
      if(tick===80)d[9]=1
      field.soundscape(tick>=80?'victory':'play',4,d,0,1,false)
    }
    await ctx.resume()
    const out=(await render).getChannelData(0)
    const rms=[0,2,4,6,8].map(t=>{
      const section=out.subarray((t+.5)*24000,(t+2)*24000)
      return Math.sqrt(section.reduce((sum,x)=>sum+x*x,0)/section.length)
    })
    return {rms,requests}
  })
  assert(mix.requests>0)
  const [playing,muted,resumed,healing,victory]=mix.rms
  assert(Math.min(playing,resumed,healing)>.007&&Math.max(muted,victory)<.0004,'master mute or missing-stream fallback failed')
  console.log('Missing recording, master mute, resume and victory passed')
}finally{await browser.close()}
