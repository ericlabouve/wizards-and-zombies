// Touch navigation and hosted launch at phone sizes. This uses desktop GPUs.
// npm run build && node Tools/verify-mobile-web.mjs [--webkit]
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {createServer as reserve} from 'node:net'
import {chromium, webkit, devices} from 'playwright'
import {createServer} from '../Server/server.mjs'
import {createVerifier} from '../Server/password.mjs'

const html = readFileSync(new URL('../Play Nightward.html', import.meta.url))
const password = randomBytes(24).toString('base64url')
const verifier = await createVerifier(password)
const address = '127.0.0.1'

async function verify(engine) {
  const holder = reserve().listen(0, address)
  await once(holder, 'listening')
  const {port} = holder.address()
  const origin = 'http://' + address + ':' + port
  const server = createServer({origin, verifier, html})
  await new Promise(resolve => holder.close(resolve))
  const browser = await engine.launch(engine === chromium ? {channel: 'chrome', args:['--mute-audio']} : {})
  try {
    server.listen(port, address)
    await once(server, 'listening')
    const page = await browser.newPage(devices['iPhone 15 Pro'])
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    let initialBytes = 0, frames = 0
    page.on('response', response => {
      if (response.status() >= 400) errors.push([response.status(), response.url().slice(0,80)])
      initialBytes += Number(response.headers()['content-length'] || 0)
    })
    page.on('websocket', ws => ws.on('framereceived', e => {
      if (Buffer.isBuffer(e.payload)) frames++
    }))
    const tap = action => page.locator('[data-action="' + action + '"]').tap()
    await page.goto(origin)
    await page.fill('#password', password)
    await page.tap('button')
    await page.waitForSelector('[data-action=online]')
    await page.waitForLoadState('load')
    await page.evaluate(() => document.fonts.ready)
    const startup = initialBytes
    assert.ok(startup > 0 && startup < 8e6, 'Hosted menu should stay below 8 MB')
    for (const [width,height] of [[393,659], [375,620], [667,315], [852,332]]) {
      await page.setViewportSize({width,height})
      const layout = await page.evaluate(() => {
        const rect = s => document.querySelector(s).getBoundingClientRect()
        const records = rect('.records'), nav = rect('.home nav')
        return nav.bottom <= records.top && records.bottom <= innerHeight + 1 &&
          records.left >= 0 && records.right <= innerWidth && nav.top > 0
      })
      assert.ok(layout, 'Menu overlap at ' + width + '×' + height)
    }
    const visible = action => page.waitForSelector('[data-action="' + action + '"]')
    async function checkWidth(label) {
      const overflow = await page.evaluate(() =>
        [...document.querySelectorAll('#menu, #menu .panel, #menu button, #menu input')].filter(el => {
          const bounds = el.getBoundingClientRect()
          return bounds.left < -1 || bounds.right > innerWidth + 1 ||
            (el.tagName !== 'INPUT' && el.scrollWidth > el.clientWidth + 2)
        }).map(el => el.dataset.action || el.id || el.className))
      assert.deepEqual(overflow, [], 'Horizontal overflow on ' + label + ': ' + overflow)
    }
    await page.setViewportSize({width:375,height:620})
    await tap('online')
    await page.waitForSelector('#party-name')
    await checkWidth('gathering')
    assert.ok(await page.isDisabled('[data-action=lock]'), 'Cannot lock an unnamed party')
    const name = 'Wanderer of Starling'
    await page.tap('#party-name')
    await page.fill('#party-name', name)
    await tap('name')
    await page.waitForSelector('[data-action=lock]:enabled')
    await tap('lock')
    await visible('survival')
    assert.ok((await page.textContent('#menu')).includes(name), 'Lost the player name on the mode screen')
    await checkWidth('mode selection')
    await tap('settings')
    await visible('perspective')
    const hands = page.locator('[data-action=hand-style]')
    const oldStyle = await hands.textContent()
    await tap('hand-style')
    assert.notEqual(await hands.textContent(), oldStyle)
    await tap('hand-style')
    assert.equal(await hands.textContent(), oldStyle)
    await tap('back')
    await visible('adventure')
    await tap('adventure')
    await visible('chapter2')
    await checkWidth('Adventure')
    await page.setViewportSize({width:667,height:315})
    await checkWidth('landscape Adventure')
    await tap('chapter2')
    await page.waitForSelector('[data-action=chapter2].selected')
    await tap('back')
    await visible('survival')
    await page.setViewportSize({width:852,height:332})
    await checkWidth('landscape modes')
    await tap('survival')
    await visible('map0')
    assert.equal(await page.locator('[data-action=chapter2]').count(), 0)
    await checkWidth('Endless')
    await tap('pick1')
    await page.waitForSelector('[data-action=pick1].selected')
    await tap('map0')
    await tap('ready')
    await visible('start')
    await checkWidth('ready party')
    await tap('start')
    await page.waitForFunction(() => document.getElementById('loading').hidden &&
      document.getElementById('art').hidden && document.getElementById('menu').innerText === '' &&
      document.getElementById('world').width > 300)
    await page.waitForTimeout(1500)
    assert.ok(frames > 0, 'Expected online ticks')
    assert.ok(await page.evaluate(() => {
      const gl = document.getElementById('world').getContext('webgl2')
      return !!gl && !gl.isContextLost()
    }))
    await page.keyboard.press('Escape')
    await tap('end')
    await visible('survival')
    assert.ok((await page.textContent('#menu')).includes(name), 'Party should survive a run')
    await tap('back')
    await page.waitForSelector('#party-name')
    assert.equal(await page.inputValue('#party-name'), name)
    await tap('leave')
    await visible('online')
    assert.deepEqual(errors, [])
    console.log(engine.name(), {menuBytes: startup, frames})
  } finally {
    await browser.close()
    server.close()
  }
}
await verify(chromium)
if (process.argv.includes('--webkit')) await verify(webkit)
