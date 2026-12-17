// Ordered WebSockets give each direction its own implicit sequence. Only bytes
// 2..9 of each 10-byte input affect gameplay. Use exactly those bytes, without
// rounding axes, angles or trigger counts. Baselines are per connection and run.
export const WIRE = 3

// v3 separates the three action bytes from motion. This keeps the analog
// delta codes available even on the exact tick of a cast, tap or release.
// 20..3f = action alone, 40..5f = action + motion, 60 = all 8 raw bytes,
// 61..6f = raw action mask (bit 3 indicates motion). 68 is invalid.
// Shortcuts use absolute slot values and XOR flags, so releases are exact.
const flagPairs = [260, 520, 3072]
const tapDeltas = [16, -16, 257, -257, 272, -272]
const directions = [0, 127, 129] // neutral, full positive, full negative

function writeActions(out, at, current, prev, p, changes) {
  const slot = current[p]
  const flags = (current[p+1] ^ prev?.[p+1]) | ((current[p+2] ^ prev?.[p+2]) << 8)
  const move = changes & 31
  let code = -1
  if (!flags && (slot <= 9 || slot === 255)) code = (slot + 1) & 255
  else if (flags === 16384 && (slot === 0 || slot === 255)) code = slot === 0 ? 28 : 27
  else if (!(changes & 32) && flags) {
    if (!(flags & (flags - 1))) code = 11 + 31 - Math.clz32(flags)
    else {
      const pair = flagPairs.indexOf(flags)
      if (pair >= 0) code = 29 + pair
    }
  }
  if (code >= 0) out[at++] = (move ? 0x40 : 0x20) | code
  else {
    out[at++] = 0x60 | (move ? 8 : 0) | (changes >> 5)
    if (changes & 32) out[at++] = slot
    if (changes & 64) out[at++] = current[p+1]
    if (changes & 128) out[at++] = current[p+2]
  }
  return at
}

function readActions(bytes, at, out, p, tag) {
  if (tag >= 0x60) {
    if (!(tag & 7)) throw Error('Invalid action mask')
    if (tag & 1) out[p] = bytes[at++]
    if (tag & 2) out[p+1] = bytes[at++]
    if (tag & 4) out[p+2] = bytes[at++]
    return at
  }
  const code = tag & 31
  if (code <= 10) out[p] = code - 1
  else {
    if (code === 27 || code === 28) out[p] = code - 28
    const flags = code <= 26 ? 1 << (code - 11) : code <= 28 ? 16384 : flagPairs[code - 29]
    out[p+1] ^= flags
    out[p+2] ^= flags >> 8
  }
  return at
}

