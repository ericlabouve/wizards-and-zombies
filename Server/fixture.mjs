import {splitReplay} from './replay.mjs'
import {WIRE, packInput, unpackFrame} from './wire.mjs'
import assert from 'node:assert/strict'
import {once, on} from 'node:events'
import http from 'node:http'
import {WebSocket} from 'ws'
import {createServer} from './server.mjs'
import {createVerifier} from './password.mjs'

export const host = 'nightward.example.test'
export const origin = 'https://' + host
export const password = 'test only + % & 🐉'
export const verifier = await createVerifier(password)
export const html = '<html><script>document.title="Nightward"</script></html>'

export async function fixture(t, options = {}, loginPassword = password) {
  const server = createServer({origin, verifier, html, ...options})
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const port = server.address().port
  const clients = []
  t.after(() => {
    for (const socket of clients) socket.terminate()
    server.close()
  })
  function request(path, headers = {}, body) {
    const method = body === undefined ? 'GET' : 'POST'
    return new Promise((resolve, reject) => {
      const req = http.request({host: '127.0.0.1', port, path, method, headers: {host, ...headers}}, res => {
        const chunks = []
        res.on('data', bytes => chunks.push(bytes))
        res.on('end', () => resolve({status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks)}))
      })
      req.on('error', reject)
      req.end(body)
    })
  }
  const login = (secret = password, site = origin) => request('/login',
    {origin: site, 'content-type': 'application/x-www-form-urlencoded'},
    new URLSearchParams({password: secret}).toString())
  const response = await login(loginPassword)
  assert.equal(response.status, 303)
  const setCookie = response.headers['set-cookie'][0]
  const cookie = setCookie.split(';')[0]
  function connect(overrides) {
    const socket = new WebSocket('ws://127.0.0.1:' + port + '/online',
      {headers: {host, origin, cookie, ...overrides}})
    clients.push(socket)
    return socket
  }
  async function join(name, resume) {
    let lastInput, lastFrame, tick = resume?.tick || 0, count
    const wire = resume?.wire, compact = wire >= 1 && wire <= WIRE
    const ws = connect()
    const messages = on(ws, 'message')
    const backlog = []
    const [upgrade] = await once(ws, 'upgrade')
    const send = msg => {
      if (!Buffer.isBuffer(msg)) return ws.send(JSON.stringify(msg))
      ws.send(compact ? packInput(msg, lastInput, wire) : msg)
      lastInput = msg
    }
    async function next(type, matches = () => true) {
      for (;;) {
        let [data, binary] = backlog.length ? [backlog.shift(), true] : (await messages.next()).value
        if (binary && wire === 3 && !lastFrame && data.length > 1 && data[0] === 0) {
          backlog.push(...splitReplay(data, tick + 1))
          data = backlog.shift()
        }
        let obj = binary ? data : JSON.parse(data)
        if (obj.t === 'room') {
          count = obj.players.length
          if (obj.phase === 'lobby') { lastInput = lastFrame = null; tick = 0 }
        }
        if (compact && binary) {
          lastFrame = unpackFrame(data, lastFrame, ++tick, count, wire)
          obj = Buffer.from(lastFrame)
        }
        if ((!type || type === (binary ? 'frame' : obj.t)) && matches(obj)) return obj
      }
    }
    if (ws.readyState !== WebSocket.OPEN) await once(ws, 'open')
    send({t: 'join', name, ...resume})
    return {ws, next, send, transport: upgrade.socket, room: check => next('room', check), frame: check => next('frame', check)}
  }
  return {request, login, cookie, setCookie, connect, join}
}

// All joins must have reached the server before the host locks the roster.
export async function chooseGame(host, map = 0, chapter = 1) {
  host.send({t: 'lock'})
  await host.room(r => r.step === 'mode')
  host.send({t: 'mode', map, chapter})
  return host.room(r => r.step === 'choose')
}

export function input(seq, slot = -1, action = 0) {
  const bytes = Buffer.alloc(10)
  bytes.writeUInt16LE(seq)
  bytes.writeInt8(100, 2)
  bytes.writeInt8(-88, 3)
  bytes.writeInt16LE(-6170, 4)
  bytes.writeInt8(-34, 6)
  bytes.writeInt8(slot, 7)
  bytes.writeUInt16LE(action, 8)
  return bytes
}
