import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {createHash} from 'node:crypto'
import {fixture, chooseGame, origin, password} from './fixture.mjs'

// The fixture accepts a custom first message so these exercise admission on
// real authenticated sockets, including a second tab sharing a login cookie.
const solo = join => join('', {t: 'solo'})
async function denied(client) {
  assert.match((await client.next('error')).message, /Both local games are in use/)
}

test('two local players and four party members can sign in together', {timeout: 10000}, async t => {
  const {login} = await fixture(t)
  const responses = await Promise.all(Array.from({length: 6}, () => login()))
  assert.deepEqual(responses.map(r => r.status), Array(6).fill(303))
  for (const r of responses) assert.ok(r.headers['set-cookie'])
})

test('only a running party with both local slots occupied blocks new page loads', {timeout: 5000}, async t => {
  const build = '0123456789abcdef0123'
  const texture = Buffer.alloc(9000, 55)
  const path = '/art/' + createHash('sha256').update(texture).digest('hex') + '.png'
  const html = `<html><head><meta name="nightward-build" content="${build}"></head>
    <body><script>const texture="data:image/png;base64,${texture.toString('base64')}"</script></body></html>`
  const {join, request, cookie} = await fixture(t, {html})
  const game = await request('/', {cookie})
  const stale = await solo(join)
  assert.match((await stale.next('error')).message, /updated/)
  const player = await join('', {t: 'solo', build})
  await player.next('reserved')
  const other = await join('', {t: 'solo', build})
  await other.next('reserved')
  await denied(await join('', {t: 'solo', build}))
  assert.deepEqual((await request('/', {cookie})).body, game.body)
  const host = await join('Host', {build})
  await chooseGame(host)
  host.send({t: 'start', force: true})
  await host.room(r => r.phase === 'loading')
  for (const url of ['/', '/Play%20Nightward.html','/xbox']) {
    const busy = await request(url, {cookie, 'if-none-match': game.headers.etag})
    assert.equal(busy.status, 200)
    assert.match(busy.headers['cache-control'], /no-store/)
    assert.match(busy.body.toString(), /Both local games and the online party/)
    assert.ok(busy.body.toString().includes('<a href="' + (url === '/xbox' ? url : '/') + '">Try again'))
    assert.doesNotMatch(busy.body.toString(), /<script|nightward-build/)
  }
  assert.deepEqual((await request(path, {cookie})).body, texture)
  assert.match((await request('/')).body.toString(), /Party password/)
  player.send({t: 'leave'})
  await once(player.ws, 'close')
  assert.deepEqual((await request('/', {cookie})).body, game.body)
})

test('two concurrent local games and one four-seat party play independently', {timeout: 7000}, async t => {
  const {join} = await fixture(t)
  const party = []
  for (const name of ['Host', 'Guest', 'Third', 'Fourth']) {
    const client = await join(name)
    await client.next('welcome')
    party.push(client)
  }
  const [host] = party
  await chooseGame(host)
  for (const p of party) p.send({t: 'ready', ready: true})
  await host.room(r => r.players.every(p => p.ready))

  const contenders = await Promise.all([solo(join), solo(join), solo(join)])
  const states = await Promise.all(contenders.map(client => client.next()))
  assert.deepEqual(states.map(m => m.t).sort(), ['error', 'reserved', 'reserved'])
  const locals = contenders.filter((_, i) => states[i].t === 'reserved')
  locals[0].send({t: 'join', name: 'Duplicate'})
  assert.match((await locals[0].next('error')).message, /Leave the local game/)

  host.send({t: 'start'})
  const {run} = await host.room(r => r.phase === 'loading')
  await denied(await solo(join))
  for (const p of party) p.send({t: 'loaded', run})
  const first = await Promise.all(party.map(p => p.frame()))
  assert.equal(first[0].length, 4 + 4 * 10)
  for (const frame of first) assert.deepEqual(frame, first[0])
  assert.match((await (await join('Late')).next('error')).message, /already in progress/)
  await denied(await solo(join))

  // Dropping a local game frees one slot and doesn't reset the party tick.
  const closed = once(locals[0].ws, 'close')
  locals[0].ws.terminate()
  await closed
  await (await solo(join)).next('reserved')
  await denied(await solo(join))
  const next = await Promise.all(party.map(p => p.frame()))
  for (const frame of next) assert.equal(frame.readUInt32LE(0), first[0].readUInt32LE(0) + 1)
  host.send({t: 'finished', run})
  await host.room(r => r.phase === 'lobby')
  await denied(await solo(join))
})

