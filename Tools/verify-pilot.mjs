// Run after npm run build. Uses the hosted bundle and isolated Chrome profiles.
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {createServer as reserve} from 'node:net'
import {chromium} from 'playwright'
import {createServer} from '../Server/server.mjs'
import {createVerifier} from '../Server/password.mjs'

const password = randomBytes(24).toString('base64url')
const address = '127.0.0.1'
const temporary = reserve().listen(0, address)
await once(temporary, 'listening')
const {port} = temporary.address()
const origin = 'http://' + address + ':' + port
const html = readFileSync(new URL('../Play Nightward.html', import.meta.url))
const server = createServer({origin,deviceFile:".web-build/tmpdevices.json", verifier: await createVerifier(password), html})
await new Promise(resolve => temporary.close(resolve))
server.listen(port, address)
await once(server, 'listening')
let browser
const errors = []
const button = (page, action) => page.locator('[data-action="'+action+'"]')
const playing = page => page.waitForFunction(() => document.querySelector('#loading').hidden &&
  !document.querySelector('#menu').childElementCount, null, {timeout: 60000})
async function login() {
  const page = await browser.newPage({viewport: {width: 1280, height: 768}, deviceScaleFactor: 1})
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(origin)
  await page.fill('#password', password)
  await page.locator('button').click()
  await button(page, 'online').waitFor()
  return page
}
async function start(page, mode) {
  await button(page, mode).click()
  await button(page, 'hero0').click()
  await button(page, 'start').click()
}
try {
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--mute-audio']})
 const page=await login()
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,500))})
 page.on('pageerror',e=>console.log(e.stack?.slice(0,250)))
 await page.addInitScript(()=>{window.SpeechRecognition=class{
   start(){this.onstart();this.onresult({results:[[{transcript:'summon a lightning wolf'}]]})}
   stop(){queueMicrotask(()=>this.onend())}
   abort(){}
 }})
 await page.reload()
 const click=a=>button(page,a).first().click({timeout:6000})
 const shot=async name=>page.screenshot({path:'.web-build/'+name+'.jpg',quality:85,timeout:10000})
 await click('feature')
 assert.equal(await page.locator('#export-ideas').isVisible(),false)
 await page.fill('textarea','Display a star chart')
 await page.check('[value=Elara]')
 await shot('form')
 await page.click('dialog .primary')
 await page.waitForSelector('text=/Your request was submitted/')
 await page.keyboard.press('Escape')
 await click('settings')
 assert.match(await button(page,'god-mode').textContent(),/Off/)
 await click('god-mode')
 assert.match(await button(page,'god-model').textContent(),/GPT-6\.3 Astra/)
 assert.match(await button(page,'god-thinking').textContent(),/Medium/)
 await shot('settings')
 await click('back')
 await start(page,'choose')
 await playing(page)
 await page.waitForTimeout(1200)
 await page.keyboard.down('g')
 await page.waitForTimeout(1300)
 await shot('channel')
 await page.keyboard.up('g')
 const unavailable=async()=>{
   await page.locator('#invocation span').filter({hasText:'No coding agent connected'}).waitFor({timeout:5000})
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.nightwardSummonsV3||'[]')),[])
 }
 await unavailable()
 await shot('voice-offline')
 for(let i=0;i<24;i++){
   await page.waitForTimeout(600)
   await page.keyboard.press('/')
   if(await page.locator('#invocation input').isVisible())break
 }
 await page.waitForSelector('#invocation input:visible',{timeout:3500})
 await page.keyboard.type('summon a radiant meteor')
 await page.keyboard.press('Enter')
 await unavailable()
 await shot('typed-offline')
 console.log(await page.locator('#invocation').textContent(),errors)
 assert.deepEqual(errors,[])
} finally {await browser?.close();server.close()}
