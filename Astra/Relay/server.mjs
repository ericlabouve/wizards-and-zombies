// Isolated Astra relay. Use Nightward's exact room, fixed clock, rate limits,
// input merging and state checks. This listener never serves browser assets.
import {Room,Peer} from '../../Server/room.mjs'
import {WebSocketServer} from 'ws'
import {createServer as http} from 'node:http'
import {createServer as https} from 'node:https'
import {readFileSync} from 'node:fs'
import {timingSafeEqual} from 'node:crypto'
import {pathToFileURL} from 'node:url'

const build='astral-3'
class Expedition extends Room {
  command(peer,msg){
    if(msg?.t==='join'&&!peer.player){
      if(msg.build!==build)return peer.reject('Different Astra build.')
      if(!Number.isInteger(msg.size)||msg.size<2||msg.size>4)return peer.reject('Choose 2 to 4 players.')
      if(this.players.length&&this.size!==msg.size)return peer.reject('Party size does not match the host.')
      const name=typeof msg.name==='string'?msg.name.normalize('NFC').trim().replace(/ +/g,' '):''
      if(!/^[\p{L}\p{M}\p{N} _.-]{1,20}$/u.test(name)||!/[\p{L}\p{N}]/u.test(name)||!this.nameAvailable(name))
        return peer.reject('Choose a unique name with 1 to 20 letters or numbers.')
      if(!this.players.length){this.size=msg.size;this.step='gather'}
      super.command(peer,{t:'join',build,name})
      if(!peer.player)return
      // Reserve requested heroes, first preference in canonical seat order.
      peer.wish=Number.isInteger(msg.hero)&&msg.hero>=0&&msg.hero<4?msg.hero:-1
      if(this.players.length!==this.size)return
      const host=this.players[0].peer
      super.command(host,{t:'lock',count:this.size})
      super.command(host,{t:'mode',map:4,chapter:1})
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
      return
    }
    if(msg?.t==='check'&&peer.player&&msg.run===this.run&&this.phase==='play')
      return this.checkState(peer,msg.tick,msg.digest)
    if(msg?.t==='finished'&&peer.player&&msg.run===this.run&&this.phase==='play'){
      // Every seat must consume the last frame before we drop the connection.
      peer.player.finished=true
      if(!this.endTimer)this.endTimer=setTimeout(()=>this.endParty(),10000).unref()
      if(this.players.every(p=>p.finished))this.endParty()
      return
    }
    if(!['loaded','leave'].includes(msg?.t))return peer.reject('Unsupported native command.')
    return super.command(peer,msg)
  }
  endParty(){
    clearTimeout(this.endTimer)
    this.endTimer=null
    this.lobby()
    for(const p of this.players)p.peer?.socket.close(1000,'Run complete')
  }
  input(peer,data){
    if(peer.player?.finished)return
    if(!peer.player||data.length!==10||data.readInt8(7)<-1||data.readInt8(7)>9||(data.readUInt16LE(8)&~0x3f8f))return peer.reject('Invalid Astra controls.')
    super.input(peer,data)
  }
  disconnect(peer){
    // Returning to the title after reporting the terminal frame is safe.
    // Room's grace path keeps this seat's input neutral and preserves frame
    // width while the other clients catch up. The 10s finish deadline wins
    // over the 30s grace window and lobby() clears all outstanding timers.
    if(this.phase==='play'&&peer.player?.finished)return super.disconnect(peer,false)
    // An unfinished player's departure still abandons the run for everyone.
    const active=!!peer.player&&this.phase!=='lobby'
    if(active){
      clearTimeout(this.endTimer)
      this.endTimer=null
    }
    super.disconnect(peer,true)
    if(active)for(const p of this.players)p.peer?.socket.close(1000,'Run ended')
  }
}
export function relay({key='',cert,tlsKey}={}){
  const tls=!!(cert&&tlsKey)
  if(tls&&!/^[A-Za-z0-9_-]{32,128}$/.test(key))throw Error('Set a private Astra party key of at least 32 random URL-safe characters.')
  const secret=Buffer.from(key)
  const room=new Expedition({build})
  const denied=(_,response)=>{response.writeHead(404);response.end()}
  const server=tls?https({cert,key:tlsKey,minVersion:'TLSv1.2'},denied):http(denied)
  const wss=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false})
  server.on('upgrade',(req,socket,head)=>{
    socket.on('error',()=>socket.destroy())
    const supplied=Buffer.from(req.headers['x-astra-key']??'')
    if(req.url!=='/online'||wss.clients.size>=8||req.headers['x-astra-client']!==build||
       (!tls&&req.socket.remoteAddress!=='127.0.0.1')||supplied.length!==secret.length||!timingSafeEqual(supplied,secret)){
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      return
    }
    socket.setNoDelay(true)
    wss.handleUpgrade(req,socket,head,ws=>new Peer(ws,room,Infinity,socket))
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
