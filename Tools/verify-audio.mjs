import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {statSync} from 'node:fs'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    window.scores=[]
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.loop)window.scores.push({frames:this.buffer.length,start:args[0]})
      return start.apply(this,args)
    }
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(target,...args){
      if(target instanceof AudioDestinationNode&&!window.mixMeter){
        window.mixMeter=this.context.createAnalyser()
        mixMeter.fftSize=2048;connect.call(this,mixMeter)
      }
      return connect.call(this,target,...args)
    }
  })
  await page.goto(pathToFileURL(resolve('Play Nightward.html')).href)
  const click=s=>page.click('[data-action='+s+']')
  function measure(){
    return page.evaluate(async()=>{
      const samples=new Float32Array(mixMeter.fftSize)
      let power=0,peak=0
      for(let hop=0;hop<18;hop++){
        await new Promise(resolve=>setTimeout(resolve,50))
        mixMeter.getFloatTimeDomainData(samples)
        for(const v of samples){power+=v*v;peak=Math.max(peak,Math.abs(v))}
      }
      return {rms:Math.sqrt(power/(18*samples.length)),peak}
    })
  }
  await click('settings');await page.waitForTimeout(450)
  const music=await measure();assert(music.rms>.005)
  await click('music');await click('music');await page.waitForTimeout(1450)
  const off=await measure();assert(off.rms<.0004,'music-off menu has residual audio')
  await click('back');await click('choose');await click('hero0');await click('start')
  await page.waitForFunction(()=>document.getElementById('loading').hidden)
  await page.waitForTimeout(2100)
  await page.keyboard.down('w');await page.keyboard.down('z')
  const fx=await measure()
  await page.keyboard.up('w');await page.keyboard.up('z')
  assert(fx.rms>.004&&fx.peak<.99,'gameplay sound level invalid')
  await page.keyboard.press('m');await page.waitForTimeout(650)
  const silent=await measure();assert(silent.rms<.0004,'master mute has residual audio')
  await page.keyboard.press('m');await page.keyboard.press('n')
  await page.waitForTimeout(500)
  const resumed=await measure();assert(resumed.rms>.005)
  const tracks=['vesper','cinder','moonwell','starling','orrery']
  function checkTrack(name){
    const frames=statSync('Web/Audio/'+name+'.adpcm').size
    return page.waitForFunction(expected=>{
      const stems=window.scores.slice(-2)
      return stems.length===2&&stems.every(stem=>stem.frames===expected)&&stems[0].start===stems[1].start
    },frames)
  }
  const realms=[]
  for(let map=0;map<tracks.length;map++){
    if(map>0){
      await click(map===3?'adventure':'choose')
      if(map!==3)await click('map'+map)
      await checkTrack('wayfarer')
      await click('hero0');await click('start')
      await page.waitForFunction(()=>document.getElementById('loading').hidden)
    }
    await checkTrack(tracks[map])
    const level=await measure()
    assert(level.rms>.004&&level.peak<.98)
    realms.push({score:tracks[map],...level})
    await page.keyboard.press('p')
    await click('home')
    await checkTrack('wayfarer')
  }
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({music,off,fx,silent,resumed,realms}))
}finally{await browser.close()}
