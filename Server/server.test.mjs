import test from 'node:test'
import {Room} from './room.mjs'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {gunzipSync} from 'node:zlib'
import {createServer} from './server.mjs'
import {createVerifier, passwordCheck} from './password.mjs'
import {fixture, input, chooseGame, host, origin, password, verifier, html} from './fixture.mjs'

test('verifier and public origin fail closed', async () => {
  assert.throws(() => createServer({origin, verifier: password, html}))
  assert.throws(() => createServer({origin: 'http://' + host, verifier, html}))
  assert.throws(() => createServer({verifier, html}))
  assert.doesNotThrow(() => createServer({origin: 'http://localhost:8080', verifier, html}))
  await assert.rejects(createVerifier('short'))
  await assert.rejects(createVerifier('a'.repeat(257)))
  assert.ok(!verifier.includes(password))
  assert.ok(await passwordCheck(verifier + '\n')(password))
})

test('private game, secure login, strict origins, compression, revalidation and rate limit', {timeout: 10000}, async t => {
  const {request, login, cookie, setCookie, connect} = await fixture(t)
  for (const flag of ['__Host-nightward=', 'Secure', 'HttpOnly', 'SameSite=Strict', 'Path=/']) {
    assert.ok(setCookie.includes(flag))
  }
  assert.equal((await request('/healthz')).status, 200)
  assert.equal((await request('/Server/server.mjs', {cookie})).status, 404)
  assert.equal((await request('/', {cookie, host: 'other.example.test'})).status, 403)
  const proxy = {cookie, 'x-forwarded-host': host, 'x-forwarded-proto': 'https'}
  assert.equal((await request('/', proxy)).body.toString(), html)
  assert.equal((await request('/', {...proxy, 'x-forwarded-proto': 'http'})).status, 403)
  assert.equal((await request('/', {...proxy, 'x-forwarded-host': 'other.example.test'})).status, 403)
  assert.equal((await login('incorrect party password')).status, 401)
  assert.equal((await login(password, 'https://other.example.test')).status, 403)
  assert.equal((await login('x'.repeat(1200))).status, 413)
  const game = await request('/', {cookie, 'accept-encoding': 'br, gzip'})
  assert.equal(game.headers['content-encoding'], 'gzip')
  assert.equal(gunzipSync(game.body).toString(), html)
  assert.ok(game.headers['cache-control'].includes('private'))
  const cached = {cookie, 'accept-encoding': 'gzip', 'if-none-match': game.headers.etag}
  assert.equal((await request('/', cached)).status, 304)
  assert.equal((await request('/Play%20Nightward.html', {cookie})).body.toString(), html)
  for (const headers of [{}, {...cached, cookie: 'wrong'}, {cookie, 'sec-fetch-site': 'cross-site'}]) {
    const page = await request('/', headers)
    assert.match(page.body.toString(), /Party password/)
    assert.ok(!page.body.toString().includes(html))
  }
  for (const headers of [{origin: 'https://other.example.test'}, {cookie: ''}, {origin: 'null'}, {'x-forwarded-proto': 'http'}, {host: 'other.example.test', 'x-forwarded-host': host}]) {
    await assert.rejects(once(connect(headers), 'open'), /403/)
  }
  let status
  for (let i = 0; i < 18; i++) status = (await login('bad')).status
  assert.equal(status, 429)
})

