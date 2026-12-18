// Run after npm run build and node Tools/prepare-benchmark.mjs.
// Dedicated test contexts never inherit the player's saves or controller input.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

const url=pathToFileURL(resolve('.web-build/benchmark.html')).href
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
async function run(mode,first,duo,lite){
  const p=await browser.newPage({viewport:{width:1440,height:900}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text().slice(0,400))})
  const click=id=>p.click('[data-action="'+id+'"]')
  const snap=id=>p.screenshot({path:'.web-build/orrery-'+mode+'-'+id+'.jpg',quality:91})
  await p.addInitScript(first=>{
    localStorage.nightwardView=first?'first':'third'
    const pads=[0,1].map(index=>({index,id:'Xbox '+index,mapping:'standard',connected:true,axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))}))
    Object.defineProperty(navigator,'getGamepads',{value:()=>pads})
  },first)
  try{
    await p.goto(url+(lite?'#xbox':''))
    await click('choose')
    if(duo){await click('players');await click('cpu-fill')}
    await click('map4')
    if(duo)await click('edit-seat-1')
    await click('hero0')
    if(duo){await click('edit-seat-2');await click('hero2')}
    await click('start')
    await p.waitForFunction(()=>window.orreryProbe&&document.querySelector('#loading').hidden&&!document.querySelector('#menu').childElementCount)
    const info=await p.evaluate(()=>({...coopProbe(),...orreryProbe()}))
    assert.equal(info.firstPerson,first)
    assert.equal(info.players,duo?2:1)
    assert.equal(info.lite,lite)
    if(duo)assert.equal(info.shared,first?0:1)
    await p.evaluate(()=>visitNacre(4.6))
    await p.waitForFunction(()=>orreryProbe().passage>0)
    await snap('whale')
    await p.waitForFunction(()=>orreryProbe().passage===0)
    assert((await p.evaluate(()=>orreryProbe().trail))===1)
    await snap('trail')
    for(let i=0;i<7;i++){
      await p.evaluate(i=>visitPearl(i),i)
      await p.waitForFunction(i=>orreryProbe().caught&(1<<i),i)
    }
    await p.waitForFunction(()=>orreryProbe().chorus>0)
    await p.waitForTimeout(1050)
    await snap('reward')
    {
      await p.evaluate(()=>visitPassage())
      await p.waitForTimeout(950)
      await snap('door')
      if(duo)await p.evaluate(y=>{navigator.getGamepads()[0].axes[1]=y},first?-1:1)
      else await p.keyboard.down('w')
      await p.waitForFunction(()=>orreryProbe().lift>=7.99)
      await p.waitForTimeout(750)
      if(duo)await p.evaluate(()=>{navigator.getGamepads()[0].axes[1]=0})
      else await p.keyboard.up('w')
      await snap('sky')
      if(duo){
        await p.evaluate(()=>{navigator.getGamepads()[0].buttons[0]={value:1,pressed:true}})
        await p.waitForTimeout(125)
        await p.evaluate(()=>{navigator.getGamepads()[0].buttons[0]={value:0,pressed:false}})
      }else await p.keyboard.press('Space',{delay:125})
      await p.waitForFunction(()=>orreryProbe().rest>0)
      assert.equal(await p.evaluate(()=>orreryProbe().lift),0)
      await snap('dive')
    }
    await p.evaluate(()=>visitRegent())
    await p.waitForFunction(()=>orreryProbe().ink===1)
    await p.waitForTimeout(720)
    await snap('regent')
    await p.waitForFunction(()=>orreryProbe().ink===3)
    await p.evaluate(()=>visitSurf())
    await p.waitForFunction(duo=>orreryProbe().rides.slice(0,duo?2:1).every(r=>r>0&&r<7.2),duo)
    await snap('surf')
    for(const i of [1,2,3,4,5]){
      await p.evaluate(i=>visitCourt(i,4,.12),i)
      await p.waitForTimeout(410)
      const a=await p.evaluate(()=>orreryProbe())
      assert.equal(a.stage,i)
      assert.deepEqual(a.rides,[0,0])
      await snap(i)
      if(i===3){
        await p.evaluate(()=>visitCourt(3,104,.4))
        await p.waitForTimeout(520)
        await snap('moon')
      }
    }
    await p.evaluate(()=>visitCourt(4,11,.6))
    await p.waitForFunction(()=>orreryProbe().state===12)
    await p.waitForTimeout(1580)
    await snap('astronomer')
    await p.waitForFunction(()=>orreryProbe().stage===5&&orreryProbe().state===2)
    await p.evaluate(()=>visitSurf())
    await p.waitForFunction(()=>orreryProbe().rides[0]>0)
    await p.waitForFunction(()=>!orreryProbe().rides.some(Boolean))
    assert.deepEqual(errors,[])
    console.log(mode,'passed Nacre, seven pearls, Regent, five guardians, transition and timed skiff')
  }catch(e){
    console.error(mode,errors)
    await snap('failure')
    throw e
  }finally{await p.close()}
}
try{
  for(const profile of [['shoulder',false,false,false],['eyes',true,false,false],['shared',false,true,false],['split',true,true,true]])
    if(process.argv.length<3||process.argv.includes(profile[0]))await run(...profile)
}finally{await browser.close()}
