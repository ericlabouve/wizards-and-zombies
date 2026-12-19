// Isolated Astra relay. Use Nightward's exact room, fixed clock, rate limits,
// input merging and state checks. This listener never serves browser assets.
import {Room,Peer} from '../../Server/room.mjs'
import {castDesign,firstCreation,operations} from '../../Server/creation.mjs'
import {spellAtLevel} from '../../Server/power.mjs'
import {WebSocketServer} from 'ws'
import {createServer as http} from 'node:http'
import {createServer as https} from 'node:https'
import {readFileSync} from 'node:fs'
import {timingSafeEqual} from 'node:crypto'
import {pathToFileURL} from 'node:url'

const build='astral-17'
class Expedition extends Room {
  constructor(options){
    super(options)
    this.nativeCombat=true
    this.heldFlags = (this.heldFlags & ~64) | 16 // held primary, release is an explicit slot 0 cast
  }
  lobby(reason){
    if(this.gathered){
      clearTimeout(this.endTimer)
      this.endTimer=null
      for(const p of this.players)p.finished=false
      super.lobby(reason)
      if(!this.players.length)this.gathered=false
      return
    }
    // Quick parties end at the title, including a loading/grace timeout.
    // Retire the full roster atomically. A delayed TCP close from the
    // previous run must not keep a seat or tear down the next group.
    clearTimeout(this.endTimer)
    this.endTimer=null
    if(this.phase!=='lobby'){
      for(const p of this.players){
        const peer=p.peer
        if(!peer)continue
        p.peer=peer.player=null
        peer.send({t:'room',phase:'lobby',players:[],reason})
        peer.socket.close(1000,reason?'Run ended':'Run complete')
      }
    }
    super.lobby(reason)
  }
  checkState(peer,tick,digest){
    super.checkState(peer,tick,digest)
    // This protocol does not implement browser state repair. A disagreement
    // must also end disconnected seats, which cannot receive a repair event.
    if(this.checks.get(tick)?.repaired)this.lobby('Simulation mismatch.')
  }
  summon(peer,msg){
    const p=peer.player
    if(!p||this.phase!=='play'||p.finished||msg.run!==this.run)return
    // Reserve only the sender's own seat. A burst of three taps is fine,
    // then two per second. Even four full queues fit the 8 MiB replay cap.
    const decline=()=>peer.send({t:'spellDeclined',run:this.run})
    if(msg.code!==undefined||p.castQueue.length>=2||p.nextSummon>this.tick+30)return decline()
    if(typeof msg.design!=='string'||Buffer.byteLength(msg.design)>49152||
       !Number.isInteger(msg.limit)||msg.limit<10||msg.limit>100||msg.limit%10)return decline()
    let raw
    try{raw=JSON.parse(msg.design)}catch{return decline()}
    const design=castDesign(raw)
    if(!design)return decline()
    const request={design,limit:msg.limit,seat:this.players.indexOf(p)}
    if(p.invocation===undefined)p.invocation=request
    else p.castQueue.push(request)
    p.nextSummon=Math.max(this.tick,p.nextSummon)+15
    this.partyActivity()
  }
  registerCreation({design,limit,seat}){
    // Room.broadcast assigns the actual tick (after ordinary one-shot
    // spells). Recompute every stat from the validated design. Each client
    // independently checks the caster's level, resources and play state.
    const s=spellAtLevel(design,19,limit)
    const {palette,parts,profiles,tracks,loop,skins}=design
    const art={palette,parts,profiles,tracks,loop,skins,layers:design.scaling?.layers}
    const steps=s.program.map(([op,...values],i)=>[operations.indexOf(op),...values,s.impacts[i]])
    const tier={duration:s.duration,mana:s.cost,members:s.count,health:s.health,steps,scale:s.scale,tempo:s.tempo}
    const message=JSON.stringify({t:'creation',run:this.run,tick:this.tick,seat,serial:++this.artSerial,art,tier})
    // Native callbacks can deliver text and frames in separate batches.
    // Pair each marker by tick and seat, including Room.join's replay.
    this.retired=this.retired.filter(entry=>entry.last>this.tick-240)
    this.retired.push({last:this.tick,message})
    for(const player of this.players)player.peer?.send(message)
    return firstCreation+seat
  }
  command(peer,msg){
    if(msg?.t==='summon')return this.summon(peer,msg)
    if(msg?.t==='resume'&&!peer.player){
      const p=this.players.find(player=>player.token===msg.token)
      if(this.phase!=='play'||msg.run!==this.run||msg.build!==build||!p?.canResume||p.finished||
         !Number.isSafeInteger(msg.tick)||msg.tick<Math.max(0,this.tick-240)||msg.tick>this.tick)
        return peer.reject('This crossing can no longer be resumed.')
      // A connection can die after the client stepped a checksum boundary
      // but before the server received its check. Close that gap on resume.
      const boundary=msg.tick-msg.tick%150
      const prior=this.checks.get(boundary)?.values.get(p.id)
      const missing=boundary>0&&boundary>=this.tick-300&&prior===undefined
      if((missing||msg.digest!==undefined)&&(!Number.isInteger(msg.digest)||msg.digest<0||
          msg.digest>0xffffffff||(prior!==undefined&&msg.digest!==prior)))
        return peer.reject('The previous party check could not be verified.')
      // A path can go silent before a TCP close arrives. Reset held inputs
      // and retire that socket before handing its seat to the new path.
      if(p.peer){
        const old=p.peer
        super.disconnect(old,false)
        old.socket.terminate()
      }
      super.join(peer,{token:msg.token,run:this.run,tick:msg.tick})
      if(missing){
        this.checkState(peer,boundary,msg.digest)
        if(this.phase!=='play')return
      }
      // Ordered after the complete replay. Never accept controls before it.
      peer.send({t:'resumed',run:this.run,tick:this.tick})
      return
    }
    // Interactive native parties share the browser's authoritative lobby
    // transitions. Keep the quick-join protocol for direct launches/probes.
    if(msg?.t==='gather'&&!peer.player){
      if(msg.build!==build)return peer.reject('Different Astra build.')
      if(this.players.length&&!this.gathered)return peer.reject('A quick party is already gathering.')
      const name=typeof msg.name==='string'?msg.name.normalize('NFC').trim().replace(/ +/g,' '):''
      if(!/^[\p{L}\p{M}\p{N} _.-]{1,20}$/u.test(name)||!/[\p{L}\p{N}]/u.test(name)||!this.nameAvailable(name))
        return peer.reject('Choose a unique name with 1 to 20 letters or numbers.')
      if(!this.players.length)this.gathered=true
      super.command(peer,{t:'join',build,name})
      if(peer.player)peer.player.canResume=msg.canResume===true
      return
    }
    if(this.gathered&&peer.player){
      if(this.phase==='lobby'&&['lock','back','kick','mode','pick','name','ready','start'].includes(msg?.t)){
        if((msg.t==='lock'||msg.t==='start')&&this.players.length<2)
          return peer.error('Invite at least one more player.')
        super.command(peer,msg)
        if(this.phase==='loading')this.scene=0
        return
      }
      if(msg?.t==='end'&&this.phase!=='lobby')return super.command(peer,msg)
      // Ignore already in-flight lobby actions after the host advances.
      if(['name','lock','back','kick','pick','ready','mode','start','end','finished','check'].includes(msg?.t)
        &&(this.phase==='lobby'||!['finished','check'].includes(msg.t)))return
    }
    if(msg?.t==='join'&&!peer.player){
      if(this.gathered&&this.players.length)return peer.reject('Join from Online Party to enter the waiting room.')
      if(msg.build!==build)return peer.reject('Different Astra build.')
      if(!Number.isInteger(msg.size)||msg.size<2||msg.size>4)return peer.reject('Choose 2 to 4 players.')
      if(this.players.length&&this.size!==msg.size)return peer.reject('Party size does not match the host.')
      const name=typeof msg.name==='string'?msg.name.normalize('NFC').trim().replace(/ +/g,' '):''
      if(!/^[\p{L}\p{M}\p{N} _.-]{1,20}$/u.test(name)||!/[\p{L}\p{N}]/u.test(name)||!this.nameAvailable(name))
        return peer.reject('Choose a unique name with 1 to 20 letters or numbers.')
      const map=msg.map===undefined?4:msg.map
      const chapter=map===3?msg.chapter:1
      if(![0,1,2,3,4].includes(map)||![1,2,3,4].includes(chapter))return peer.reject('Unknown ground or chapter.')
      if(this.players.length&&(this.map===3||map===3)&&
        (this.map!==map||this.chapter!==chapter))return peer.reject('Choose the same adventure chapter as the host.')
      if(this.players.length&&msg.map===undefined&&this.map!==4)return peer.reject('Update Nightward to play this ground.')
      if(!this.players.length){this.size=msg.size;this.step='gather';this.map=map;this.chapter=chapter}
      super.command(peer,{t:'join',build,name})
      if(!peer.player)return
      peer.player.canResume=msg.canResume===true
      // Reserve requested heroes, first preference in canonical seat order.
      peer.wish=Number.isInteger(msg.hero)&&msg.hero>=0&&msg.hero<4?msg.hero:-1
      if(this.players.length!==this.size)return
      const host=this.players[0].peer
      super.command(host,{t:'lock',count:this.size})
      super.command(host,{t:'mode',map:this.map,chapter:this.chapter})
      const taken=new Set()
      for(const p of this.players){
        const hero=p.peer.wish
        if(hero>=0&&!taken.has(hero)){
          super.command(p.peer,{t:'pick',hero})
          taken.add(hero)
        }
      }
      for(const p of this.players)super.command(p.peer,{t:'ready',ready:true})
      super.command(host,{t:'start'})
      // Native chapters share one input stream. Browser scene handoffs turn
      // off state comparisons for flight. Keep checks active through the run.
      this.scene=0
      return
    }
    if(msg?.t==='check'&&peer.player&&msg.run===this.run&&this.phase==='play')
      return this.checkState(peer,msg.tick,msg.digest)
    if(msg?.t==='finished'&&peer.player&&msg.run===this.run&&this.phase==='play'){
      // Every seat must consume the last frame before we drop the connection.
      peer.player.finished=true
      peer.player.invocation=undefined
      peer.player.castQueue=[]
      peer.player.input.fill(0)
      peer.player.input.writeInt8(-1,7)
      peer.player.heldCast=-1
      if(!this.endTimer)this.endTimer=setTimeout(()=>this.endParty(),10000).unref()
      if(this.players.every(p=>p.finished))this.endParty()
      return
    }
    if(!['loaded','leave'].includes(msg?.t))return peer.reject('Unsupported native command.')
    return super.command(peer,msg)
  }
  endParty(){
    this.lobby()
  }
  input(peer,data){
    if(peer.player?.finished)return
    if(!peer.player||data.length!==10||data.readInt8(7)<-1||data.readInt8(7)>9)return peer.reject('Invalid Astra controls.')
    // A counter flick shares the Use prompt field. Retain it through
    // neutral samples until broadcast, but never mix it with a Use prompt.
    if(this.phase==='play'){
      const flags=data.readUInt16LE(8), prior=peer.player.input.readUInt16LE(8)
      if(!(flags&2)){
        if(prior&2)data.writeUInt16LE(flags&~0x3c00,8)
        else if(!(flags&0x3c00))data.writeUInt16LE(flags|(prior&0x3c00),8)
      }
    }
    super.input(peer,data)
  }
  disconnect(peer,leave=false){
    // Returning to the title after reporting the terminal frame is safe.
    // Room's grace path keeps this seat's input neutral and preserves frame
    // width while the other clients catch up. The 10s finish deadline wins
    // over the seat grace window and lobby() clears all outstanding timers.
    if(this.phase==='play'&&peer.player?.finished)return super.disconnect(peer,false)
    // Only negotiated, unintentional outages are resumable. Older clients
    // and explicit leave commands retain the previous shutdown semantics.
    if(!leave&&!peer.explicitLeave&&this.phase==='play'&&peer.player?.canResume)return super.disconnect(peer,false)
    super.disconnect(peer,true)
  }
}
export function relay({key='',cert,tlsKey}={}){
  const tls=!!(cert&&tlsKey)
  if(tls&&!/^[A-Za-z0-9_-]{32,128}$/.test(key))throw Error('Set a private Astra party key of at least 32 random URL-safe characters.')
  const secret=Buffer.from(key)
  const room=new Expedition({build,graceMs:10000})
  const denied=(_,response)=>{response.writeHead(404);response.end()}
  const server=tls?https({cert,key:tlsKey,minVersion:'TLSv1.2'},denied):http(denied)
  const wss=new WebSocketServer({noServer:true,maxPayload:65536,perMessageDeflate:false})
  server.on('upgrade',(req,socket,head)=>{
    socket.on('error',()=>socket.destroy())
    const supplied=Buffer.from(req.headers['x-astra-key']??'')
    if(req.url!=='/online'||wss.clients.size>=8||req.headers['x-astra-client']!==build||
       (!tls&&req.socket.remoteAddress!=='127.0.0.1')||supplied.length!==secret.length||!timingSafeEqual(supplied,secret)){
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      return
    }
    socket.setNoDelay(true)
    wss.handleUpgrade(req,socket,head,ws=>{
      const peer=new Peer(ws,room,Infinity,socket)
      // A close frame may overtake the final queued UE text command.
      ws.prependOnceListener('close',code=>{
        if(code===4001)peer.explicitLeave=true
        if(code===4002&&peer.player&&room.phase==='play')
          room.command(peer,{t:'finished',run:room.run})
      })
    })
  })
  return {server,room,close:()=>{for(const ws of wss.clients)ws.terminate();server.close();wss.close()}}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const host=process.env.ASTRA_BIND||'127.0.0.1',port=Number(process.env.ASTRA_PORT||8488)
  const remote=host!=='127.0.0.1'
  if(remote&&!(process.env.ASTRA_TLS_CERT&&process.env.ASTRA_TLS_KEY))throw Error('A non-loopback listener requires TLS certificate, private key and ASTRA_PARTY_KEY.')
  const endpoint=relay(remote?{cert:readFileSync(process.env.ASTRA_TLS_CERT),tlsKey:readFileSync(process.env.ASTRA_TLS_KEY),key:process.env.ASTRA_PARTY_KEY}:{})
  endpoint.server.listen(port,host,()=>console.log('Astra listening at %s://%s:%d/online',remote?'wss':'ws',host,port))
}
