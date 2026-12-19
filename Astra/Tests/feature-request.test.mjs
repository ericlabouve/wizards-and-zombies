// No network, launcher session or game saves. Test the native field logic and
// the exact handler that authorizes owner export and writes the hosted journal.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import {fileURLToPath} from 'node:url'
import {grounds,readIdea,wizards} from '../../Server/requests.mjs'
import {pilotApi} from '../../Server/pilot.mjs'

test('native mode filtering, wrapping and every field label match the browser',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'nightward-fields-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const exe=join(dir,'fields')
  execFileSync('c++',['-std=c++17',fileURLToPath(new URL('FeatureFields.cpp',import.meta.url)),'-o',exe])
  const labels=execFileSync(exe,{encoding:'utf8'}).trimEnd().split('\n')
  assert.deepEqual(labels,['',...Object.keys(grounds),...wizards,...Object.values(grounds).flat()])
})

test('local launcher handler rejects invalid tags and keeps export owner-only',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'nightward-feedback-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const pilot=pilotApi(join(dir,'test.json'),()=>()=>true)
  const post=(url,owner=false,value={})=>pilot({
    url,headers:{'content-type':'application/json'},
    async *[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify(value))}
  },(status,body)=>({status,body:String(body)}),owner)
  const input={idea:'🌠'.repeat(1250),mode:'',wizards,levels:Object.values(grounds).flat()}
  assert.equal((await post('/features',false,input)).status,201)
  for(const bad of [{idea:'    '},{idea:input.idea+'a'},{mode:'Adventure'},{mode:'Endless Survival'},{wizards:['unknown']}]){
    assert.equal((await post('/features',false,{...input,...bad})).status,400)
  }
  assert.equal((await post('/features',false,{...input,mode:'Adventure',levels:grounds.Adventure})).status,201)
  assert.equal((await post('/features',false,{...input,mode:'Endless Survival',levels:['The Drowned Orrery']})).status,201)
  for(const owner of [false,true])assert.equal(JSON.parse((await post('/features/owner',owner)).body).owner,owner)
  assert.equal((await post('/features/export')).status,403)
  const saved=await post('/features/export',true)
  assert.equal(saved.status,200)
  const items=saved.body.trim().split('\n').map(JSON.parse)
  assert.equal(items.length,3)
  assert.deepEqual(items[0].levels,input.levels)
  assert.deepEqual(items[1].levels,grounds.Adventure)
  assert.deepEqual(items[2].levels,["Astra's World"])
  assert.ok(items.every(item=>readIdea(item)&&Date.parse(item.at)))
})
