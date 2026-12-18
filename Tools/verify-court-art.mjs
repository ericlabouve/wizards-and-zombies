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
  const page=await browser.newPage({viewport:{width:1536,height:960}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text().slice(0,400))})
  await page.addInitScript(()=>Object.defineProperty(navigator,'getGamepads',{value:()=>[]}))
  await page.goto(pathToFileURL(resolve('.web-build/benchmark.html')).href+(lite?'#xbox':''))
  for(const action of ['choose','cpu-fill','map4','hero0','start'])await page.click('[data-action="'+action+'"]')
  await page.waitForFunction(()=>window.orreryProbe&&document.querySelector('#loading').hidden&&!document.querySelector('#menu').childElementCount)
  await page.waitForTimeout(400)
  const shot=async(name,...pose)=>{
    const jpeg=await page.evaluate(a=>courtStudy(...a),pose)
    assert.ok(jpeg.length>40000,name)
    const path='.web-build/'+(lite?'lite-':'')+'court-'+name+'.jpg'
    writeFileSync(path,Buffer.from(jpeg.split(',')[1],'base64'))
    console.log(path)
  }
  const poses=[
    [0,5.03,-16,7.5,.22,-.86,38],
    [0,5.75,-16,10.8,.09,-.65,40],
    [0,6.99,-16,12.09,.44,-.48,40],
    [-2.94,6.1,-15.1,16.31,.13,-.36,38],
    [0,6.62,-16,13.21,.08,-.39,42]
  ]
  for(let stage=1;stage<=5;stage++){
    await page.evaluate(n=>visitCourt(n,4,.22),stage)
    await page.waitForTimeout(260)
    await shot(stage,...poses[stage-1])
  }
  await page.evaluate(()=>visitRegent())
  await page.waitForTimeout(290)
  await shot('regent',0,1.45,2,5.98,.51,.54,39)
  await page.evaluate(()=>visitNewt(4,.18))
  await page.waitForTimeout(181)
  const {newt}=await page.evaluate(()=>orreryProbe())
  await shot('newt',newt[2]-.46,1.49,newt[3]-.8,7.87,-2.02,.56,42)
  await page.evaluate(()=>visitDescent(5))
  await page.waitForFunction(()=>orreryProbe().stage===6&&orreryProbe().state===4&&orreryProbe().phase>.28)
  const [x,z]=await page.evaluate(()=>guardianCenter())
  await shot(6,x-1.06,2.44,z,10.39,-.32,.84,42)
  await shot('rime',x-2.35,1.04,z+1.1,5.41,-.34,.54,41)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
