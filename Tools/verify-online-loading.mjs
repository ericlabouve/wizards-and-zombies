// After npm run build, run node Tools/verify-online-loading.mjs
// Options: --map=0 --chapter=1 --mbps=10 --rtt=80 --lobby-ms=5000
//          --ready-ms=1000 --play-ms=4000 --runs=2 --verbose
//          --baseline (a compatible .web-build/baseline.html), --hero=0 --first-person --illustrated
//          --save-data (no gameplay fetch before Start), --rapid-switch (debounce map changes)
//          --progress (hold a real asset across Ready, check progress and wait for completion)
// Progress runs deliberately change lobby timings. Omit this flag when benchmarking.
// One real client, a temporary Chrome profile and the bundled game served on
// loopback. Second run reloads the page to test browser cache revalidation.
// No deployed server, saved browser profile, real login or shared build edits.
import assert from 'node:assert/strict'
import {createHash, randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {readFileSync, readdirSync} from 'node:fs'
import {connect, createServer as listen} from 'node:net'
import {setTimeout as sleep} from 'node:timers/promises'
import {chromium} from 'playwright'
import {createServer} from '../Server/server.mjs'
import {createVerifier} from '../Server/password.mjs'

function option(key, fallback, min, max) {
  const arg = process.argv.find(a => a.startsWith('--' + key + '='))
  const n = arg ? Number(arg.split('=')[1]) : fallback
  assert.ok(Number.isInteger(n) && n >= min && n <= max, 'Invalid --' + key)
  return n
}
const map = option('map', 0, 0, 3), chapter = option('chapter', 1, 1, 4)
const mbps = option('mbps', 10, 1, 1000), rtt = option('rtt', 80, 0, 1000)
const idle = option('lobby-ms', 5000, 0, 60000), ready = option('ready-ms', 1000, 0, 60000)
const play = option('play-ms', 4000, 500, 60000), runs = option('runs', 2, 1, 5)
const hero = option('hero', 0, 0, 3), firstPerson = process.argv.includes('--first-person')
const illustrated = process.argv.includes('--illustrated'), baseline = process.argv.includes('--baseline')
const verbose = process.argv.includes('--verbose')
const saveData = process.argv.includes('--save-data'), rapid = process.argv.includes('--rapid-switch')
const progress = process.argv.includes('--progress')
assert.ok(!progress || !baseline, 'Use the current build for --progress')
const root = new URL('../', import.meta.url)
const hash = data => createHash('sha256').update(data).digest('hex')
const html = readFileSync(new URL(baseline ? '.web-build/baseline.html' : 'Play Nightward.html', root))
const names = new Map(), selectionArt = new Set()
for (const folder of ['Content/Data/', 'Web/Art/', 'Web/Art/Selection/', 'Web/Audio/']) {
  const dir = new URL(folder, root)
  for (const file of readdirSync(dir)) {
    if (!/\.(jpg|webp|png|glb|adpcm)$/.test(file)) continue
    const id = hash(readFileSync(new URL(file, dir)))
    names.set(id, file)
    if (folder === 'Web/Art/Selection/') selectionArt.add(id)
  }
}
const assetId = path => path.split('/')[2]?.split('.')[0]
const label = path => names.get(assetId(path)) || path.slice(0, 24)
console.log({bundle: hash(html).slice(0, 12), map, chapter, hero, firstPerson, illustrated, mbps, rtt, idle, ready, play, runs, saveData, rapid, progress})

// Chrome's HTTP throttling simulates response latency and download throughput.
// Add half the desired RTT per direction on the WebSocket only. The benchmark
// reports the server's measured WS ping separately from that configured value.
const host = '127.0.0.1'
let port
const proxy = listen(client => {
  const backend = connect(port, host)
  const close = () => { client.destroy(); backend.destroy() }
  for (const socket of [client, backend]) {
    socket.setNoDelay(true)
    socket.on('error', close)
    socket.on('close', close)
  }
  client.once('data', first => {
    if (!rtt || first.toString('ascii', 0, 12) !== 'GET /online ') {
      backend.write(first)
      client.pipe(backend).pipe(client)
      return
    }
    const delay = dest => data => setTimeout(() => {
      if (!dest.destroyed) dest.write(data)
    }, rtt / 2)
    const up = delay(backend)
    up(first)
    client.on('data', up)
    backend.on('data', delay(client))
  })
}).listen(0, host)
await once(proxy, 'listening')
const origin = 'http://' + host + ':' + proxy.address().port
const password = randomBytes(24).toString('base64url')
const server = createServer({origin, verifier: await createVerifier(password), html})
server.listen(0, host)
await once(server, 'listening')
port = server.address().port

let browser, active
const now = () => Math.round(performance.now())
const errors = []
// Count actual response body bytes, including compressed audio and HTML.
// Ignore cache hits without a network request. Status 304 costs one request
// but zero body bytes. No cookie, password or reconnect token is recorded.
server.on('request', (req, res) => {
  if (!active || req.method !== 'GET' || req.url === '/favicon.ico') return
  const event = {path: req.url, status: res.statusCode, bytes: Number(res.getHeader('content-length') || 0)}
  const client = active.requests.find(r => r.path === req.url && !r.status)
  if (client) Object.assign(client, event)
  else active.requests.push({...event, at: now()})
})

// Delay one cold gameplay response at the origin, keeping Chrome's normal
// cache and request coalescing intact for the subsequent warm-page check.
if (progress && !saveData) server.prependListener('request', (req, res) => {
  const run = active
  if (!run?.holdArt || req.method !== 'GET' || !req.url.startsWith('/art/') || selectionArt.has(assetId(req.url))) return
  run.holdArt = false
  const end = res.end.bind(res)
  res.end = (...args) => {
    run.releaseArt = () => { run.releaseArt = null; end(...args) }
    return res
  }
})

async function measure(page, round) {
  const marks = {}, requests = [], stats = []
  const state = active = {marks, requests, stats, ticks: 0, phase: null, selections: []}
  const button = action => page.locator('[data-action="' + action + '"]')
  async function wait(check, description, ms = 20000) {
    const end = now() + ms
    while (!check()) {
      if (errors.length) throw Error(errors.join('\n'))
      if (state.reason) throw Error(state.reason)
      if (now() > end) throw Error('Timed out waiting for ' + description)
      await sleep(20)
    }
  }
  async function checkProgress(expected) {
    await page.waitForFunction(status => {
      const panel = document.querySelector('#lobby-download')
      const bar = panel?.querySelector('progress')
      if (panel?.dataset.state !== status) return false
      if (status === 'loading') return bar?.value > 0 && bar.value < bar.max
      return true
    }, expected, {timeout: 125000})
    const panel = page.locator('#lobby-download')
    const bar = panel.locator('progress')
    if (expected === 'skipped') {
      assert.equal(await bar.isVisible(), false)
      return
    }
    assert.ok(await bar.isVisible(), 'Download progress is hidden')
    const fraction = await bar.evaluate(el => el.position)
    if (expected === 'complete') assert.equal(fraction, 1)
    else assert.ok(fraction > 0 && fraction < 1, 'Pending asset was counted as finished')
    return fraction
  }
  marks.page = now()
  if (round === 0) await page.locator('button').click()
  else await page.reload({waitUntil: 'domcontentloaded'})
  await button('online').waitFor()
  if (saveData) assert.equal(await page.evaluate(() => navigator.connection.saveData), true)
  marks.party = now()
  await button('online').click()
  await wait(() => state.phase === 'lobby', 'room')
  assert.equal(state.step, 'gather', 'Expected the three-screen lobby protocol')
  if (baseline) assert.ok(await page.locator('#party-name').count(), 'Use a baseline with the same lobby protocol')
  await page.locator('#party-name').fill('Starling')
  await button('name').click()
  await wait(() => state.name === 'Starling', 'name confirmation')
  marks.joined = now()
  // Allow menu portraits to warm, but catch premature gameplay downloads
  // on either the gathering screen or the mode selection screen.
  await sleep(650)
  await button('lock').click()
  await wait(() => state.step === 'mode', 'locked party')
  marks.mode = now()
  if (firstPerson) {
    await button('settings').click()
    const view = button('perspective')
    if (!/first person/i.test(await view.innerText())) await view.click()
    assert.match(await view.innerText(), /first person/i)
    await button('back').click()
  }
  await sleep(650)
  const hold = progress && !saveData && round === 0
  state.holdArt = hold
  marks.setup = now()
  await button(map === 3 ? 'adventure' : 'survival').click()
  await wait(() => state.step === 'choose', 'wizard selection')
  await button('ready').waitFor()
  const field = map === 3 ? 'chapter' : 'map', choice = map === 3 ? chapter : map
  async function select(value) {
    await button(field + value).click()
    await wait(() => state[field] === value, field + ' choice')
  }
  if (rapid) {
    // Switch inside the chosen mode. Adventure chapters and Endless arenas
    // now live on separate screens and have different sets of gameplay art.
    const choices = map === 3 ? [2, 3, 1, 4] : [2, 1, 0]
    await select(choices.find(i => i !== state[field] && i !== choice))
    await sleep(100)
  }
  if (state[field] !== choice) await select(choice)
  if (hero !== state.hero) {
    await button('pick' + hero).click()
    await wait(() => state.hero === hero, 'wizard choice')
  }
  const settled = state.selections.at(-1).at
  marks.idle = now()
  await sleep(idle)
  let partial
  if (hold) {
    await wait(() => state.releaseArt, 'a cold gameplay image', 125000)
    partial = await checkProgress('loading')
  }
  marks.ready = now()
  await button('ready').click()
  await page.waitForSelector('[data-action=start]:enabled')
  marks.readyAck = now()
  if (progress) {
    if (hold) {
      // Ready replaces the lobby DOM while the same batch is still active.
      assert.ok(await checkProgress('loading') >= partial, 'Ready reset the download bar')
      state.releaseArt()
    }
    await checkProgress(saveData ? 'skipped' : 'complete')
    if (!saveData && !rapid && round === 0) {
      // A different map must not inherit 100% from a completed batch.
      for (const value of [map === 3 ? (chapter === 2 ? 1 : 2) : (map === 2 ? 0 : 2), choice]) {
        await select(value)
        await page.waitForFunction(() => {
          const panel = document.querySelector('#lobby-download')
          return ['waiting', 'loading'].includes(panel?.dataset.state) && panel.querySelector('progress')?.position < 1
        })
        await checkProgress('complete')
      }
      // Changing destinations clears the roster's Ready flags.
      await button('ready').click()
      await page.waitForSelector('[data-action=start]:enabled')
      await checkProgress('complete')
    }
  }
  await sleep(ready)
  marks.start = now()
  await button('start').click()
  await wait(() => marks.tick, 'first game tick', 125000)
  await page.waitForFunction(() => document.querySelector('#loading').hidden &&
    !document.querySelector('#menu').childElementCount)
  await page.keyboard.down('w')
  await sleep(play)
  await page.keyboard.up('w')
  marks.end = now()
  active = null
  assert.deepEqual(errors, [])
  assert.ok(state.ticks > 2, 'No active simulation')

  const groups = [
    ['page', marks.page], ['party', marks.party], ['mode', marks.mode],
    ['setup', marks.setup], ['lobbyIdle', marks.idle],
    ['ready', marks.ready], ['loading', marks.start], ['playing', marks.play]
  ]
  const split = {}
  for (const [stage] of groups) split[stage] = {requests: 0, bytes: 0, revalidated: 0}
  const network = requests.filter(r => r.status && r.at < marks.end)
  const assets = requests.filter(r => /^\/(art|music|models|voices)\//.test(r.path) && r.at >= marks.party)
  // Selection portraits and backdrops are part of the visible setup UI.
  // Count them in total traffic, separately from speculative gameplay art.
  const gameplay = assets.filter(r => !selectionArt.has(assetId(r.path)))
  const speculative = gameplay.filter(r => r.at < marks.start)
  const selections = state.selections
  const intervals = selections.slice(1).map((s, i) => s.at - selections[i].at)
  const files = items => items.map(r => label(r.path))
  assert.deepEqual(files(gameplay.filter(r => r.at < marks.setup)), [], 'Party fetched gameplay assets before choosing a mode')
  const earlyPortraits = files(network.filter(r => r.at < marks.setup && selectionArt.has(assetId(r.path))))
  if (saveData) assert.deepEqual(earlyPortraits, [], 'Unexpected portrait preload with Save-Data')
  else if (!baseline && round === 0 && mbps >= 5 && rtt <= 250) {
    assert.ok(earlyPortraits.includes('hero0.webp'), 'No portrait preload before choosing a mode')
    assert.ok(earlyPortraits.every(name => /^hero[0-3]\.webp$/.test(name)), 'Unexpected pair or level preload')
  }
  if (!baseline && !saveData && idle >= 1500 && mbps >= 5)
    assert.ok(speculative.length, 'Stable selection did not warm any gameplay assets')
  if (saveData) assert.deepEqual(files(speculative), [], 'Unexpected downloads with Save-Data')
  if (rapid) {
    assert.ok(intervals.length >= 2 && intervals.every(n => n < 450),
      'Map changes failed to occur within 450ms: ' + intervals.join(', '))
    assert.deepEqual(files(speculative.filter(r => r.at < settled + 450)), [],
      'Unexpected requests before final selection settled')
    const abandoned = map === 3
      ? (chapter === 2 ? ['meadow-flora.png', 'meadow-sign.jpg'] : ['dragon.jpg'])
      : (map === 2 ? ['abbey-horizon.jpg', 'cinder.adpcm'] : ['forest-floor.jpg', 'moonwell.adpcm'])
    assert.deepEqual(files(gameplay).filter(f => abandoned.includes(f)), [], 'Assets fetched for abandoned selection')
  }
  for (const item of network) {
    item.stage = groups.findLast(([, at]) => item.at >= at)?.[0] || 'page'
    const group = split[item.stage]
    group.requests++
    group.bytes += item.bytes
    if (item.status === 304) group.revalidated++
  }
  const details = network.map(r => ({
    file: label(r.path), stage: r.stage, status: r.status, bytes: r.bytes,
    requestMsFromStart: r.at - marks.start, doneMsFromStart: r.end ? r.end - marks.start : null
  }))
  console.log(JSON.stringify({
    run: round ? 'warm-' + round : 'cold',
    ms: {
      pageToMenu: marks.party - marks.page, partyToJoined: marks.joined - marks.party,
      lobbyDwell: marks.ready - marks.idle, readyAck: marks.readyAck - marks.ready,
      readyToStart: marks.start - marks.ready, startToLoading: marks.loading - marks.start,
      loadingToClientLoaded: marks.loaded - marks.loading, clientLoadedToPlay: marks.play - marks.loaded,
      startToPlay: marks.play - marks.start, startToFirstTick: marks.tick - marks.start,
      readyToPlay: marks.play - marks.ready, observedPlay: marks.end - marks.play,
      medianWsPing: stats.sort((a, b) => a - b)[Math.floor(stats.length / 2)] ?? null
    },
    ticks: state.ticks, requestsByStartStage: split,
    menuArtBytes: network.filter(r => selectionArt.has(assetId(r.path))).reduce((n, r) => n + r.bytes, 0),
    gameplayAssetBytes: gameplay.reduce((n, r) => n + (r.bytes || 0), 0),
    switchIntervalsMs: rapid ? intervals : undefined,
    firstLobbyRequestMsAfterSelection: speculative.length ? speculative[0].at - settled : null,
    repeatedNetworkRequests: files(network.filter((r, i) => network.findIndex(other => r.path === other.path) !== i)),
    bodyBytes: network.reduce((n, r) => n + r.bytes, 0),
    completedAfterPlay: details.filter(r => r.doneMsFromStart > marks.play - marks.start),
    unfinishedAtEnd: details.filter(r => r.doneMsFromStart === null),
    largest: details.filter(r => r.bytes && r.stage !== 'page').sort((a,b) => b.bytes - a.bytes).slice(0, 6),
    assets: verbose ? details : undefined
  }, null, 2))
  await page.keyboard.press('Escape')
  await button('end').click()
  await button('survival').waitFor()
  assert.equal(state.step, 'mode')
  assert.equal(state.name, 'Starling')
  await button('leave').click()
  await button('online').waitFor()
}

try {
  browser = await chromium.launchPersistentContext('', {
    channel: 'chrome', headless: true, viewport: {width: 960, height: 600}, deviceScaleFactor: .625,
    args: ['--mute-audio', '--enable-gpu', '--ignore-gpu-blocklist']
  })
  const page = browser.pages()[0] || await browser.newPage()
  const cdp = await browser.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false, latency: rtt, downloadThroughput: mbps * 125000,
    uploadThroughput: Math.max(125000, mbps * 25000), connectionType: 'cellular4g'
  })
  page.setDefaultTimeout(40000)
  page.on('pageerror', e => errors.push(e.message.slice(0, 180)))
  const pending = new Map()
  page.on('request', req => {
    if (!active || req.method() !== 'GET' || !req.url().startsWith(origin + '/')) return
    const path = new URL(req.url()).pathname
    // Playwright reports request and requestfinished over another socket.
    // Either the browser announcement or the server receipt may arrive first.
    const receipt = active.requests.find(r => r.path === path && !r.client)
    const row = receipt || {path}
    row.client = true
    row.at = now()
    if (!receipt) active.requests.push(row)
    pending.set(req, row)
  })
  page.on('requestfinished', req => {
    const row = pending.get(req)
    if (!row) return
    row.end = now()
    pending.delete(req)
  })
  page.on('websocket', ws => {
    const run = active
    ws.on('framesent', ({payload}) => {
      if (typeof payload === 'string' && JSON.parse(payload).t === 'loaded') run.marks.loaded ??= now()
    })
    ws.on('framereceived', ({payload}) => {
      if (typeof payload !== 'string') {
        run.marks.tick ??= now()
        run.ticks++
        return
      }
      const msg = JSON.parse(payload)
      if (Array.isArray(msg)) run.stats.push(msg[0])
      if (msg.t === 'error') errors.push(msg.message)
      if (msg.t !== 'room') return
      if (msg.phase === 'lobby' && msg.step === 'choose' &&
          (run.step !== msg.step || run.map !== msg.map || run.chapter !== msg.chapter || run.hero !== msg.players[0]?.hero))
        run.selections.push({at: now(), map: msg.map, chapter: msg.chapter})
      run.phase = msg.phase
      run.step = msg.step
      run.name = msg.players[0]?.name
      run.hero = msg.players[0]?.hero
      run.map = msg.map
      run.chapter = msg.chapter
      run.reason = msg.reason
      run.marks[msg.phase] ??= now()
    })
  })
  if (illustrated) await page.addInitScript(() => { localStorage.nightwardHandStyleV2 = 'illustrated' })
  // The lobby consults the browser's Network Information API directly.
  if (saveData) await cdp.send('Emulation.setDataSaverOverride', {dataSaverEnabled: true})
  await page.goto(origin)
  await page.fill('#password', password)
  for (let i = 0; i < runs; i++) await measure(page, i)
} finally {
  active?.releaseArt?.()
  await browser?.close()
  server.close()
  proxy.close()
}
