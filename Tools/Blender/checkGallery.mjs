import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const b=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const p=await b.newPage({viewport:{width:1512,height:950}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
  await p.goto(pathToFileURL('.web-build/BlenderReview.html').href)
  await p.waitForTimeout(410);await p.click('#play')
  for(let i=0;i<8;i++){
    await p.locator('nav button').nth(i).click()
    for(const v of ['alive','dead']){
      await p.click('#'+v)
      await p.waitForTimeout(110)
      assert.deepEqual(errors,[])
      const counts=await p.locator('small').allInnerTexts()
      console.log(i,v,counts)
      const [before,after]=counts.map(s=>Number(s.replace(/[^0-9]/g,'')))
      assert.ok(before>0&&after>before)
      await p.click('#detail')
      await p.waitForTimeout(100)
      if(i===5){
        await p.screenshot({path:'.web-build/face-'+v+'.jpg'})
        await p.click('#pet')
        await p.waitForTimeout(100)
      }
      await p.screenshot({path:'.web-build/gl-'+i+'-'+v+'.jpg'})
      await p.click('#home')
    }
  }
  await p.click('#mesh');await p.mouse.move(440,345);await p.mouse.down();await p.mouse.move(480,490);await p.mouse.up()
  await p.mouse.wheel(0,-200)
  await p.waitForTimeout(200)
  assert.deepEqual(errors,[])
}finally{await b.close()}
