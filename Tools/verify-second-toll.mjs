// After preparing the benchmark, capture combat poses with a clean lens.
// The camera runs once after the simulation and never feeds back into it.
import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const lite=process.argv.includes('--lite')
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text().slice(0,400))})
  await page.addInitScript(()=>Object.defineProperty(navigator,'getGamepads',{value:()=>[]}))
  await page.goto(pathToFileURL(resolve('.web-build/benchmark.html')).href+(lite?'#xbox':''))
  for(const action of ['choose','cpu-fill','map4','hero0','start'])await page.click('[data-action="'+action+'"]')
  await page.waitForFunction(()=>window.orreryProbe&&document.querySelector('#loading').hidden&&!document.querySelector('#menu').childElementCount)
  await page.waitForTimeout(400)
  const shot=async name=>{
    await page.waitForTimeout(220)
    assert.deepEqual(errors,[])
    await page.screenshot({path:'.web-build/'+(lite?'lite-':'')+'story-'+name+'.jpg',quality:90})
  }
  for(let i=1;i<=5;i++){
    for(const turn of [0,200]){
      await page.evaluate(([n,v])=>visitCourt(n,2+v,.57),[i,turn])
      await shot(i+'-'+turn)
    }
    await page.evaluate(n=>visitCourt(n,n<3?9:7,.27),i)
    await shot('exit-'+i)
  }
  for(let i=1;i<8;i++){
    await page.evaluate(n=>visitDescent(4,(n+.57)/10),i)
    await shot('raise-'+i)
  }
  await page.evaluate(()=>visitDescent(4,.97))
  await page.waitForFunction(()=>orreryProbe().cycle===1)
  for(let i of [1,4,7,10,13]){
    await page.evaluate(s=>visitDescent(7,s/14),i)
    await shot('heal-'+i)
  }
  await page.getByText('Victory · Both cycles complete').waitFor({timeout:6000})
  await shot('done')
  await page.click('[data-action="start"]')
  await page.waitForFunction(()=>inspectGame().screen==='play'&&orreryProbe().cycle===0)
  assert.deepEqual(errors,[])
  console.log('Living and dead, both films, victory and clean restart passed',lite?'lite':'full')
}finally{await browser.close()}