function writeChanges(out, at, current, prev, offset, version) {
  const start = at, p = offset + 2
  let changes = 0
  for (let i = 0; i < 8; i++) {
    if (current[p+i] !== (prev?.[p+i] ?? 0)) changes |= 1 << i
  }
  if (version === 3 && (changes & 224)) {
    at = writeActions(out, at, current, prev, p + 5, changes)
    changes &= 31
    if (!changes) return at
  }
  const mask = at++
  out[mask] = changes
  for (let bits = changes, i = 0; bits; bits >>= 1, i++) {
    if (bits & 1) out[at++] = current[p+i]
  }
  // Four frequently changing controls can fit in 24 bits as *exact*
  // differences. Reserve a zero mask with a body for this representation.
  // A zero mask alone remains a one-byte held-input refresh.
  // Version 2 reserves rare multi-button masks for shorter analog deltas.
  // Escape the original mask verbatim if it would collide with a tag.
  if (version === 2 && changes >= 0xa0) {
    out.copyWithin(mask + 1, mask, at)
    out[mask] = 0xa0
    return at + 1
  }
  if (prev && changes && changes < 32 && (version >= 2 || at - mask > 4)) {
    const dx = (current[p] - prev[p] + 128 & 255) - 128
    const dz = (current[p+1] - prev[p+1] + 128 & 255) - 128
    const pitch = (current[p+4] - prev[p+4] + 128 & 255) - 128
    const yaw = ((current[p+2] - prev[p+2] + ((current[p+3] - prev[p+3]) << 8)) << 16) >> 16
    if (version >= 2) {
      if (version === 3 && !pitch) {
        // 70..75: flight button counters in the heading word.
        if (!dx && !dz && Math.abs(yaw) >= 16) {
          const tap = tapDeltas.indexOf(yaw)
          if (tap >= 0) {
            out[mask] = 0x70 + tap
            return mask + 1
          }
        }
        // 77..7f: absolute cardinal/diagonal walking and stopping.
        if (!yaw) {
          const x = directions.indexOf(current[p]), z = directions.indexOf(current[p+1])
          if (x >= 0 && z >= 0) {
            out[mask] = 0x77 + 3 * x + z
            return mask + 1
          }
        }
        // 76 and a0: smooth analog movement with little or no turning.
        // 90..9f: light movement while following a faster turn.
        if (dx >= -4 && dx < 4 && dz >= -4 && dz < 4 && yaw >= -2 && yaw < 2 && (dx || dz)) {
          out[mask] = 0x76
          out[mask+1] = (dx & 7) | ((dz & 7) << 3) | (yaw << 6)
          return mask + 2
        }
        if (!yaw && dx >= -8 && dx < 8 && dz >= -8 && dz < 8) {
          out[mask] = 0xa0
          out[mask+1] = (dx & 15) | (dz << 4)
          return mask + 2
        }
        if ((dx || dz) && dx >= -2 && dx < 2 && dz >= -2 && dz < 2 && yaw >= -128 && yaw < 128) {
          out[mask] = 0x90 | (dx & 3) | ((dz & 3) << 2)
          out[mask+1] = yaw
          return mask + 2
        }
      }
      if (!dx && !dz && !pitch && yaw >= -15 && yaw <= 15) {
        out[mask] = 0xb0 + yaw
        return mask + 1
      }
      if (!dx && !dz && pitch >= -4 && pitch < 4 && yaw >= -512 && yaw < 512) {
        out[mask] = 0xc0 | ((pitch & 7) << 2) | (yaw >> 8 & 3)
        out[mask+1] = yaw
        return mask + 2
      }
      if (at - mask > 3 && dx >= -8 && dx < 8 && dz >= -8 && dz < 8 &&
          pitch >= -2 && pitch < 2 && yaw >= -1024 && yaw < 1024) {
        out[mask] = 0xe0 | ((pitch & 3) << 3) | (yaw >> 8 & 7)
        out[mask+1] = yaw
        out[mask+2] = (dx & 15) | (dz << 4)
        return mask + 3
      }
      if (version === 3 && at - mask > 3 && dx >= -8 && dx < 8 && dz >= -8 && dz < 8 &&
          pitch >= -4 && pitch < 4 && yaw >= -512 && yaw < 512) {
        // The v2 code above covers -2..1. Use the remaining pitches
        // -4, -3, 2, 3 in 80..8f, trading one yaw bit for pitch range.
        out[mask] = 0x80 | ((pitch & 3) << 2) | (yaw >> 8 & 3)
        out[mask+1] = yaw
        out[mask+2] = (dx & 15) | (dz << 4)
        return mask + 3
      }
      if (at - mask <= 4) return at
    }
    if (dx >= -8 && dx < 8 && dz >= -8 && dz < 8 &&
        pitch >= -8 && pitch < 8 && yaw >= -2048 && yaw < 2048) {
      out[mask] = 0
      out[mask+1] = (dx & 15) | (dz << 4)
      out[mask+2] = yaw
      out[mask+3] = (yaw >> 8 & 15) | (pitch << 4)
      return mask + 4
    }
  }
  // Even simultaneous arbitrary changes never exceed the v1 worst case.
  if (version === 3 && at - start > 9) {
    out[start] = 0x60
    for (let i = 0; i < 8; i++) out[start + 1 + i] = current[p+i]
    return start + 9
  }
  return at
}

