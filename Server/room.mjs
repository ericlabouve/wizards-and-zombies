import {castDesign,firstCreation,lastCreation} from './creation.mjs'
import {packReplay} from './replay.mjs'
import {WIRE, packFrame, unpackInput} from './wire.mjs'
import {randomBytes, randomInt} from 'node:crypto'
import {WebSocket} from 'ws'

const STEP = 1000 / 30
const HISTORY = 40 * 30
const PARTY_IDLE_MS = 2 * 60 * 60 * 1000
const INPUT = 10
const FLIGHT = 64
const REPEAT = 16384
const HELD = 396 | 15872 | FLIGHT
const PROMPT = 0x3c00
const nameKey = name => name.normalize('NFKC').toLowerCase()
const cleanName = value => typeof value === 'string'
  ? value.normalize('NFC').trim().replace(/ +/g, ' ') : ''
const validName = name => /^[\p{L}\p{M}\p{N} _.-]{1,20}$/u.test(name) && /[\p{L}\p{N}]/u.test(name)
const idle = () => {
  const bytes = Buffer.alloc(INPUT)
  bytes.writeInt8(-1, 7)
  return bytes
}
const between = (n, min, max) => Number.isInteger(n) && n >= min && n <= max

// The server assigns inputs to ticks. Every client (including the sender)
// consumes the same bytes, in the same fixed seat order, from the same seed.
export class Room {
  // Native parties reserve an extra held control. Browser dialogue
  // continues to use the same bit as a one-shot action.
  heldFlags = HELD
  players = []
  // The one synchronized party and two browser-local games have independent
  // capacity. Local sockets never enter the roster, tick stream or idle timer.
  localGames = new Set()
  get localFull() { return this.localGames.size >= 2 }
  get full() { return this.localFull && this.phase !== 'lobby' }

  phase = 'lobby'
  step = 'gather'
  map = 0
  chapter = 1
  run = 0
  seed = 0
  tick = 0
  nextId = 1
  history = []
  creations = new Map()
  retired = []
  artSerial = 0
  checks = new Map()
  disputed = 0
  scene = 0
  transition = null

  constructor({build, graceMs = 30000, loadMs = 45000} = {}) {
    this.build = build
    this.graceMs = graceMs
    this.loadMs = loadMs
  }

  // One deadline for the whole party. Only re-arm when the timer fires,
  // never for each input in the 30 Hz simulation.
  partyActivity() {
    this.idleDeadline = Date.now() + PARTY_IDLE_MS
    if (!this.idleTimer) this.idleTimer = setTimeout(() => this.checkIdle(), PARTY_IDLE_MS).unref()
  }

  checkIdle() {
    const remaining = this.idleDeadline - Date.now()
    if (remaining > 0) {
      this.idleTimer = setTimeout(() => this.checkIdle(), remaining).unref()
      return
    }
    const message = 'Party ended after two hours of inactivity.'
    // Detach the whole roster before closing. A late close or resume must
    // never tear down the next party or restart the reconnect grace period.
    for (const player of this.players) {
      const peer = player.peer
      if (!peer) continue
      player.peer = peer.player = null
      peer.send({t: 'expired', message})
      peer.socket.close(1000, message)
    }
    this.lobby()
  }

  // Host controls are independent from the fixed simulation seat order.
  // Retain the priority seat throughout the in-game reconnect window.
  get host() { return (this.players.find(p => p.owner) ?? this.players[0])?.id }

  announce(reason) {
    const {phase, step, host, map, chapter, run, seed} = this
    const players = this.players.map(({id, name, hero, ready, peer}) =>
      ({id, name, hero, ready, online: !!peer}))
    const state = {t: 'room', phase, step, host, map, chapter, run, seed, players, reason}
    if (phase === 'play') {
      state.scene = this.scene
      if (this.transition) state.loadingScene = this.transition.scene
      // Compensate for unequal travel time during shared movies only. Cap
      // the adjustment so a single stalled connection can't stall combat.
      const slowest = Math.min(200, Math.max(...this.players.map(p => p.peer?.pathMs ?? p.peer?.ping ?? 0)))
      for (const {peer} of this.players) {
        if (peer) {
          const pathMs = peer.pathMs ?? peer.ping
          peer.send({...state, pathMs, movieDelay: Math.max(0, Math.round((slowest - pathMs) / 2))})
        }
      }
    } else {
      const json = JSON.stringify(state)
      for (const player of this.players) player.peer?.send(json)
    }
  }

