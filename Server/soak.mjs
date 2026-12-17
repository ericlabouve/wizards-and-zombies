// Real loopback WebSockets, a throwaway login, and no connection to the live room.
// node Server/soak.mjs [seconds]   (use 2300+ seconds to exercise a 16-bit wrap)
import {WIRE} from './wire.mjs'
import assert from 'node:assert/strict'
import {fixture, input, chooseGame} from './fixture.mjs'

const seconds = Number(process.argv[2] || 90)
assert.ok(Number.isFinite(seconds) && seconds >= 1 && seconds <= 10800)
const cleanups = []
const deadline = setTimeout(() => { throw Error('Stalled soak') }, (seconds + 30) * 1000)
const clients = []
try {
  const {join} = await fixture({after: task => cleanups.push(task)})
  const connect = async (i, options) => {
    const p = await join('Soak' + i, {wire:WIRE,...options})
    p.identity = await p.next('welcome')
    clients[i] = p
    return p
  }
  for (let i=0;i<4;i++) await connect(i)
  const host=clients[0]
  await chooseGame(host)
  for (const p of clients) p.send({t:'ready', ready:true})
  await host.room(r=>r.players.length===4&&r.players.every(p=>p.ready))
  host.send({t:'start'})
  const {run}=await host.room(r=>r.phase==='loading')
  for (const p of clients) p.send({t:'loaded',run})
  await Promise.all(clients.map(p=>p.room(r=>r.phase==='play')))
  const start=performance.now()
  let lastToken, last=start, prev=start, high=0, replay=0, missed=[], drop=0
  let tick=0, sent=0, lastBytes=0
  while (performance.now()-start < seconds*1000) {
    tick++
    const frames=await Promise.all(clients.filter(Boolean).map(p=>p.frame()))
    const frame=frames[0]
    assert.equal(frame.readUInt32LE(0),tick)
    for(const other of frames.slice(1))assert.deepEqual(other,frame)
    if(drop)missed.push(frame)
    const now=performance.now()
    high=Math.max(high,now-prev); prev=now
    if (tick%1800===1000) {
      drop=tick
      clients[3].ws.terminate()
      clients[3]=null
    }
    if (drop && tick-drop===30) {
      const peer=await connect(3,{token:lastToken,tick:drop,run})
      await peer.room(r=>r.phase==='play')
      for(const f of missed)assert.deepEqual(await peer.frame(),f)
      replay+=missed.length
      missed=[];drop=0
    }
    if(clients[3])lastToken=clients[3].identity.token
    for(const [i,p] of clients.entries()){
      if(!p)continue
      const a=tick*.04+i, flight=Math.floor(tick/300)%2===1
      const packet=input(tick&65535,tick%61===0?3:-1,flight?64|2048:512|(tick%90===0?1:0))
      packet.writeInt8(Math.round(116*Math.cos(a)),2)
      packet.writeInt8(Math.round(116*Math.sin(a)),3)
      packet.writeUInt16LE(flight?(tick%17===0?257:0):(tick*237+i)&65535,4)
      packet.writeInt8(Math.round(43*Math.cos(a)),6)
      p.send(packet)
      sent++
    }
    const done=now-start>=seconds*1000
    if(now-last>=60000||done){
      const bytes=host.transport.bytesRead+host.transport.bytesWritten
      console.log(JSON.stringify({seconds:Math.round((now-start)/1000),tick,sent,replay,
        hz:+(tick*1000/(now-start)).toFixed(3),maxGapMs:Math.round(high),
        hostBytesPerSecond:Math.round(1000*(bytes-lastBytes)/(now-last)),heapMiB:Math.round(process.memoryUsage().heapUsed/1048576)}))
      lastBytes=bytes;last=now;high=0
    }
  }
  console.log('PASS',tick,'ordered ticks,',replay,'exact replay frames')
} finally {
  clearTimeout(deadline)
  for (const task of cleanups.reverse()) task()
}
