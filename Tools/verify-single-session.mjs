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
const button = (page, action) => page.locator('[data-action="'+action+'"]')
const playing = page => page.waitForFunction(() => document.querySelector('#loading').hidden &&
  !document.querySelector('#menu').childElementCount, null, {timeout: 60000})
async function pause(page, action) {
  // Chrome can already have paused on blur when a different tab took focus.
  await page.bringToFront()
  if (!await button(page, action).isVisible()) await page.keyboard.press('p')
  await button(page, action).waitFor()
}
async function login() {
  const page = await browser.newPage({viewport: {width: 960, height: 600}, deviceScaleFactor: .625})
  page.framesSeen = 0
  page.on('websocket', ws => ws.on('framereceived', ({payload}) => {
    if (Buffer.isBuffer(payload)) page.framesSeen++
  }))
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
  browser = await chromium.launch({channel: 'chrome', headless: true,
    args: ['--mute-audio','--enable-gpu','--ignore-gpu-blocklist','--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows','--disable-background-timer-throttling']})
  const names = ['Starling', 'Sparrow', 'Robin', 'Raven']
  const [solo, second, ...members] = await Promise.all(Array.from({length: 6}, login))
  const rival = await login()
  for (const [i, name] of names.entries()) {
    const page = members[i]
    await button(page, 'online').click()
    await page.fill('#party-name', name)
    await button(page, 'name').click()
    await button(members[0], 'lock').filter({hasText: String(i + 1)}).waitFor()
  }
  const [party] = members
  for (const action of ['lock','survival']) await button(party, action).click()
  for (const page of members) await button(page, 'ready').click()
  await button(party, 'start').waitFor()
  await party.waitForSelector('#lobby-download[data-state=complete]')
  if (process.argv.includes('--capture')) await party.screenshot({path: '.web-build/download.png'})
  await Promise.all([solo, second].map(page => start(page, 'choose')))
  await Promise.all([solo, second].map(playing))
  await pause(solo, 'resume')
  await start(rival, 'adventure')
  await rival.getByRole('alert').filter({hasText: 'Both local games'}).waitFor()
  await button(solo, 'resume').click()
  await button(party, 'start').click()
  await Promise.all(members.map(playing))
  const before = members.map(page => page.framesSeen)
  await rival.reload()
  await rival.getByRole('link', {name: 'Try again'}).waitFor()
  await party.waitForTimeout(2500)
  await Promise.all([...members, solo, second].map(playing))
  for (const [i, page] of members.entries()) assert(page.framesSeen > before[i] + 10)
  assert.equal(solo.framesSeen + second.framesSeen, 0)
  console.log('Two local games and a four-seat party play independently. A third local start waits.')

  await solo.close()
  await rival.getByRole('link', {name: 'Try again'}).click()
  await button(rival, 'online').waitFor()
  // Couch co-op must reserve just one slot for both local players.
  await rival.evaluate(() => {
    const pads = [0, 1].map(index => ({id: 'Test Xbox ' + index, index, connected: true,
      mapping: 'standard', axes: [0,0,0,0], buttons: Array.from({length: 17}, () => ({pressed: false, value: 0}))}))
    Object.defineProperty(navigator, 'getGamepads', {value: () => pads})
  })
  for (const action of ['choose','players','edit-seat-1','hero0','edit-seat-2','hero2','start'])
    await button(rival, action).click()
  await playing(rival)
  await pause(party, 'end')
  await button(party, 'end').click()
  await button(party, 'survival').waitFor()
  await Promise.all([rival, second].map(playing))
  await pause(rival, 'home')
  await button(rival, 'home').click()
  const replacement = await login()
  await start(replacement, 'adventure')
  await playing(replacement)
  console.log('Tab close freed a slot for couch co-op. Ending the party preserved local sessions.')
  assert.deepEqual(errors, [])
} catch (error) {
  console.error(errors)
  for (const context of browser?.contexts() ?? []) for (const page of context.pages())
    console.error('Party frames', page.framesSeen, (await page.locator('#menu').innerText()).slice(0, 150))
  throw error
} finally {
  await browser?.close()
  server.close()
  server.closeAllConnections()
}