  nameAvailable(name, except) {
    return !this.players.some(p => p !== except && nameKey(p.name) === nameKey(name))
  }

  registerCreation(design) {
    const key = JSON.stringify(design)
    let id = firstCreation
    for (const [slot, entry] of this.creations) {
      if (entry.key === key) {
        entry.last = this.tick
        return slot
      }
      if (entry.last < this.creations.get(id).last) id = slot
    }
    // Wire IDs fit in one signed input byte. Reuse never changes the art of
    // a living summon or the program applied when replaying an earlier tick.
    if (this.creations.size <= lastCreation - firstCreation) id = firstCreation + this.creations.size
    else this.retired.push(this.creations.get(id))
    this.retired = this.retired.filter(e => e.last > this.tick - HISTORY)
    const message = {t:'creation',run:this.run,id,design,since:this.tick,art:++this.artSerial}
    this.creations.set(id, {message,key,last:this.tick})
    const json = JSON.stringify(message)
    for (const p of this.players) p.peer?.send(json)
    return id
  }

  join(peer, msg) {
    let player = this.players.find(p => p.token === msg.token)
    if (player) {
      if (player.owner && peer.owner !== true) return peer.reject('This seat cannot be resumed.')
      if (this.phase !== 'lobby' && (msg.run !== this.run ||
          !between(msg.tick, Math.max(0, this.tick - HISTORY), this.tick))) {
        return peer.reject('This run cannot be resumed.')
      }
      // A broken network may leave the old socket half-open.
      if (player.peer) {
        player.peer.player = null
        player.peer.socket.terminate()
      }
      if (player.grace) clearTimeout(player.grace)
    } else {
      // A stale resume must never turn into a fresh seat after removal.
      if (msg.token !== undefined) return peer.reject('This seat cannot be resumed.')
      if (this.phase !== 'lobby') return peer.reject('A game is already in progress.')
      if (this.step !== 'gather') return peer.reject('The party is locked. Ask the host to reopen it.')
      if (this.players.length >= 4) return peer.reject('The party is full.')
      const id = this.nextId++
      // A new socket takes a seat while its player enters a name. The host
      // cannot close the roster until each of those seats has a distinct name.
      const requested = cleanName(msg.name).replace(/[^\p{L}\p{M}\p{N} _.-]/gu, '').trim()
      const name = validName(requested) && this.nameAvailable(requested) ? requested : ''
      const hero = [0, 1, 2, 3].find(h => !this.players.some(p => p.hero === h))
      player = {id, name, hero, owner: peer.owner === true, ready: false, token: randomBytes(24).toString('base64url')}
      this.players.push(player)
      this.partyActivity()
    }
    peer.player = player
    player.peer = peer
    peer.wire = between(msg.wire, 1, WIRE) ? msg.wire : 0
    peer.compact = peer.wire > 0
    peer.send({t: 'welcome', id: player.id, token: player.token, ...(peer.compact && {wire: peer.wire})})
    if (this.phase === 'loading') return this.tryPlay()
    this.announce()
    if (this.phase === 'play') {
      peer.replaying = true
      // WebSocket ordering guarantees designs arrive before the cast frames.
      for (const entry of [...this.retired,...this.creations.values()]) {
        if (entry.last > msg.tick) peer.send(entry.message)
      }
      if (peer.wire === 3 && this.tick - msg.tick >= 12) {
        peer.send(packReplay(this.history, HISTORY, msg.tick + 1, this.tick))
        peer.lastFrame = this.history[this.tick % HISTORY]
      } else {
        peer.transport.cork()
        try {
          for (let i = msg.tick + 1; i <= this.tick; i++) peer.send(this.history[i % HISTORY])
        } finally { peer.transport.uncork() }
      }
      peer.replaying = false
      if (this.transition) this.tryResume()
    }
  }

