// node Server/benchmark.mjs
// Local synthetic clients only. TCP byte counts include WebSocket framing and
// heartbeats, excluding TLS, IP, relay traffic and the initial game download.
import {WIRE} from './wire.mjs'
import assert from 'node:assert/strict'
import {fixture, input, chooseGame} from './fixture.mjs'

const after = []
const deadline = setTimeout(() => { throw Error('Benchmark timed out') }, 25000)
const count = 300
const wire = process.argv.includes('--legacy') ? 0 : process.argv.includes('--v1') ? 1 : process.argv.includes('--v2') ? 2 : WIRE
const busy = process.argv.includes('--combat')
try {
  const {join} = await fixture({after: task => after.push(task)})
  const players = []
  for (let i = 0; i < 4; i++) {
    const p = await join('Bench' + i, {wire})
    p.identity = await p.next('welcome')
    players.push(p)
  }
  const [host] = players
  await chooseGame(host)
  for (const p of players) p.send({t: 'ready', ready: true})
  await host.room(r => r.players.length === 4 && r.players.every(p => p.ready))
  host.send({t: 'start'})
  const {run} = await host.room(r => r.phase === 'loading')
  for (const p of players) p.send({t: 'loaded', run})
  await Promise.all(players.map(p => p.room(r => r.phase === 'play')))

  // Offset clients within the tick to sample different arrival phases.
  const step = 1000 / 30, start = performance.now()
  const bytes = () => players.map(p => [p.transport.bytesWritten, p.transport.bytesRead])
  const initial = bytes()
  players.forEach((p, i) => {
    p.sent = [0]
    p.echo = 0
    const send = () => {
      const seq = p.sent.length
      const packet = input(seq, seq % 20 ? -1 : 3, seq % 8 ? 8 : 9)
      // Use an actual look angle as the latency marker. Transport sequence
      // numbers are deliberately absent from the compact broadcast.
      packet.writeUInt16LE(seq, 4)
      if (busy) {
        const a = seq * .055 + i
        packet.writeInt8(Math.round(115 * Math.sin(a)), 2)
        packet.writeInt8(Math.round(115 * Math.cos(a)), 3)
        packet.writeInt8(Math.round(60 * Math.sin(a * .55)), 6)
        packet.writeUInt16LE(seq * 173 & 65535, 4)
      }
      p.sent.push(performance.now())
      p.send(packet)
      const next = start + (seq + (i + .5) / players.length) * step
      p.timer = setTimeout(send, Math.max(1, Math.ceil(next - performance.now())))
    }
    p.timer = setTimeout(send, (i + .5) / players.length * step)
    after.push(() => clearTimeout(p.timer))
  })
  const intervals = [], latencies = []
  let first, previous
  for (let tick = 1; tick <= count; tick++) {
    const frames = await Promise.all(players.map(p => p.frame()))
    const now = performance.now()
    if (!first) first = now
    if (previous) intervals.push(now - previous)
    previous = now
    assert.equal(frames[0].readUInt32LE(), tick)
    for (const f of frames.slice(1)) assert.deepEqual(f, frames[0])
    players.forEach((p, i) => {
      const angle = frames[0].readUInt16LE(8 + 10 * i)
      const seq = busy ? angle / 173 : angle
      if (seq <= p.echo) return
      p.echo = seq
      latencies.push(now - p.sent[seq])
    })
  }
  const elapsed = (previous - start) / 1000
  const rates = bytes().map((pair, i) => pair.map((n, k) => Math.round((n - initial[i][k]) / elapsed)))
  // Simulate a one-second outage after the steady-state measurements.
  const dropped = players.pop()
  clearTimeout(dropped.timer)
  dropped.ws.terminate()
  const missed = []
  for (let tick = count + 1; tick <= count + 30; tick++) {
    const frames = await Promise.all(players.map(p => p.frame()))
    assert.equal(frames[0].readUInt32LE(), tick)
    for (const f of frames.slice(1)) assert.deepEqual(f, frames[0])
    missed.push(frames[0])
  }
  const sentAt = performance.now()
  const resumed = await join('Bench3', {wire, run, token: dropped.identity.token, tick: count})
  assert.deepEqual(await resumed.next('welcome'), dropped.identity)
  await resumed.room(room => room.phase === 'play')
  for (const frame of missed) assert.deepEqual(await resumed.frame(), frame)
  const replayMs = Number((performance.now() - sentAt).toFixed(2))
  const describe = sample => {
    sample.sort((a, b) => a - b)
    const at = q => Number(sample[Math.ceil(q * sample.length) - 1].toFixed(2))
    return {p50: at(.5), p95: at(.95), p99: at(.99), max: at(1)}
  }
  console.log(JSON.stringify({
    wire, compact: !!wire, busy, identicalTicks: count, players: rates.length, replayTicks: missed.length, reconnectAndReplayMs: replayMs,
    hz: Number(((count - 1) * 1000 / (previous - first)).toFixed(3)),
    intervalMs: describe(intervals), distinctInputSamples: latencies.length,
    inputToAllPlayersMs: describe(latencies), clientBytesPerSecondUpDown: rates
  }, null, 2))
} finally {
  clearTimeout(deadline)
  for (const task of after.reverse()) task()
}
