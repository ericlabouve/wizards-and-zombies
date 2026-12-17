import {createHmac, randomBytes} from 'node:crypto'
import {readFileSync, writeFileSync, renameSync} from 'node:fs'

// Only password-verified or already authenticated browsers can be enrolled.
// An allowlist entry cannot be replayed as a cookie. Replacing the verifier
// invalidates all previous entries, even across image and server restarts.
const maxAge = 400 * 86400
const valid = /^[A-Za-z0-9_-]{43}$/

export function rememberedBrowsers({origin, verifier, file}) {
  const secure = origin.startsWith('https:')
  const name = secure ? '__Host-nightward' : 'nightward-local'
  const digest = value => createHmac('sha256', verifier.trim())
    .update('nightward-browser-v1\0' + origin + '\0' + value).digest('hex')
  const generation = digest('generation')
  let entries = new Map()
  // Host recognition is deliberately short-lived and never saved to disk.
  const hosts = new Map()
  if (file) {
    try {
      const saved = JSON.parse(readFileSync(file, 'utf8'))
      if (saved.generation === generation) {
        for (const [id, until] of saved.devices) {
          if (/^[a-f0-9]{64}$/.test(id) && Number.isSafeInteger(until) && until > Date.now()) entries.set(id, until)
        }
      }
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
  }
  function save(id, expires) {
    const now = Date.now()
    const next = new Map(entries)
    for (const [key, until] of next) if (until <= now) next.delete(key)
    next.set(id, expires)
    if (file) {
      writeFileSync(file + '.tmp', JSON.stringify({generation, devices: [...next]}), {mode: 0o600})
      renameSync(file + '.tmp', file)
    }
    entries = next
    for (const [key, until] of hosts) if (until <= now) hosts.delete(key)
  }
  function token(req) {
    const raw = (req.headers.cookie || '').split(/;\s*/).filter(item => item.startsWith(name + '='))
    const value = raw.length === 1 ? raw[0].slice(name.length + 1) : ''
    return valid.test(value) ? value : null
  }
  function remember(res, owner, value = randomBytes(32).toString('base64url')) {
    if (!valid.test(value)) throw Error('Invalid browser token')
    const id = digest(value)
    const now = Date.now()
    const expires = now + maxAge * 1000
    // Renew at most daily. Never write storage in the multiplayer tick loop.
    if ((entries.get(id) || 0) <= expires - 86400000) save(id, expires)
    if (owner) hosts.set(id, now + 12 * 3600000)
    res.setHeader('Set-Cookie', name + '=' + value + '; Max-Age=' + maxAge +
      '; HttpOnly; SameSite=Strict; Path=/' + (secure ? '; Secure' : ''))
  }
  function session(req) {
    const value = token(req)
    if (!value) return null
    const id = digest(value)
    const expires = entries.get(id)
    if (!expires || expires <= Date.now()) return null
    return {value, expires, owner: hosts.get(id) > Date.now()}
  }
  return {remember, session, token}
}