test('authenticated owner has priority regardless of seat and retains it across reconnect', () => {
  const room = new Room()
  const connect = (owner, msg) => {
    const peer = {
      owner, transport: {cork() {}, uncork() {}},
      send(data) { if (typeof data === 'string') this.state = JSON.parse(data) },
      reject(reason) { this.rejected = reason },
      error(reason) { this.errorMessage = reason }
    }
    room.command(peer, {t: 'join', ...msg})
    return peer
  }
  const a = connect(false, {name: 'First'})
  const b = connect(false, {name: 'Guest', owner: true})
  assert.equal(room.host, a.player.id)
  room.command(b, {t: 'lock', owner: true})
  assert.match(b.errorMessage, /host/)
  const c = connect(true, {name: 'Owner'})
  const d = connect(true, {name: 'Another'})
  const id = c.player.id, token = c.player.token
  assert.equal(a.state.host, id)
  assert.deepEqual(a.state.players.map(p => p.name), ['First', 'Guest', 'Owner', 'Another'])
  assert.deepEqual(a.state.players.map(p => p.hero), [0, 1, 2, 3])
  assert.ok(a.state.players.every(p => !('owner' in p)))
  room.command(a, {t: 'lock'})
  assert.match(a.errorMessage, /host/)
  room.command(c, {t: 'lock', count: 3})
  assert.match(c.errorMessage, /Party size/)
  assert.equal(room.step, 'gather')
  room.command(c, {t: 'lock', count: 4})
  room.command(c, {t: 'mode', map: 1, chapter: 1})
  for (const client of [a, b, c, d]) room.command(client, {t: 'ready', ready: true})
  room.command(c, {t: 'start'})
  const run = room.run
  for (const client of [a, b, c, d]) room.command(client, {t: 'loaded', run})
  assert.equal(room.phase, 'play')
  room.disconnect(c)
  assert.equal(a.state.host, id)
  const resume = {token, run, tick: 0}
  assert.match(connect(false, {...resume, owner: true}).rejected, /cannot be resumed/)
  const restored = connect(true, resume)
  assert.equal(restored.player.id, id)
  assert.equal(room.host, id)
  room.command(restored, {t: 'finished', run})
  assert.equal(room.step, 'mode')
  assert.equal(room.host, id)
  room.disconnect(restored, true)
  assert.equal(room.host, d.player.id)
  room.disconnect(d, true)
  assert.equal(room.host, a.player.id)
  connect(false, {name: 'Third'})
  const last = connect(true, {name: 'Last'})
  assert.equal(a.state.host, last.player.id)
  assert.equal(a.state.players[3].id, last.player.id)
  assert.equal(a.state.players[0].id, a.player.id)
})

test('invalid and empty names cannot fill a seat', {timeout: 5000}, async t => {
  const {join} = await fixture(t)
  const player = await join()
  for (const name of ['', '  ', '<script>', '---', 'a'.repeat(21), 99]) {
    player.send({t: 'name', name})
    assert.match((await player.next('error')).message, /letter or number/)
  }
  player.send({t: 'lock'})
  assert.match((await player.next('error')).message, /name/)
})

test('only the host can advance a fully named roster and reopen it for more players', {timeout: 6000}, async t => {
  const {join} = await fixture(t)
  const host = await join(), guest = await join()
  const state = await host.room(r => r.players.length === 2)
  assert.equal(state.step, 'gather')
  assert.deepEqual(state.players.map(p => p.name), ['', ''])
  const denied = async (client, msg, pattern) => {
    client.send(msg)
    assert.match((await client.next('error')).message, pattern)
  }
  await denied(guest, {t: 'lock'}, /host/)
  await denied(host, {t: 'mode', map: 1, chapter: 1}, /Lock/)
  await denied(host, {t: 'lock'}, /name/)
  await denied(guest, {t: 'ready', ready: true}, /game mode/)
  host.send({t: 'name', name: '  Zoë   1  '})
  await guest.room(r => r.players[0]?.name === 'Zoë 1')
  await denied(guest, {t: 'name', name: 'ZOE\u0308 1'}, /already in use/)
  guest.send({t: 'name', name: '阿明'})
  await host.room(r => r.players[1]?.name === '阿明')
  host.send({t: 'lock'})
  await guest.room(r => r.step === 'mode')
  const extra = await join('Late')
  assert.match((await extra.next('error')).message, /locked/)
  await denied(guest, {t: 'name', name: 'Rename'}, /locked/)
  await denied(guest, {t: 'back'}, /host/)
  await denied(guest, {t: 'pick', hero: 2}, /game mode/)
  await denied(host, {t: 'start'}, /game mode/)
  host.send({t: 'mode', map: 3, chapter: 4})
  const setup = await guest.room(r => r.step === 'choose')
  assert.deepEqual([setup.map, setup.chapter], [3, 4])
  guest.send({t: 'ready', ready: true})
  await host.room(r => r.players[1]?.ready)
  host.send({t: 'back'})
  const back = await host.room(r => r.step === 'mode')
  assert.ok(back.players.every(p => !p.ready))
  host.send({t: 'back'})
  await host.room(r => r.step === 'gather')
  const late = await join('Late')
  const gathered = await late.room()
  assert.deepEqual(gathered.players.map(p => p.name), ['Zoë 1', '阿明', 'Late'])
  await chooseGame(host)
  host.send({t: 'leave'})
  const reduced = await late.room(r => r.players.length === 2)
  assert.equal(reduced.step, 'gather')
  assert.equal(reduced.host, gathered.players[1].id)
})

