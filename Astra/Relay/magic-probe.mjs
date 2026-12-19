// Explicit macOS packaging test, with a separate generated library per seat.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {relay} from './server.mjs'
import {nativeSpell} from '../Art/local-spells.mjs'
import {creation} from '../../Server/creation.mjs'

const output=resolve(process.env.ASTRA_OUTPUT||fileURLToPath(new URL('../../.web-build/Astra',import.meta.url)))
const exe=join(output,'Astral.app/Contents/MacOS/Astral')
function fixture(dir,name){
  const path=join(dir,name+'.json')
  const shapes=name==='alice'?['star','orb']:['wing']
  const spells=shapes.map((shape,i)=>{
    const cast=creation({
      name:'Test '+shape,duration:5,palette:['#ffffff','#509ace'],
      parts:[[-1,shape,1,0,.9,0,1,1,1]],
      tracks:[[0,[[0,0,0,0,0,0,0,1],[1,0,.4,0,90,0,0,1]]]],loop:1,
      skins:[[1,64,Array.from({length:8192},(_,k)=>k%2)]],
      program:[['strike',1,5,1]]
    })
    assert.ok(cast)
    const spell=nativeSpell({spellId:'qa-party-'+name+'-'+i,cast})
    assert.equal(spell.tiers[0].duration,5)
    return spell
  })
  writeFileSync(path,JSON.stringify({version:1,spells}),{mode:0o600})
  return path
}

test('packaged party casts use distinct libraries and restore the missed summon',{skip:process.platform!=='darwin'},async()=>{
  const group=relay(),children=[],casts=[]
  const dir=mkdtempSync(join(tmpdir(),'astra-party-magic-'))
  let dropped=false
  try{
    group.server.listen(0,'127.0.0.1')
    await once(group.server,'listening')
    const url='ws://127.0.0.1:'+group.server.address().port+'/online'
    const room=group.room
    const register=room.registerCreation.bind(room)
    room.registerCreation=request=>{
      const shape=request.design.parts[0][1]
      casts.push(room.players[request.seat].name+' '+shape)
      if(shape==='orb'&&!dropped){
        // Drop the viewer immediately before recording the third spell so
        // the only way it can render that mesh is through the replay path.
        const ben=room.players.find(p=>p.name==='ben')
        if(ben?.peer){dropped=true;ben.peer.socket.terminate()}
      }
      return register(request)
    }
    const states=await Promise.all(['alice','ben'].map(name=>new Promise((done,reject)=>{
      const env={...process.env,ASTRA_PARTY_URL:url,NIGHTWARD_LOCAL_SPELLS:fixture(dir,name)}
      const child=spawn(exe,['-windowed','-ForceRes','-ResX=704','-ResY=432','-WinY=92',
        '-WinX='+(name==='alice'?24:744),'-abslog='+join(dir,name+'.log'),'-nosplash','-unattended',
        '-stdout','-FullStdOutLogOutput','-NoSound','-PartyMap=4','-PartyMagicProbe','-MenuTrial='+name,
        '-ExecCmds=t.MaxFPS 45,t.IdleWhenNotForeground 0'],{env,stdio:['ignore','pipe','pipe']})
      children.push(child)
      const timeout=setTimeout(()=>reject(Error(name+' timed out waiting for frame 150')),90000)
      child.once('error',err=>{clearTimeout(timeout);reject(err)})
      child.once('exit',()=>{clearTimeout(timeout);reject(Error(name+' exited before the checkpoint'))})
      let log=''
      function inspect(block){
        log=(log+block).slice(-65536)
        const failure=log.match(/Warning: ASTRA PARTY [|] ([^\r\n]+)/)
        if(failure)return reject(Error(name+': '+failure[1]))
        const state=log.match(/ASTRA PARTY [|] frame 150 [|] state ([0-9a-f]{8})/)
        if(!state)return
        clearTimeout(timeout)
        if(name==='ben'&&!log.includes('ASTRA PARTY | restored seat'))return reject(Error('Ben did not reconnect'))
        const count=name==='alice'?2:1
        if(!log.includes('ASTRA SPELL PROBE | sent '+count+' | rendered 7'))
          return reject(Error(name+' missing spells: '+(log.match(/ASTRA SPELL PROBE [^\r\n]*/)?.[0]??'no probe output')))
        done(state[1])
      }
      child.stdout.on('data',inspect)
      child.stderr.on('data',inspect)
    })))
    assert.ok(dropped)
    assert.deepEqual(casts.sort(),['alice orb','alice star','ben wing'])
    assert.equal(states[0],states[1])
    console.log('Both seats rendered all three summons. Frame 150 state',states[0])
  }finally{
    const exited=children.filter(c=>c.exitCode===null&&c.pid).map(c=>{
      const finished=once(c,'exit')
      c.kill()
      return finished
    })
    group.close()
    await Promise.allSettled(exited)
    rmSync(dir,{recursive:true,force:true})
  }
})
