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
const build='astral-3'
const options={headers:{'X-Astra-Client':build}}
const send=(sock,msg)=>sock.send(JSON.stringify(msg))
async function exercise(size,binary,ending){
  const room=relay(), clients=[], probes=[]
  try{
    room.server.listen(0,'127.0.0.1')
    await once(room.server,'listening')
    const url='ws://127.0.0.1:'+room.server.address().port+'/online'
    await assert.rejects(once(new WebSocket(url),'open'),/403/)
    const output=await Promise.all(Array.from({length:size},(_,i)=>new Promise((resolve,reject)=>{
      const socket=new WebSocket(url,options)
      clients.push(socket)
      const name='Player'+(i+1)
      const history=[]
      let loaded=false, probe, outgoing=Buffer.alloc(0), sent=0
      socket.on('error',reject)
      socket.on('open',()=>send(socket,{t:'join',name,size,hero:3,build}))
      socket.on('close',()=>reject(Error('closed early')))
      socket.on('message',(data,isBinary)=>{
        if(isBinary){
          if(history.length>=frames)return
          if(!probe||data.length!==4+10*size||data.readUInt32LE(0)!==history.length+1)return reject(Error('Frame gap'))
          history.push(data)
          probe.stdin.write(data)
          return
        }
        const msg=JSON.parse(data)
        if(msg.t==='error'||msg.t==='repair')return reject(Error(msg.message||msg.t))
        if(msg.t!=='room')return
        if(msg.phase==='loading'&&!loaded){
          loaded=true
          send(socket,{t:'loaded',run:msg.run})
        }
        if(msg.phase!=='play'||probe)return
        const heroes=msg.players.map(p=>p.hero)
        if(heroes[0]!==3||new Set(heroes).size!==size||msg.map!==4)return reject(Error('Wrong roster'))
        const seat=msg.players.findIndex(p=>p.name===name)
        probe=spawn(binary,[seat,msg.seed,frames,...heroes].map(String),{stdio:['pipe','pipe','inherit']})
        probes.push(probe)
        probe.on('error',reject)
        probe.stdin.on('error',reject)
        probe.stdout.on('data',bytes=>{
          outgoing=Buffer.concat([outgoing,bytes])
          while(outgoing.length>=10&&sent<frames){
            socket.send(outgoing.subarray(0,10))
            outgoing=outgoing.subarray(10)
            sent++
          }
        })
        probe.on('close',code=>{
          if(code!==0||outgoing.length!==4)return reject(Error('Native probe failed: '+code))
          const digest=outgoing.readUInt32LE(0)
          send(socket,{t:'check',run:msg.run,tick:frames,digest})
          resolve({digest,history})
        })
      })
    })))
    for(const peer of output){
      assert.deepEqual(peer,output[0])
      for(let i=0;i<size;i++)assert.ok(peer.history.some(b=>b.readUInt16LE(4+i*10)>100))
    }
    for(let i=0;i<100&&room.room.checks.get(frames)?.values.size!==size;i++)await new Promise(r=>setTimeout(r,10))
    const check=room.room.checks.get(frames)
    assert.equal(check?.values.size,size)
    assert.equal(check.repaired,false)
    console.log(ending+': '+size+' seats, '+frames+' identical frames, state '+output[0].digest.toString(16))
    const rejected=new WebSocket(url,options)
    rejected.on('open',()=>send(rejected,{t:'join',size,name:'Extra',build}))
    await once(rejected,'close')
    assert.equal(room.room.phase,'play')
    const closed=Promise.all(clients.map(ws=>once(ws,'close')))
    const finish=ws=>send(ws,{t:'finished',run:room.room.run})
    if(ending==='abandon')clients[0].close()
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
    if(ending==='timeout')assert.ok(elapsed>8000&&elapsed<12000,'finish grace must expire')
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
      exercise(4,binary,'return'),exercise(2,binary,'timeout')
    ])
  }finally{rmSync(temp,{recursive:true,force:true})}
})
