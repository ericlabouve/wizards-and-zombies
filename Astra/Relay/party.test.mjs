// Exercise the actual relay plus independent native clients, on loopback only.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {tmpdir} from 'node:os'
import {mkdtempSync,rmSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {once} from 'node:events'
import {WebSocket} from 'ws'
import {relay} from './server.mjs'
const frames=150
const build='astral-16'
const options={headers:{'X-Astra-Client':build}}
const send=(sock,msg)=>sock.send(JSON.stringify(msg))
async function exercise(size,binary,ending,ground=4,chapter=1){
  const room=relay(), clients=[], probes=[]
  try{
    room.server.listen(0,'127.0.0.1')
    await once(room.server,'listening')
    const url='ws://127.0.0.1:'+room.server.address().port+'/online'
    await assert.rejects(once(new WebSocket(url),'open'),/403/)
    const output=await Promise.all(Array.from({length:size},(_,i)=>new Promise((resolve,reject)=>{
      let socket,token,run,dropped=false,resumed=false,retrying=false
      const name='Player'+(i+1)
      const history=[]
      let loaded=false, probe, outgoing=Buffer.alloc(0), sent=0
      function bind(){
        socket=clients[i]=new WebSocket(url,options)
        socket.on('error',reject)
        socket.on('open',()=>send(socket,dropped?{t:'resume',token,run,tick:history.length,build}:{t:'join',name,size,hero:3,build,map:ground===4?undefined:ground,chapter,canResume:['resume','grace'].includes(ending)}))
        socket.on('close',()=>{if(dropped&&!resumed&&history.length===30&&!retrying){retrying=true;setTimeout(bind,600)}else reject(Error('closed early'))})
        socket.on('message',(data,isBinary)=>{
          if(isBinary){
            if(history.length>=frames)return
            if(!probe||data.length!==4+10*size||data.readUInt32LE(0)!==history.length+1)return reject(Error('Frame gap'))
            history.push(data)
            probe.stdin.write(data)
            if(ending==='resume'&&!i&&history.length===30){dropped=true;socket.terminate()}
            return
          }
          const msg=JSON.parse(data)
          if(msg.t==='welcome')token=msg.token
          if(msg.t==='resumed'){
            if(!dropped||msg.run!==run||msg.tick!==history.length||msg.tick<35)return reject(Error('Incomplete replay'))
            resumed=true
          }
          if(msg.t==='error'||msg.t==='repair')return reject(Error(msg.message||msg.t))
          if(msg.t!=='room')return
          if(msg.phase==='loading'&&!loaded){
            run=msg.run;loaded=true
            send(socket,{t:'loaded',run:msg.run})
          }
          if(msg.phase!=='play'||probe)return
          const heroes=msg.players.map(p=>p.hero)
          if(heroes[0]!==3||new Set(heroes).size!==size||msg.map!==ground||msg.chapter!==chapter)return reject(Error('Wrong roster'))
          const seat=msg.players.findIndex(p=>p.name===name)
          probe=spawn(binary,[seat,msg.seed,frames,...heroes].map(String),{env:{...process.env,ASTRA_PROBE_GROUND:String(msg.map),ASTRA_PROBE_CHAPTER:String(msg.chapter)},stdio:['pipe','pipe','inherit']})
          probes.push(probe)
          probe.on('error',reject)
          probe.stdin.on('error',reject)
          probe.stdout.on('data',bytes=>{
            outgoing=Buffer.concat([outgoing,bytes])
            while(outgoing.length>=10&&sent<frames){
              if(socket.readyState===1&&(!dropped||resumed))socket.send(outgoing.subarray(0,10))
              outgoing=outgoing.subarray(10)
              sent++
            }
          })
          probe.on('close',code=>{
            if(code!==0||outgoing.length!==4)return reject(Error('Native probe failed: '+code))
            if(dropped&&(!resumed||!history.slice(30,60).some(b=>b.readUInt16LE(6+10*seat)===0&&b.readInt8(11+10*seat)===-1&&b.readUInt16LE(12+10*seat)===0)))return reject(Error('No neutral frames'))
            const digest=outgoing.readUInt32LE(0)
            send(socket,{t:'check',run:msg.run,tick:frames,digest})
            resolve({digest,history})
          })
        })
      }
      bind()
    })))
    for(const peer of output){
      assert.deepEqual(peer,output[0])
      for(let i=0;i<size;i++)assert.ok(peer.history.some(b=>b.readUInt16LE(4+i*10)>100))
    }
    for(let i=0;i<100&&room.room.checks.get(frames)?.values.size!==size;i++)await new Promise(r=>setTimeout(r,10))
    const check=room.room.checks.get(frames)
    assert.equal(check?.values.size,size)
    assert.equal(check.repaired,false)
    console.log(ending+' map '+ground+' chapter '+chapter+': '+size+' seats, '+frames+' identical frames, state '+output[0].digest.toString(16))
    const rejected=new WebSocket(url,options)
    rejected.on('open',()=>send(rejected,{t:'join',size,name:'Extra',build}))
    await once(rejected,'close')
    assert.equal(room.room.phase,'play')
    const closed=Promise.all(clients.map(ws=>once(ws,'close')))
    const finish=ws=>send(ws,{t:'finished',run:room.room.run})
    if(ending==='abandon')clients[0].close()
    else if(ending==='resume')clients[0].close(4001)
    else if(ending==='grace'){room.room.graceMs=350;clients[0].terminate()}
    else{
      finish(clients[0])
      if(ending!=='together'){
        // A faster client presses Return before its friends see the credits.
        // Its seat must remain in every frame until the final acknowledgement.
        const left=once(clients[0],'close')
        clients[0].close()
        await left
        for(let i=0;i<100&&room.room.players[0]?.peer;i++)await new Promise(r=>setTimeout(r,10))
        assert.equal(room.room.phase,'play')
        assert.equal(room.room.players.length,size)
        assert.equal(room.room.players[0].peer,null)
        assert.equal(room.room.players[0].finished,true)
        const detached=room.room.tick
        for(;;){
          const [frame,isBinary]=await once(clients[1],'message')
          if(!isBinary||frame.readUInt32LE(0)<=detached)continue
          assert.equal(frame.length,4+size*10)
          assert.equal(frame.readUInt16LE(6),0)
          assert.equal(frame.readInt8(11),-1)
          assert.equal(frame.readUInt16LE(12),0)
          break
        }
      }
      assert.equal(room.room.phase,'play')
      if(ending!=='timeout')clients.slice(1).forEach(finish)
    }
    const deadline=performance.now()
    await closed
    const elapsed=performance.now()-deadline
    if(ending==='grace')assert.ok(elapsed>=300&&elapsed<2000,'orphaned seat should expire')
    else if(ending==='timeout')assert.ok(elapsed>8000&&elapsed<12000,'finish grace must expire')
    else assert.ok(elapsed<2000,'no waiting for timeout after acknowledgement or abandonment')
    assert.equal(room.room.phase,'lobby')
    assert.equal(room.room.endTimer,null)
  }finally{
    for(const socket of clients)socket.terminate()
    for(const child of probes)child.kill()
    room.close()
  }
}
test('2, 3 and 4 native seats agree through a complete relay check',{timeout:25000},async()=>{
  const temp=mkdtempSync(tmpdir()+'/astra-relay-')
  try{
    const binary=temp+'/probe'
    execFileSync(process.env.CXX||'c++',['-std=c++17','-O2',fileURLToPath(new URL('./probe.cpp',import.meta.url)),'-o',binary])
    await Promise.all([
      exercise(2,binary,'together'),exercise(3,binary,'abandon'),
      exercise(4,binary,'return'),exercise(2,binary,'timeout'),
      exercise(4,binary,'resume'),exercise(2,binary,'grace'),
      ...[0,1,2].map(ground=>exercise(4,binary,'together',ground)),
      ...[1,2,3,4].map(chapter=>exercise(4,binary,chapter===2?'resume':'together',3,chapter))
    ])
  }finally{rmSync(temp,{recursive:true,force:true})}
})

// Drive the actual room directly to place transport failures on precise
// simulation boundaries without relying on wall-clock scheduling.
function seats(t,loading=false){
  const group=relay(),room=group.room
  const peer=()=>({
    transport:{cork(){},uncork(){}},messages:[],
    send(value){this.messages.push(value)},
    reject(reason){this.rejected=reason},
    socket:{close(){this.closing=true},terminate(){this.terminated=true}}
  })
  t.after(()=>{room.lobby();group.close()})
  function start(){
    const pair=[peer(),peer()]
    pair.forEach((p,i)=>room.command(p,{t:'join',name:'Player'+i,size:2,build,canResume:true}))
    if(!loading)pair.forEach(p=>room.command(p,{t:'loaded',run:room.run}))
    clearTimeout(room.timer)
    return pair
  }
  const [a,b]=start()
  const token=a.player.token,run=room.run
  const resume=fields=>{
    const next=peer()
    room.command(next,{t:'resume',token,run,tick:room.tick,build,...fields})
    return next
  }
  return {room,a,b,resume,start}
}

test('held charge survives empty ticks, only explicit release casts, stale input cancels',t=>{
  const {room,a,b}=seats(t)
  let seq=0
  function sendInput(slot,flags){
    const b=Buffer.alloc(10)
    b.writeUInt16LE(++seq,0)
    b.writeInt8(slot,7)
    b.writeUInt16LE(flags,8)
    room.input(a,b)
    assert.equal(a.rejected,undefined)
  }
  function expectInput(slot,flags,later=0){
    room.broadcast(performance.now()+later)
    const frame=b.messages.at(-1)
    assert.equal(frame.readInt8(11),slot)
    assert.equal(frame.readUInt16LE(12),flags)
  }
  sendInput(-1,16)
  expectInput(-1,16)
  expectInput(-1,16)
  sendInput(-1,16)
  sendInput(0,0)
  sendInput(-1,0)
  expectInput(0,0)
  expectInput(-1,0)
  sendInput(-1,16)
  expectInput(-1,16)
  expectInput(-1,0,300)
  sendInput(-1,16)
  room.disconnect(a)
  room.broadcast(performance.now())
  assert.equal(b.messages.at(-1).readInt8(11),-1)
  assert.equal(b.messages.at(-1).readUInt16LE(12),0)
})

test('stale clients cannot steal a seat and a half-open transport cannot evict its replacement',t=>{
  const {room,a,b,resume}=seats(t)
  for(let i=0;i<241;i++)room.broadcast(performance.now())
  const original=a.player
  for(const fields of [{tick:0},{tick:242},{run:0},{token:'expired'},{build:'wrong'}]){
    assert.ok(resume(fields).rejected)
    assert.equal(original.peer,a)
  }
  const next=resume({tick:1})
  assert.equal(next.player,original)
  assert.equal(a.socket.terminated,true)
  assert.equal(next.messages.filter(Buffer.isBuffer).length,240)
  assert.deepEqual(next.messages.at(-1),{t:'resumed',run:room.run,tick:241})
  room.disconnect(a)
  assert.equal(room.phase,'play')
  assert.equal(original.peer,next)
  room.command(b,{t:'leave'})
  assert.equal(room.players.length,0)
})

test('a frame check lost on disconnect is required and compared when resuming',t=>{
  const {room,a,b,resume}=seats(t)
  for(let i=0;i<157;i++)room.broadcast(performance.now())
  const digest=0xdeadbeef
  room.command(b,{t:'check',tick:150,run:room.run,digest})
  room.disconnect(a)
  assert.ok(resume({tick:150}).rejected)
  assert.ok(resume({tick:150,digest:-1}).rejected)
  const next=resume({tick:150,digest})
  assert.equal(next.messages.filter(Buffer.isBuffer).length,7)
  assert.equal(room.checks.get(150).values.size,2)
  assert.equal(room.checks.get(150).repaired,false)
  assert.ok(resume({digest:0}).rejected)
  assert.equal(room.players[0].peer,next)
})

test('a mismatched recovery digest ends every seat without a silent replay',t=>{
  const {room,a,b,resume}=seats(t)
  for(let i=0;i<150;i++)room.broadcast(performance.now())
  room.command(b,{t:'check',tick:150,run:room.run,digest:0})
  room.disconnect(a)
  const next=resume({digest:1})
  assert.ok(next.messages.some(m=>m.t==='repair'))
  assert.ok(!next.messages.some(m=>m.t==='resumed'))
  assert.equal(room.phase,'lobby')
  assert.equal(room.players.length,0)
  assert.equal(next.socket.closing,true)
  assert.equal(b.socket.closing,true)
})

test('loading timeout releases the entire roster before delayed close callbacks',t=>{
  const {room,a,b,start}=seats(t,true)
  assert.equal(room.phase,'loading')
  room.lobby('Loading timed out.')
  assert.equal(room.players.length,0)
  assert.equal(a.socket.closing,true)
  assert.equal(b.socket.closing,true)
  const fresh=start()
  room.disconnect(a)
  room.disconnect(b)
  assert.equal(room.phase,'loading')
  assert.deepEqual(room.players.map(p=>p.peer),fresh)
})

test('a dodge, parry and target switch survive packet coalescing exactly once',t=>{
  const {room,a,b}=seats(t)
  let seq=0
  function input(flags){
    const data=Buffer.alloc(10)
    data.writeUInt16LE(++seq)
    data.writeInt8(-1,7)
    data.writeUInt16LE(flags,8)
    room.input(a,data)
    assert.equal(a.rejected,undefined)
  }
  function next(){
    room.broadcast(performance.now())
    return b.messages.at(-1).readUInt16LE(12)
  }
  input(32|0x4000)
  input(64|0x8000)
  input(4)
  assert.equal(next(),4|32|64|0x8000)
  assert.equal(next(),4)
  input(2|(15<<10))
  input(0xc000|16)
  assert.equal(next(),0xc000|16|2|(15<<10))
  assert.equal(next(),16)
  input(3<<10)
  input(0)
  assert.equal(next(),3<<10)
  assert.equal(next(),0)
  for(const pair of [[1<<10,2|(4<<10)],[2|(4<<10),1<<10]]){
    pair.forEach(input)
    assert.equal(next(),2|(4<<10))
    assert.equal(next(),0)
  }
})
