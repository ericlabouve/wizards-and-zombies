// Two actual packaged Unreal clients. The clients navigate the same buttons
// as a controller, launch Stormflight, return through pause, then play Pyre.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {relay} from './server.mjs'

const output=resolve(process.env.ASTRA_OUTPUT||'.web-build/Astra')
const exe=resolve(output,'Astral.app/Contents/MacOS/Astral')
test('retained party plays two different native games',{skip:process.platform!=='darwin'},async()=>{
  const app=relay(),processes=[],peers=new Set()
  try{
    app.server.listen(0,'127.0.0.1')
    await once(app.server,'listening')
    const url='ws://127.0.0.1:'+app.server.address().port+'/online'
    app.server.on('upgrade',(_,socket)=>peers.add(socket))
    const states=await Promise.all(['ash','ivy'].map((name,i)=>new Promise((done,fail)=>{
      const logs=[],hashes=[]
      const child=spawn(exe,['-windowed','-ForceRes','-ResX=800','-ResY=484','-WinX='+(i*810+8),
        '-WinY=75','-abslog='+resolve(output,name+'.log'),'-nosplash','-unattended','-stdout',
        '-FullStdOutLogOutput','-NoSound','-MenuTrial='+name,'-Plates='+output,
        '-ExecCmds=r.VSync 0,t.MaxFPS 60,t.IdleWhenNotForeground 0'],
        {env:{...process.env,ASTRA_PARTY_URL:url},stdio:['ignore','pipe','pipe']})
      processes.push(child)
      const timer=setTimeout(()=>fail(Error(name+' timed out '+JSON.stringify(logs.slice(-8)))),105000)
      child.on('error',fail).once('exit',()=>{clearTimeout(timer);fail(Error(name+' closed early'))})
      let tail=''
      const read=chunk=>{
        const lines=(tail+chunk).split('\n')
        tail=lines.pop()
        for(const line of lines){
          if(!line.includes('ASTRA PARTY'))continue
          logs.push(line.slice(line.indexOf('ASTRA PARTY')))
          const m=line.match(/frame 150 \| state ([0-9a-f]+)/)
          if(m)hashes.push(m[1])
          if(hashes.length===2){
            clearTimeout(timer)
            done(hashes)
          }
        }
      }
      child.stdout.on('data',read);child.stderr.on('data',read)
    })))
    assert.equal(peers.size,2)
    assert.equal(app.room.run,2)
    assert.equal(app.room.map,1)
    assert.deepEqual(states[0],states[1])
    assert.notEqual(states[0][0],states[0][1])
    console.log('Stormflight and Pyre frame 150 hashes',states)
  }finally{
    for(const p of processes)if(p.exitCode===null)p.kill()
    app.close()
  }
})