function readChanges(bytes, at, out, offset, version) {
  let mask = bytes[at++]
  if (version === 3) {
    const p = offset + 2
    if (mask === 0x60) {
      for (let i = 0; i < 8; i++) out[p+i] = bytes[at++]
      return at
    }
    if (mask >= 0x20 && mask < 0x70) {
      at = readActions(bytes, at, out, p + 5, mask)
      if (mask < 0x40 || (mask >= 0x60 && mask < 0x68)) return at
      mask = bytes[at++]
      if (mask >= 0x20 && mask < 0x70) throw Error('Expected motion')
    }
    if (mask >= 0x70 && mask <= 0xa0) {
      let yaw = out[p+2] + (out[p+3] << 8)
      if (mask < 0x76) yaw += tapDeltas[mask - 0x70]
      else if (mask === 0x76) {
        const axes = bytes[at++]
        out[p] += axes << 29 >> 29
        out[p+1] += axes << 26 >> 29
        yaw += axes << 24 >> 30
      } else if (mask < 0x80) {
        out[p] = directions[Math.floor((mask - 0x77) / 3)]
        out[p+1] = directions[(mask - 0x77) % 3]
      } else if (mask >= 0x90 && mask < 0xa0) {
        out[p] += mask << 30 >> 30
        out[p+1] += mask << 28 >> 30
        yaw += bytes[at++] << 24 >> 24
      } else {
        if (mask < 0x90) {
          const pitch = (mask >> 2) & 3
          out[p+4] += pitch < 2 ? pitch - 4 : pitch
          yaw += bytes[at++] + (mask << 30 >> 22)
        }
        const axes = bytes[at++]
        out[p] += axes << 28 >> 28
        out[p+1] += axes << 24 >> 28
      }
      out[p+2] = yaw
      out[p+3] = yaw >> 8
      return at
    }
  }
  if (version >= 2 && mask >= 0xa0) {
    if (mask === 0xa0) {
      mask = bytes[at++]
      if (!(mask >= 0xa0)) throw Error('Invalid control escape')
    } else {
      const p = offset + 2
      let yaw = out[p+2] + (out[p+3] << 8)
      if (mask < 0xc0) yaw += mask - 0xb0
      else if (mask < 0xe0) {
        out[p+4] += mask << 27 >> 29
        yaw += bytes[at++] + (mask << 30 >> 22)
      } else {
        out[p+4] += mask << 27 >> 30
        yaw += bytes[at++] + (mask << 29 >> 21)
        const axes = bytes[at++]
        out[p] += axes << 28 >> 28
        out[p+1] += axes << 24 >> 28
      }
      out[p+2] = yaw
      out[p+3] = yaw >> 8
      return at
    }
  }
  if (!mask && bytes.length > 1) {
    const p = offset + 2
    const axes = bytes[at++], low = bytes[at++], high = bytes[at++]
    out[p] += axes << 28 >> 28
    out[p+1] += axes << 24 >> 28
    out[p+4] += high << 24 >> 28
    const yaw = out[p+2] + (out[p+3] << 8) + low + (high << 28 >> 20)
    out[p+2] = yaw
    out[p+3] = yaw >> 8
    return at
  }
  for (let i = 0; i < 8; i++) {
    if (mask & (1 << i)) out[offset + 2 + i] = bytes[at++]
  }
  return at
}

export function packInput(input, prev, version = 1) {
  const out = new Uint8Array(version >= 2 ? 10 : 9)
  const end = writeChanges(out, 0, input, prev, 0, version)
  // An empty binary WebSocket message refreshes the held state. Never emit
  // one on a new connection or run because the receiver has no baseline.
  if (version === 3 && prev) {
    if (end === 1 && !out[0]) return out.subarray(0,0)
    return out.subarray(0, compress(out, end, input, prev, false))
  }
  return out.subarray(0, end)
}

export function unpackInput(bytes, prev, version = 1) {
  const out = new Uint8Array(10)
  if (prev) out.set(prev)
  if (version === 3) {
    if (prev && bytes.length === 0) return out
    if (bytes.length > 9 || (prev && bytes.length === 1 && !bytes[0])) throw Error('Invalid control length')
    const h = bytes[0]
    const lead = h >= 0x20 && h < 0x40 ? h - 0x20 : h === 0x70 ? 32 :
      h > 0xa0 && h < 0xc0 ? h - 0x80 : -1
    if (bytes.length > 1 && lead >= 0) {
      if (!prev || bytes.length > 8) throw Error('Invalid coded input')
      const reader = new RangeReader(bytes, lead)
      decodeControls(reader, out, 0)
      reader.finish()
      return out
    }
  }
  if (readChanges(bytes, 0, out, 0, version) !== bytes.length) throw Error('Invalid control packet')
  return out
}

// High nibble is the low four bits of the tick. Low nibble marks changed
// seats. Even unchanged ticks keep the clock moving with a single byte.
export function packFrame(frame, prev, version = 1) {
  const out = new Uint8Array(version >= 2 ? 41 : 37)
  out[0] = frame[0] << 4
  let at = 1
  for (let offset = 4, bit = 1; offset < frame.length; offset += 10, bit <<= 1) {
    const next = writeChanges(out, at, frame, prev, offset, version)
    if (next > at + 1 || out[at]) {
      out[0] |= bit
      at = next
    }
  }
  if (version === 3 && prev) at = compress(out, at, frame, prev, true)
  return out.subarray(0, at)
}