test('a natural end returns the entire locked party to mode selection for a rematch', {timeout: 6000}, async t => {
  const {join} = await fixture(t)
  const party = []
  for (const name of ['A', 'B', 'C', 'D']) {
    const p = await join(name)
    await p.next('welcome')
    party.push(p)
  }
  const [a, b] = party
  const initial = await chooseGame(a, 2)
  for (const map of [2, 3]) {
    if (map === 3) {
      a.send({t: 'mode', map, chapter: 2})
      await a.room(r => r.step === 'choose' && r.map === map)
    }
    for (const p of party) p.send({t: 'ready', ready: true})
    await a.room(r => r.players.every(p => p.ready))
    a.send({t: 'start'})
    const {run} = await a.room(r => r.phase === 'loading')
    for (const p of party) p.send({t: 'loaded', run})
    for (const p of party) await p.room(r => r.phase === 'play')
    b.send({t: 'finished', run})
    a.send({t: 'finished', run: run - 1})
    await a.frame()
    a.send({t: 'finished', run})
    for (const p of party) {
      const lobby = await p.room(r => r.phase === 'lobby')
      assert.equal(lobby.step, 'mode')
      assert.equal(lobby.host, initial.host)
      assert.deepEqual(lobby.players, initial.players)
    }
  }
})

