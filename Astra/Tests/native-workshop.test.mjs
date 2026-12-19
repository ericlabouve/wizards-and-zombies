// node --test Astra/Tests/native-workshop.test.mjs
// No sockets, browser profile, subscriptions, renderer, or real library.
import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdir,mkdtemp,readFile,readdir,rm,rmdir,stat} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Readable} from 'node:stream'
import {setTimeout as wait} from 'node:timers/promises'
import {nativeWorkshop} from '../../Tools/nativeWorkshop.mjs'
import {personalLibrary} from '../../Tools/personalLibrary.mjs'
import {requestHash} from '../../Web/designRequest.mjs'
import {createServer} from '../../Server/server.mjs'
import {createVerifier} from '../../Server/password.mjs'

const origin='http://127.0.0.1:8427',ticket='fixture-only'
const models=[{id:'test-model',name:'Fixture',levels:['low','high']}]
const settings={model:models[0].id,effort:'high'}
const cast={name:'Star',duration:7,health:220,mana:100,palette:['#ffaa00','#ffeeee'],
  parts:[[-1,'star',1,0,.5,0,1,1,1]],
  tracks:[[0,[[0,0,0,0,0,0,0,1],[1,0,1,0,0,0,0,1]]]],loop:1,
  program:[['burst',.5,80,15],['heal',.5,30,3],['cataclysm',1,50,30]]}

