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
const server = createServer({origin, verifier: await createVerifier(password), html})
await new Promise(resolve => temporary.close(resolve))
server.listen(port, address)
await once(server, 'listening')
let browser
const errors = []
const unavailable=process.argv.includes('--no-webgl')
const button = (page, action) => page.locator('[data-action="'+action+'"]')
const playing = page => page.waitForFunction(() => document.querySelector('#loading').hidden &&
  !document.querySelector('#menu').childElementCount)
const edge='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0'
async function login(userAgent) {
  const page = await browser.newPage({userAgent, viewport: {width: 1280, height: 720}})
  page.setDefaultTimeout(45000)
  if(userAgent)await page.addInitScript(block=>{
    // Force both compatibility paths on the guest alone.
    delete Path2D.prototype.roundRect
    const get=HTMLCanvasElement.prototype.getContext
    window.requests=0
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      if(this.id==='world'&&type==='webgl2'){
        window.requests++
        if(block||window.requests===1)return null
      }
      return get.call(this,type,...args)
    }
  },unavailable)
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg=>{if(msg.type()==='error'&&!msg.location().url.endsWith('favicon.ico')) errors.push(msg.text().slice(0,400))})
  await page.goto(origin)
  await page.fill('#password', password)
  await page.locator('button').click()
  await button(page, 'online').waitFor()
  assert.equal(/Xbox graphics/i.test(await page.locator('footer').innerText()), !!userAgent)
  return page
}
try {
  browser = await chromium.launch({channel: 'chrome', headless: true,
    args: ['--mute-audio','--enable-gpu','--ignore-gpu-blocklist','--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows','--disable-background-timer-throttling']})
  const [host,guest]=await Promise.all([login(),login(edge)])
  for(const [page,name] of [[host,'North'],[guest,'South']]){
    await button(page,'online').click()
    await page.fill('#party-name',name)
    await button(page,'name').click()
    await host.locator('.seats b').filter({hasText:name}).waitFor()
  }
  await button(host,'lock').click()
  await button(host,'survival').click()
  await button(guest,'ready').click()
  await button(host,'ready').click()
  await button(host,'start').click()
  const failed=guest.locator('#net-error').filter({hasText:'Could not load'})
  if(unavailable){
    await failed.waitFor()
    const message=await failed.innerText()
    assert.match(message,/graphics.*WebGL 2 unavailable.*Edge/)
    assert.doesNotMatch(message,/Chrome/)
    assert.equal(await guest.evaluate(()=>window.requests),2)
    assert.equal(errors.length,1)
    assert.match(errors[0],/WebGL 2 unavailable/)
    console.log(message)
  }else{
    await Promise.race([
      Promise.all([playing(host),playing(guest)]),
      failed.waitFor().then(async()=>{throw Error(await failed.innerText())})
    ])
    const state=await guest.evaluate(()=>{
      const canvas=document.querySelector('#world')
      return [window.requests,canvas.width,canvas.height,canvas.getContext('webgl2').isContextLost()]
    })
    assert.deepEqual(state,[2,960,540,false])
    await host.keyboard.press('Escape')
    await button(host,'end').click()
    await button(host,'survival').waitFor()
    assert.deepEqual(errors,[])
    console.log('Both players entered using the root address. Edge profile recovered without roundRect or the first WebGL context.')
  }
} finally {
  await browser?.close()
  server.close()
  server.closeAllConnections()
}