test('four seats, host controls, shared frames, input edges, stale packets, replay and exit', {timeout: 12000}, async t => {
  const {join} = await fixture(t)
  const party = []
  for (const name of ['A', 'B', 'C', 'D<script>']) {
    const player = await join(name)
    player.identity = await player.next('welcome')
    party.push(player)
  }
  const [a, b, c, d] = party
  const state = await a.room(r => r.players.length === 4)
  assert.equal(state.host, a.identity.id)
  assert.deepEqual(state.players.map(p => p.hero), [0, 1, 2, 3])
  assert.equal(state.players[3].name, 'Dscript')
  assert.ok(!JSON.stringify(state).includes(a.identity.token))
  const extra = await join('E')
  assert.match((await extra.next('error')).message, /full/)
  await chooseGame(a)
  b.send({t: 'pick', hero: 0})
  const swapped = await b.room(r => r.players[1]?.hero === 0)
  assert.deepEqual(swapped.players.map(p => p.hero), [1, 0, 2, 3])
  b.send({t: 'pick', hero: 1})
  b.send({t: 'ready', ready: true})
  await a.room(r => r.players[1]?.ready)
  a.send({t: 'pick', hero: 1})
  assert.match((await a.next('error')).message, /taken/)
  b.send({t: 'mode', map: 3, chapter: 2})
  assert.match((await b.next('error')).message, /host/)
  a.send({t: 'mode', map: 3, chapter: 2})
  await a.room(r => r.map === 3 && r.chapter === 2)
  a.send({t: 'start'})
  assert.match((await a.next('error')).message, /ready/)
  for (const p of party) p.send({t: 'ready', ready: true})
  await a.room(r => r.players.every(p => p.ready))
  a.send({t: 'start'})
  const {run, seed} = await a.room(r => r.phase === 'loading')
  assert.ok(seed > 0)
  for (const p of [a, b, c]) p.send({t: 'loaded', run})
  await a.room(r => r.phase === 'loading' && r.players.filter(p => p.ready).length === 3)
  d.send({t: 'loaded', run})
  for (const p of party) {
    const room = await p.room(r => r.phase === 'play')
    assert.equal(room.seed, seed)
    assert.equal(room.run, run)
  }
  const first = await a.frame()
  assert.equal(first.length, 44)
  assert.equal(first.readUInt32LE(), 1)
  for (const p of [b, c, d]) assert.deepEqual(await p.frame(), first)
  b.send(input(65535, 8, 1 | 16))
  b.send(input(0, -1, 8 | 512))
  b.send(input(65535, 7, 2))
  const frame = await a.frame(bytes => bytes.readInt8(21) === 8)
  assert.deepEqual(frame.subarray(14, 24), input(0, 8, 1 | 16 | 8 | 512))
  assert.deepEqual((await a.frame()).subarray(14, 24), input(0, -1, 8 | 512))
  await a.frame(bytes => bytes.readInt8(16) === 0 && bytes.readUInt16LE(22) === 0)
  const last = (await d.frame()).readUInt32LE()
  d.ws.terminate()
  await a.room(r => r.players[3]?.online === false)
  const missed = await a.frame()
  const resumed = await join('D', {run, token: d.identity.token, tick: last})
  assert.deepEqual(await resumed.next('welcome'), d.identity)
  await resumed.room(r => r.phase === 'play')
  assert.equal((await resumed.frame()).readUInt32LE(), last + 1)
  assert.deepEqual(await resumed.frame(bytes => bytes.readUInt32LE() === missed.readUInt32LE()), missed)
  const stats = await a.next('stats')
  assert.ok(stats.down > 0 && stats.up > 0 && stats.ping >= 0 && stats.tick > 0)
  resumed.send({t: 'leave'})
  const lobby = await a.room(r => r.phase === 'lobby')
  assert.match(lobby.reason, /left/)
  assert.equal(lobby.step, 'gather')
  assert.equal(lobby.players.length, 3)
  assert.ok(lobby.players.every(p => !p.ready))
})

test('solo start, loading deadline, malformed packet disconnect and grace timeout', {timeout: 6000}, async t => {
  const {join} = await fixture(t, {graceMs: 150, loadMs: 300})
  const a = await join('One')
  await chooseGame(a)
  a.send({t: 'pick', hero: 3})
  await a.room(r => r.players[0].hero === 3)
  a.send({t: 'ready', ready: true})
  a.send({t: 'start'})
  const {run} = await a.room(r => r.phase === 'loading')
  a.send({t: 'loaded', run})
  await a.room(r => r.phase === 'play')
  assert.equal((await a.frame()).length, 14)
  a.send({t: 'end', run})
  assert.equal((await a.room(r => r.phase === 'lobby')).step, 'mode')
  a.send({t: 'mode', map: 0, chapter: 1})
  a.send({t: 'ready', ready: true})
  a.send({t: 'start'})
  await a.room(r => r.phase === 'loading')
  const timeout = await a.room(r => r.phase === 'lobby')
  assert.match(timeout.reason, /timed out/)
  assert.equal(timeout.step, 'mode')
  a.send({t: 'back'})
  await a.room(r => r.step === 'gather')
  const b = await join('Two')
  await b.next('welcome')
  await chooseGame(a)
  for (const p of [a, b]) p.send({t: 'ready', ready: true})
  await a.room(r => r.players.length === 2 && r.players.every(p => p.ready))
  a.send({t: 'start'})
  await a.room(r => r.phase === 'loading')
  b.send(Buffer.alloc(9))
  assert.match((await b.next('error')).message, /Invalid input/)
  const resumed = await a.room(r => r.phase === 'lobby')
  assert.match(resumed.reason, /disconnected/)
  assert.equal(resumed.step, 'gather')
  assert.equal(resumed.players.length, 1)
})

