import {randomBytes, scrypt, timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'

const derive = promisify(scrypt)
const params = {N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024}
const valid = password => typeof password === 'string' &&
  [...password].length >= 12 && Buffer.byteLength(password) <= 256 &&
  !/[\x00-\x1f\x7f]/.test(password) && password.trim() !== ''

export async function createVerifier(password) {
  if (!valid(password)) throw Error('Use at least 12 characters and at most 256 UTF-8 bytes.')
  const salt = randomBytes(16)
  const key = await derive(password, salt, 32, params)
  return 'scrypt-v1$' + salt.toString('hex') + '$' + key.toString('hex')
}

export function passwordCheck(verifier) {
  const match = /^scrypt-v1\$([0-9a-f]{32})\$([0-9a-f]{64})\n?$/.exec(verifier)
  if (!match) throw Error('Invalid Nightward password verifier. Use Server/set-password.mjs.')
  const salt = Buffer.from(match[1], 'hex'), key = Buffer.from(match[2], 'hex')
  return async password => valid(password) &&
    timingSafeEqual(key, await derive(password, salt, key.length, params))
}