  disconnect(peer, leave = false) {
    if (this.localGames.delete(peer)) return
    const player = peer.player
    if (!player) return
    peer.player = null
    player.peer = null
    if (this.phase === 'lobby') {
      this.lobby(this.step === 'gather' ? undefined : player.name + ' left the party.')
    } else if (leave) {
      this.lobby(player.name + ' left the party.')
    } else {
      player.invocation = undefined
      player.castQueue = []
      player.pendingSpecial = false
      player.heldCast = -1
      player.input = idle()
      player.received = undefined
      player.grace = setTimeout(() => this.lobby(player.name + ' disconnected.'), this.graceMs).unref()
      this.announce()
    }
  }

  lobby(reason) {
    if (this.timer) clearTimeout(this.timer)
    for (const player of this.players) {
      if (player.grace) clearTimeout(player.grace)
      player.ready = false
    }
    // Keep the roster locked across completed runs. Losing a seat instead
    // reopens gathering, including when the host leaves and a new one takes over.
    this.step = this.players.every(p => p.peer) ? 'mode' : 'gather'
    this.players = this.players.filter(p => p.peer)
    this.phase = 'lobby'
    this.history = []
    this.creations.clear()
    this.retired = []
    this.artSerial = 0
    this.checks.clear()
    this.disputed = 0
    this.transition = null
    this.scene = 0
    this.seed = this.tick = 0
    if (!this.players.length) {
      if (this.idleTimer) clearTimeout(this.idleTimer)
      this.idleTimer = null
      this.map = 0
      this.chapter = 1
    }
    this.announce(reason)
  }