test('only the host can skip Ready and every wizard must still load', {timeout: 5000}, async t => {
  const {join} = await fixture(t)
  const host = await join('Host'), guest = await join('Guest')
  await guest.next('welcome')
  const force = {t: 'start', force: true}
  host.send(force)
  assert.match((await host.next('error')).message, /game mode/)
  await chooseGame(host, 3, 2)
  guest.send({t: 'pick', hero: 3})
  const selected = await host.room(r => r.players[1]?.hero === 3)
  guest.send(force)
  assert.match((await guest.next('error')).message, /Only the host/)
  for (const command of [{t: 'start'}, {t: 'start', force: 'false'}]) {
    host.send(command)
    assert.match((await host.next('error')).message, /Everyone must be ready/)
  }
  host.send(force)
  const loading = await guest.room(r => r.phase === 'loading')
  const {run} = loading
  assert.deepEqual([loading.map, loading.chapter], [3, 2])
  assert.deepEqual(loading.players, selected.players)
  host.send({t: 'loaded', run})
  host.send(force)
  const waiting = await guest.room(r => r.players[0].ready)
  assert.equal(waiting.phase, 'loading')
  assert.equal(waiting.players[1].ready, false)
  guest.send({t: 'loaded', run})
  for (const p of [host, guest]) assert.equal((await p.room(r => r.phase === 'play')).run, run)
})

test('party transitions and reconnect grace leave both local slots available', {timeout: 5000}, async t => {
  const {join, cookie, request} = await fixture(t, {graceMs: 450})
  const host = await join('Host'), guest = await join('Guest')
  const identity = await guest.next('welcome')
  await chooseGame(host, 3)
  for (const player of [host, guest]) player.send({t: 'ready', ready: true})
  await host.room(r => r.players.every(p => p.ready))
  host.send({t: 'start'})
  const {run} = await host.room(r => r.phase === 'loading')
  assert.match((await request('/', {cookie})).body.toString(), /Nightward/)
  await (await solo(join)).next('reserved')
  for (const player of [host, guest]) player.send({t: 'loaded', run})
  const tick = (await host.frame()).readUInt32LE(0)
  host.send({t: 'scene', run, tick, scene: 1})
  await host.room(r => r.loadingScene === 1)
  await (await solo(join)).next('reserved')
  guest.ws.terminate()
  await host.room(r => !r.players[1].online)
  await denied(await solo(join))
  const resumed = await join('Guest', {run, tick, token: identity.token})
  assert.deepEqual(await resumed.next('welcome'), identity)
  await host.room(r => r.loadingScene === 1 && r.players[1].online)
  await denied(await solo(join))
  resumed.ws.terminate()
  await host.room(r => r.phase === 'lobby')
  await denied(await solo(join))
})

test('Xbox graphics uses the same authenticated game and preserves the route through login', async t => {
  const {request, cookie} = await fixture(t)
  assert.match((await request('/xbox')).body.toString(), /action="\/xbox"/)
  const body = new URLSearchParams({password}).toString()
  const headers = {origin, 'content-type': 'application/x-www-form-urlencoded'}
  assert.equal((await request('/xbox', {...headers, origin:'https://example.com'}, body)).status, 403)
  const login = await request('/xbox', headers, body)
  assert.equal(login.status, 303)
  assert.equal(login.headers.location, '/xbox')
  assert.deepEqual((await request('/xbox', {cookie})).body, (await request('/', {cookie})).body)
})
