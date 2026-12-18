// Run on two Macs through a private loopback tunnel. No production address,
// credentials or saved profiles. The host only ever interrupts its own test.
import {relay} from './server.mjs'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {once} from 'node:events'
import {resolve} from 'node:path'
import {accessSync,constants} from 'node:fs'

const [role,app,portString,mode='recovery']=process.argv.slice(2)
const port=Number(portString)
if(!['host','guest'].includes(role)||!app||!Number.isInteger(port)||port<1024||port>65535||!['recovery','baseline'].includes(mode))
  throw Error('Usage: node pair-probe.mjs host|guest /path/to/Astral.app port [baseline|recovery]')
const exe=resolve(app,'Contents/MacOS/Astral')
accessSync(exe,constants.X_OK)
const isHost=role==='host',name=isHost?'ben':'alice',group=isHost?relay():null
if(group){
  group.server.listen(port,'127.0.0.1')
  await once(group.server,'listening')
  console.log('READY')
}
const child=spawn(exe,['-windowed','-ForceRes','-ResX=864','-ResY=540','-WinY=92','-WinX=24',
  '-abslog='+resolve('exercise-'+name+'.log'),'-nosplash','-unattended','-stdout','-FullStdOutLogOutput',
  '-NoSound','-MenuTrial='+name,'-ExerciseShot='+resolve(mode+'-'+name+'.png'),'-PartyExercise','-ExecCmds=t.MaxFPS 60,t.IdleWhenNotForeground 0'],
  {env:{...process.env,ASTRA_PARTY_URL:'ws://127.0.0.1:'+port+'/online'},stdio:['ignore','pipe','pipe']})
let stopping=false,done=false,recovered=false,started=0,frame=0,common=0
const drops=mode==='baseline'?[]:[[451,'alice'],[789,'ben']],samples=new Map(),seen=new Set()
function finish(ok,why){
  if(stopping)return
  stopping=true
  console.log(ok?'PASS':'FAIL',role,why)
  process.exitCode=ok?0:1
  if(child.exitCode===null&&child.signalCode===null)child.kill()
  setTimeout(()=>{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL')},2500).unref()
  if(group&&ok){
    // Tell both seats the run ended before closing the test listener.
    // A bare socket termination would trigger another recovery attempt.
    group.room.endParty()
    setTimeout(()=>group.close(),750)
  }else group?.close()
  clearTimeout(deadline)
  clearInterval(monitor)
  const totals=new Map()
  for(const [tcp,s] of counters){
    const b=totals.get(s.name)??[0,0]
    b[0]+=tcp.bytesRead-s.up
    b[1]+=tcp.bytesWritten-s.down
    totals.set(s.name,b)
  }
  for(const [n,b] of totals)console.log('WebSocket bytes',n,'up',b[0],'down',b[1])
  for(const [n,values] of samples){
    values.sort((a,b)=>a-b)
    console.log('WebSocket RTT ms',n,'n',values.length,'median',values[Math.floor(values.length*.5)]?.toFixed(1),'p95',values[Math.ceil(values.length*.95)-1]?.toFixed(1))
  }
}
const deadline=setTimeout(()=>finish(false,'timeout'),125000)
for(const signal of ['SIGINT','SIGTERM','SIGHUP'])process.on(signal,()=>finish(false,signal))
child.on('error',e=>finish(false,e.message))
child.on('exit',(c,s)=>{if(!stopping)finish(false,'unexpected exit '+(c??s))})
let nextPing=30
const counters=new Map()
const monitor=setInterval(()=>{
  if(!group||stopping)return
  const room=group.room
  if(room.phase!=='play')return
  if(!started)started=performance.now()
  for(const player of room.players){
    const tcp=player.peer?.transport
    if(tcp&&!counters.has(tcp))counters.set(tcp,{name:player.name,up:tcp.bytesRead,down:tcp.bytesWritten})
  }
  if(drops.length&&room.tick>=drops[0][0]){
    const target=room.players.find(p=>p.name===drops[0][1])
    if(target?.peer){
      console.log('Interrupting',target.name,'tick',room.tick)
      drops.shift()
      target.peer.socket.terminate()
    }
  }
  if(room.tick>=nextPing){
    nextPing+=30
    for(const p of room.players){
      const ws=p.peer?.socket
      if(!ws||ws.readyState!==1)continue
      const t=performance.now(),key=Buffer.from(String(room.tick))
      function reply(data){
        if(!key.equals(data))return
        ws.off('pong',reply)
        if(!samples.has(p.name))samples.set(p.name,[])
        samples.get(p.name).push(performance.now()-t)
      }
      ws.on('pong',reply)
      ws.ping(key)
      setTimeout(()=>ws.off('pong',reply),2000).unref()
    }
  }
  for(const [tick,check] of room.checks){
    if(seen.has(tick)||check.values.size!==2)continue
    if(new Set(check.values.values()).size!==1)return finish(false,'mismatched states')
    seen.add(tick)
    common=tick
    console.log('Both seats verified',tick,'elapsed ms',Math.round(performance.now()-started))
  }
  if(done&&common>=1500&&seen.size>=10&&!drops.length)finish(true,'10 matching checkpoints')
},25)
for(const stream of [child.stdout,child.stderr]){
  createInterface({input:stream}).on('line',line=>{
    if(stopping)return
    if(/ASTRA PARTY|ASTRA EXERCISE|Fatal error|Error:/.test(line))console.log(line.slice(-250))
    if(line.includes('ASTRA PARTY | restored seat'))recovered=true
    const hit=line.match(/ASTRA PARTY \| frame (\d+) \| state ([0-9a-f]{8})/)
    if(hit){
      frame=Number(hit[1])
      if(frame>=1500&&!done){
        done=true
        if(mode==='recovery'&&!recovered)return finish(false,'missing seat restoration')
        // The guest waits for the host to verify both final reports.
        if(!group)setTimeout(()=>finish(true,'completed 1500 frames'),2000)
      }
    }
    if(!done&&/ASTRA PARTY \| (Party |Lost |Connection |Simulation |The party|This crossing|The previous)/.test(line))finish(false,'early disconnect')
  })
}
