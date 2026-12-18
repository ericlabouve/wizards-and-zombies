// npm run build && node Tools/verify-online-web.mjs
// Real packaged page, isolated browser contexts and a disposable loopback room.
// No deployed server, persistent login, player saves or source edits are used.
import {splitReplay} from '../Server/replay.mjs'
import {WIRE,unpackFrame} from '../Server/wire.mjs'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {connect, createServer as reserve} from 'node:net'
import {setTimeout as sleep} from 'node:timers/promises'
import {chromium} from 'playwright'
import {createServer} from '../Server/server.mjs'
import {createVerifier} from '../Server/password.mjs'

// Intercept schoolMagic.add and the end of syncActors in the disposable
// server's copy. Fail loudly if the packager changes these sites. Neither
// the source files nor the packaged page on disk are modified.
function instrument(source) {
  // Basic attacks use a separate beam and impact renderer.
  const primary=source.indexOf('}spellCast(')
  const primaryStart=source.indexOf('{',primary)+1
  assert.ok(primary>0 && primaryStart-primary<100,'Expected primary spell renderer')
  source=Buffer.concat([source.subarray(0,primaryStart),Buffer.from('window.partyProbe.primary(...arguments);'),source.subarray(primaryStart)])
  const marker = 'ending:null,lastDraw:-1}'
  const at = source.indexOf(marker)
  const start = source.lastIndexOf('{root:', at)
  assert.ok(at >= 0 && at === source.lastIndexOf(marker) && start >= 0 && at - start < 180,
    'Expected one schoolMagic cast constructor in the packaged page')
  const end = at + marker.length
  source = Buffer.concat([source.subarray(0, start), Buffer.from('window.partyProbe.track('),
    source.subarray(start, end), Buffer.from(')'), source.subarray(end)])
  // Locate syncActors by its gate update, and capture the actors array name
  // from the renderer loop without depending on minified variable names.
  const gate = source.lastIndexOf('.setGates(')
  const loop = source.lastIndexOf('for(let ', gate)
  assert.ok(loop > 0 && gate - loop < 5000, 'Expected syncActors before setGates')
  const body = source.toString('latin1', loop, gate)
  const actors = body.match(/([\w$]+)\[[\w$]+\]\.root\.visible=!1/)
  assert.ok(actors && body.includes('.breachPose('), 'Expected actor array in syncActors')
  const pos = loop + body.lastIndexOf('}') + 1
  return Buffer.concat([source.subarray(0, pos), Buffer.from('window.partyProbe.scene(' + actors[1] + ');'),
    source.subarray(pos)])
}
const html = instrument(readFileSync(new URL('../Play Nightward.html', import.meta.url)))
const password = randomBytes(24).toString('base64url')
const verifier = await createVerifier(password)
const address = '127.0.0.1'
const temporary = reserve().listen(0, address)
await once(temporary, 'listening')
const {port} = temporary.address()
const origin = 'http://' + address + ':' + port
const server = createServer({origin, verifier, html})
await new Promise(resolve => temporary.close(resolve))
const connections = []
server.on('upgrade', (req, socket) => connections.push(socket))
// Optionally add a fixed round trip to the WS connection only. The browser
// and server still run their real clocks, including readiness and resumption.
const rtt = Number(process.argv.find(a => a.startsWith('--rtt='))?.slice(6) || 0)
assert.ok(Number.isInteger(rtt) && rtt >= 0 && rtt <= 1000)
server.listen(rtt ? 0 : port, address)
await once(server, 'listening')
const silent=process.argv.includes('--silent')
let delay, muteFourth
if (silent && !rtt)throw Error('--silent needs --rtt=... to enable the proxy')
if (rtt) {
  console.log('Added WebSocket round trip (ms)', rtt)
  delay = reserve(client => {
    const backend = connect(server.address().port, address)
    const close = () => { client.destroy(); backend.destroy() }
    for (const s of [client, backend]) {
      s.setNoDelay(true)
      s.on('error', close)
      s.on('close', close)
    }
    client.once('data', request => {
      if (!request.toString('ascii', 0, 12).startsWith('GET /online ')) {
        backend.write(request)
        client.pipe(backend).pipe(client)
        return
      }
      let muted=false
      muteFourth=()=>{muted=true}
      const postpone = dest => data => setTimeout(() => {
        if (!muted && !dest.destroyed) dest.write(data)
      }, rtt/2)
      const up = postpone(backend)
      up(request)
      client.on('data', up)
      backend.on('data', postpone(client))
    })
  }).listen(port, address)
  await once(delay, 'listening')
}

