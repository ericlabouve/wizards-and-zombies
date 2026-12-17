import assert from 'node:assert/strict'
import {test} from 'node:test'
import {once} from 'node:events'
import {mkdtempSync, readFileSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fixture, verifier, origin, html} from './fixture.mjs'
import {rememberedBrowsers} from './devices.mjs'
import {createVerifier} from './password.mjs'

function storage(t) {
  const dir = mkdtempSync(join(tmpdir(), 'nightward-test-'))
  t.after(() => rmSync(dir, {recursive: true, force: true}))
  return join(dir, 'devices.json')
}

test('remembered browsers survive restart and refresh only on authenticated page visits', async t => {
  const deviceFile = storage(t)
  const first = await fixture(t, {deviceFile})
  const cookies = [first.cookie]
  for (let i = 0; i < 2; ++i) cookies.push((await first.login()).headers['set-cookie'][0].split(';')[0])
  assert.equal(new Set(cookies).size, 3)
  const file = readFileSync(deviceFile, 'utf8')
  assert.equal(JSON.parse(file).devices.length, 3)
  assert.ok(!file.includes(verifier))
  const next = await fixture(t, {deviceFile})
  for (const cookie of cookies) {
    assert.ok(!file.includes(cookie.split('=')[1]))
    const response = await next.request('/', {cookie})
    assert.equal(response.body.toString(), html)
    assert.match(response.headers['set-cookie'][0], /Max-Age=34560000; HttpOnly; SameSite=Strict; Path=\/; Secure/)
    const ws = next.connect({cookie})
    await once(ws,'open')
    ws.close()
  }
  for (const cookie of [cookies.join('; '), cookies[0]+'x', cookies[0].slice(0,-1)]) {
    const response = await next.request('/', {cookie})
    assert.match(response.body.toString(), /Party password/)
    assert.equal(response.headers['set-cookie'], undefined)
  }
  const renewed = await next.request('/', {cookie:cookies[0], 'if-none-match':'*'})
  assert.equal(renewed.status,304)
  assert.ok(renewed.headers['set-cookie'])
})

test('replacing the password invalidates the allowlist on both HTTP and WebSocket', async t => {
  const deviceFile = storage(t)
  const first = await fixture(t, {deviceFile})
  const newSecret = 'new passphrase just for testing'
  const rotated = await createVerifier(newSecret)
  const request = {headers:{cookie:first.cookie}}
  const opts = {file:deviceFile, origin}
  assert.equal(rememberedBrowsers({...opts,verifier:rotated}).session(request),null)
  assert.equal(rememberedBrowsers({...opts,verifier,origin:'https://elsewhere.test'}).session(request),null)
  const next = await fixture(t, {deviceFile, verifier:rotated}, newSecret)
  assert.equal((await next.login()).status,401)
  assert.equal((await next.request('/', {cookie:next.cookie})).body.toString(),html)
  assert.match((await next.request('/', {cookie:first.cookie})).body.toString(), /Party password/)
  await assert.rejects(once(next.connect({cookie:first.cookie}),'open'), /403/)
  assert.equal(rememberedBrowsers({...opts,verifier}).session(request),null)
})

test('remembering never preserves host priority through restart or expiry', t => {
  const options = {file:storage(t),origin,verifier}
  t.mock.timers.enable({apis:['Date'],now:Date.now()})
  let cookie
  const store = rememberedBrowsers(options)
  store.remember({setHeader(_,s){cookie=s.split(';')[0]}},true)
  const request = {headers:{cookie}}
  assert.ok(store.session(request).owner)
  assert.equal(rememberedBrowsers(options).session(request).owner,false)
  t.mock.timers.tick(86400000)
  assert.equal(store.session(request).owner,false)
  store.remember({setHeader(){}},false,store.token(request))
  t.mock.timers.tick(399*86400000)
  assert.ok(rememberedBrowsers(options).session(request))
  t.mock.timers.tick(86400000)
  assert.equal(store.session(request),null)
})