export function unpackFrame(bytes, prev, tick, count, version = 1) {
  const seats = bytes[0] & 15
  if (!bytes.length || bytes[0] >>> 4 !== (tick & 15) || seats >= 1 << count) throw Error('Unexpected tick')
  const out = new Uint8Array(4 + 10 * count)
  if (prev) out.set(prev)
  new DataView(out.buffer).setUint32(0, tick, true)
  // A nonempty body with no changed-seat bits in the header is a v3
  // entropy block. Its first symbol is the actual changed-seat mask.
  if (version === 3 && !seats && bytes.length > 1) {
    if (prev?.length !== out.length || bytes.length > 9 * count) throw Error('Invalid coded tick')
    const reader = new RangeReader(bytes)
    const mask = reader.get(fields.seats)
    if (!mask || mask >= 1 << count) throw Error('Invalid coded seats')
    for (let i = 0; i < count; i++) {
      if (mask & (1 << i)) decodeControls(reader, out, 4 + 10 * i)
    }
    reader.finish()
    return out
  }
  let at = 1
  for (let i = 0; i < count; i++) {
    if (seats & (1 << i)) at = readChanges(bytes, at, out, 4 + 10 * i, version)
  }
  if (at !== bytes.length) throw Error('Invalid tick length')
  return out
}

// v3 tries one arithmetic-coded block after the ordinary deltas. Each
// message stands alone given the same previous input/frame. No dictionary
// or timing state survives the packet. Use it only if strictly smaller.
//
// The inclusive interval contains 30 bits. With 14-bit frequencies even
// intermediate products fit exactly in JS Number. Emitting the common
// leading bit narrows the interval; a middle-half interval defers its
// ambiguous bit until the next leading bit resolves the carry.
const TOTAL = 1 << 14, QUARTER = 1 << 28, HALF = 2 * QUARTER

class RangeWriter {
  // At most 4 seats x 9 symbols plus a seat mask, at most 14 bits each.
  bytes = new Uint8Array(80)

  reset(header) {
    this.lo = 0
    this.hi = 4 * QUARTER - 1
    this.carry = this.bits = 0
    this.uplink = header === undefined
    this.n = this.uplink ? 2 : 0
    this.at = this.uplink ? 0 : 1
    if (!this.uplink) this.bytes[0] = header & 0xf0
  }

  push(bit) {
    this.bits = this.bits * 2 + bit
    if (++this.n === 8) {
      this.bytes[this.at++] = this.bits
      this.bits = this.n = 0
    }
  }

  emit(bit) {
    this.push(bit)
    while (this.carry) {
      this.push(1 - bit)
      this.carry--
    }
  }

  put(field, symbol) {
    const cdf = field.cdf
    let lo = this.lo, hi = this.hi
    const range = hi - lo + 1
    hi = lo + Math.floor(range * cdf[symbol+1] / TOTAL) - 1
    lo += Math.floor(range * cdf[symbol] / TOTAL)
    while (true) {
      if (hi < HALF) this.emit(0)
      else if (lo >= HALF) {
        this.emit(1)
        lo -= HALF
        hi -= HALF
      } else if (lo >= QUARTER && hi < 3 * QUARTER) {
        this.carry++
        lo -= QUARTER
        hi -= QUARTER
      } else break
      lo *= 2
      hi = 2 * hi + 1
    }
    this.lo = lo
    this.hi = hi
  }

  finish() {
    this.carry++
    this.emit(this.lo < QUARTER ? 0 : 1)
    if (this.n) this.bytes[this.at++] = this.bits << (8 - this.n)
    if (this.uplink) {
      // These 64 tags can only be standalone single-byte inputs in the
      // ordinary codec. Use their low six bits in a multi-byte message.
      const prefix = this.bytes[0]
      this.bytes[0] = prefix < 32 ? 0x20 + prefix : prefix === 32 ? 0x70 : 0x80 + prefix
    }
    return this.at
  }
}

class RangeReader {
  constructor(bytes, lead) {
    this.lo = 0
    this.hi = 4 * QUARTER - 1
    this.bytes = bytes
    this.lead = lead
    this.bit = lead === undefined ? 8 : 2
    this.value = this.carry = 0
    for (let i = 0; i < 30; i++) this.value = 2 * this.value + this.next()
  }

