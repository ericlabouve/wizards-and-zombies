// Exercise the HTTP boundary with a synthetic standalone bundle in memory.
// These checks never read, rewrite or rebuild the developer's packaged HTML.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import test from 'node:test'
import {gunzipSync,brotliDecompressSync} from 'node:zlib'
import {once} from 'node:events'
import {fixture, origin, password} from './fixture.mjs'

const hash = (body, format = 'hex') => createHash('sha256').update(body).digest(format)
const data = (type, body) => 'data:' + type + ';base64,' + body.toString('base64')
const samples = ['jpeg', 'webp', 'png'].map((format, index) => {
  const bytes = Buffer.alloc(8200 + index, 0x40 + index)
  return {
    bytes,
    path: '/art/' + hash(bytes) + '.' + format,
    type: 'image/' + format,
    url: data('image/' + format, bytes)
  }
})
const [title, banner, texture] = samples
const probe = data('image/webp', Buffer.from('tiny'))
const sound = data('audio/wav', Buffer.alloc(8200, 0x7f))
const binary = Buffer.alloc(8200, 0xfe).toString('base64')
const html = Buffer.from(`<html><head><style>body{background:url(${title.url})}</style></head>
<body><script>const title="Nightward • São", duplicate="${title.url}", texture='${texture.url}',
banner="${banner.url}", probe="${probe}", audio="${sound}", model="${binary}", other="blob:test"
</script></body></html>`)

test('server copy splits large image URLs without altering code, binary data or CSP integrity', async t => {
  const original = Buffer.from(html)
  const {request, cookie} = await fixture(t, {html})
  const game = await request('/', {cookie, 'accept-encoding': 'gzip'})
  assert.equal(game.status, 200)
  assert.deepEqual(original, html)
  const page = gunzipSync(game.body).toString()
  let expected = original.toString().replace('</head>', '<meta name="nightward-server" content="1"></head>')
  for (const {url, path} of samples) expected = expected.replaceAll(url, path)
  assert.equal(page, expected)
  const policy = game.headers['content-security-policy']
  const script = page.slice(page.indexOf('<script>') + 8, page.lastIndexOf('</script>'))
  assert.ok(policy.includes("script-src 'sha256-" + hash(script, 'base64') + "' 'wasm-unsafe-eval'"))
  assert.ok(policy.includes('img-src data: blob: ' + origin + '/art/;'))
  assert.match(policy, /frame-ancestors 'none'/)
  const plain = await request('/Play%20Nightward.html', {cookie, 'if-none-match': game.headers.etag})
  assert.equal(plain.status, 200)
  assert.equal(plain.body.toString(), expected)
  assert.notEqual(plain.headers.etag, game.headers.etag)
  const warm = await request('/', {cookie, 'accept-encoding': 'gzip', 'if-none-match': 'W/' + game.headers.etag})
  assert.equal(warm.status, 304)
  assert.equal(warm.body.length, 0)
  assert.equal(warm.headers['content-type'], game.headers['content-type'])
  assert.equal(warm.headers['content-security-policy'], policy)
})

test('parallel artwork requests are authenticated, byte-exact and privately revalidated', async t => {
  const {request, cookie} = await fixture(t, {html})
  await Promise.all(samples.map(async ({bytes, path, type}) => {
    const headers = {cookie, origin, 'sec-fetch-site': 'same-origin', 'accept-encoding': 'gzip'}
    const fresh = await request(path, headers)
    assert.equal(fresh.status, 200)
    assert.deepEqual(fresh.body, bytes)
    assert.equal(fresh.headers['content-type'], type)
    assert.equal(fresh.headers['content-encoding'], undefined)
    assert.equal(fresh.headers['content-length'], String(bytes.length))
    assert.equal(fresh.headers['cross-origin-resource-policy'], 'same-origin')
    assert.equal(fresh.headers['x-content-type-options'], 'nosniff')
    assert.equal(fresh.headers['cache-control'], 'private, no-cache, must-revalidate')
    assert.equal(fresh.headers.vary, 'Cookie')
    const cached = {...headers, 'if-none-match': '"other", ' + fresh.headers.etag}
    const warm = await request(path, cached)
    assert.equal(warm.status, 304)
    assert.equal(warm.body.length, 0)
    assert.equal(warm.headers['content-type'], type)
    for (const override of [{cookie: ''}, {cookie: 'expired'}, {origin: 'https://elsewhere.example'},
      {'sec-fetch-site': 'cross-site'}, {'sec-fetch-site': 'same-site'}]) {
      const denied = await request(path, {...cached, ...override})
      assert.equal(denied.status, 403)
      assert.equal(denied.headers.etag, undefined)
      assert.equal(denied.body.length, 0)
    }
  }))
  assert.equal((await request('/art/../Server/server.mjs', {cookie})).status, 404)
  assert.equal((await request(title.path + '?extra', {cookie})).status, 404)
})

