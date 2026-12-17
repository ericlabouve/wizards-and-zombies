import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
const heroes=JSON.parse(readFileSync('Web/magic.json'))
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  const faults=[]
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>faults.push(e.stack))
  page.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(0,500))})
  await page.addInitScript(()=>{
    localStorage.nightwardView='first'
    localStorage.nightwardWizard0='{"xp":200,"chest":512}'
    const pad={index:0,id:'Xbox',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
    window.padButton=(id,on)=>pad.buttons[id]={pressed:on,value:Number(on)}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
  })
  const button=id=>page.locator('[data-action="'+id+'"]')
  const click=id=>button(id).click()
  const press=async id=>{
    await page.evaluate(i=>padButton(i,true),id)
    await page.waitForTimeout(110)
    await page.evaluate(i=>padButton(i,false),id)
    await page.waitForTimeout(75)
  }
  const waitCast=()=>page.waitForFunction(()=>document.getElementById('book-scene')?.dataset.cast==='release')
  await page.goto(pathToFileURL(resolve('Play Nightward.html')).href)
  await click('guides');await click('book')
  const view=()=>page.locator('#book-scene').getAttribute('data-view')
  assert.equal(await view(),'third')
  assert.match(await button('book-cast3').innerText(),/✓ Level 2/i)
  assert.match(await button('book-cast9').innerText(),/✓ Chest only/i)
  await waitCast()
  await press(13);await press(0)
  assert.equal(await button('book-cast1').getAttribute('aria-pressed'),'true')
  await press(2);assert.equal(await view(),'first')
  await click('book-view')
  const types=new Set()
  for(const side of ['third','first']){
    if(side==='first')await click('book-view')
    assert.equal(await view(),side)
    for(const [i,h] of heroes.entries()){
      await click('guide-hero'+i)
      for(const [s,spell] of h.spells.entries()){
        await click('book-cast'+s)
        await waitCast()
        const [name,desc,kind,meaning]=await page.locator('.book-caption h3,.book-caption p,.book-kind b,.book-kind span').allTextContents()
        assert.deepEqual([name,desc,kind],[spell.name,spell.description,spell.category])
        assert.equal(await button('book-cast'+s).locator('.book-category').textContent(),kind)
        assert(meaning.length>15)
        types.add(kind)
      }
      console.log(h.name,side,'all ten cast')
    }
  }
  assert.equal(types.size,6)
  // Results count individual targets even when several pods hit one walker.
  const result=page.locator('.book-result')
  await click('guide-hero0');await click('book-cast0');await waitCast()
  await page.waitForFunction(()=>document.querySelector('.book-result')?.textContent.startsWith('1 / 5 hit'))
  assert.equal(await page.locator('.target-hp').count(),5)
  assert.equal(await page.locator('.target-hp.down').count(),0)
  assert.equal(await page.locator('.target-hp b').first().evaluate(b=>b.style.transform!=='scaleX(1)'),true)
  await click('book-cast3');await waitCast()
  assert.equal(await page.locator('.target-hp.down').count(),4)
  assert.match(await result.textContent(),/4 defeated/)
  await click('guide-hero2');await click('book-cast8');await waitCast()
  const seeds=page.locator('.book-seeds')
  assert.equal(await seeds.textContent(),'100 seeds left')
  await page.waitForSelector('.target-hp.down:nth-child(5)',{state:'attached'})
  await page.waitForFunction(()=>document.querySelectorAll('.target-hp.down').length===5)
  assert.match(await result.textContent(),/5 defeated/)
  assert.equal(await seeds.textContent(),'91 seeds left')
  await page.waitForSelector('.book-result.restored')
  assert.equal(await seeds.textContent(),'')
  assert.equal(await page.locator('.target-hp.down').count(),0)
  assert.equal(await page.locator('.target-hp b').evaluateAll(bars=>bars.every(b=>b.style.transform==='scaleX(1)')),true)
  await page.waitForSelector('#book-scene[data-cast=idle]')
  await click('book-replay');await waitCast()
  await press(1)
  assert.equal(await page.locator('#menu h2').innerText(),'Guides')
  assert.deepEqual(await page.evaluate(()=>[localStorage.nightwardView,localStorage.nightwardWizard0]),['first','{"xp":200,"chest":512}'])
  await page.evaluate(()=>localStorage.nightwardHandStyleV2='illustrated')
  await page.reload()
  await click('guides');await click('book');await click('book-view');await waitCast()
  await page.keyboard.press('Escape')
  await click('book');assert.equal(await view(),'third')
  await click('back');await click('back')
  await click('choose');await click('hero0');await click('start')
  await page.waitForSelector('#loading',{state:'hidden'})
  await page.keyboard.press('b')
  await page.waitForSelector('.grid .row')
  assert.equal(await page.locator('.category-guide b').count(),6)
  assert.equal(await page.locator('.grid .row .book-category').count(),10)
  assert.equal(await page.locator('#book-scene').count(),0)
  assert.deepEqual(faults,[])
  console.log('Spellbook, controller, replay, illustration, reentry, categories and progress isolation passed.')
}finally{await browser.close()}
