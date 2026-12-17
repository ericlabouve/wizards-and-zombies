// Run after npm run build. Use an ephemeral server and simulated speech and pads.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {createServer as reserve} from 'node:net'
import {chromium} from 'playwright'
import {createServer} from '../Server/server.mjs'
import {createVerifier} from '../Server/password.mjs'
import {creation} from '../Server/creation.mjs'

const address='127.0.0.1',portProbe=reserve().listen(0,address)
await once(portProbe,'listening')
const {port}=portProbe.address()
const origin='http://'+address+':'+port,password=randomBytes(24).toString('hex')
const server=createServer({origin,verifier:await createVerifier(password),
  html:readFileSync(new URL('../Play Nightward.html',import.meta.url))})
await new Promise(resolve=>portProbe.close(resolve))
server.listen(port,address)
await once(server,'listening')
const library=['Star Clock','Moon Clock'].map(name=>({cast:creation({
  name,duration:120,loop:3,palette:['#ffaa00','#ff5500','#18bdec','#94ffff'],
  skins:[[1,2,[0,1,2,3]]],parts:[[-1,'star',1,0,1,0,1,1,1]],
  tracks:[[0,[[0,0,0,0,0,0,0,1],[3,0,0,0,0,0,360,1]]]],
  program:name==='Star Clock'?[['barrier',1,100,8]]:[['burst',.5,100,16]]
})}))
let browser
const errors=[],clients=[]
const click=(page,action)=>page.locator('[data-action="'+action+'"]').first().click({timeout:15000})
async function join(name){
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const spells=[]
  clients.push({page,spells})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{if(/Shader Error|INVALID_OPERATION/.test(msg.text()))errors.push(msg.text())})
  page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
    if(typeof payload!=='string')return
    const msg=JSON.parse(payload)
    if(msg.t==='creation')spells.push(msg.design.name)
  }))
  await page.addInitScript(items=>{
    const pad={mapping:'standard',buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
    window.press=(index,down)=>{pad.buttons[index]={pressed:down,value:+down}}
    window.mics=0
    window.SpeechRecognition=class{
      start(){window.mics++;this.onstart();this.onresult({results:[[{transcript:window.words}]]})}
      stop(){queueMicrotask(()=>this.onend())}
      abort(){}
    }
    localStorage.nightwardGod='on'
    localStorage.nightwardSummonsV3=JSON.stringify(items)
  },library)
  await page.goto(origin)
  await page.fill('#password',password)
  await page.click('button')
  await click(page,'online')
  const field=page.locator('#party-name')
  await field.fill('')
  await field.pressSequentially(name)
  await click(page,'name')
  return page
}
async function run(host,guest){
  await click(host,'survival')
  for(const p of [host,guest])await click(p,'ready')
  await click(host,'start')
  await Promise.all(clients.map(({page})=>page.waitForFunction(()=>document.querySelector('#loading').hidden&&
    !document.querySelector('#menu').childElementCount,null,{timeout:60000})))
  await host.waitForTimeout(600)
}
async function end(host){
  await host.keyboard.press('Escape')
  await click(host,'end')
  await host.waitForSelector('[data-action=survival]')
}
async function button(p,key,expected,words){
  await p.evaluate(([key,words])=>{window.words=words;window.press(key,true)},[key,words])
  if(words)await p.locator('#invocation span').filter({hasText:words}).waitFor({timeout:4500})
  else await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>r(true))))
  await p.evaluate(k=>{
    window.press(k,false)
    return new Promise(r=>requestAnimationFrame(()=>r(true)))
  },key)
  await p.locator('#invocation span').filter({hasText:expected}).waitFor({timeout:5500})
}
try{
  browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--mute-audio',
    '--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows']})
  const a=await join('Alex'),b=await join('Sam')
  await click(a,'lock')
  await run(a,b)
  await button(a,3,'No God Mode spells')
  assert.equal(await a.evaluate(()=>window.mics),0)
  await button(a,3,'Recalled · Star Clock','Star Clock')
  // The barrier falls back to a small shield at level 1. Let both GPUs warm up before timing taps.
  await b.waitForTimeout(1200)
  await button(b,3,'No God Mode spells')
  await button(b,3,'Recalled · Moon Clock','Moon Clock')
  await a.waitForTimeout(500)
  for(const c of clients)assert.deepEqual(c.spells,['Star Clock','Moon Clock'])
  await end(a)
  await run(a,b)
  await button(a,3,'Recalled · Moon Clock','Moon Clock')
  await button(a,12,'1 / 2 · Star Clock')
  await button(a,13,'2 / 2 · Moon Clock')
  await button(a,13,'1 / 2 · Star Clock')
  await button(b,12,'1 / 1 · Moon Clock')
  await end(a)
  await run(a,b)
  await button(a,3,'Recalled · Star Clock')
  await button(a,13,'2 / 2 · Moon Clock · 10 mana')
  await button(a,3,'Recalled · Moon Clock')
  // Level 1 now permits ten 10-mana casts from a full bar. Mana regenerates
  // at 5/s, so tolerate an extra cast or two on slower machines.
  const taps=await a.evaluate(async()=>{
    const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()))
    for(let count=2;count<18;count++){
      window.press(3,true);await frame()
      window.press(3,false);await frame()
      const text=document.querySelector('#invocation span')?.textContent
      if(text?.includes('Moon Clock needs 10 mana'))return count
      if(!text?.includes('Recalled · Moon Clock'))throw Error('Unexpected rapid cast result: '+text)
    }
    throw Error('No low-mana warning after 18 casts')
  })
  assert.ok(taps>=10,'A full mana bar must buy at least ten starter casts')
  await button(b,3,'Recalled · Moon Clock')
  await a.waitForTimeout(500)
  for(const c of clients)assert.deepEqual(c.spells.slice(-2),['Star Clock','Moon Clock'])
  assert.deepEqual(await Promise.all(clients.map(c=>c.page.evaluate(()=>window.mics))),[2,1])
  assert.deepEqual(errors,[])
  console.log('Two party profiles, three matches, hold, tap, D-pad wrap, shared casts and retained selection passed.')
}catch(error){
  for(const {page,spells} of clients)console.error(spells,await page.locator('#invocation').textContent(),errors)
  throw error
}finally{await browser?.close();server.close()}
