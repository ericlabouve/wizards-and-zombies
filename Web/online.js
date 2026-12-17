import {castDesign,firstCreation,lastCreation,invokeCreation} from '../Server/creation.mjs'
import {splitReplay} from '../Server/replay.mjs'
import {WIRE,packInput,unpackFrame} from '../Server/wire.mjs'

// One wire slot can hold several generations over a long match. Reconnect
// delivers assignments ahead of replay, so look them up by simulation tick.
export class CastCatalog extends Map {
  versions=new Map()
  clear(){super.clear();this.versions.clear()}
  register({id,art=id,since=0},design,history){
    const rows=this.versions.get(id)??[]
    if(rows.at(-1)?.art===art)return
    rows.push({since,art})
    this.versions.set(id,rows)
    this.set(art,design)
    if(this.size<=80||!history)return
    const data=history.data,active=new Set([...data.subarray(3564,3568),...data.subarray(3648,3652)])
    for(let i=0;i<data[8192];i++)active.add(data[8202+17*i])
    for(const versions of this.versions.values()){
      while(versions.length>1&&versions[1].since<history.tick-600&&!active.has(versions[0].art)){
        this.delete(versions.shift().art)
      }
    }
  }
  artAt(id,tick){
    const rows=this.versions.get(id)
    if(rows)for(let i=rows.length-1;i>=0;i--)if(rows[i].since<=tick)return rows[i].art
  }
}

const endpoint=()=>(location.protocol==='https:'?'wss://':'ws://')+location.host+'/online'
const build=document.querySelector('meta[name=nightward-build]')?.content
export const hosted=!!document.querySelector('meta[name=nightward-server]')

// Solo and couch co-op still simulate locally. This socket holds
// one of two local slots, including during pause and Adventure transitions.
export function reserveGame(ready,failed){
  let ws,granted=false
  const timeout=setTimeout(()=>fail(),12000)
  function close(){
    clearTimeout(timeout)
    if(!ws)return
    ws.onopen=ws.onmessage=ws.onclose=null
    if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify({t:'leave'}))
    ws.close()
  }
  function fail(message){
    close()
    failed(message||(granted?'Connection lost. Your game session ended.':'Could not reserve a session. Reload the page to reconnect.'))
  }
  try{ws=new WebSocket(endpoint())}
  catch{queueMicrotask(()=>fail());return close}
  ws.onclose=()=>fail()
  ws.onopen=()=>ws.send(JSON.stringify({t:'solo',build}))
  ws.onmessage=event=>{
    const response=JSON.parse(event.data)
    if(response.t==='error')return fail(response.message)
    if(response.t==='reserved'&&!granted){
      clearTimeout(timeout)
      granted=true
      ready()
    }
  }
  return close
}