  command(peer, msg) {
    if (!msg || typeof msg.t !== 'string') return peer.reject('Invalid message.')
    const player = peer.player
    if (msg.t === 'leave') {
      this.disconnect(peer, true)
      peer.socket.close(1000)
      return
    }
    if (!player) {
      if (this.localGames.has(peer)) return peer.error('Leave the local game before joining another session.')
      if (msg.t !== 'solo' && msg.t !== 'join') return peer.reject('Join the party first.')
      if (this.build && msg.build !== this.build) {
        return peer.reject('Nightward has updated. Reload the page before joining.')
      }
      if (msg.t === 'join') return this.join(peer, msg)
      if (this.localFull) return peer.reject('Both local games are in use. Try again when one ends.')
      this.localGames.add(peer)
      peer.send({t: 'reserved'})
      return
    }
    const host = player.id === this.host
    if (this.phase !== 'lobby') {
      if (msg.run !== this.run) return
      if (msg.t === 'summon') {
        if (this.phase !== 'play' || this.transition || this.scene > 1 ||
            msg.scene !== this.scene || (msg.code !== undefined && msg.design !== undefined)) return
        const custom = msg.design !== undefined
        const cast = custom ? castDesign(msg.design) : msg.code
        if (custom ? !cast : !between(cast, 0, 37)) return
        if (player.invocation !== undefined && ![0,37].includes(player.invocation)) {
          // Rapid taps can arrive in one TCP batch. Emit one cast per tick,
          // preserving their order even when an ordinary spell used the slot.
          if (custom && player.castQueue.length < 32) player.castQueue.push(cast)
          return
        }
        if (!custom && cast > 0 && cast < 37) {
          if (this.tick < (player.nextSummon || 0)) return
          player.nextSummon = this.tick + 240
        }
        player.invocation = cast
        this.partyActivity()
        return
      }
      if (msg.t === 'repaired' && this.phase === 'play')
        return this.checkState(peer, msg.tick, msg.digest, true)
      if (msg.t === 'scene' && this.phase === 'play') return this.arrive(player, msg)
      if (msg.t === 'end' && host) {
        this.partyActivity()
        return this.lobby('The host ended the run.')
      }
      if (msg.t === 'finished' && host && this.phase === 'play') return this.lobby()
      if (msg.t === 'loaded' && this.phase === 'loading' && !player.ready) {
        player.ready = true
        this.tryPlay()
      }
      return
    }
    switch (msg.t) {
      case 'kick': {
        if (!host) return peer.error('Only the host can remove a player.')
        if (msg.id === player.id) return peer.error('You cannot remove yourself.')
        // IDs survive roster changes. Never kick by seat index or display name.
        const index = this.players.findIndex(p => p.id === msg.id)
        if (index < 0) return peer.error('That player has already left.')
        const [target] = this.players.splice(index, 1)
        const removed = target.peer
        // Detach before close so its disconnect callback cannot reopen the
        // lobby, clear ready flags or reset the remaining players' choices.
        removed.player = target.peer = null
        const message = 'The host removed you from the party.'
        this.partyActivity()
        removed.send({t: 'kicked', message})
        removed.socket.close(1008, message)
        return this.announce((target.name || 'A player') + ' was removed from the party.')
      }
      case 'name': {
        if (this.step !== 'gather') return peer.error('The party is locked.')
        const name = cleanName(msg.name)
        if (!validName(name)) return peer.error('Use 1–20 characters, including a letter or number. Spaces, _, . and - are allowed.')
        if (!this.nameAvailable(name, player)) return peer.error('That name is already in use.')
        player.name = name
        break
      }
      case 'lock':
        if (!host) return peer.error('Only the host can lock the party.')
        if (this.step !== 'gather') return peer.error('The party is already locked.')
        if (msg.count !== undefined && msg.count !== this.players.length) return peer.error('Party size changed. Check the roster and lock again.')
        if (this.players.some(p => !p.name)) return peer.error('Everyone must enter a name.')
        this.step = 'mode'
        break
      case 'back':
        if (!host) return peer.error('Only the host can take the party back.')
        this.step = this.step === 'choose' ? 'mode' : 'gather'
        for (const p of this.players) p.ready = false
        break
      case 'pick': {
        if (this.step !== 'choose') return peer.error('Choose a game mode first.')
        if (!between(msg.hero, 0, 3)) return peer.error('Unknown wizard.')
        const partner = this.players.find(p => p !== player && p.hero === msg.hero)
        if (partner?.ready) return peer.error('That wizard is already taken.')
        if (partner) partner.hero = player.hero
        player.hero = msg.hero
        player.ready = false
        break
      }
      case 'ready':
        if (this.step !== 'choose') return peer.error('Choose a game mode first.')
        if (typeof msg.ready !== 'boolean') return peer.error('Invalid ready state.')
        player.ready = msg.ready
        break
      case 'mode':
        if (!host) return peer.error('Only the host can choose a level.')
        if (this.step === 'gather') return peer.error('Lock the party first.')
        if (!between(msg.map, 0, 4) || !between(msg.chapter, 1, 4)) return peer.error('Unknown level.')
        this.step = 'choose'
        this.map = msg.map
        this.chapter = msg.chapter
        for (const p of this.players) p.ready = false
        break
      case 'start':
        if (!host) return peer.error('Only the host can start the game.')
        if (this.step !== 'choose') return peer.error('Choose a game mode first.')
        // Force skips the lobby vote only. Each client still has to load this run.
        if (msg.force !== true && !this.players.every(p => p.ready)) return peer.error('Everyone must be ready.')
        this.phase = 'loading'
        this.scene = this.map === 3 && this.chapter > 1 ? this.chapter : 0
        this.seed = randomInt(1, 0x80000000)
        this.run++
        for (const p of this.players) {
          p.ready = false
          p.peer.lastFrame = p.peer.lastInput = null
          p.activityMove = p.activityButtons = 0
          p.pendingSpecial = false
          p.heldCast = -1
          p.input = idle()
          p.invocation = undefined
          p.nextSummon = 0
          p.castQueue = []
          p.received = undefined
        }
        this.timer = setTimeout(() => this.lobby('Loading timed out.'), this.loadMs).unref()
        break
      default: return peer.error('Unknown lobby command.')
    }
    this.partyActivity()
    this.announce()
  }

  tryPlay() {
    if (this.players.every(p => p.peer && p.ready)) {
      clearTimeout(this.timer)
      this.phase = 'play'
      this.deadline = performance.now() + STEP
      this.schedule()
    }
    this.announce()
  }

  // A chapter change can mean downloading a new arena and compiling shaders.
  // Stop producing ticks at the first arrival. Already-sent frames carry the
  // other clients up to the same transition, even through replay.
  arrive(player, {scene, tick, loaded}) {
    if (this.map !== 3 || !between(scene, 1, 3) || scene <= this.scene ||
        !between(tick, Math.max(1, this.tick - HISTORY), this.tick)) return
    if (!this.transition) {
      clearTimeout(this.timer)
      this.transition = {scene, tick}
      for (const p of this.players) {
        p.ready = false
        p.input = idle()
        p.invocation = undefined
        p.nextSummon = 0
        p.castQueue = []
        p.received = undefined
        p.pendingSpecial = false
        p.heldCast = -1
      }
      this.timer = setTimeout(() => this.lobby('Scene loading timed out.'), this.loadMs).unref()
      this.announce()
    }
    if (this.transition.scene !== scene || this.transition.tick !== tick)
      return this.lobby('The party reached different scenes. Please restart the chapter.')
    if (loaded === true && !player.ready) {
      player.ready = true
      if (!this.tryResume()) this.announce()
    }
  }