  next() {
    const k = this.bit++
    // The interval decoder reads ahead with zero extension. finish()
    // verifies the exact number of actual bits and canonical padding.
    return ((k < 8 ? this.lead : this.bytes[k >> 3]) >> (7 - (k & 7))) & 1
  }

  get(field) {
    let lo = this.lo, hi = this.hi, value = this.value
    const range = hi - lo + 1, cdf = field.cdf
    const pos = Math.floor(((value - lo + 1) * TOTAL - 1) / range)
    if (pos < 0 || pos >= TOTAL) throw Error('Invalid symbol position')
    let symbol = field.lookup[pos >> 6]
    while (cdf[symbol+1] <= pos) symbol++
    hi = lo + Math.floor(range * cdf[symbol+1] / TOTAL) - 1
    lo += Math.floor(range * cdf[symbol] / TOTAL)
    while (true) {
      if (hi < HALF) this.carry = 0
      else if (lo >= HALF) {
        this.carry = 0
        value -= HALF
        lo -= HALF
        hi -= HALF
      } else if (lo >= QUARTER && hi < 3 * QUARTER) {
        this.carry++
        value -= QUARTER
        lo -= QUARTER
        hi -= QUARTER
      } else break
      lo *= 2
      hi = 2 * hi + 1
      value = value * 2 + this.next()
    }
    this.lo = lo
    this.hi = hi
    this.value = value
    return symbol
  }

  finish() {
    const used = this.bit - 30 + 2
    if (Math.ceil(used / 8) !== this.bytes.length ||
        this.bytes[this.bytes.length-1] & ((1 << (-used & 7)) - 1)) throw Error('Invalid code length')
    this.bit = used - this.carry - 2
    const bit = this.lo < QUARTER ? 0 : 1
    if (this.next() !== bit) throw Error('Invalid termination')
    while (this.bit < used) if (this.next() === bit) throw Error('Invalid carry')
  }
}

// These fixed weights are part of the v3 wire format. They approximate
// frequencies from simulated keyboard, mouse, trackpad and gamepad controls.
// Every symbol receives at least one unit. A coarse index limits lookup to
// at most 64 entries and keeps all tables together under 10 KiB.
function table(weight, n = 256) {
  const cdf = new Uint16Array(n+1), lookup = new Uint8Array(256)
  let sum = 0, accum = 0, bucket = 0
  for (let i = 0; i < n; i++) sum += weight(i) || 0
  for (let i = 0; i < n; i++) {
    accum += weight(i) || 0
    cdf[i+1] = i + 1 + Math.floor((TOTAL - n) * accum / sum)
    while (bucket * 64 < cdf[i+1]) lookup[bucket++] = i
  }
  return {cdf, lookup}
}

const symmetric = weights => table(i => weights[Math.min(i, 256-i)])
const sparse = weights => table(i => weights[i])
const fields = {
  seats: table(i => [0,412,346,395,376,354,360,915,413,332,361,917,364,958,923,9050][i],16),
  changes: table(i => [14400,390,410,545,300,244,24,37][i],8),
  slot: table(i => i === 255 ? 11200 : i < 10 || i >= 246 ? 242 : 2),
  lo: sparse({1:4140,2:2300,4:1800,8:7300,16:60,32:40,64:80,128:300}),
  hi: sparse({1:700,2:4600,4:400,8:410,12:5460,16:350,20:376,32:300,64:3000}),
  flyTurn: sparse({0:11900,1:2000,16:2190,17:22}),
  flyHigh: sparse({0:13870,1:2258}),
  cue: sparse({0:16000}),
  remainder: table(i => i === 12 ? 4480 : i === 11 || i === 13 ? 1200 :
    i === 0 || i === 24 ? 790 : i === 25 ? 30 : 390, 26),
  quotient: symmetric([2290,466,465,461,415,375,335,312,307,265,224,202,193,190,164,140,131,
    112,106,95,79,71,61,59,53,45,43,41,38,34,31,29,26,24,22,20,18,16,14,12,10,9,8,7,6,5,4,3,2,2,2,1]),
  pitch: symmetric([12100,1700,247,51,9,2,1]),
  literal: table(() => 1),
  movement: symmetric([8400,2400,590,148,89,63,50,38,31,26,22,18,15,14,13,12,11,10,9,8,7,6,5,5,4,4,3,3,2,2,1]),
  standing: table(i => i === 0 ? 15600 : 2)
}

