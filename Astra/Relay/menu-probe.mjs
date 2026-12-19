// Run explicitly after packaging on macOS. These are two actual game processes.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import {resolve as pathResolve} from 'node:path'
import {relay} from './server.mjs'
import assert from 'node:assert/strict'
import {test} from 'node:test'
const output=pathResolve(process.env.ASTRA_OUTPUT||fileURLToPath(new URL('../../.web-build/Astra',import.meta.url)))
const exe=pathResolve(output,'Astral.app/Contents/MacOS/Astral')
test('two menu clients reach the same checkpoint',{skip:process.platform!=='darwin'},async()=>{
  const group=relay(), children=[]
  const map=Number(process.env.ASTRA_TEST_MAP??4)
  const chapter=Number(process.env.ASTRA_TEST_CHAPTER??1)
  assert.ok([0,1,2,3,4].includes(map)&&[1,2,3,4].includes(chapter))
  const reconnect=process.env.ASTRA_TEST_RECONNECT==='1'
  const stall=reconnect&&process.env.ASTRA_TEST_STALL==='1'
  const checkpoint=stall?300:150
  let stalled,release,backlog=0
  let timer,dropped=false,restored=false,panel=false
  try{
    group.server.listen(0,'127.0.0.1')
    await once(group.server,'listening')
    const url='ws://127.0.0.1:'+group.server.address().port+'/online'
    if(reconnect)timer=setInterval(()=>{
      if(group.room.phase!=='play'||group.room.tick<45||dropped)return
      const player=group.room.players[0]
      if(!player?.peer)return
      dropped=true
      console.log('Dropping first seat at',group.room.tick)
      // Simulate a client stuck compiling GPU pipelines while the other
      // seat advances. Exercise the long replay without delaying the relay.
      if(stall){
        stalled=children[player.name==='ben'?1:0]
        stalled.kill('SIGSTOP')
        release=setTimeout(()=>stalled.kill('SIGCONT'),5200)
      }
      player.peer.socket.terminate()
    },20)
    const states=await Promise.all(['alice','ben'].map(name=>new Promise((resolve,reject)=>{
      const child=spawn(exe,['-windowed','-ForceRes','-ResX=704','-ResY=432','-WinY=92','-WinX='+(name==='alice'?24:744),'-abslog='+pathResolve(output,name+'.log'),'-nosplash','-unattended','-stdout',
        '-FullStdOutLogOutput','-NoSound','-PartyExercise','-PartyMap='+map,'-PartyChapter='+chapter,'-PanelProbe','-Plates='+output,'-MenuTrial='+name,'-ExecCmds=t.MaxFPS 45,t.IdleWhenNotForeground 0'],
        {env:{...process.env,ASTRA_PARTY_URL:url},stdio:['ignore','pipe','pipe']})
      children.push(child)
      const timeout=setTimeout(()=>reject(Error('Timeout joining the party from '+name)),90000)
      child.once('error',reject)
      child.once('exit',()=>{clearTimeout(timeout);reject(Error(name+' exited early'))})
      let tail=''
      function inspect(block){
        tail=(tail+block).slice(-16384)
        if(/ASTRA PARTY . (Party |Lost |Connection |Simulation )/.test(tail))reject(Error(name+' disconnected before frame '+checkpoint))
        const replay=tail.match(/ASTRA PARTY [|] restored seat 1 from (\d+) through (\d+)/)
        if(replay){restored=true;backlog=Number(replay[2])-Number(replay[1])}
        if(tail.includes('ASTRA PANEL online return passed'))panel=true
        const match=tail.match(new RegExp('ASTRA PARTY [|] frame '+checkpoint+' [|] state ([0-9a-f]{8})'))
        if(match){clearTimeout(timeout);resolve(match[1])}
      }
      child.stdout.on('data',inspect)
      child.stderr.on('data',inspect)
    })))
    if(stall)assert.ok(backlog>120,'the interrupted client did not exercise a long replay')
    if(reconnect)assert.ok(dropped&&restored,'missing in-game reconnection')
    assert.ok(panel,'party controls did not return to live match')
    assert.equal(group.room.map,map)
    assert.equal(group.room.chapter,chapter)
    assert.equal(states[0],states[1])
    console.log('Frame',checkpoint,states,'replayed',backlog)
  }finally{
    clearInterval(timer)
    clearTimeout(release)
    if(stalled?.exitCode===null)stalled.kill('SIGCONT')
    for(const child of children)if(child.exitCode===null)child.kill()
    group.close()
  }
})