  tryResume() {
    if (!this.players.every(p => p.peer && p.ready)) return false
    clearTimeout(this.timer)
    this.scene = this.transition.scene
    this.transition = null
    this.deadline = performance.now() + STEP
    this.schedule()
    this.announce()
    return true
  }

  schedule() {
    this.timer = setTimeout(() => {
      const now = performance.now()
      if (now >= this.deadline) {
        this.broadcast(now)
        // Anchor to a monotonic clock. Bound catch-up after machine sleep.
        this.deadline = Math.max(this.deadline + STEP, now - STEP * 2)
      }
      this.schedule()
    }, Math.max(1, Math.ceil(this.deadline - performance.now()))).unref()
  }

  // Compares seats at a simulation boundary, never at the time of receipt.
  // A disagreement can only request replay of each client's own inputs.
  checkState(peer, tick, digest, repaired = false) {
    if (this.transition || this.scene > 1 || this.players.length < 2 ||
        !between(tick, Math.max(150, this.tick - 300), this.tick) || tick % 150 ||
        !between(digest, 0, 0xffffffff)) return
    for (const key of this.checks.keys()) if (key < this.tick - 300) this.checks.delete(key)
    let check = this.checks.get(tick)
    if (!check) {
      if (repaired) return
      this.checks.set(tick, check = {values: new Map(), repaired: false})
    }
    if (check.repaired !== repaired || check.values.has(peer.player.id)) return
    check.values.set(peer.player.id, digest)
    if (check.values.size !== this.players.length) return
    if (new Set(check.values.values()).size === 1) {
      if (this.disputed && tick > this.disputed) {
        this.disputed = 0
        for (const p of this.players) p.peer?.send({t: 'synced', run: this.run, tick})
      }
      return
    }
    if (repaired) this.disputed = tick
    if (!repaired) {
      check.values.clear()
      check.repaired = true
    }
    for (const p of this.players)
      p.peer?.send({t: repaired ? 'desync' : 'repair', run: this.run, tick})
  }