test('four simultaneous scene loads fit behind a multiplexing reverse proxy', async t => {
  const urls = Array.from({length: 37}, (_, i) => data('image/jpeg', Buffer.alloc(6200, i)))
  const bundle = '<script>const urls=' + JSON.stringify(urls) + '</script>'
  const {request, cookie} = await fixture(t, {html: bundle})
  const page = await request('/', {cookie})
  const images = page.body.toString().match(/\/art\/[a-f0-9]{64}\.jpeg/g)
  assert.equal(new Set(images).size, 37)
  await Promise.all(Array.from({length: 4}, () => images).flat().map(async path => {
    const result = await request(path, {cookie})
    assert.equal(result.status, 200)
    assert.equal(result.body.length, 6200)
  }))
})

for (const [type, directory, suffix] of [
  ['audio/x-nightward-score', '/music/', '.adpcm'],
  ['audio/x-nightward-voices', '/voices/', '.adpcm'],
  ['model/gltf-binary', '/models/', '.glb']
]) {
  test(type + ' is privately served and losslessly compressed', async t => {
    const bytes = Buffer.alloc(13000, 0x5b)
    const marker = data(type, bytes)
    const bundle = '<script>const asset="' + marker + '",legacy="' + binary + '"</script>'
    const {request, cookie} = await fixture(t, {html: bundle})
    const path = directory + hash(bytes) + suffix
    const game = await request('/', {cookie})
    assert.equal(game.body.toString(), bundle.replace(marker, path))
    const headers = {cookie, origin, 'accept-encoding': 'gzip'}
    const fresh = await request(path, headers)
    assert.equal(fresh.status, 200)
    assert.equal(fresh.headers['content-type'], type)
    assert.equal(fresh.headers['content-encoding'], 'gzip')
    assert.equal(fresh.headers['cache-control'], 'private, no-cache, must-revalidate')
    assert.equal(fresh.headers.vary, 'Cookie, Accept-Encoding')
    assert.deepEqual(gunzipSync(fresh.body), bytes)
    const cached = {...headers, 'if-none-match': fresh.headers.etag}
    assert.equal((await request(path, cached)).status, 304)
    const raw = await request(path, {...cached, 'accept-encoding': 'identity'})
    assert.equal(raw.status, 200)
    assert.deepEqual(raw.body, bytes)
    assert.notEqual(raw.headers.etag, fresh.headers.etag)
    for (const denied of [{cookie: ''}, {origin: 'https://elsewhere.example'}, {'sec-fetch-site': 'cross-site'}]) {
      assert.equal((await request(path, {...cached, ...denied})).status, 403)
    }
  })
}

test('only verified host sessions take priority, without revealing the login or changing seats', {timeout: 5000}, async t => {
  const login = 'owner@example.test'
  const {request, join, connect} = await fixture(t, {hostLoginHash: hash(login)})
  const identity = {'tailscale-user-login': login}
  for (const headers of [{}, {'tailscale-user-login': 'friend@example.test'}]) {
    assert.doesNotMatch((await request('/', headers)).body.toString(), /Host recognized/)
  }
  assert.match((await request('/', identity)).body.toString(), /Host recognized/)
  const first = await join('Owner', {owner: true})
  const initial = await first.room()
  assert.equal(initial.host, initial.players[0].id)
  const signIn = secret => request('/login',
    {...identity, origin, 'content-type': 'application/x-www-form-urlencoded'},
    new URLSearchParams({password: secret}).toString())
  assert.equal((await signIn('wrong')).status, 401)
  const response = await signIn(password)
  assert.equal(response.status, 303)
  const second = connect({cookie: response.headers['set-cookie'][0].split(';')[0]})
  await once(second, 'open')
  second.send(JSON.stringify({t: 'join', name: 'Second'}))
  const state = await first.room(r => r.players.length === 2)
  assert.deepEqual(state.players.map(p => p.name), ['Owner', 'Second'])
  assert.equal(state.host, state.players[1].id)
  assert.ok(!JSON.stringify(state).includes(login))
  assert.ok(!JSON.stringify(state).includes(hash(login)))
  assert.ok(state.players.every(p => !('owner' in p)))
})

test('large builds negotiate Brotli with private, separate validators and gzip fallback',async t=>{
  const html='<html><head></head><script>'+('window.hello="stars";'.repeat(9000))+'</script></html>'
  const {request,cookie}=await fixture(t,{html})
  const read=(code,etag)=>request('/',{cookie,'accept-encoding':code,...(etag?{'if-none-match':etag}:{})})
  const br=await read('gzip, br')
  assert.equal(br.headers['content-encoding'],'br')
  assert.match(br.headers.vary,/Accept-Encoding/)
  assert.match(br.headers['cache-control'],/private/)
  assert.equal((await read('*;q=0')).status,406)
  assert.equal((await read('gzip;q=0, identity;q=0')).status,406)
  assert.equal((await read('*;q=0, identity')).status,200)
  const raw=await read('gzip;q=0,br;q=0')
  assert.equal(raw.headers['content-encoding'],undefined)
  assert.deepEqual(brotliDecompressSync(br.body),raw.body)
  assert.equal((await read('br',br.headers.etag)).status,304)
  for(const code of ['gzip,br;q=0','br;q=0.25, gzip;q=0.8','gzip, *;q=0']){
    const gzip=await read(code,br.headers.etag)
    assert.equal(gzip.headers['content-encoding'],'gzip')
    assert.deepEqual(gunzipSync(gzip.body),raw.body)
  }
})