test('a quick release preserves a story command and its cue for exactly one tick', () => {
  const room = new Room()
  const frames = []
  const peer = {send: frame => frames.push(frame)}
  peer.player = {peer, input: input(0)}
  room.players = [peer.player]
  room.phase = 'play'
  let seq = 0
  for (const command of [16 | (2 << 10), 32 | (10 << 10), 32 | (11 << 10)]) {
    room.input(peer, input(++seq, -1, command))
    room.input(peer, input(++seq, -1, 512))
    room.broadcast(performance.now())
    room.broadcast(performance.now())
    assert.equal(frames.shift().readUInt16LE(12), command | 512)
    assert.equal(frames.shift().readUInt16LE(12), 512)
  }
})

test('flight skip cue survives a release but expires with the vote', () => {
  const room = new Room(), frames = []
  const peer = {send: frame => frames.push(frame)}
  peer.player = {peer, input: input(0)}
  room.players = [peer.player]
  room.phase = 'play'
  const skip = input(1, -1, 64 | 16), release = input(2, -1, 64)
  skip[6] = 14
  release[6] = 0
  room.input(peer, skip)
  room.input(peer, release)
  room.broadcast(performance.now())
  room.broadcast(performance.now())
  assert.deepEqual(frames.map(f => [f[10], f.readUInt16LE(12)]), [[14, 80], [0, 64]])
})

test('multiple flight packets saturate tap counters independently and never repeat them', () => {
  const room = new Room()
  const frames = []
  const peer = {send: frame => frames.push(frame)}
  peer.player = {peer, input: input(0)}
  room.players = [peer.player]
  room.phase = 'play'
  const tap = (seq, counts) => {
    const bytes = input(seq, -1, 64 | 512)
    bytes.writeUInt16LE(counts, 4)
    room.input(peer, bytes)
  }
  tap(1, 0xe25)
  tap(2, 0x39c)
  room.broadcast(performance.now())
  room.broadcast(performance.now())
  assert.equal(frames[0].readUInt16LE(8), 0xfbf)
  assert.equal(frames[0].readUInt16LE(12), 64 | 512)
  assert.equal(frames[1].readUInt16LE(8), 0)
  assert.equal(frames[1].readUInt16LE(12), 64 | 512)
})

test('a repeated loading acknowledgement cannot trigger another room broadcast', () => {
  const room = new Room()
  const updates = []
  const peer = {send: data => updates.push(data)}
  peer.player = {peer, ready: false}
  room.players = [peer.player, {ready: false}]
  room.phase = 'loading'
  const loaded = {t: 'loaded', run: room.run}
  room.command(peer, loaded)
  room.command(peer, loaded)
  assert.equal(room.phase, 'loading')
  assert.equal(updates.length, 1)
})

test('a stale open tab cannot enter a room running different simulation code', async t => {
  const build='0123456789abcdef1234'
  const {join}=await fixture(t,{html:'<html><head><meta name="nightward-build" content="'+build+'"></head><script>0</script></html>'})
  for(const stale of [undefined, '0123456789abcdef1235']){
    const p=await join('Stale',{wire:2,build:stale})
    assert.match((await p.next('error')).message,/Reload/)
  }
  const p=await join('Current',{wire:2,build})
  assert.equal((await p.room()).players.length,1)
})

