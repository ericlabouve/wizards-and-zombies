// Run after npm run build. Checks the console profile in Chrome, without emulating Xbox hardware.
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
const button = (page, action) => page.locator('[data-action="'+action+'"]')
const playing = page => page.waitForFunction(() => document.querySelector('#loading').hidden &&
  !document.querySelector('#menu').childElementCount)
try {
  browser = await chromium.launch({channel: 'chrome', headless: true,
    args: ['--mute-audio', '--enable-gpu', '--ignore-gpu-blocklist',
      ...(process.argv.includes('--software') ? ['--use-angle=swiftshader','--enable-unsafe-swiftshader'] : [])]})
  const desktop='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36'
  const edge=desktop+' Edg/130.0'
  const page = await browser.newPage({userAgent:edge,viewport:{width:1280,height:720},deviceScaleFactor:1.5})
  page.setDefaultTimeout(60000)
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', e => { if (e.type()==='error' && !e.location().url.endsWith('favicon.ico')) errors.push(e.text().slice(0,300)) })
  await page.goto(origin)
  await page.fill('#password',password)
  await page.locator('button').click()
  await button(page,'choose').waitFor()
  const allowsContextMenu=target=>target.evaluate(el=>el.dispatchEvent(
    new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2})))
  const checkMenu=async (client,xbox)=>{
    await button(client,'choose').waitFor()
    assert.equal(client.url(),origin+'/')
    assert.equal(await allowsContextMenu(button(client,'choose')),xbox,'Edge needs its native controller menu')
    assert.equal(/xbox graphics/i.test(await client.locator('footer').innerText()),xbox)
  }
  await checkMenu(page,true)
  const {cookies}=await page.context().storageState()
  for(const [userAgent,xbox,brand] of [
    [desktop,false],
    [desktop,true,'Microsoft Edge'],
    [desktop+' Edge/44.0',true],
    [desktop+' EdgA/130.0',true],
    [desktop+' EdgiOS/130.0',true],
    [desktop.replace('Win64','Xbox; Xbox One'),true]
  ]){
    const other=await browser.newPage({storageState:{cookies,origins:[]},userAgent})
    if(brand)await other.addInitScript(value=>{
      Object.defineProperty(navigator,'userAgentData',{value:{brands:[{brand:value}]}})
    },brand)
    await other.goto(origin)
    await checkMenu(other,xbox)
    await other.close()
  }
  await page.goto(origin+'/xbox')
  await checkMenu(page,true)
  await page.goto(origin)
  await checkMenu(page,true)
  // Simulate Edge exposing the gamepad after the player switches modes.
  await page.evaluate(()=>{
    const buttons=Array.from({length:17},(_,i)=>({pressed:i===15,value:i===15?1:0}))
    const pad={id:'Xbox',mapping:'standard',connected:true,index:0,axes:[0,0,0,0],buttons}
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]})
  })
  await page.locator('[data-action=adventure].focus').waitFor()
  await page.evaluate(()=>delete navigator.getGamepads)
  console.log('Root, old bookmark, Edge menu access, D-pad handoff and Chrome profile passed.')
  for(const action of ['choose','hero0','start'])await button(page,action).click()
  await playing(page)
  assert.equal(await allowsContextMenu(page.locator('#world')),false,'Right click is bound during play')
  await page.waitForFunction(()=>document.getElementById('hud').getContext('2d').getImageData(0,0,1,1).data[3]>0)
  const verify = async name=>{
    // The WebGL back buffer is discarded after presentation. Inspect the
    // composited frame instead, sampling the arena clear of the HUD.
    const shot=await page.screenshot({path:'.web-build/xbox-'+name+'.png',scale:'css'})
    const state=await page.evaluate(async uri=>{
      const world=document.getElementById('world'),hud=document.getElementById('hud')
      const gl=world.getContext('webgl2')
      const probe=document.createElement('canvas')
      probe.width=64;probe.height=36
      const g=probe.getContext('2d')
      const frame=new Image()
      frame.src=uri
      await frame.decode()
      g.drawImage(frame,250,160,780,370,0,0,64,36)
      const pixels=new Uint32Array(g.getImageData(0,0,64,36).data.buffer)
      return {width:world.width,height:world.height,colors:new Set(pixels).size,
        fullHUD:hud.width===innerWidth&&hud.height===innerHeight&&hud.getContext('2d').getTransform().a===1,
        msaa:gl.getContextAttributes()?.antialias,lost:gl.isContextLost()}
    },'data:image/png;base64,'+shot.toString('base64'))
    console.log(name,state,errors)
    assert.ok(state.fullHUD && !state.lost && state.msaa===false)
    assert.ok(state.width<=960 && state.height<=540)
    assert.ok(state.colors>200,'Blank or flat 3D scene')
  }
  await verify('abbey')
  await page.evaluate(()=>{
    const hud=document.getElementById('hud')
    hud.getContext('2d').setTransform(.66,0,0,.66,0,0)
    hud.dispatchEvent(new Event('contextrestored'))
    window.loss=document.getElementById('world').getContext('webgl2').getExtension('WEBGL_lose_context')
    loss.loseContext()
  })
  await page.waitForSelector('#graphics-reset')
  await page.evaluate(()=>loss.restoreContext())
  await page.waitForSelector('#graphics-reset',{state:'hidden'})
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))))
  await verify('recovered')
  await page.keyboard.press('p')
  assert.ok(await allowsContextMenu(button(page,'home')),'The paused menu must allow the switch too')
  await button(page,'home').click()
  assert.deepEqual(errors,[])
} finally {
  await browser?.close()
  server.close()
  server.closeAllConnections()
}