async function until(check){
  for(let i=0;i<1000;i++){
    const ready=await check()
    if(ready)return ready
    await wait(2)
  }
  assert.fail('Timed out waiting for a synthetic workshop event')
}
async function fixture(t){
  const dir=await mkdtemp(join(tmpdir(),'nightward-workshop-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const library=personalLibrary(join(dir,'god-mode-spells.json')),requests=[]
  // Settle outstanding synthetic streams on an assertion failure so the
  // workshop's production generation timers cannot keep the test alive.
  let stopping=false
  t.after(()=>{
    stopping=true
    for(const q of requests)q.stop()
  })
  const path=join(dir,'native-spells.json')
  const snapshot=async()=>JSON.parse(await readFile(path,'utf8')).spells
  // Control stage delivery independently of command dispatch. This keeps all
  // three jobs in flight until the test chooses their completion order.
  function transport(url,init){
    if(stopping)return new Response(null,{status:503})
    const {text}=JSON.parse(init.body)
    const {promise,resolve}=Promise.withResolvers()
    const req={url,init,text,fail:status=>resolve(new Response(null,{status}))}
    let controller
    req.stop=()=>{
      if(controller?.desiredSize>0)controller.close()
      else req.fail(503)
    }
    req.send=event=>{
      if(!controller)resolve(new Response(new ReadableStream({start(c){controller=c}})))
      controller.enqueue(new TextEncoder().encode(JSON.stringify(event)+'\n'))
    }
    req.finish=(design=cast)=>{
      req.send({source:'agent',model:settings.model,design,brief:'A bright star'})
      controller.close()
    }
    requests.push(req)
    return promise
  }
  const native=nativeWorkshop({library,dir,models,ticket,origin,transport})
  const command=native.command
  const create=(text,args={})=>command({action:'create',text,...settings,...args})
  const request=text=>until(()=>requests.findLast(q=>q.text===text))
  const done=key=>until(async()=>(await command({})).jobs.find(j=>j.key===key&&j.done))
  return {native,dir,library,command,create,path,snapshot,requests,request,done}
}

test('three live jobs, progress, disjoint profiles, busy response and retry',async t=>{
  const f=await fixture(t)
  await assert.rejects(f.create('   '),/model and spell request/)
  await assert.rejects(f.create('x'.repeat(201)),/model and spell request/)
  await assert.rejects(f.create('star',{effort:'invalid'}),/model and spell request/)
  await assert.rejects(f.create('star',{model:'unknown'}),/model and spell request/)
  const names=['Orange star','Blue star','Red star']
  const keys=[]
  for(const [i,name] of names.entries()){
    const state=await f.create(name,{profile:'player'+i})
    keys.push(state.jobs.at(-1).key)
  }
  await assert.rejects(f.create('Fourth'),/three slots are busy/)
  assert.equal((await f.command({action:'dismiss',job:keys[0]})).jobs.length,3)
  const [a,b,c]=await Promise.all(names.map(f.request))
  for(const {url,init} of [a,b,c]){
    assert.equal(url,origin+'/summon')
    assert.equal(init.redirect,'error')
    assert.equal(init.headers.Origin,origin)
    assert.equal(init.headers['X-Nightward-Native'],ticket)
    assert.equal(init.headers['X-Nightward-Model'],settings.model)
    assert.equal(init.headers['X-Nightward-Thinking'],settings.effort)
    assert.equal(init.headers.Accept,'application/x-ndjson')
  }
  a.send({stage:5,brief:'A bright star'})
  const progress=await until(async()=>{
    const {jobs}=await f.command({})
    return jobs.find(j=>j.notice&&j.percent>0)
  })
  assert.ok(progress.percent<100&&!progress.done)
  assert.equal(progress.profile,'player0')
  c.fail(429)
  const busy=await f.done(keys[2])
  assert.match(busy.error,/Generator busy/)
  assert.equal(busy.retry,names[2])
  const retry=await f.create(busy.retry,{profile:busy.profile})
  assert.equal(retry.jobs.length,3)
  assert.ok(!retry.jobs.some(j=>j.key===busy.key))
  await until(()=>f.requests.length===4)
  f.requests.at(-1).finish()
  b.finish()
  a.finish()
  const results=await Promise.all([keys[0],keys[1],retry.jobs.at(-1).key].map(f.done))
  assert.equal(new Set(results.map(j=>j.result)).size,3)
  assert.ok(results.every((j,i)=>j.result&&!j.error&&j.percent===100&&j.profile==='player'+i))
  assert.equal((await f.snapshot()).length,3)
  if(process.platform!=='win32')assert.equal((await stat(f.path)).mode&0o777,0o600)
  assert.equal((await f.command({action:'dismiss',job:keys[0]})).jobs.length,2)
})

test('review, discard, accept, normalized exact recall and revision-checked removal',async t=>{
  const f=await fixture(t)
  const original='A golden star'
  const {jobs}=await f.create(original)
  const generated=await f.request(original)
  generated.finish()
  const {result:id,error}=await f.done(jobs[0].key)
  assert.equal(error,'')
  assert.ok(id)
  const first=await f.command({})
  const oldSnapshot=await f.snapshot()
  assert.equal(oldSnapshot[0].id,id)
  assert.equal(oldSnapshot[0].tiers.length,10)
  assert.ok(!('transcript' in oldSnapshot[0]))
  for(const action of ['discard','accept']){
    const before=await f.command({})
    const text='Change the star to '+action
    const args={id,revision:before.revision}
    const edit=await f.create(text,args)
    await assert.rejects(f.create('Another edit',args),/Review the current edit/)
    const q=await f.request(text)
    assert.equal(JSON.parse(q.init.body).base.cast.name,oldSnapshot[0].name)
    q.finish({...cast,palette:['#00ff00','#eeeeee']})
    const ready=await f.done(edit.jobs.at(-1).key)
    assert.equal(ready.error,'')
    assert.equal(ready.edit,id)
    const pending=await f.command({})
    assert.deepEqual(pending.pending,[id])
    const review={id,revision:pending.revision}
    await assert.rejects(f.create('Overwrite',review),/Review the current edit/)
    await assert.rejects(f.command({action:'remove',...args}),/library changed/)
    const {preview}=await f.command({action:'preview',...review})
    assert.equal(preview.art.palette[0],'#00ff00')
    assert.deepEqual(await f.snapshot(),oldSnapshot)
    const resolved=await f.command({action,...review})
    assert.deepEqual(resolved.pending,[])
    assert.equal(resolved.selected,id)
    assert.deepEqual(await f.snapshot(),action==='accept'?[preview]:oldSnapshot)
  }
  const recall=await f.create('  A   GOLDEN star?! ')
  const recalled=await f.done(recall.jobs.at(-1).key)
  assert.equal(recalled.result,id)
  assert.equal(f.requests.length,3)
  const now=await f.command({})
  await assert.rejects(f.command({action:'remove',id,revision:first.revision}),/library changed/)
  await f.command({action:'remove',id,revision:now.revision})
  assert.deepEqual(await f.snapshot(),[])
  assert.deepEqual(f.library.current().entries,[])
})

test('simultaneous matching requests use a single saved ID',async t=>{
  const f=await fixture(t)
  await f.create('Silver star',{profile:'first'})
  const {jobs}=await f.create('silver star!',{profile:'second'})
  await until(()=>f.requests.length===2)
  for(const req of f.requests)req.finish()
  const [first,second]=await Promise.all(jobs.map(j=>f.done(j.key)))
  assert.ok(first.result)
  assert.equal(first.result,second.result)
  assert.equal((await f.snapshot()).length,1)
  assert.equal(f.library.current().entries.length,1)
})

test('restore requires the matching request and preserves original-design names',async t=>{
  const f=await fixture(t)
  for(const original of [true,false]){
    const id=original?'legacy-original':'legacy-name',text='A blue star '+id
    f.library.update(null,{spellId:id,cast,original,...settings,digest:await requestHash(text,settings)})
    const state=await f.command({})
    assert.deepEqual(state.restore,[id])
    assert.deepEqual(state.rename,original?[]:[id])
    const params={action:'restore',id,revision:state.revision}
    await assert.rejects(f.command({...params,text:'wrong'}),/original request/)
    const restored=await f.command({...params,text})
    assert.deepEqual(restored.restore,[])
    assert.deepEqual(restored.rename,[])
    assert.equal(restored.selected,id)
    const [item]=f.library.current().entries
    assert.equal(item.transcript,text)
    assert.equal(item.cast.name===cast.name,original)
  }
})

test('a browser change wins over a late native edit and failed review can be retried',async t=>{
  const f=await fixture(t)
  const id='shared'
  const entry=f.library.update(null,{spellId:id,cast})
  const {revision}=await f.command({})
  const {jobs}=await f.create('Change shape',{id,revision})
  const q=await f.request('Change shape')
  f.library.update(entry,{...entry,transcript:'Newer change'})
  q.finish()
  const result=await f.done(jobs[0].key)
  assert.match(result.error,/retry/i)
  assert.equal(result.retry,'Change shape')
  const [current]=f.library.current().entries
  assert.equal(current.transcript,'Newer change')
  assert.equal(current.pending,undefined)
  const failed=await f.create('Make ice')
  const invalid=await f.request('Make ice')
  invalid.send({error:'quality'})
  const rejected=await f.done(failed.jobs.at(-1).key)
  assert.match(rejected.error,/No changes saved/)
  assert.equal(rejected.retry,'Make ice')
  assert.equal((await f.snapshot()).length,1)
})

test('native workshop and feature journal are limited to same-origin, authenticated loopback',async t=>{
  const {native,dir}=await fixture(t)
  const options={origin,native,html:'<script></script>',deviceFile:join(dir,'test-devices.json'),
    verifier:await createVerifier('Only for this fixture'),personalPlan:async()=>assert.fail('Unexpected plan use')}
  const server=createServer(options)
  // Drive the Node request handler directly. A fake peer permits testing the
  // address check without ever opening a listening socket.
  function post(url,body='{}',headers={},remoteAddress='127.0.0.1'){
    return new Promise(resolve=>{
      const req=Object.assign(Readable.from([Buffer.from(body)]),{url,method:'POST',socket:{remoteAddress},
        headers:{host:new URL(origin).host,origin,'content-type':'application/json','x-nightward-native':ticket,...headers}})
      server.emit('request',req,{setHeader(){},writeHead(status){this.status=status;return this},
        end(data){resolve({status:this.status,body:data?.toString()})}})
    })
  }
  const route='/native/workshop'
  for(const headers of [{'x-nightward-native':''},{'x-nightward-native':'expired'},{origin:'https://other.invalid'},
    {'sec-fetch-site':'cross-site'},{'x-forwarded-for':'127.0.0.1'}]){
    assert.ok([403,404].includes((await post(route,'{}',headers)).status))
    assert.equal((await post('/features/owner','{}',headers)).status,403)
  }
  assert.ok([403,404].includes((await post(route,'{}',{},'192.0.2.1')).status))
  assert.equal((await post(route,'{')).status,400)
  assert.equal((await post(route,'x'.repeat(4097))).status,413)
  const state=await post(route)
  assert.equal(state.status,200)
  assert.deepEqual(JSON.parse(state.body).models,models)
  assert.deepEqual(JSON.parse((await post('/features/owner')).body),{owner:true})
  const idea={idea:'Bright stars',mode:'Adventure',wizards:['Elara'],levels:['2 · Stormflight']}
  assert.equal((await post('/features',JSON.stringify(idea))).status,201)
  assert.equal(JSON.parse((await post('/features/export')).body).idea,idea.idea)
})

test('the final library slot is reserved before generation while recall and edits remain available',async t=>{
  const f=await fixture(t)
  const digest=await requestHash('Saved star',settings)
  for(let i=0;i<59;i++)f.library.update(null,{spellId:'saved-'+i,cast,...settings,...(i?{}:{digest})})
  const requests=await Promise.allSettled([f.create('Sunrise'),f.create('Moonrise')])
  assert.equal(requests.filter(r=>r.status==='fulfilled').length,1)
  assert.match(requests.find(r=>r.status==='rejected').reason.message,/library full/)
  assert.equal(f.requests.length,1)
  f.requests[0].finish()
  const made=await f.done(requests.find(r=>r.status==='fulfilled').value.jobs[0].key)
  assert.ok(made.result)
  assert.equal(f.library.current().entries.length,60)
  await assert.rejects(f.create('One more new spell'),/library full/)
  const recalled=await f.create('Saved star')
  assert.equal((await f.done(recalled.jobs.at(-1).key)).result,'saved-0')
  assert.equal(f.requests.length,1)
  const edit=await f.create('Add light',{id:'saved-0',revision:recalled.revision})
  f.requests.at(-1).finish()
  assert.equal((await f.done(edit.jobs.at(-1).key)).result,'saved-0')
  assert.deepEqual((await f.command({})).pending,['saved-0'])
})

test('semantic recall persists bounded aliases without losing an in-flight edit',async t=>{
  const f=await fixture(t)
  const digest=await requestHash('Star',settings)
  const aliases=await Promise.all(Array.from({length:8},(_,i)=>requestHash('Prior '+i,settings)))
  f.library.update(null,{spellId:'star',cast,...settings,digest,aliases})
  const {revision}=await f.command({})
  const change=await f.create('Edit wings',{id:'star',revision})
  const phrase='Glowing night star'
  const recall=await f.create(phrase)
  const req=await f.request(phrase)
  req.send({source:'cache',model:settings.model,match:1})
  req.stop()
  assert.equal((await f.done(recall.jobs.at(-1).key)).result,'star')
  const q=await f.request('Edit wings')
  q.finish({...cast,palette:['#ffaa33','#aaaaaa']})
  assert.equal((await f.done(change.jobs[0].key)).result,'star')
  const [entry]=f.library.current().entries
  assert.equal(entry.digest,digest)
  assert.deepEqual(entry.aliases,[await requestHash(phrase,settings),...aliases.slice(0,7)])
  assert.equal(entry.pending.cast.palette[0],'#ffaa33')
  const repeated=await f.create('  GLOWING night Star!')
  assert.equal((await f.done(repeated.jobs.at(-1).key)).result,'star')
  assert.equal(f.requests.length,2)
})

test('a blocked snapshot export preserves submissions and commits and retries on status',async t=>{
  const f=await fixture(t)
  // A directory at the snapshot path blocks only the final atomic rename.
  await mkdir(f.path)
  const submitted=await f.create('Comet')
  assert.equal(submitted.cacheError,true)
  assert.ok(!('revision' in submitted))
  assert.equal(submitted.jobs.length,1)
  f.requests[0].finish()
  const completed=await f.done(submitted.jobs[0].key)
  assert.ok(completed.result)
  assert.equal(f.library.current().entries.length,1)
  assert.equal(f.requests.length,1)
  assert.deepEqual((await readdir(f.dir)).sort(),['god-mode-spells.json','native-spells.json'])
  await rmdir(f.path)
  const recovered=await f.command({})
  assert.equal(recovered.cacheError,undefined)
  assert.equal(recovered.revision,f.library.current().revision)
  assert.equal((await f.snapshot())[0].id,completed.result)
  await rm(f.path)
  await mkdir(f.path)
  const removed=await f.command({action:'remove',id:completed.result,revision:recovered.revision})
  assert.equal(removed.cacheError,true)
  assert.ok(!('revision' in removed))
  assert.deepEqual(f.library.current().entries,[])
  await rmdir(f.path)
  assert.equal((await f.command({})).revision,f.library.current().revision)
  assert.deepEqual(await f.snapshot(),[])
  assert.equal(f.requests.length,1)
})
