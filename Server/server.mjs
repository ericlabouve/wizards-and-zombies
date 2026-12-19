import {baseModels} from './generationSettings.mjs'
import {pilotApi} from './pilot.mjs'
import http from 'node:http'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {gzipSync, brotliCompressSync, constants as zlib} from 'node:zlib'
import {WebSocketServer} from 'ws'
import {rememberedBrowsers} from './devices.mjs'
import {passwordCheck} from './password.mjs'
import {Peer, Room} from './room.mjs'

const entryPage = content => `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Enter Nightward</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100svh;display:grid;place-items:center;
background:radial-gradient(ellipse at top,#123745,#071521 60%,#040c14);color:#f7edd6;font:17px system-ui}
main{width:min(90vw,25rem);padding:2rem;border:1px solid #dbc08d55;background:#06111dd9}
h1{text-align:center;font:small-caps 2.4rem Georgia;letter-spacing:.05em;margin:0 0 2rem}
label{color:#8fdef5}input[hidden]{display:none}input,button,a{display:block;width:100%;padding:.75em;font:inherit;border:1px solid #dbc08d88}
input{background:#040c14;color:white;margin:.6rem 0 1.5rem}button,a{text-align:center;text-decoration:none;background:#efd19a;color:#040c14;cursor:pointer}
p{color:#ffb296}
</style>
<main><h1>Nightward</h1>${content}</main></html>`

const busyPage = path => entryPage(`<p>Both local games and the online party are in progress. Try again when a game ends.</p>
<a href="${path}">Try again</a>`)

const login = (message, owner, xbox) => entryPage(`<form method="post" action="${xbox ? '/xbox' : '/login'}">
<input type="text" name="username" value="Nightward" autocomplete="username" hidden>
<label for="password">${owner ? 'Party password · Host recognized' : 'Party password'}</label>
<input type="password" name="password" id="password" autocomplete="current-password" autofocus required>
${message ? '<p role="alert">' + message + '</p>' : ''}
<button>Enter Nightward</button></form>`)

// One trusted HTTPS endpoint. Never derive the origin from forwarded headers.
function endpoint(value) {
  const url = new URL(value)
  const local = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if ((url.protocol !== 'https:' && !local) || value !== url.origin) {
    throw Error('Set NIGHTWARD_ORIGIN to the exact public HTTPS origin.')
  }
  return url
}

function quota(capacity) {
  let left = capacity, last = performance.now()
  return () => {
    const now = performance.now()
    left = Math.min(capacity, left + capacity * (now - last) / 60000)
    last = now
    if (left < 1) return false
    left--
    return true
  }
}

function resource(bytes, type, compress) {
  const hash = createHash('sha256').update(bytes).digest('hex')
  const gzip = compress ? gzipSync(bytes, {level: 6}) : null
  // Create useful variants once at startup. No compression on the tick loop
  // or on login pages, and no duplicate copies of already compressed art.
  const br = gzip && bytes.length >= 65536
    ? brotliCompressSync(bytes, {params: {[zlib.BROTLI_PARAM_QUALITY]: 6}}) : null
  return {bytes, type, hash, gzip, br: br && br.length < gzip.length ? br : null}
}