test('mixed compact and legacy seats agree through disconnect and live handoff', {timeout: 10000}, async t => {
  const {join}=await fixture(t)
  const party=[]
  for(const wire of [2,1,0,2]){
    const p=await join('Seat'+party.length,{wire})
    p.identity=await p.next('welcome')
    party.push(p)
  }
  const [host]=party
  await chooseGame(host)
  for(const p of party)p.send({t:'ready',ready:true})
  await host.room(r=>r.players.length===4&&r.players.every(p=>p.ready))
  host.send({t:'start'})
  const {run}=await host.room(r=>r.phase==='loading')
  for (const p of party) p.send({t:'loaded',run})
  await Promise.all(party.map(p=>p.room(r=>r.phase==='play')))
  const tick=async seq=>{
    for (const [i,p] of party.entries()) {
      const raw=input(seq,seq%7===0?2:-1,i%2?512:0)
      raw.writeUInt16LE((65531+seq*(i+1))&65535,4)
      p.send(raw)
    }
    const frames=await Promise.all(party.map(p=>p.frame()))
    const expected=Buffer.from(frames[0])
    assert.equal(expected.readUInt32LE(0),seq)
    for (const frame of frames) for(let i=0;i<4;i++){
      const start=6+10*i
      // Transport sequence numbers only exist on legacy sockets.
      assert.deepEqual(frame.subarray(start,start+8),expected.subarray(start,start+8))
    }
    return expected
  }
  for(let i=1;i<=7;i++)await tick(i)
  const lost=party.pop()
  lost.ws.terminate()
  const history=[]
  for(let i=8;i<=18;i++)history.push(await tick(i))
  const recovered=await join('Seat3',{wire:2,token:lost.identity.token,run,tick:7})
  assert.deepEqual(await recovered.next('welcome'),lost.identity)
  await recovered.room(r=>r.phase==='play')
  for(const f of history)assert.deepEqual(await recovered.frame(),f)
  party.push(recovered)
  for(let i=19;i<=30;i++)await tick(i)
})

test('Adventure waits for a slow scene load across reconnects without losing input baselines', {timeout:8000}, async t => {
  const {join}=await fixture(t)
  const host=await join('H',{wire:2}), guest=await join('G',{wire:2})
  const {token}=await guest.next('welcome')
  await host.room(r=>r.players.length===2)
  await chooseGame(host,3)
  const both=[host,guest]
  for(const p of both)p.send({t:'ready',ready:true})
  await host.room(r=>r.players.every(p=>p.ready))
  host.send({t:'start'})
  const {run}=await host.room(r=>r.phase==='loading')
  for(const p of both)p.send({t:'loaded',run})
  await Promise.all(both.map(p=>p.room(r=>r.phase==='play')))
  const [a,b]=await Promise.all(both.map(p=>p.frame()))
  assert.deepEqual(a,b)
  const marker={t:'scene',run,scene:1,tick:a.readUInt32LE(0)}
  host.send(marker)
  await host.room(r=>r.loadingScene===1)
  host.send({...marker,loaded:true})
  await host.room(r=>r.loadingScene===1&&r.players[0].ready)
  guest.ws.terminate()
  await host.room(r=>!r.players[1].online)
  let extra=0
  const count=(_msg,binary)=>{if(binary)extra++}
  host.ws.on('message',count)
  // These analog updates during the pause must not move an actor, but the
  // transport still needs the delta baseline after the scene resumes.
  host.send(input(1,3,8))
  await new Promise(done=>setTimeout(done,160))
  host.ws.off('message',count)
  assert.equal(extra,0)
  const resumed=await join('G',{wire:2,token,run,tick:1})
  await resumed.room(r=>r.loadingScene===1)
  resumed.send({...marker,loaded:true})
  await host.room(r=>r.scene===1&&!r.loadingScene)
  await resumed.room(r=>r.scene===1&&!r.loadingScene)
  host.send({...marker,loaded:true})
  const f=await host.frame(), g=await resumed.frame()
  assert.deepEqual(f,g)
  assert.equal(f.readInt8(11),-1)
  host.send(input(2,-1,8))
  const next=await host.frame(frame=>frame.readInt8(6)===100)
  assert.equal(next.readInt16LE(8),-6170)
  assert.deepEqual(next,await resumed.frame(frame=>frame.readInt8(6)===100))
})