  input(peer, bytes) {
    const p = peer.player
    if (peer.compact && p) {
      if (this.phase !== 'play') return
      if (peer.wire === 3 && bytes.length === 9 && bytes[0] === 0x68)
        return this.checkState(peer, bytes.readUInt32LE(1), bytes.readUInt32LE(5))
      // Preserve the raw baseline before merging one-shot actions into this tick.
      try { peer.lastInput = unpackInput(bytes, peer.lastInput, peer.wire) }
      catch { return peer.reject('Invalid input.') }
      bytes = Buffer.from(peer.lastInput)
      bytes.writeUInt16LE((p.input.readUInt16LE(0) + 1) & 65535)
    }
    if (!p || bytes.length !== INPUT || !between(bytes.readInt8(7), -1, 9)) {
      return peer.reject('Invalid input.')
    }
    if (this.phase !== 'play' || this.transition) return
    // LE uint16 sequence, int8 X/Z, int16 yaw, int8 pitch and slot, uint16 actions.
    const delta = (bytes.readUInt16LE(0) - p.input.readUInt16LE(0)) & 65535
    if (p.received !== undefined && (!delta || delta >= 32768)) return
    // Keep held casts separate from the one-shot queue so a release stops
    // repetition without erasing a tap still waiting for the next tick.
    const flags = bytes.readUInt16LE(8), previous = p.input.readUInt16LE(8)
    // Compare accepted controls before merging held casts and one-shot flags.
    // Ignore packet sequence, camera mode, auto-throttle and idle retransmits.
    const airborne = this.nativeCombat ? 0 : flags & FLIGHT
    const move = airborne ? bytes.readUInt16LE(2) : bytes.readUInt32LE(2)
    const controls = airborne ? flags & ~68 : flags & ~512
    const buttons = (controls << 16) | ((bytes.readInt8(7) + 1) << 8) | (airborne ? 0 : bytes[6])
    const tap = airborne ? bytes.readUInt16LE(4) || (flags & 19) : (flags & 51) || (bytes[7] !== 255 && !(flags & REPEAT))
    if (tap || move !== p.activityMove || buttons !== p.activityButtons) {
      p.activityMove = move
      p.activityButtons = buttons
      this.partyActivity()
    }
    p.heldCast = peer.compact && flags & REPEAT ? bytes.readInt8(7) : -1
    // A held primary must never overwrite a deliberate cast in the same tick.
    if (bytes.readInt8(7) === -1 || (p.heldCast >= 0 && p.input.readInt8(7) >= 0)) bytes[7] = p.input[7]
    // During flight the high bits are held buttons. On the ground they
    // identify the prompt for Use or the dialogue line for Continue/Skip.
    const flight = airborne
    let edges = (this.nativeCombat || (previous & FLIGHT) === flight) ? previous & ~this.heldFlags : 0
    // Native bit 6 is a parry edge, bits 14–15 are a single lock-switch
    // command. Keep the latest flick if two updates arrive in one tick.
    if (this.nativeCombat && (flags & 0xc000)) edges &= ~0xc000
    if (this.nativeCombat ? !(flags & 2) && (edges & 2) : !flight && !(flags & 50) && (edges & 50)) edges |= previous & PROMPT
    // Preserve a tap until the next tick without turning release into a held cast.
    if (flight && (flags & 8192)) p.pendingSpecial = true
    // Flight reuses yaw for three independent 4-bit tap counters.
    if (previous & flight) {
      if ((edges & 16) && !(flags & 16)) bytes[6] = p.input[6] // skip cue before release
      const before = p.input.readUInt16LE(4), after = bytes.readUInt16LE(4)
      let taps = 0
      for (let shift = 0; shift <= 8; shift += 4) {
        taps |= Math.min(15, ((before >> shift) & 15) + ((after >> shift) & 15)) << shift
      }
      bytes.writeUInt16LE(taps, 4)
    }
    bytes.writeUInt16LE((this.nativeCombat ? flags : flags & 16383) | edges, 8)
    p.input = bytes
    p.received = performance.now()
  }

  broadcast(now) {
    const frame = Buffer.alloc(4 + INPUT * this.players.length)
    frame.writeUInt32LE(++this.tick, 0)
    this.players.forEach((p, i) => {
      const bytes = p.input
      const flight = this.nativeCombat ? 0 : bytes.readUInt16LE(8) & FLIGHT
      if (now - p.received > 250) {
        if (flight) bytes.writeUInt16LE(0, 4)
        bytes[2] = bytes[3] = 0
        p.pendingSpecial = false
        p.heldCast = -1
        const preserve = p.peer?.compact ? (flight ? 68 : 512) : 0
        bytes.writeUInt16LE(bytes.readUInt16LE(8) & preserve, 8)
        bytes.writeInt8(-1, 7)
      }
      if (bytes.readInt8(7) === -1 && p.heldCast >= 0) bytes[7] = p.heldCast
      const offset = 4 + i * INPUT
      bytes.copy(frame, offset)
      // Slots 0–9 are player spells. Only this server writes slots 10–127.
      // Preserve a simultaneous one-shot spell. A held primary repeats next tick.
      if (!flight && p.invocation !== undefined && (bytes[7] === 255 || bytes[7] === p.heldCast)) {
        frame[offset + 7] = 10 + (typeof p.invocation === 'number' ? p.invocation : this.registerCreation(p.invocation))
        p.invocation = p.castQueue.shift()
      }
      if (flight && p.pendingSpecial) frame[offset + 9] |= 32
      p.pendingSpecial = false
      if (flight) {
        bytes.writeUInt16LE(0, 4)
        bytes[6] = 0
      }
      bytes.writeUInt16LE(bytes.readUInt16LE(8) & (flight ? this.heldFlags : this.heldFlags & ~PROMPT), 8)
      bytes.writeInt8(-1, 7)
    })
    const previous = this.history[(this.tick - 1) % HISTORY]
    this.history[this.tick % HISTORY] = frame
    // Most seats share the exact same baseline. A resuming socket starts
    // fresh and must encode its own first update, even at the live tick.
    let v1, v2, v3
    for (const {peer} of this.players) {
      let packed
      if (peer?.compact && peer.lastFrame === previous) {
        if (peer.wire === 3) packed = v3 ??= packFrame(frame, previous, 3)
        else if (peer.wire === 2) packed = v2 ??= packFrame(frame, previous, 2)
        else packed = v1 ??= packFrame(frame, previous)
      }
      peer?.send(frame, packed)
    }
  }
}

