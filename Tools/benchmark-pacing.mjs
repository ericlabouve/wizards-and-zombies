import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const args=process.argv.slice(2)
const file=args.find(a=>!a.startsWith('--')) || '.web-build/benchmark.html'
const seconds=Number(args.find(a=>a.startsWith('--seconds='))?.slice(10) || 12)
assert(Number.isFinite(seconds)&&seconds>=5)
const mounted=args.includes('--mounted')
const court=args.includes('--court')
const shores=court||args.includes('--shores')
const names=['Vesper Abbey','Mount Pyre','Cursed Elvin Forest','Drowned Reliquary',"Astra's World"]
const faults=[]
for(const [map,name] of names.entries()){
  if(shores&&map!==4)continue
  const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
  try{
    const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1})
    page.on('pageerror',e=>faults.push(e.message))
    page.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(0,800))})
    await page.addInitScript(()=>{
      let seed=2757
      Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
      window.frameSeries=[]
      function capture(t){frameSeries.push(t);requestAnimationFrame(capture)}
      requestAnimationFrame(capture)
    })
    const click=a=>page.click('[data-action="'+a+'"]')
    await page.goto(pathToFileURL(resolve(file)).href)
    if(mounted&&map===1){await click('settings');await click('perspective');await click('back')}
    await click(map===3?'adventure':'choose');await click('hero0')
    if(map!==3)await click('map'+map)
    const launch=await page.evaluate(async()=>{
      const start=performance.now()
      document.querySelector('[data-action=start]').click()
      while(inspectGame().screen!=='play')await new Promise(requestAnimationFrame)
      return Math.round(performance.now()-start)
    })
    async function measure(action,ms){
      await page.evaluate(()=>{window.measureStart=performance.now()})
      await action()
      await page.waitForFunction(ms=>performance.now()-measureStart>=ms,ms,{timeout:ms+10000})
      return page.evaluate(()=>{
        const points=frameSeries.filter(t=>t>=measureStart)
        const elapsed=points.at(-1)-points[0]
        const intervals=points.slice(1).map((t,i)=>t-points[i]).sort((a,b)=>a-b)
        const pp=q=>+intervals[Math.ceil(intervals.length*q)-1].toFixed(1)
        return {fps:+(1000*intervals.length/elapsed).toFixed(1),p99ms:pp(.99),worstMs:pp(1),over33ms:intervals.filter(n=>n>33.4).length}
      })
    }
    if(shores){
      for(const zone of court?[4,5,6,7,8,9]:[0,1,2,3]){
        await page.evaluate(z=>siege(z),zone)
        await page.waitForFunction(z=>z<4?orreryProbe().depth===z:orreryProbe().stage===z-3,zone)
        if(court)await page.waitForTimeout(710)
        await page.keyboard.down('z')
        const stress=await measure(async()=>{
          if(zone===3){
            await page.keyboard.press('Space',{delay:110})
            await page.waitForTimeout(362)
            await page.keyboard.press('Space',{delay:90})
          }
        },seconds*1000)
        await page.keyboard.up('z')
        const status=await page.evaluate(()=>{
          const {draws,tri,renderWidth,renderHeight}=inspectGame()
          return {draws,tri,renderWidth,renderHeight,actors:crowd(),device:gpuName()}
        })
        assert.equal(status.actors,44)
        if(!args.includes('--no-screenshots'))await page.screenshot({path:'.web-build/shore-horde-'+zone+'.jpg',quality:93})
        console.log(JSON.stringify({zone,...(court?{guardian:zone-3}:{}),launch,stress,...status}))
      }
      assert.deepEqual(faults,[])
      continue
    }
    const firstCast=await measure(async()=>{
      await page.keyboard.down('z')
      await page.waitForFunction(()=>inspectGame().state[14]>0)
      await page.keyboard.up('z')
    },900)
    let firstGate
    if(map!==3){
      const gate=await page.evaluate(()=>atGate())
      assert(gate>=0)
      firstGate=await measure(async()=>{
        await page.keyboard.press('f')
        await page.waitForFunction(i=>(inspectGame().state[24]&(1<<i))!==0,gate)
      },900)
      if(mounted){
        await page.evaluate(()=>visitGuide())
        await page.waitForFunction(()=>inspectGame().state[25]===9)
        await page.keyboard.press('f')
        await page.waitForFunction(()=>rideState().state[1]===1)
        await page.evaluate(()=>practiceRide())
      }
      await page.evaluate(()=>siege())
    }else{
      await page.evaluate(()=>{tribunal();adventureCrowd()})
      await page.waitForFunction(()=>inspectGame().screen==='play'&&inspectGame().asterScale>0)
    }
    await page.keyboard.down('z')
    const start=await page.evaluate(()=>inspectGame().state[10])
    const stress=await measure(async()=>{
      if(!mounted||map===3)return
      const end=Date.now()+seconds*1000
      for(let pass=0;Date.now()<end;pass++){
        const key=pass%2?'d':'a'
        await page.keyboard.down(key)
        await page.waitForTimeout(Math.min(pass===0?260:520,Math.max(0,end-Date.now())))
        await page.keyboard.up(key)
      }
      assert.equal(await page.evaluate(()=>rideState().state[1]),1)
    },seconds*1000)
    await page.keyboard.up('z')
    const end=await page.evaluate(()=>{
      const s=inspectGame()
      return {seconds:s.state[10],actors:crowd(),size:[s.renderWidth,s.renderHeight],gpu:gpuName(),screen:s.screen}
    })
    assert.equal(end.screen,'play')
    assert.equal(end.actors,44)
    assert(end.seconds-start>seconds*.85)
    console.log(JSON.stringify({name,mounted:mounted&&map!==3,entryMs:launch,firstCast,firstGate,stress,actors:end.actors,renderSize:end.size,gpu:end.gpu}))
    assert.deepEqual(faults,[])
  }finally{await browser.close()}
}
