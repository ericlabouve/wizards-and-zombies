import assert from 'node:assert/strict'
import test from 'node:test'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {WebSocket} from 'ws'
import {relay} from './server.mjs'

const build='astral-15'
async function waiting(predicate,message){
  for(let i=0;i<300;i++){
    const v=predicate()
    if(v)return v
    await delay(5)
  }
  assert.fail(message)
}
async function setup(t){
  const app=relay()
  t.after(()=>app.close())
  app.server.listen(0,'127.0.0.1')
  await once(app.server,'listening')
  const url='ws://127.0.0.1:'+app.server.address().port+'/online'
  const connect=async(name,extra={})=>{
    const socket=new WebSocket(url,{headers:{'X-Astra-Client':build}})
    const p={socket,frames:0,errors:[],send:(type,data)=>socket.send(JSON.stringify({t:type,...data}))}
    socket.on('message',(bytes,binary)=>{
      if(binary){p.frames++;return}
      const m=JSON.parse(bytes)
      if(m.t==='error')p.errors.push(m.message)
      p[m.t]=m
    })
    await once(socket,'open')
    p.send('gather',{build,name,canResume:true,...extra})
    await waiting(()=>p.room||p.errors.length,'relay did not reply')
    return p
  }
  return {connect,r:app.room}
}

test('gather, lock, assign, launch, finish and replay with the same four sockets',async t=>{
  const {connect,r}=await setup(t)
  const players=[]
  for(const name of ['Dune','Hearth','Tide','Rook'])players.push(await connect(name))
  const [a,b,c,d]=players
  const ids=players.map(p=>p.welcome.id)
  await waiting(()=>a.room.players.length===4,'four guests')
  assert.equal(a.room.host,ids[0])
  b.send('lock',{count:4})
  await waiting(()=>b.errors.length,'only host may lock')
  a.send('lock',{count:3})
  await waiting(()=>a.errors.length,'outdated count')
  assert.equal(r.step,'gather')
  a.send('lock',{count:4})
  await waiting(()=>d.room.step==='mode','mode')
  for(let game=1;game<=2;game++){
    a.send('mode',{map:game===1?3:1,chapter:game===1?2:1})
    await waiting(()=>players.every(p=>p.room.step==='choose'),'selection')
    b.send('pick',{hero:3})
    b.send('ready',{ready:true})
    await waiting(()=>a.room.players[1].ready,'ready propagated')
    c.send('pick',{hero:3})
    await waiting(()=>c.errors.length===game,'ready hero protected')
    assert.equal(r.players[1].hero,3)
    if(game===1){
      a.send('start',{force:true})
    }else{
      for(const p of [a,c,d])p.send('ready',{ready:true})
      await waiting(()=>a.room.players.every(p=>p.ready),'vote ready')
      a.send('start')
    }
    await waiting(()=>players.every(p=>p.room.phase==='loading'),'loading')
    const run=a.room.run
    assert.equal(run,game)
    assert.equal(r.scene,0)
    for(const p of [a,b,c])p.send('loaded',{run})
    await waiting(()=>r.players[2].ready,'load barrier')
    assert.equal(r.phase,'loading')
    d.send('loaded',{run})
    await waiting(()=>players.every(p=>p.room.phase==='play'&&p.frames>=game),'all in play')
    if(game===1){
      for(const p of players)p.send('finished',{run})
    }else{
      b.send('end',{run});await delay(30)
      assert.equal(r.phase,'play')
      a.send('end',{run})
    }
    await waiting(()=>players.every(p=>p.room.phase==='lobby'&&p.room.step==='mode'),'party retained')
    assert.deepEqual(r.players.map(p=>p.id),ids)
    assert.ok(r.players.every(p=>!p.finished&&!p.ready))
  }
})

test('membership changes and protocol isolation',async t=>{
  const {connect,r}=await setup(t)
  const a=await connect('Wind')
  a.send('lock',{count:1})
  await waiting(()=>a.errors.length,'lone lock')
  const fake=await connect('Bad',{t:'join',size:2})
  assert.equal(fake.errors.length,1)
  const b=await connect('Earth')
  const c=await connect('Water')
  b.send('kick',{id:c.welcome.id})
  await waiting(()=>b.errors.length,'non-host kick')
  a.send('kick',{id:c.welcome.id})
  await waiting(()=>c.kicked&&a.room.players.length===2,'kick')
  b.send('name',{name:'Moon'})
  await waiting(()=>a.room.players[1].name==='Moon','rename')
  a.send('lock',{count:2})
  await waiting(()=>b.room.step==='mode','lock')
  const intruder=await connect('Quill')
  assert.equal(intruder.errors.length,1)
  a.send('leave')
  await waiting(()=>b.room.host===b.welcome.id&&r.step==='gather','host succession')
  b.send('leave')
  await waiting(()=>r.players.length===0&&!r.gathered,'release party')
})