// Approximate the rotation of the previous move by the change in camera
// heading, using 201/2^21 for pi/32768. Send the exact residual either way.
function predictAxis(a, b, turn) {
  return Math.max(-127, Math.min(127, a - Math.round(b * turn * 201 / 2097152)))
}

function encodeControls(w, x, p, i) {
  const slot = x[i+7] ^ p[i+7], lo = x[i+8] ^ p[i+8], hi = x[i+9] ^ p[i+9]
  w.put(fields.changes, (slot ? 4 : 0) | (lo ? 2 : 0) | (hi ? 1 : 0))
  if (slot) w.put(fields.slot, slot)
  if (lo) w.put(fields.lo, lo)
  if (hi) w.put(fields.hi, hi)
  if (x[i+8] & 64) {
    // Flight stores button counts and a cinematic cue instead of aim.
    w.put(fields.flyTurn, x[i+4] ^ p[i+4])
    w.put(fields.flyHigh, x[i+5] ^ p[i+5])
    w.put(fields.movement, (x[i+2] - p[i+2]) & 255)
    w.put(fields.movement, (x[i+3] - p[i+3]) & 255)
    w.put(fields.cue, x[i+6] ^ p[i+6])
    return
  }
  // A typical mouse pixel moves the heading by about 25 units. Separate
  // the quotient from the signed remainder, escaping larger turns.
  const turn = (x[i+4] - p[i+4] + ((x[i+5] - p[i+5]) << 8)) << 16 >> 16
  const q = Math.round(turn / 25)
  if (q >= -128 && q < 128) {
    w.put(fields.remainder, turn - 25 * q + 12)
    w.put(fields.quotient, q & 255)
  } else {
    w.put(fields.remainder, 25)
    w.put(fields.literal, turn & 255)
    w.put(fields.literal, (turn >> 8) & 255)
  }
  const a = p[i+2] << 24 >> 24, b = p[i+3] << 24 >> 24
  const movement = a || b ? fields.movement : fields.standing
  w.put(movement, (x[i+2] - predictAxis(a, b, turn)) & 255)
  w.put(movement, (x[i+3] - predictAxis(b, -a, turn)) & 255)
  w.put(fields.pitch, (x[i+6] - p[i+6]) & 255)
}

function decodeControls(r, x, i) {
  const bits = r.get(fields.changes)
  if (bits & 4) x[i+7] ^= r.get(fields.slot)
  if (bits & 2) x[i+8] ^= r.get(fields.lo)
  if (bits & 1) x[i+9] ^= r.get(fields.hi)
  if (x[i+8] & 64) {
    x[i+4] ^= r.get(fields.flyTurn)
    x[i+5] ^= r.get(fields.flyHigh)
    x[i+2] += r.get(fields.movement)
    x[i+3] += r.get(fields.movement)
    x[i+6] ^= r.get(fields.cue)
    return
  }
  const rem = r.get(fields.remainder)
  const turn = rem === 25 ? (r.get(fields.literal) + (r.get(fields.literal) << 8)) << 16 >> 16 :
    (r.get(fields.quotient) << 24 >> 24) * 25 + rem - 12
  const yaw = x[i+4] + (x[i+5] << 8) + turn
  x[i+4] = yaw
  x[i+5] = yaw >> 8
  const a = x[i+2] << 24 >> 24, b = x[i+3] << 24 >> 24
  const movement = a || b ? fields.movement : fields.standing
  x[i+2] = predictAxis(a, b, turn) + r.get(movement)
  x[i+3] = predictAxis(b, -a, turn) + r.get(movement)
  x[i+6] += r.get(fields.pitch)
}

// One synchronous scratch writer. Returned packets always own their bytes.
const writer = new RangeWriter()
function compress(out, end, current, prev, frame) {
  if (end <= 2) return end
  writer.reset(frame ? out[0] : undefined)
  if (frame) {
    writer.put(fields.seats, out[0] & 15)
    for (let s = 0; s < 4; s++) {
      if (out[0] & (1 << s)) encodeControls(writer, current, prev, 4 + 10 * s)
    }
  } else encodeControls(writer, current, prev, 0)
  const n = writer.finish()
  if (n < 2 || n >= end) return end
  for (let i = 0; i < n; i++) out[i] = writer.bytes[i]
  return n
}