test('only the faster viewers get bounded cinematic compensation', () => {
  const room=new Room()
  room.phase='play'
  const times=[]
  room.players=[0,40,80,120].map(ping=>({peer:{ping,send:message=>times.push(message.movieDelay)}}))
  room.announce()
  assert.deepEqual(times,[60,40,20,0])
  times.length=0
  room.players[3].peer.ping=4000
  room.announce()
  assert.deepEqual(times,[100,80,60,0])
})

test('state checks are bounded, idempotent and can only trigger one local replay', () => {
  const room=new Room()
  const traffic=[]
  room.phase='play'
  room.tick=750
  room.run=4
  room.players=[0,1,2,3].map(id=>{
    const peer={wire:3,compact:true,lastInput:Buffer.alloc(10,3),send:m=>traffic.push(m)}
    return peer.player={id,peer}
  })
  const report=(id,tick,digest)=>{
    const b=Buffer.alloc(9,0x68)
    b.writeUInt32LE(tick,1)
    b.writeUInt32LE(digest,5)
    const peer=room.players[id].peer
    room.input(peer,b)
    assert.deepEqual(peer.lastInput,Buffer.alloc(10,3))
  }
  for(const tick of [0,300,599,751,900])report(0,tick,5)
  assert.equal(room.checks.size,0)
  for(const p of room.players)report(p.id,600,801)
  report(1,600,950)
  assert.equal(traffic.length,0)
  for(const p of room.players)report(p.id,750,p.id===2?400:0)
  assert.deepEqual(traffic,Array(4).fill({t:'repair',tick:750,run:4}))
  for(const p of room.players){
    report(p.id,750,p.id)
    room.command(p.peer,{t:'repaired',run:3,tick:750,digest:p.id})
    room.command(p.peer,{t:'repaired',run:4,tick:750,digest:0})
  }
  assert.equal(traffic.length,4)
  room.tick=1050
  for(const p of room.players)report(p.id,1050,p.id)
  assert.equal(room.checks.size,2)
  for(let i=0;i<2;i++)for(const p of room.players)
    room.command(p.peer,{t:'repaired',run:4,tick:1050,digest:p.id})
  assert.deepEqual(traffic.slice(8),Array(4).fill({t:'desync',tick:1050,run:4}))
  room.tick=1200
  for(const p of room.players)report(p.id,1200,1234)
  assert.deepEqual(traffic.slice(12),Array(4).fill({t:'synced',tick:1200,run:4}))
  room.lobby()
  assert.equal(room.checks.size,0)
})

test('replay block spans ring wrap and idle runs, rejects missing or misframed ticks',async()=>{
  const {packReplay,splitReplay}=await import('./replay.mjs')
  const {unpackFrame}=await import('./wire.mjs')
  for(const seats of [1,2,3,4]){
    const history=[],size=1200,start=65500
    for(let i=start;i<start+size;i++){
      const bytes=Buffer.alloc(4+10*seats)
      bytes.writeUInt32LE(i)
      for(let j=0;j<seats;j++){
        const p=4+10*j
        bytes[p+7]=255
        if(i>=start+500){
          bytes[p+2]=(i*j)&255
          bytes[p+3]=(i+j)&255
          bytes.writeUInt16LE((i*217)&65535,p+4)
          bytes.writeUInt16LE((i%101===0?1:0)|512,p+8)
        }
      }
      history[i%size]=bytes
    }
    const packed=packReplay(history,size,start,start+size-1)
    const split=splitReplay(packed,start)
    assert.equal(split.length,size)
    let prev
    for(const [i,frame] of split.entries()){
      prev=unpackFrame(frame,prev,start+i,seats,3)
      assert.deepEqual(Buffer.from(prev),history[(start+i)%size])
    }
    assert.throws(()=>splitReplay(packed,start+1))
    assert.throws(()=>splitReplay(packed.subarray(0,-1),start))
    const invalid=packed.slice()
    invalid[7]=255
    assert.throws(()=>splitReplay(invalid,start))
    invalid[7]=42
    assert.throws(()=>splitReplay(invalid,start))
  }
})
