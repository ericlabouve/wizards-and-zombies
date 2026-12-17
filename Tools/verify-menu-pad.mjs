import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  const faults=[]
  page.on('pageerror',error=>faults.push(error.message))
  await page.addInitScript(()=>{
    const pad={id:'Test Xbox',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
    window.movePad=async(button,axes,ms)=>{
      if(button!==null)pad.buttons[button]={pressed:true,value:1}
      pad.axes=axes
      await new Promise(requestAnimationFrame)
      await new Promise(resolve=>setTimeout(resolve,ms))
      if(button!==null)pad.buttons[button]={pressed:false,value:0}
      pad.axes=[0,0,0,0]
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
    }
  })
  const move=(button,axes=[0,0,0,0],ms=35)=>page.evaluate(args=>movePad(...args),[button,axes,ms])
  const selection=()=>page.locator('#menu button.focus').getAttribute('data-action')
  const expect=async action=>assert.equal(await selection(),action)
  const click=id=>page.locator('[data-action="'+id+'"]').click()
  const actions=()=>page.locator('#menu button[data-action]').evaluateAll(nodes=>nodes.map(n=>n.dataset.action))
  const back=()=>move(1)
  const waitFor=id=>page.locator('[data-action="'+id+'"]').waitFor()
  async function checkShardTabs(){
    const maps=new Set()
    for(let id=0;id<3;id++){
      await click('guide-map'+id)
      const rows=await page.locator('.grid .row').allTextContents()
      const costs=id===1?[50,50,100,100,150,250]:[50,50,100,150,250]
      assert.deepEqual(rows.map(row=>Number(row.match(/(\d+) shards/i)?.[1])),costs)
      maps.add(rows.join('|'))
    }
    assert.equal(maps.size,3,'all three realms should list their own unlocks')
  }
  async function checkSettings(){
    await click('settings')
    const view=page.locator('[data-action=perspective]'),hands=page.locator('[data-action=hand-style]')
    for(const option of [view,hands]){
      const first=await option.innerText();await option.click()
      assert.notEqual(await option.innerText(),first);await option.click()
      assert.equal(await option.innerText(),first)
    }
    await click('help')
    await click('preset-xbox');assert(await page.locator('[data-action=bind-jump]').isVisible())
    await back();await waitFor('hand-style')
    await back()
  }
  await page.goto(pathToFileURL(resolve(process.argv[2]||'Play Nightward.html')).href)
  await expect('choose')
  assert.deepEqual(await actions(),['choose','adventure','guides','settings','feature'])
  assert.equal(await page.locator('.home .primary').count(),2)
  for(const size of [{width:1440,height:900},{width:1024,height:640}]){
    await page.setViewportSize(size)
    await move(15);await expect('adventure')
    await move(13);await expect('guides')
    await move(13);await expect('settings')
    await move(15);await expect('feature')
    await move(0);await page.locator('dialog.idea').waitFor()
    await back();await page.locator('dialog.idea').waitFor({state:'hidden'})
    await move(14);await expect('settings')
    await move(12);await expect('guides')
    await move(12);await expect('choose')
  }
  await page.setViewportSize({width:420,height:760})
  await move(15);await expect('adventure');await move(14);await expect('choose')
  await page.setViewportSize({width:1440,height:900})
  await move(0);await expect('hero0')
  const start=page.locator('[data-action=start]')
  assert(await start.isDisabled())
  await move(null,[1,0,0,0],450);await expect('hero2')
  await move(0);assert(await start.isEnabled())
  await back();await waitFor('guides')
  await click('guides');await click('book')
  for(const [i,name] of ['Elara','Orren','Ivara','Sable'].entries()){
    await click('guide-hero'+i);assert.match(await page.locator('#menu h2').innerText(),new RegExp(name))
  }
  await back();await click('shards');await checkShardTabs()
  await back();await waitFor('book');await back();await waitFor('choose')
  await checkSettings();await waitFor('choose')
  await click('adventure');assert(await start.isDisabled())
  await click('players');assert(await start.isDisabled())
  await click('seats')
  await click('edit-seat-1');await click('hero2')
  assert(await start.isDisabled())
  await click('edit-seat-2');await click('hero3');await start.click()
  await page.waitForFunction(()=>document.querySelector('#loading').hidden && document.querySelector('#menu').childElementCount===0)
  await page.keyboard.press('p');await waitFor('resume')
  assert.deepEqual(await actions(),['resume','guides','settings','home'])
  await click('guides');await click('shards');await checkShardTabs()
  await back();await click('book')
  assert.match(await page.locator('#menu h2').innerText(),/Ivara/)
  await back();await waitFor('book');await back();await waitFor('resume')
  await checkSettings();await waitFor('resume')
  await click('resume');await page.keyboard.press('p');await click('home')
  await click('choose');await click('players');assert(await start.isDisabled())
  await click('hero0');await start.click()
  await page.waitForFunction(()=>document.querySelector('#loading').hidden && document.querySelector('#menu').childElementCount===0)
  assert.deepEqual(faults,[])
  console.log('Passed four-direction Xbox navigation, wizard confirmation, both start modes, map and spell tabs, nested settings and gameplay pause/resume.')
}finally{await browser.close()}