// Read the actual WASM frame after each online step, before drawing or other
// per-client presentation work. Undo the local/first-seat swap in bridge.cpp.
function observe(names) {
  const pad={index:0, mapping:'standard', connected:true, axes:[0,0,0,0],
    buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
  Object.defineProperty(navigator, 'getGamepads', {value:()=>[pad]})
  window.testButton=(i,held)=>{pad.buttons[i]={pressed:held,value:Number(held)}}
  const probe = window.partyProbe = {frames: [], draws: 0}
  const fill = CanvasRenderingContext2D.prototype.fillText
  CanvasRenderingContext2D.prototype.fillText = function(line, ...args) {
    if (this.canvas.id === 'hud' && /^ROUND 1\s+\/\s+3/.test(line)) probe.firstRoundVisible = true
    if (probe.tags && this.canvas.id === 'hud' && this.textAlign === 'center' && this.font.includes('14px Barlow')) {
      const seat = names.indexOf(line)
      if (seat >= 0) probe.tags[seat] = this.fillStyle
    }
    return fill.call(this, line, ...args)
  }
  // A ground cast should go to the socket in its key event even on a
  // display that currently has a long gap between animation frames.
  let awaitingCast = false
  window.addEventListener('keydown',e=>{
    if(probe.measure && e.code==='KeyD'){
      probe.started=performance.now()
      probe.x=probe.frames.at(-1).players[probe.seat][0]
    }
  },true)
  probe.immediate = 0
  window.addEventListener('keydown', e => {awaitingCast = /^Digit[123]$/.test(e.code)}, true)
  const send = WebSocket.prototype.send
  WebSocket.prototype.send = function (bytes) {
    if (awaitingCast && typeof bytes !== 'string') {
      probe.immediate++
      awaitingCast = false
    }
    return send.call(this, bytes)
  }
  const swap = slot => slot === 0 ? probe.seat : slot === probe.seat ? 0 : slot
  probe.scene = actors => {
    const frame = probe.frames.at(-1)
    if (!frame || probe.sceneError) return
    const check = (index, row) => {
      const model = actors[index], root = model?.root
      if (!root?.visible || model.type !== row[6] || root.position.x !== row[0] || root.position.z !== row[1])
        probe.sceneError = 'Wrong rendered actor ' + index + ' on tick ' + (probe.frames.length - 1)
    }
    frame.players.forEach((row, i) => check(swap(i), row))
    for (const enemy of frame.enemies) check(4 + enemy.id, enemy.actor)
    probe.enemyUpdates += frame.enemies.length
  }
  // Log creation, animation and Three.js draw callbacks separately. A remote
  // caster outside this camera's frustum can correctly have no draw callback.
  probe.primary = (kind,hero,origin,end,color,size,hit) => {
    probe.beams.push({tick:probe.frames.length-1, hero, kind, tx:end.x, tz:end.z, hit})
  }
  probe.track = cast => {
    const {root, ctx, who, animate} = cast
    if (!probe.count || ctx.book || ctx.air || !ctx.slot) return cast
    const target = root.localToWorld(ctx.target.clone())
    const fx = {tick: probe.frames.length - 1, seat: swap(who), hero: ctx.hero, slot: ctx.slot,
      first: !!ctx.first, x: root.position.x, z: root.position.z, tx: target.x, tz: target.z,
      meshes: 0, updates: 0, draws: 0}
    probe.effects.push(fx)
    cast.animate = function (...args) {
      const result = animate.apply(this, args)
      fx.updates++
      return result
    }
    root.traverse(node => {
      if (!node.isMesh && !node.isLine && !node.isPoints) return
      fx.meshes++
      const after = node.onAfterRender
      node.onAfterRender = function (...args) {
        const result = after.apply(this, args)
        fx.draws++
        return result
      }
    })
    return cast
  }
  const clear = WebGL2RenderingContext.prototype.clear
  WebGL2RenderingContext.prototype.clear = function (...args) {
    if (this.canvas.id === 'world') probe.draws++
    return clear.apply(this, args)
  }
  WebAssembly.Instance = new Proxy(WebAssembly.Instance, {
    construct(target, args) {
      const instance = Reflect.construct(target, args)
      const api = instance.exports
      if (!api.onlineTick) return instance
      function sample(base) {
        const data = new Float32Array(api.memory.buffer, base, 8192)
        const players = Array.from({length: probe.count}, (_, i) => {
          const slot = swap(i), start = 32 + slot * 16, pose = 2500 + slot * 8
          return [...data.subarray(start, start + 16), ...data.subarray(pose, pose + 8), data[2532 + slot]]
        })
        const enemies = [], spells = []
        for (let id = 0; id < 44; id++) {
          const start = 96 + id * 16, entry = 2200 + id * 4
          if (data[start + 4] > 0) enemies.push({id, actor: Array.from(data.subarray(start, start + 16)),
            entry: Array.from(data.subarray(entry, entry + 4))})
        }
        for (let j = 0; j < data[12]; j++) {
          const p = 800 + j * 8
          const [type, who, x, z, tx, tz, size, slot] = data.subarray(p, p + 8)
          // Only player-owned effects use the renderer's seat order. Fall
          // carries a monster kind in this field, and world events use 0.
          if (![0, 1, 9, 10, 13, 14, 15, 27, 40].includes(type)) continue
          spells.push({type, seat: swap(who), hero: who < 0 ? -1 : data[38 + 16 * who],
            slot, x, z, tx, tz, size, aim: who < 0 ? -1 : data[2532 + who]})
        }
        if(probe.measure && probe.started && !probe.echo && Math.abs(data[32]-probe.x)>.01)probe.echo=performance.now()-probe.started
        probe.view = data[2440]
        probe.frames.push({age: data[10], wave: data[0], kills: data[4], players, enemies, spells})
        return base
      }
      Object.defineProperty(instance, 'exports', {value: {
        ...api,
        canLean(dx,dz){
          const allow=api.canLean(dx,dz)
          if(allow && probe.measure && probe.started){
            probe.offset=Math.max(probe.offset||0,Math.hypot(dx,dz))
            if(dx>.01 && !probe.lean)probe.lean=performance.now()-probe.started
          }
          return allow
        },
        onlineParty(...args) {
          probe.tags = {}
          probe.frames = []
          probe.effects = []
          probe.beams = []
          probe.sceneError = null
          probe.enemyUpdates = 0
          probe.count = args[0]
          probe.seat = args[5]
          return sample(api.onlineParty(...args))
        },
        onlineTick(...args) { return sample(api.onlineTick(...args)) }
      }})
      return instance
    }
  })
}

const players = [], errors = []
const names = ['Nova Vale', 'Rune', 'Mira', 'Vesper.4']
const click = (p, action) => p.page.locator('[data-action="' + action + '"]').click()
const all = fn => Promise.all(players.map(fn))
let browser
async function until(check, label, timeout = 16000) {
  const end = performance.now() + timeout
  while (!check()) {
    if (errors.length) throw Error(errors.join('\n'))
    if (performance.now() > end) throw Error('Timed out waiting for ' + label)
    await sleep(50)
  }
}

// Observe real traffic without changing packet delivery. Ignore credentials.
function receive(p, payload) {
  if (typeof payload === 'string') {
    const msg = JSON.parse(payload)
    if (msg.t === 'welcome') { assert.equal(msg.wire, WIRE); p.prev = null }
    if (msg.t === 'error') errors.push(msg.message)
    if (msg.t !== 'room') return
    if (p.room?.run !== msg.run) {
      p.frames = []; p.prev = null
      p.moved = p.flight = p.skip = p.tapped = 0
    }
    p.room = msg
    return
  }
  if(!p.prev && payload.length > 1 && payload[0] === 0){
    const frames=splitReplay(payload, p.frames.length+1)
    for(const packet of frames)receive(p, packet)
    console.log('Recovered',frames.length,'ticks in',payload.length,'bytes')
    return
  }
  p.prev = unpackFrame(payload, p.prev, p.frames.length + 1, 4, WIRE)
  payload = Buffer.from(p.prev)
  if (payload.length !== 44 || payload.readUInt32LE() !== p.frames.length + 1) {
    errors.push('Unexpected frame size or sequence on client ' + p.seat)
    return
  }
  p.frames.push(payload)
  for (let i = 0; i < 4; i++) {
    const off = 4 + i * 10, flags = payload.readUInt16LE(off + 8)
    if (payload[off + 2] || payload[off + 3]) p.moved |= 1 << i
    if (flags & 64) {
      p.flight |= 1 << i
      if (flags & 16) p.skip |= 1 << i
      if (payload.readUInt16LE(off + 4)) p.tapped |= 1 << i
    }
  }
}

async function join(seat) {
  const context = await browser.newContext({viewport: {width: 960, height: 600}, deviceScaleFactor: .625})
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  const p = {page, seat, frames: []}
  players.push(p)
  page.on('pageerror', e => errors.push('P' + (seat + 1) + ' ' + e.message.slice(0, 300)))
  page.on('console', msg => {
    if (msg.type() === 'error' && !msg.location().url.endsWith('/favicon.ico')) {
      errors.push('P' + (seat + 1) + ' ' + msg.text().slice(0, 300))
    }
  })
  page.on('websocket', ws => ws.on('framereceived', ({payload}) => receive(p, payload)))
  await page.addInitScript(observe, names)
  await page.goto(origin)
  await page.fill('#password', password)
  await page.click('button')
  await click(p, 'online')
  await until(() => players.every(c => c.room?.players.length === seat + 1), 'seat ' + (seat + 1))
  assert.equal(p.room.step, 'gather')
  const field = page.locator('#party-name')
  await field.fill('')
  await field.pressSequentially(names[seat])
  await players[0].page.waitForSelector('[data-action=lock]:disabled')
  if (seat % 2) await field.press('Enter')
  else await click(p, 'name')
  await until(() => players.every(c => c.room.players[seat].name === names[seat]), 'name for seat ' + (seat + 1))
  console.log('Joined player', seat + 1)
}

async function step(expected) {
  await until(() => players.every(p => p.room.phase === 'lobby' && p.room.step === expected), 'step ' + expected)
  const selector = {gather: '#party-name', mode: '[data-action=survival]', choose: '[data-action=ready]'}[expected]
  await all(async p => {
    await p.page.waitForSelector(selector)
    assert.deepEqual(p.room.players.map(s => s.name), names.slice(0, players.length))
    assert.ok(p.room.players.every(s => !s.ready), 'Stale ready state on ' + expected)
    if (expected === 'mode') {
      assert.deepEqual(await p.page.locator('.party-names span').allTextContents(), names.slice(0, players.length))
      for (const action of ['survival', 'adventure']) {
        assert.equal(await p.page.isEnabled('[data-action=' + action + ']'), p === players[0], 'Host-only mode selection')
      }
    }
    if (expected === 'choose') {
      await p.page.waitForSelector('.online-setup [data-action=help] + [data-action=settings]')
      const {map, players: roster} = p.room
      const options = map === 3 ? 'chapter' : 'map'
      const controls = p.page.locator('[data-action^=' + options + ']')
      assert.equal(await controls.count(), 4)
      assert.equal(await controls.first().isEnabled(), p === players[0])
      for (const {hero, name} of roster) {
        const owner = await p.page.locator('[data-action=pick' + hero + '] .wizard-owner').textContent()
        assert.equal(owner, names[p.seat] === name ? 'You' : name)
      }
    }
  })
}

async function pressPad(p, button) {
  await p.page.evaluate(async button=>{
    testButton(button,true)
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    testButton(button,false)
    await new Promise(requestAnimationFrame)
  },button)
}

async function gather() {
  await join(0)
  await join(1)
  const host = players[0]
  await click(host, 'lock')
  await step('mode')
  // Two open slots remain. A fresh, authenticated browser must still be
  // refused until the host explicitly returns to the gathering screen.
  const late = await browser.newContext()
  try {
    const page = await late.newPage()
    await page.goto(origin)
    await page.fill('#password', password)
    await page.click('button')
    const reply = page.waitForEvent('websocket').then(ws => ws.waitForEvent('framereceived'))
    await page.click('[data-action=online]')
    const response = JSON.parse((await reply).payload)
    assert.equal(response.t, 'error', 'A late join bypassed the locked roster')
    assert.match(response.message, /locked|closed|already/i)
  } finally { await late.close() }
  await click(host, 'back')
  await step('gather')
  await join(2)
  await join(3)
  await click(host, 'lock')
  await step('mode')
  await all(async (p, i) => {
    if (i % 2) {
      await click(p, 'settings')
      await click(p, 'perspective')
      if(i===1){
        await click(p, 'motion-preview')
        assert.match(await p.page.locator('[data-action=motion-preview]').textContent(), /On/)
      }
      await click(p, 'back')
    }
  })
  await step('mode')
  // One player may still be in Settings when the host moves the party.
  const guest = players[2]
  await click(guest, 'settings')
  await click(host, 'adventure')
  await until(() => players.every(p => p.room.step === 'choose'), 'mode selection while guest in Settings')
  await guest.page.waitForSelector('[data-action=perspective]')
  await click(guest, 'back')
  await step('choose')
  await all(p => p.page.waitForSelector('[data-action=chapter4]'))
  await click(host, 'back')
  await step('mode')
  // A guest has a different controller layout than the host.
  await click(guest,'settings')
  await click(guest,'help')
  assert.match(await guest.page.locator('#ctl-title').innerText(),/Mira/i)
  await click(guest,'preset-xbox')
  assert.equal(await guest.page.locator('[data-action=control-seat-1]').count(),0)
  await click(guest,'bind-jump')
  await pressPad(guest,1)
  assert.equal(await guest.page.locator('[data-action=bind-jump] kbd').textContent(),'B')
  await click(guest,'bind-primary')
  await pressPad(guest,6)
  await click(guest,'back')
  await click(guest,'back')
  console.log('Named party, locked roster, settings and host navigation passed')
}

async function choose(field, value) {
  await click(players[0], field + value)
  await until(() => players.every(p => p.room[field] === value), field + ' ' + value)
}

async function castVolley(slots) {
  // Number keys go through the UI, the real wire protocol and the 30 Hz
  // simulation. Wait on release events, never on animation or wall time.
  await all(async (p, i) => {
    await p.page.evaluate(() => {
      const before=partyProbe.immediate
      window.addEventListener('keydown', () => {
        if(partyProbe.immediate!==before+1)throw Error('Cast waited for a render frame')
      }, {once:true})
    })
    await p.page.keyboard.press(String(slots[i] + 1))
  })
  await all(p => p.page.waitForFunction(expected => expected.every((slot, seat) =>
    partyProbe.frames.some(f => f.spells.some(e => e.type === 15 && e.seat === seat && e.slot === slot))), slots))
}

function verifyCombat(results, map, volleys) {
  const baseline = results[0].frames
  const releases = []
  let moved = false, damaged = false, peak = 0
  for (const [tick, frame] of baseline.entries()) {
    for (const spell of frame.spells) if (spell.type === 15) releases.push({tick, ...spell})
    peak = Math.max(peak, frame.enemies.length)
    for (const {id, actor} of frame.enemies) {
      const previous = baseline[tick - 1]?.enemies.find(e => e.id === id)?.actor
      if (!previous) continue
      if (actor[0] !== previous[0] || actor[1] !== previous[1]) moved = true
      if (actor[4] < previous[4]) damaged = true
    }
  }
  if (map !== 3) assert.ok(peak > 0 && moved, 'No moving enemy observed')
  if (map === 0) assert.ok(damaged || baseline.at(-1).kills > 0, 'No enemy lost health')
  assert.equal(releases.length, volleys.length * 4)
  const remoteDraws = []
  for (const viewer of results) {
    assert.equal(viewer.sceneError, null)
    if (map !== 3) assert.ok(viewer.enemyUpdates > 0, 'No active enemy model updates in seat ' + viewer.seat)
    const primary = releases.filter(e=>e.slot===0)
    assert.equal(viewer.beams.length, primary.length, 'Missing or duplicate basic attack')
    for(const e of primary){
      const ray=viewer.beams.find(b=>b.hero===e.hero && b.tick===e.tick)
      const beam=baseline[e.tick].spells.find(s=>s.type===0&&s.seat===e.seat)
      assert.ok(ray && beam && ray.tx===beam.tx && ray.tz===beam.tz,'Incorrect basic spell endpoint')
      assert.equal(ray.hit,beam.aim>=0&&beam.size===1,'Impact disagrees with caster aim')
    }
    assert.equal(viewer.effects.length, releases.length-primary.length, 'Missing or duplicate spell effect in seat ' + viewer.seat)
    for (const slots of volleys) for (const [seat, slot] of slots.entries()) {
      const label = 'caster ' + seat + ', slot ' + slot + ', viewer ' + viewer.seat
      const e = releases.find(e => e.seat === seat && e.slot === slot)
      assert.ok(e, 'Missing release for ' + label)
      assert.equal(e.hero, baseline[0].players[seat][6], label)
      if (!slot) continue
      const fx = viewer.effects.find(fx => fx.tick === e.tick && fx.seat === seat && fx.slot === slot)
      assert.ok(fx && fx.meshes > 0 && fx.updates > 0, 'Missing animated spell geometry for ' + label)
      assert.equal(fx.hero, e.hero, label)
      assert.equal(fx.first, viewer.seat === seat && !viewer.view, label)
      assert.equal(fx.x, e.x, label)
      assert.equal(fx.z, e.z, label)
      // Three.js rotates the target into local coordinates and back again.
      assert.ok(Math.hypot(fx.tx - e.tx, fx.tz - e.tz) < 1e-5, 'Wrong effect target for ' + label)
    }
    const drawn = viewer.effects.filter(fx => fx.seat !== viewer.seat && fx.draws > 0)
    // All four actors are clustered in front of the cameras at the first
    // volley. They can be out of each other's view after moving apart.
    assert.deepEqual([...new Set(drawn.map(f => f.seat))].sort(),
      [0, 1, 2, 3].filter(i => i !== viewer.seat), 'Missing remote spell draws for viewer ' + viewer.seat)
    remoteDraws.push(drawn.length)
  }
  console.log({map, peak, damaged, kills: baseline.at(-1).kills, releases: releases.length, remoteDraws})
}

async function exercise(map, chapter = 1) {
  const host = players[0], airborne = map === 3 && chapter > 1
  await click(host, map === 3 ? 'adventure' : 'survival')
  await step('choose')
  if (map === 3) {
    assert.equal(host.room.map, 3)
    if (host.room.chapter !== chapter) await choose('chapter', chapter)
  } else if (host.room.map !== map) await choose('map', map)
  if (players[3].room.players[3].hero !== 0) {
    await click(players[3], 'pick0')
    await until(() => players.every(p => p.room.players[3].hero === 0), 'wizard swap')
  }
  if(map===0){
    for(const p of [host,players[2]]){
      await click(p,'help')
      await click(p,'preset-xbox')
      assert.equal(await p.page.locator('[data-action=bind-jump] kbd').textContent(),p===host?'A':'B')
      await click(p,'back')
    }
  }
  const before = await all(p => p.page.evaluate(() => partyProbe.draws))
  for (const p of players) await click(p, 'ready')
  await until(() => host.room.players.every(s => s.ready), 'ready gate')
  await click(host, 'start')
  await until(() => players.every(p => p.room.phase === 'play'), 'play', 50000)
  await all((p, i) => p.page.waitForFunction(old =>
    partyProbe.draws > old && document.querySelector('#loading').hidden &&
    !document.querySelector('#menu').childElementCount, before[i]))
  if (airborne) {
    await until(() => players.every(p => p.flight === 15), 'flight inputs')
    await players[2].page.keyboard.press('Enter')
    await until(() => players.every(p => p.skip & 4), 'shared skip')
    if (chapter === 3) {
      // Receiving the skip packet can precede presenting it by several frames.
      // A tap during the cutscene is intentionally ignored.
      await players[3].page.waitForFunction(() => partyProbe.firstRoundVisible)
      await players[3].page.keyboard.press('f')
      await until(() => players.every(p => p.tapped & 8), 'fourth-seat tap')
    }
  }
  if(map===0&&process.argv.includes('--motion')){
    const page=players[1].page
    await page.waitForFunction(()=>partyProbe.frames.length>12)
    await page.evaluate(()=>{partyProbe.measure=true})
    await page.keyboard.down('d')
    await page.waitForFunction(()=>partyProbe.echo!=null)
    await page.keyboard.up('d')
    const result=await page.evaluate(()=>{
      const {lean,echo,offset}=partyProbe
      partyProbe.measure=false
      return {lean,echo,offset}
    })
    console.log('Camera response and confirmed movement (ms), peak lead (m)',result)
    assert.ok(result.offset>0&&result.offset<=.180001)
    assert.ok(result.lean<result.echo)
  }
  const volleys = [[2, 2, 1, 1]]
  if (!airborne) await castVolley(volleys[0])
  const keys = ['w', 'd', 's', 'a']
  await all((p, i) => p.page.keyboard.down(keys[i]))
  await until(() => players.every(p => p.moved === 15), 'four independent movement inputs')
  if (map === 0) {
    // Break only the fourth local transport. After reconnect, its ordered
    // frame log and WASM snapshots must still match the uninterrupted peers.
    const count = connections.length
    const start=performance.now()
    if(silent)muteFourth()
    else{
      connections.at(-1).destroy()
      await until(() => host.room.players[3].online === false, 'dropped fourth seat')
    }
    await until(() => host.room.players[3].online && connections.length === count + 1, 'fourth-seat reconnect')
    const elapsed=Math.round(performance.now()-start)
    console.log('Fourth seat reconnect',silent?'silent':'closed',elapsed,'ms')
    if(silent)assert.ok(elapsed<4500,'Half-open socket took too long to recover')
  }
  let target = host.frames.length + 15
  await until(() => players.every(p => p.frames.length >= target), 'movement ticks')
  await all((p, i) => p.page.keyboard.up(keys[i]))
  if (map === 0) {
    // Wait until an enemy is inside Orren's Backdraft radius. The second
    // volley also checks casts from and to the reconnected fourth wizard.
    await host.page.waitForFunction(() => {
      const {enemies, players} = partyProbe.frames.at(-1)
      const [x, z] = players[1]
      return enemies.some(({actor, entry}) => !entry[0] && Math.hypot(actor[0] - x, actor[1] - z) < 4.5)
    })
    volleys.push([1, 1, 2, 2])
    await castVolley(volleys[1])
    target = host.frames.length + 12
    await until(() => players.every(p => p.frames.length >= target), 'post-reconnect casts')
  }
  if(!airborne) {
    // Allow the previous spell's recovery to finish before casting the basics.
    target = host.frames.length + 18
    await until(() => players.every(p => p.frames.length >= target), 'cast recovery')
    volleys.push([0,0,0,0])
    await castVolley(volleys.at(-1))
    target = host.frames.length + 6
    await until(() => players.every(p => p.frames.length >= target), 'primary attacks')
  }
  for (const p of players.slice(1)) {
    assert.ok(Buffer.concat(p.frames.slice(0, target)).equals(Buffer.concat(host.frames.slice(0, target))),
      'Received different inputs in seat ' + p.seat)
  }
  if (!airborne) {
    await all(p => p.page.waitForFunction(tick => partyProbe.frames.length > tick, target))
    const results = await all(p => p.page.evaluate(tick => ({
      seat: partyProbe.seat, view: partyProbe.view, frames: partyProbe.frames.slice(0, tick + 1),
      tags: partyProbe.tags, sceneError: partyProbe.sceneError, enemyUpdates: partyProbe.enemyUpdates,
      beams: partyProbe.beams.filter(effect => effect.tick <= tick),
      effects: partyProbe.effects.filter(effect => effect.tick <= tick)
    }), target))
    assert.deepEqual(results.map(p => p.seat), [0, 1, 2, 3])
    assert.deepEqual(results.map(p => p.view), [1, 0, 1, 0])
    const baseline = results[0].frames
    for (const p of results.slice(1)) for (let i = 0; i <= target; i++) {
      assert.deepEqual(p.frames[i], baseline[i], 'WASM divergence in seat ' + p.seat + ', tick ' + i)
    }
    verifyCombat(results, map, volleys)
    const heroes = JSON.parse(readFileSync(new URL('../Web/magic.json', import.meta.url)))
    const seen = new Set()
    for (const viewer of results) {
      for (const [seat, color] of Object.entries(viewer.tags)) {
        assert.notEqual(+seat, viewer.seat, 'Own label drawn on a teammate')
        assert.equal(color, heroes[host.room.players[seat].hero].color.toLowerCase(), 'Name attached to wrong wizard')
        seen.add(+seat)
      }
    }
    assert.equal(seen.size, names.length, 'Some online nameplates never appeared across the four views')
    assert.deepEqual(baseline[0].players.map(a => a[6]), host.room.players.map(p => p.hero))
    for (const [seat, start] of baseline[0].players.entries()) {
      const end = baseline[target].players[seat]
      assert.ok(Math.hypot(start[0] - end[0], start[1] - end[1]) > .1, 'No movement in seat ' + seat)
    }
  }
  if(map===0){
    const start=host.frames.length
    await Promise.all([pressPad(host,0),pressPad(players[2],1)])
    await until(()=>[0,2].every(i=>host.frames.slice(start).some(f=>f.readUInt16LE(12+10*i)&1)), 'independent Xbox jump mappings')
    await players[2].page.keyboard.press('Escape')
    await click(players[2],'help')
    await click(players[2],'preset-xbox')
    assert.equal(await players[2].page.locator('[data-action=bind-primary] kbd').textContent(),'LT')
    await click(players[2],'back')
    await click(players[2],'resume')
  }
  if(map===4){
    const guest=players[1]
    await guest.page.keyboard.press('Escape')
    const chart=guest.page.locator('.orrery-chart canvas')
    await chart.waitFor()
    assert.match(await chart.getAttribute('aria-label'),/Crown of Noon 75 shards/)
    const before=await chart.evaluate(c=>c.toDataURL())
    // The first seat is still free to move while the second reads the plate.
    await host.page.keyboard.down('s')
    try{
      await guest.page.waitForFunction(image=>document.querySelector('.orrery-chart canvas')?.toDataURL()!==image,before,{polling:180,timeout:4200})
    }finally{await host.page.keyboard.up('s')}
    await guest.page.screenshot({path:'.web-build/orrery-online-chart.jpg',quality:90})
    await click(guest,'resume')
    await chart.waitFor({state:'detached'})
  }
  if(airborne&&chapter===2){
    const start=host.frames.length
    await Promise.all([pressPad(host,7),pressPad(players[2],6)])
    // Both browser frames may fit in a single server tick. The cast slot
    // and press counter survive a quick release, the held flag need not.
    const bothSince=(n,check)=>[0,2].every(i=>host.frames.slice(n).some(f=>check(f,4+10*i)))
    await until(()=>bothSince(start,(f,p)=>f.readInt8(p+7)===0&&(f.readUInt16LE(p+4)&0xf00)===256),
      'independent Xbox taps in flight')
    const hold=host.frames.length
    const triggers=down=>Promise.all([host,players[2]].map((player,index)=>
      player.page.evaluate(([button,value])=>testButton(button,value),[index?6:7,down])))
    try{
      await triggers(true)
      await until(()=>bothSince(hold,(f,p)=>f.readUInt16LE(p+8)&2048),'held Xbox casts in flight')
    }finally{await triggers(false)}
    const release=host.frames.length
    await until(()=>bothSince(release,(f,p)=>(f.readUInt16LE(p+8)&2112)===64),'Xbox trigger release in flight')
  }
  await host.page.keyboard.press('Escape')
  await click(host, 'end')
  await step('mode')
  assert.deepEqual(errors, [])
  console.log({map, chapter, ticks: target, verified: airborne ? 'flight packets and rendering' : 'WASM actor states'})
}

try {
  browser = await chromium.launch({channel: 'chrome', headless: true, args: [
    '--mute-audio', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'
  ]})
  await gather()
  for (const map of [0, 1, 2, 4]) await exercise(map)
  for (const chapter of [1, 2, 3, 4]) await exercise(3, chapter)
} catch (err) {
  console.error(errors, players.map(p => ({
    seat: p.seat, phase: p.room?.phase, tick: p.frames.length,
    moved: p.moved, flight: p.flight, skip: p.skip, tapped: p.tapped
  })))
  throw err
} finally {
  await browser?.close()
  delay?.close()
  server.close()
}