// Only input crosses the network. Keep simulation ticks in order even while
// a chapter is loading, or after resuming a briefly interrupted connection.
export function joinRoom(changed, failed){
  let socket,token,retry,deadline=0,seq=0,last=-Infinity,lastSlot=-1,motion=0,actions=0,closed=false
  // Browser TCP can remain half-open after a Wi-Fi interruption. Stats
  // arrive every two seconds even in the lobby, so detect silence before
  // the server's 30-second resume window closes.
  let received=performance.now(),checked=received,attempt=0,maxGap=0
  const watch=setInterval(()=>{
    const now=performance.now(),late=now-checked>1000
    checked=now
    // At 30 Hz even a 1.5s silence is abnormal. During scene loading
    // only the slower heartbeat is guaranteed. After browser suspension
    // allow the queued socket callbacks to drain before reconnecting.
    const live=net.connected&&net.room?.phase==='play'&&!net.room.loadingScene
    if(!late&&now-received>(live?1500:8000)&&socket.readyState<2){
      socket.close()
      disconnected(socket)
    }
  },400)
  const packet=new DataView(new ArrayBuffer(10)),raw=new Uint8Array(packet.buffer)
  let wire=0,compact=false,lastInput,lastFrame
  function resetWire(){
    lastFrame=lastInput=null
    net.lastTickAt=maxGap=0
    motion=actions=0;last=-Infinity;lastSlot=-1
  }
  const net={creations:new CastCatalog(),pendingMana:[],room:null,id:null,seat:0,tick:0,queue:[],stats:'',message:'',connected:false,
    send(t,fields={}){
      if(socket.readyState===1)socket.send(JSON.stringify({t,...fields}))
    },
    close(){
      closed=true;clearTimeout(retry);clearInterval(watch)
      net.send('leave');socket.close()
    },
    check(tick,digest){
      if(!net.connected||wire!==3||socket.readyState!==1)return
      const report=new DataView(new ArrayBuffer(9))
      report.setUint8(0,0x68)
      report.setUint32(1,tick,true)
      report.setUint32(5,digest,true)
      socket.send(report)
    },
    input(x,z,heading,pitch,slot,flags,repeat=false){
      if(!net.connected||socket.readyState!==1||net.room.phase!=='play')return
      const now=performance.now()
      net.moveX=x;net.moveZ=z;net.sprint=!!(flags&8);net.casting=slot>=0
      const bytes=v=>Math.round(Math.max(-1,Math.min(1,v||0))*127)
      packet.setInt8(2,bytes(x));packet.setInt8(3,bytes(z))
      packet.setInt16(4,heading,true);packet.setInt8(6,bytes(pitch))
      // A held primary cast repeats at the server tick rate. A quick tap
      // remains a one-shot even if the button is released in the same tick.
      if(compact&&repeat)flags|=16384
      packet.setInt8(7,slot);packet.setUint16(8,flags,true)
      const move=packet.getUint32(2,true),act=packet.getUint32(6,true)
      const specialEdge=(flags&64)&&((act^actions)&(8192<<16))
      const impulse=slot>=0&&(!repeat||slot!==lastSlot)||(flags&51)||((flags&64)&&heading)||specialEdge
      // Refresh held controls before their 250ms expiry, transmit edges immediately.
      const inactive=compact&&slot<0&&!packet.getInt16(2)&&!(flags&~(flags&64?68:512))
      const edge=slot!==lastSlot||((act^actions)&((flags&64?0x3e4c:0x438c)<<16))||
        Boolean(move&65535)!==Boolean(motion&65535)
      if(!impulse&&!edge&&(now-last<15||move===motion&&act===actions&&
        (inactive||now-last<(slot>=0&&(!compact||!repeat)?31:110))))return
      lastSlot=slot
      motion=move;actions=act;last=now;packet.setUint16(0,++seq,true)
      if(compact){
        socket.send(packInput(raw,lastInput,wire))
        lastInput??=new Uint8Array(10)
        lastInput.set(raw)
      }else socket.send(packet)
    }
  }
  function disconnected(ws){
    if(closed||ws!==socket)return
    ws.onclose=ws.onmessage=ws.onopen=null
    net.connected=false
    net.pendingMana.length=0
    if(!net.room||net.room.phase==='lobby')return failed('Connection closed. Sign in again if your session expired.')
    deadline||=Date.now()+27000
    if(Date.now()>deadline)return failed('Connection lost. Rejoin the room.')
    retry=setTimeout(connect,Math.min(1800,180*2**attempt++))
  }
  function connect(){
    received=performance.now()
    const ws=socket=new WebSocket(endpoint())
    ws.binaryType='arraybuffer'
    ws.onopen=()=>net.send('join',{wire:WIRE,build,token,run:net.room?.run,tick:net.tick})
    ws.onmessage=({data})=>{
      if(closed)return
      received=performance.now()
      if(typeof data!=='string'){
        if(net.lastTickAt)maxGap=Math.max(maxGap,received-net.lastTickAt)
        net.lastTickAt=received
        let frame
        if(compact){
          try{
            const bytes=new Uint8Array(data)
            if(wire===3&&!lastFrame&&bytes.length>1&&bytes[0]===0){
              const replay=splitReplay(bytes,net.tick+1)
              if(net.queue.length+replay.length>1200)return failed('Connection fell too far behind. Rejoin the room.')
              for(const packet of replay){
                lastFrame=unpackFrame(packet,lastFrame,++net.tick,net.ids.length,wire)
                const next=new DataView(lastFrame.buffer)
                next.received=received
                net.queue.push(next)
              }
              return
            }
            lastFrame=unpackFrame(bytes,lastFrame,net.tick+1,net.ids.length,wire)
          }
          catch{return failed('Missed a game update. Rejoin the room.')}
          frame=new DataView(lastFrame.buffer)
        }else frame=new DataView(data)
        if(frame.getUint32(0,true)!==net.tick+1||net.queue.length>=1200){
          failed('Connection fell too far behind. Rejoin the room.');return
        }
        frame.received=performance.now()
        net.tick++;net.queue.push(frame);return
      }
      const message=JSON.parse(data)
      const m=Array.isArray(message)?{t:'stats',ping:message[0],up:message[1],down:message[2]}:message
      if(m.t==='welcome'){net.id=m.id;token=m.token;wire=m.wire||0;compact=wire>=1&&wire<=WIRE;resetWire();return}
      if(m.t==='stats'){
        net.stats=Math.round(m.ping)+' ms   ↑ '+m.up+'   ↓ '+m.down+' B/s'+
          (maxGap>80?'   ·   Gap '+Math.round(maxGap)+' ms':'')
        maxGap=0
        return
      }
      if(m.t==='kicked'||m.t==='expired')return failed(m.message)
      if(m.t==='error'){
        if(!net.connected)return failed(m.message)
        net.message=m.message;changed();return
      }
      if(m.t==='synced'&&m.run===net.room?.run){net.outOfSync=false;return}
      if(m.t==='repair'||m.t==='desync'){
        if(net.room?.phase!=='play'||m.run!==net.room.run||!net.history)return
        const beat=net.history.data[1870]
        if(m.t==='repair'&&net.history.repair(m.tick)){
          net.send('repaired',{run:m.run,tick:m.tick,digest:net.history.repairedDigest})
          net.outOfSync=false
          net.onRepair?.(beat)
        }else net.outOfSync=true
        return
      }
      if(m.t==='creation'){
        if(m.run!==net.room?.run||!Number.isInteger(m.id)||m.id<firstCreation||m.id>lastCreation)return
        const design=castDesign(m.design)
        if(!design)return failed('Could not load the shared summon.')
        net.creations.register(m,design,net.history)
        return
      }
      if(m.t!=='room')return
      const prev=net.room
      if(m.loadingScene||prev?.loadingScene)net.lastTickAt=maxGap=net.pendingMana.length=0
      net.room=m;net.message=m.reason||'';net.connected=true;deadline=attempt=0
      net.seat=m.players.findIndex(p=>p.id===net.id)
      net.ids=m.players.map(p=>p.hero)
      if(m.phase==='lobby'||prev?.run!==m.run){
        net.pendingMana.length=0
        net.creations.clear()
        net.tick=0;net.queue.length=0;net.outOfSync=false;resetWire()
      }
      changed(prev)
    }
    ws.onclose=()=>disconnected(ws)
  }
  connect()
  return net
}

