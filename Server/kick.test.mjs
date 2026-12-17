import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {fixture} from './fixture.mjs'

async function kick(host, target, id) {
  const closed = once(target.ws, 'close')
  host.send({t: 'kick', id})
  assert.match((await target.next('kicked')).message, /host removed you/)
  assert.equal((await closed)[0], 1008)
  return host.room(r => !r.players.some(p => p.id === id) && r.reason?.includes('removed'))
}

test('only the host may remove another lobby member by current ID', {timeout: 5000}, async t => {
  const {join} = await fixture(t)
  const host = await join('Host'), unnamed = await join()
  const {id, token} = await unnamed.next('welcome')
  const room = await host.room(r => r.players.length === 2)
  unnamed.send({t: 'kick', id: room.host, host: true})
  assert.match((await unnamed.next('error')).message, /Only the host/)
  host.send({t: 'kick', id: room.host})
  assert.match((await host.next('error')).message, /yourself/)
  host.send({t: 'kick', id: String(id)})
  assert.match((await host.next('error')).message, /already left/)
  const reduced = await kick(host, unnamed, id)
  assert.equal(reduced.step, 'gather')
  assert.deepEqual(reduced.players, room.players.slice(0, 1))
  const stale = await join('Unwanted', {token})
  assert.match((await stale.next('error')).message, /cannot be resumed/)
  const replacement = await join('New')
  const {id: newId} = await replacement.next('welcome')
  assert.notEqual(newId, id)
  host.send({t: 'kick', id})
  assert.match((await host.next('error')).message, /already left/)
  host.send({t: 'lock', count: 2})
  assert.equal((await replacement.room(r => r.step === 'mode')).players[1].id, newId)
})

test('locked removals preserve setup and cannot change loading or running rosters', {timeout: 5000}, async t => {
  const {join} = await fixture(t)
  const members = []
  for (const name of ['Host', 'Second', 'Third', 'Fourth']) {
    const client = await join(name)
    client.id = (await client.next('welcome')).id
    members.push(client)
  }
  const [host, b, c, d] = members
  host.send({t: 'lock', count: 4})
  await host.room(r => r.step === 'mode')
  assert.equal((await kick(host, b, b.id)).step, 'mode')
  assert.match((await (await join('Late')).next('error')).message, /locked/)
  host.send({t: 'mode', map: 3, chapter: 2})
  await d.room(r => r.step === 'choose')
  d.send({t: 'pick', hero: 1})
  await host.room(r => r.players[2].hero === 1)
  for (const p of [host, d]) p.send({t: 'ready', ready: true})
  const before = await host.room(r => r.players.filter(p => p.ready).length === 2)
  const reduced = await kick(host, c, c.id)
  assert.deepEqual([reduced.step, reduced.map, reduced.chapter], ['choose', 3, 2])
  assert.deepEqual(reduced.players, before.players.filter(p => p.id !== c.id))
  assert.deepEqual(await d.room(r => r.step === 'choose' && r.players.length === 2), reduced)

  host.send({t: 'start'})
  const {run} = await host.room(r => r.phase === 'loading')
  host.send({t: 'kick', id: d.id, run})
  for (const p of [host, d]) p.send({t: 'loaded', run})
  await host.room(r => r.phase === 'play')
  host.send({t: 'kick', id: d.id, run})
  await d.frame()
  host.send({t: 'finished', run})
  const next = await d.room(r => r.phase === 'lobby' && r.run === run)
  assert.equal(next.step, 'mode')
  assert.deepEqual(next.players.map(p => p.id), [host.id, d.id])
})