function encodingFor(file, header = '') {
  if (!header) return ''
  const quality = new Map()
  for (const token of header.toLowerCase().split(',')) {
    const [name, param] = token.trim().split(/\s*;\s*/)
    const q = param === undefined ? 1 : /^q=(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(param) ? Number(param.slice(2)) : 0
    quality.set(name, q)
  }
  const wildcard = quality.get('*') ?? 0
  const gzip = file.gzip ? quality.get('gzip') ?? wildcard : 0
  const br = file.br ? quality.get('br') ?? wildcard : 0
  if ((quality.get('identity') ?? 0) > Math.max(br, gzip)) return ''
  if (br && br >= gzip) return 'br'
  if (gzip) return 'gzip'
  return (quality.get('identity') ?? quality.get('*')) === 0 ? null : ''
}

// The original file remains self-contained. Only extract raster URLs and
// explicitly tagged assets. Keep menu music, effects and WASM inline.
function preparePage(html,astra,models,shared) {
  const assets = new Map()
  // Latin-1 here maps each byte to one code unit and back losslessly, including
  // the original UTF-8 bytes covered by the script's CSP hash.
  const source = Buffer.isBuffer(html) ? html : Buffer.from(html)
  const page = source.toString('latin1')
    .replace('</head>', '<meta name="nightward-server" content="1">'+(shared?'<meta name="nightward-library" content="personal">':'')+(astra?'<meta name="nightward-astra" content="'+astra+'"><meta name="nightward-models" content="'+encodeURIComponent(JSON.stringify(models))+'">':'')+'</head>')
    .replace(/(["'(])data:(image\/(?:jpeg|png|webp)|audio\/x-nightward-(?:score|voices)|model\/gltf-binary);base64,([A-Za-z0-9+/]+={0,2})(?=["')])/g,
      (original, prefix, type, encoded) => {
        if (encoded.length < 8192 || encoded.length % 4) return original
        const file = resource(Buffer.from(encoded, 'base64'), type, !type.startsWith('image/'))
        const path = type === 'audio/x-nightward-score' ? '/music/' + file.hash + '.adpcm' :
          type === 'audio/x-nightward-voices' ? '/voices/' + file.hash + '.adpcm' :
          type === 'model/gltf-binary' ? '/models/' + file.hash + '.glb' :
          '/art/' + file.hash + '.' + type.slice(6)
        assets.set(path, file)
        return prefix + path
      })
  return {game: Buffer.from(page, 'latin1'), assets}
}

export function createServer({origin, verifier, html, graceMs, loadMs, hostLoginHash = '', deviceFile, personalPlan, spellLibrary, native, studio, generationModels=baseModels}) {
  const url = endpoint(origin)
  const secure = url.protocol === 'https:'
  const verify = passwordCheck(verifier)
  if (personalPlan !== undefined && typeof personalPlan !== 'function') throw Error('Personal mode requires ChatGPT sign-in.')
  if (personalPlan && url.hostname !== '127.0.0.1') throw Error('Personal mode is local only.')
  if (spellLibrary && !personalPlan) throw Error('Shared spell storage requires the personal launcher.')
  const {game, assets} = preparePage(html,personalPlan?'plan':'',generationModels,!!spellLibrary)
  const pilot = pilotApi(deviceFile,quota,personalPlan,generationModels,studio)
  const document = resource(game, 'text/html; charset=utf-8', true)
  const script = game.indexOf('<script>'), end = game.lastIndexOf('</script>')
  const hash = createHash('sha256').update(game.subarray(script + 8, end)).digest('base64')
  const rules = "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; style-src 'unsafe-inline'"
  const policy = rules + `; script-src 'sha256-${hash}' 'wasm-unsafe-eval'; img-src data: blob: ${origin}/art/; media-src data: blob:; font-src data:; connect-src 'self' ${secure ? 'wss' : 'ws'}://${url.host} data: blob:`
  const {session, remember} = rememberedBrowsers({origin, verifier, file: deviceFile})
  const allowLogin = quota(16), allowSocket = quota(60)
  // Six browsers can arrive together. Keep at most four memory-intensive
  // password checks running and hand freed slots directly to the next waiter.
  const loginQueue = []
  let verifying = 0

  // Opt in only behind the loopback Tailscale proxy. The public Funnel
  // supplies no identity. The display name and join payload confer no role.
  function isOwner(req) {
    const user = req.headers['tailscale-user-login']
    return secure && !!hostLoginHash && !!user &&
      ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) &&
      createHash('sha256').update(user).digest('hex') === hostLoginHash
  }

  function trustedHost(req) {
    const headers = req.headers
    return headers.host === url.host &&
      (!headers['x-forwarded-host'] || headers['x-forwarded-host'] === url.host) &&
      (!headers['x-forwarded-proto'] || headers['x-forwarded-proto'] === url.protocol.slice(0, -1))
  }

  function sameOrigin(req) {
    const site = req.headers['sec-fetch-site']
    return trustedHost(req) && req.headers.origin === origin && (!site || site === 'same-origin')
  }

  async function serve(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Referrer-Policy', 'same-origin')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('Content-Security-Policy', rules)
    res.setHeader('Cache-Control', 'private, no-store')
    if (secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000')
    const reply = (code, body = '', type = 'text/plain') =>
      res.writeHead(code, {'Content-Type': type + '; charset=utf-8'}).end(body)
    const xbox = req.url === '/xbox'
    const home = xbox ? '/xbox' : '/'
    const form = (code, message = '') => reply(code, login(message, isOwner(req), xbox), 'text/html')
    const read = req.method === 'GET' || req.method === 'HEAD'
    if (read && req.url === '/healthz') return reply(200, 'ok\n')
    if (!trustedHost(req)) return reply(403)
    // Commit a page on the game port before loading the protected bundle.
    // A navigation from the temporary OAuth port is only same-site.
    if (personalPlan && read && req.url === '/personal') {
      return reply(200, '<!doctype html><title>Nightward</title><meta http-equiv="refresh" content="0;url=/#god-mode"><a href="/#god-mode">Open God Mode</a>', 'text/html')
    }
    // Personal-only capability. A browser session or a relay client cannot
    // present this per-process secret. Reject cross-site and forwarded traffic.
    if (personalPlan && native && req.method === 'POST' && sameOrigin(req) &&
        req.socket.remoteAddress === '127.0.0.1' && !req.headers['x-forwarded-for'] &&
        req.headers['x-nightward-native'] === native.ticket && native.ticket) {
      if (req.url === '/native/workshop') return native.handle(req, reply)
      if (['/features', '/features/owner', '/features/export','/summon'].includes(req.url)) return pilot(req, reply, true, res)
    }
    if (spellLibrary && req.method === 'POST' && req.url === '/spell-library') {
      if (!sameOrigin(req) || !session(req)) return reply(403)
      return spellLibrary(req, reply)
    }
    if (req.method === 'POST' && ['/features', '/features/owner', '/features/export', '/summon'].includes(req.url)) {
      const entry = session(req)
      if (!sameOrigin(req) || !entry) return reply(403)
      return pilot(req, reply, !!personalPlan || entry.owner || isOwner(req), res)
    }
    if (req.method === 'POST' && (xbox || req.url === '/login')) {
      if (!sameOrigin(req)) return reply(403)
      if (!/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers['content-type'] || '')) return reply(415)
      if (Number(req.headers['content-length']) > 1024) return reply(413)
      const body = []
      let size = 0
      for await (const chunk of req) {
        if ((size += chunk.length) > 1024) return reply(413)
        body.push(chunk)
      }
      const password = new URLSearchParams(Buffer.concat(body).toString()).get('password')
      // Global limits also work when all guests share a reverse proxy address.
      if (loginQueue.length >= 2 || !allowLogin()) {
        res.setHeader('Retry-After', '5')
        return form(429, 'Please wait a few seconds and try again.')
      }
      if (verifying < 4) verifying++
      else await new Promise(resolve => loginQueue.push(resolve))
      try {
        if (res.destroyed) return
        if (!await verify(password)) return form(401, 'Incorrect party password.')
      } finally {
        const next = loginQueue.shift()
        if (next) next()
        else verifying--
      }
      remember(res, isOwner(req))
      res.writeHead(303, {Location: home}).end()
      return
    }
    const asset = assets.get(req.url)
    if (!read || (!asset && !xbox && !['/', '/Play%20Nightward.html'].includes(req.url))) return reply(404)
    if (req.headers.origin && req.headers.origin !== origin) return reply(403)
    const entry = session(req)
    if (!entry || ['cross-site', 'same-site'].includes(req.headers['sec-fetch-site'])) {
      return asset ? reply(403) : form(200)
    }
    if (!asset && req.method === 'GET') remember(res, isOwner(req), entry.value)
    // Check before ETag revalidation. Connected clients can still download
    // new levels and resume a dropped WebSocket without reloading the page.
    if (!asset && room.full) return reply(200, busyPage(home), 'text/html')
    const file = asset || document
    const encoding = encodingFor(file, req.headers['accept-encoding'])
    if (encoding === null) return reply(406)
    const body = encoding ? file[encoding] : file.bytes
    const etag = '"' + file.hash + (encoding ? '-' + encoding : '') + '"'
    res.setHeader('Cache-Control', 'private, no-cache, must-revalidate')
    res.setHeader('Vary', file.gzip ? 'Cookie, Accept-Encoding' : 'Cookie')
    if (!asset) res.setHeader('Content-Security-Policy', policy)
    res.setHeader('Content-Type', file.type)
    res.setHeader('ETag', etag)
    if (encoding) res.setHeader('Content-Encoding', encoding)
    const validator = req.headers['if-none-match']
    if (validator && validator.split(',').some(v => {
      const candidate = v.trim()
      return candidate === '*' || candidate === etag || candidate === 'W/' + etag
    })) return res.writeHead(304).end()
    res.setHeader('Content-Length', body.length)
    res.writeHead(200).end(body)
  }

  const server = http.createServer({headersTimeout: 10000, requestTimeout: 15000}, (req, res) => {
    serve(req, res).catch(() => {
      if (!res.headersSent) res.writeHead(500)
      res.end()
    })
  })
  // The first scene may fetch ~15 MB after Ready. Allow slow connections
  // time to fetch it without changing the disconnect grace or tick rate.
  const build = game.subarray(0, 512).toString().match(/<meta name="nightward-build" content="([0-9a-f]{20})">/)?.[1]
  const room = new Room({build, graceMs, loadMs: loadMs ?? (assets.size ? 120000 : undefined)})
  const sockets = new WebSocketServer({noServer: true, maxPayload: 65536, perMessageDeflate: false})
  // A multiplexing HTTPS proxy can open one backend socket per image.
  // Six clients can request 37+ textures each at the same instant.
  server.maxConnections = assets.size ? 256 : 96
  // Only the in-process personal launcher can complete the verified OAuth
  // browser's sign-in. There is no HTTP endpoint for issuing this cookie.
  if (personalPlan) server.rememberPersonalBrowser = res => remember(res, false)
  server.on('upgrade', (req, socket, head) => {
    const entry = session(req)
    if (req.url !== '/online' || !sameOrigin(req) || !entry ||
        sockets.clients.size >= 12 || !allowSocket()) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
      return
    }
    sockets.handleUpgrade(req, socket, head, ws => new Peer(ws, room, entry.expires, socket, entry.owner || isOwner(req)))
  })
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const origin = process.env.NIGHTWARD_ORIGIN
  endpoint(origin)
  const verifier = readFileSync('/run/secrets/nightward_password', 'utf8')
  const html = readFileSync(new URL('../Play Nightward.html', import.meta.url))
  const hostLoginHash = process.env.NIGHTWARD_HOST_LOGIN_HASH
  if (hostLoginHash && !/^[a-f0-9]{64}$/.test(hostLoginHash)) throw Error('Invalid Nightward host hash')
  const deviceFile = process.env.NIGHTWARD_DEVICE_FILE
  createServer({origin, verifier, html, hostLoginHash, deviceFile}).listen(8080, hostLoginHash ? '127.0.0.1' : '0.0.0.0', () => console.log('Nightward listening on port 8080'))
}
