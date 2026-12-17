import test from 'node:test'
import assert from 'node:assert/strict'
import {Room} from './room.mjs'

const twoHours = 7200000
function setup(t) {
  t.mock.timers.enable({apis: ['Date', 'setTimeout']})
  const room = new Room()
  // Send ticks explicitly so the fake clock can jump two hours in one step.
  room.schedule = () => {}
  const join = (name, options = {}) => {
    const peer = {
      socket: {close(code) { peer.closed = code }},
      send(message) { if (message?.t === 'expired') this.expired = message.message },
      reject(reason) { this.rejected = reason },
      error: assert.fail,
      transport: {cork() {}, uncork() {}}
    }
    room.command(peer, {t: 'join', name, ...options})
    return peer
  }
  const host = join('Orren'), guest = join('Elara')
  function start() {
    room.command(host, {t: 'lock'})
    room.command(host, {t: 'mode', map: 1, chapter: 1})
    room.command(host, {t: 'start', force: true})
    for (const p of [host,guest]) room.command(p, {t: 'loaded', run: room.run})
    assert.equal(room.phase, 'play')
  }
  return {room, host, guest, join, start, advance: ms => t.mock.timers.tick(ms)}
}

test('a lobby action by any member gives the entire party two more hours', t => {
  const {room, host, guest, join, advance} = setup(t)
  const token = guest.player.token
  advance(twoHours - 1)
  room.command(guest, {t: 'name', name: 'Ivara'})
  advance(twoHours - 1)
  assert.equal(room.players.length, 2)
  room.announce()
  advance(1)
  for (const p of [host, guest]) {
    assert.equal(p.closed, 1000)
    assert.match(p.expired, /two hours of inactivity/)
    assert.equal(p.player, null)
  }
  assert.equal(room.players.length, 0)
  assert.equal(room.step, 'gather')
  assert.match(join('Ivara', {token}).rejected, /cannot be resumed/)
  const replacement = join('Elara')
  room.disconnect(guest)
  assert.equal(room.host, replacement.player.id)
})

test('play expires despite ticks, idle repeats, and an automatic resume', t => {
  const {room, host, guest, join, start, advance} = setup(t)
  start()
  const token = host.player.token
  const input = (seq, x, flags) => {
    const b = Buffer.alloc(10)
    b.writeUInt16LE(seq)
    b.writeInt8(x, 2)
    b.writeInt8(-1, 7)
    b.writeUInt16LE(flags, 8)
    room.input(guest, b)
  }
  advance(twoHours - 100)
  input(1, 90, 512)
  input(2, 0, 512)
  advance(twoHours - 1)
  room.broadcast(performance.now())
  input(3, 0, 512)
  input(4, 0, 68) // automatic flight throttle
  room.disconnect(host)
  const resumed = join('Orren', {token, run: room.run, tick: room.tick})
  assert.equal(room.phase, 'play')
  advance(1)
  assert.ok(resumed.expired && guest.expired)
  assert.equal(room.phase, 'lobby')
  assert.equal(room.history.length, 0)
  assert.equal(room.tick, 0)
  assert.equal(room.idleTimer, null)
  assert.ok(join('Sable').player)
})

test('party expiry leaves both local games connected', t => {
  const {room, advance} = setup(t)
  const games = [{send() {}}, {send() {}}]
  for (const game of games) room.command(game, {t: 'solo'})
  advance(twoHours)
  assert.equal(room.players.length, 0)
  assert.ok(room.localFull)
  for (const game of games) room.disconnect(game)
  assert.equal(room.localGames.size, 0)
})