// Flight does not use ground pitch. Tag a skip with the cinematic it came
// from, so delayed votes cannot skip the next chapter's introduction.
const cinematics=['summit','dragon','won','lost','plea','terms','college','spark','comets','bloom','eclipse','betrayal','gloves','smoke','split','escape']
export function sendFlight(net,a,skip,stage){
  const cue=skip?cinematics.indexOf(stage)+1:0
  const count=v=>Math.min(15,v||0)
  const taps=count(a.leftTaps)|(count(a.rightTaps)<<4)|(count(a.presses)<<8)
  const bits=64|(a.cycle<0?1:a.cycle>0?2:0)|(a.presses===undefined?4:0)|
    (a.drift?8:0)|(cue?16:0)|(a.left?512:0)|(a.right?1024:0)|
    (a.cast?2048:0)|(a.guard?4096:0)|(a.special?8192:0)
  // Reuse flight pitch for aim in the duel. Zero means retain the last
  // heading, including on ticks where the server has consumed the input.
  const aiming=stage==='duel'||stage==='duelReady'||stage==='fallen'
  const direction=aiming&&Number.isFinite(a.aim)?Math.round(a.aim*126/Math.PI):0
  const angle=aiming&&Number.isFinite(a.aim)?direction+(direction<0?-1:1):0
  net.input(a.x,a.y,taps,(cue||angle)/127,a.slot??-1,bits)
}
export function flightSeat(frame,i,stage){
  const p=4+i*10,b=frame.getUint16(p+8,true)
  if(!(b&64))return {}
  const n=frame.getUint16(p+4,true),angle=frame.getInt8(p+6)
  const aim=angle&&!(b&16)?(angle-Math.sign(angle))*Math.PI/126:undefined
  return {aim,x:frame.getInt8(p+2)/127,y:frame.getInt8(p+3)/127,
    ...(!(b&4)?{leftTaps:n&15,rightTaps:n>>4&15,presses:n>>8&15}:{}),
    left:!!(b&512),right:!!(b&1024),cast:!!(b&2048),guard:!!(b&4096),special:!!(b&8192),
    cycle:b&1?-1:b&2?1:0,slot:frame.getInt8(p+7),drift:!!(b&8),skip:!!(b&16)&&cinematics[frame.getUint8(p+6)-1]===stage}
}
export function groundTick(core,frame,count,story,beat,creations){
  for(let i=0;i<count;i++){
    const p=4+i*10,b=frame.getUint16(p+8,true)
    const slot=frame.getInt8(p+7)
    if(slot>=10&&slot<=47&&!(b&64))core.invoke(i,slot-10)
    if(slot>=48&&!(b&64)){
      const id=slot-10,art=creations.artAt?.(id,frame.getUint32(0,true))??0
      invokeCreation(core,i,id,creations.get(art||id),art)
    }
    const yaw=frame.getInt16(p+4,true)*Math.PI/32768
    // The high nibble identifies either a Use prompt or a dialogue line.
    // Filter the remote command before applying the shared auto-advance.
    let flags=b&(447|0x3c00)
    if((flags&48)&&((flags>>10)!==beat||(b&64)))flags&=~48
    core.onlineInput(i,frame.getInt8(p+2)/127,frame.getInt8(p+3)/127,
      Math.sin(yaw),-Math.cos(yaw),frame.getInt8(p+6)/127,
      slot>=10?-1:slot,flags|(i===0?story:0),Number(!!(b&512)))
  }
  core.onlineTick(1/30)
}