// Bound untrusted input, including pre-join sockets and WS control messages.
export class Peer {
  constructor(socket, room, expires, transport, owner = false) {
    this.owner = owner === true
    this.transport = transport
    this.socket = socket
    // Count WebSocket framing, including client masks. Excludes TLS,
    // routing and the initial HTTP asset transfer.
    this.up = this.down = this.ping = 0
    let statsAt = performance.now(), lastPong = statsAt, pingAt, pingID = 0
    // A shader compile or a busy event loop can inflate a single ping.
    // Track a short path floor for cue alignment, separate from live stats.
    const samples = []
    let budget = 150, at = statsAt
    const limit = cost => {
      const now = performance.now()
      budget = Math.min(150, budget + (now - at) * .09) - cost
      at = now
      if (budget >= 0) return true
      socket.terminate()
      return false
    }
    const joinTimer = setTimeout(() => {
      if (!this.player && !room.localGames.has(this)) socket.terminate()
    }, 8000).unref()
    const heartbeat = setInterval(() => {
      const now = performance.now()
      if (now - lastPong > 10000 || Date.now() >= expires) return socket.terminate()
      if (socket.readyState !== WebSocket.OPEN) return
      if (this.player) {
        const rate = bytes => Math.round(bytes * 1000 / (now - statsAt))
        const up = rate(this.up), down = rate(this.down)
        statsAt = now
        this.up = this.down = 0
        this.send(this.compact ? [this.ping,up,down] : {t: 'stats', ping: this.ping, up, down, tick: room.tick})
      }
      pingAt = now
      pingID = (pingID + 1) & 255
      this.down += 3
      socket.ping(Buffer.from([pingID]))
    }, 2000).unref()
    socket.on('pong', data => {
      if (!limit(1) || data.length !== 1 || data[0] !== pingID) return
      this.up += 7
      lastPong = performance.now()
      this.ping = Math.round(lastPong - pingAt)
      samples.push(this.ping)
      if (samples.length > 4) samples.shift()
      this.pathMs = Math.min(...samples)
    })
    socket.on('ping', () => limit(5))
    socket.on('message', (bytes, binary) => {
      if (socket.readyState !== WebSocket.OPEN || !limit(binary ? 1 : 10)) return
      this.up += bytes.length + (bytes.length < 126 ? 6 : 8)
      if (binary) return bytes.length <= 1024 && room.input(this, bytes)
      let msg
      try { msg = JSON.parse(bytes.toString()) }
      catch { return this.reject('Invalid JSON.') }
      if (bytes.length > 1024 && msg?.t !== 'summon') return this.reject('Oversize command.')
      room.command(this, msg)
    })
    socket.on('error', () => socket.terminate())
    socket.on('close', () => {
      clearInterval(heartbeat)
      clearTimeout(joinTimer)
      room.disconnect(this)
    })
    pingAt = statsAt
    socket.ping(Buffer.from([pingID]))
  }

  send(value, packed) {
    if (this.socket.readyState !== WebSocket.OPEN) return
    if (this.socket.bufferedAmount > (this.replaying ? 8388608 : 262144)) return this.socket.terminate()
    if (this.compact && Buffer.isBuffer(value)) {
      const frame = value
      value = packed ?? packFrame(frame, this.lastFrame, this.wire)
      this.lastFrame = frame
    }
    const data = typeof value === 'string' || value instanceof Uint8Array ? value : JSON.stringify(value)
    const length = Buffer.byteLength(data)
    this.down += length + (length < 126 ? 2 : length < 65536 ? 4 : 10)
    this.socket.send(data)
  }

  error(message) { this.send({t: 'error', message}) }

  reject(message) {
    this.error(message)
    this.socket.close(1008, message)
  }
}
