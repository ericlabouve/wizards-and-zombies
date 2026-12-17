// Four real Chrome views on one GPU. Builds a private, disposable wave-58
// fixture. 44 uses the shipped enemy cap, 256 stress-tests an extended
// snapshot with non-overlapping actor and entry rows beyond the retail ABI.
// node Tools/verify-online-horde.mjs --enemies=256 --map=2 --ticks=360
// --fault alters P4's actual simulation on one client at tick 110. Verify a
// split hash at 150, a server-directed replay on every seat and convergence.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync} from 'node:fs'
import {createServer as reserve} from 'node:net'
import {join, resolve} from 'node:path'
import {chromium} from 'playwright'
import {createServer} from '../Server/server.mjs'
import {createVerifier} from '../Server/password.mjs'

const option=(name,fallback)=>Number(process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=')[1]??fallback)
const count=option('enemies',44), map=option('map',2), ticks=option('ticks',360)
// --sustain replaces fallen monsters every step while four different
// steering patterns drive real keyboard attacks and continuous aim updates.
const views=option('views',4),sustain=process.argv.includes('--sustain')
const fault=process.argv.includes('--fault'),seed=option('seed',0)
assert.ok(Number.isInteger(seed)&&seed>=0&&seed<0x80000000)
assert.ok(!fault||(views===4&&ticks>=165),'--fault requires four views and at least 165 ticks')
assert.ok([44,256].includes(count)&&[0,1,2].includes(map)&&[1,4].includes(views))
assert.ok(Number.isInteger(ticks)&&ticks>=90&&ticks<=18000)
function bundle(){
  mkdirSync('.web-build',{recursive:true})
  const dir=mkdtempSync('.web-build/online-horde-')
  const edit=(file,...pairs)=>{
    const path=join(dir,file)
    let text=readFileSync(path,'utf8')
    for(const [key,value] of pairs){
      assert.ok(text.includes(key),'Fixture needs an update at '+key)
      text=text.replace(key,()=>value)
    }
    writeFileSync(path,text)
  }
  try{
    for(const name of ['Source','Web','build.mjs'])cpSync(name,join(dir,name),{recursive:true})
    for(const name of ['node_modules','Content','Server'])symlinkSync(resolve(name),join(dir,name),'dir')
    if(count>44){
      edit('Source/Nightward/Simulation.h',['MaxDead = 44','MaxDead = 256'])
      edit('Web/bridge.cpp',['output[8192+1','output[16384+1'],
        ['auto& a=i<4?', 'if(i==48)p=output+12544;auto& a=i<4?'],
        ['for(int i=0;i<g.eventCount;', 'p=output+800;for(int i=0;i<g.eventCount;'],
        ['for(const auto& e:g.dead){','for(const auto& e:g.dead){if(&e==g.dead+44)p=output+16000;'],
        // The retail aim markers reserve 44+ for bosses. Keep those markers
        // off in the extension. The simulation still targets the entire horde.
        ['*p++=local.target;', '*p++=local.target<44?local.target:-1;'],
        ['who<g.localPlayers?state.target:-1','who<g.localPlayers&&state.target<44?state.target:-1'])
      edit('Web/game.js',['buffer,base,8193','buffer,base,16385'],
        ['for(let i=0;i<48;i++){','for(let i=0;i<260;i++){'],
        ['const p=32+i*16,type=data[p+6]', 'const p=i<48?32+i*16:12544+(i-48)*16,type=data[p+6]'],
        ['const e=2200+4*(i-4),phase=data[e]', 'const e=i<48?2200+4*(i-4):16000+4*(i-48),phase=data[e]'])
      edit('Web/contactShadows.js',['44*5','256*5'],
        ['data[32+i*16+7]>.28&&data[32+i*16+4]>0','i>=48||data[32+i*16+7]>.28&&data[32+i*16+4]>0'])
    }
    edit('Web/bridge.cpp',['game.configureOnline(count,heroes);',`game.configureOnline(count,heroes);
    game.opened=(1<<game.arena().roomCount)-1;
    game.rebuildMap();game.wave=57;game.nextWave();
    for(int i=0;i<count;i++){
        game.player(i).invulnerable=1500;
        game.player(i).learned=1023;
    }
    for(auto& e:game.dead)e={};
    game.living=0;
    for(int i=0;i<10000&&game.living<MaxDead;i++){
        const V p=game.party[0].p+V{(int(game.roll(2001))-1000)*.012f,-2-game.roll(1800)*.01f};
        if(!game.clear(p,p,.44f))continue;
        game.addDead(p,i%8==0?2:i%3==0?1:0);
    }
    game.pending-=game.living;`])
    if(sustain){
      edit('Web/bridge.cpp',['game.stepOnline(dt);',`game.stepOnline(dt);
        for(int i=0;i<10000&&game.living<MaxDead;i++){
          const V p=game.party[0].p+V{(int(game.roll(2001))-1000)*.012f,-2-game.roll(1800)*.01f};
          if(game.clear(p,p,.44f))game.addDead(p,game.roll(3));
        }`])
      edit('Web/game.js',['  const device=pad?padId:keyboardId',`  if(online&&dt>0){
    const angle=time*.0017+online.seat*1.56
    yaw=.95*Math.sin(angle)
    pitch=-.12+.06*Math.cos(2*angle)
  }
  const device=pad?padId:keyboardId`])
    }
    if(seed)edit('Web/game.js',['online?.room.seed??Math.floor(Math.random()*4294967295)',String(seed)])
    if(fault){
      edit('build.mjs',["'--export=onlineTick'","'--export=onlineTick','--export=injectHordeFault'"])
      edit('Web/bridge.cpp',['extern "C" float* onlineTick(float dt){',`extern "C" void injectHordeFault(){game.party[3].hp-=49;}
extern "C" float* onlineTick(float dt){`])
      edit('Web/game.js',['online.onRepair=lastBeat=>{',`online.onRepair=lastBeat=>{
        window.stats.repairs.push([online.history.tick,online.history.repairedDigest])`])
    }
    edit('Web/game.js',
      ['storyTicks=n.history.step(frame)',`${fault?'if(n.seat===3&&frame.getUint32(0,true)===110)core.injectHordeFault()':''}
      storyTicks=n.history.step(frame)
      window.stressTick(data,n.history.tick,n.queue.length,n.history,n.outOfSync)`],
      ['  drawHUD(data,hero,map,yaw,spell,',`  if(screen==='play')window.stressDraw(actors,renderer,resolution,gpuBudget)
  drawHUD(data,hero,map,yaw,spell,`])
    execFileSync(process.execPath,['build.mjs'],{cwd:dir})
    return readFileSync(join(dir,'Play Nightward.html'))
  }finally{rmSync(dir,{recursive:true,force:true})}
}
function observe({count,fault}){
  const stats=window.stats={hashes:[],peak:0,minimum:count,models:0,queue:0,draws:[],calls:0,tri:0,assets:0,casts:0}
  if(fault)Object.assign(stats,{repairs:[],digests:{}})
  window.stressTick=(data,tick,queue,history,outOfSync)=>{
    if(fault){
      if(outOfSync)throw Error('Repair failed at '+tick)
      if([109,110,150,165].includes(tick))stats.digests[tick]=history.digest()
    }
    if(tick!==stats.hashes.length+1)throw Error('Unexpected tick '+tick)
    const words=new Uint32Array(data.buffer,data.byteOffset,data.length)
    let hash=0x811c9dc5,live=0
    for(let i=0;i<count;i++){
      const base=i<44?96+i*16:12544+(i-44)*16
      if(data[base+4]>0)live++
      for(let j=base;j<base+16;j++)hash=Math.imul(hash^words[j],16777619)
    }
    for(let j=0;j<data[12];j++)if(data[800+j*8]===15)stats.casts++
    stats.hashes.push(hash)
    stats.peak=Math.max(stats.peak,live)
    stats.minimum=Math.min(stats.minimum,live)
    stats.queue=Math.max(stats.queue,queue)
  }
  window.stressDraw=(actors,renderer,scale,gpu)=>{
    const {render,memory}=renderer.info
    stats.draws.push(performance.now())
    stats.models=Math.max(stats.models,actors.length-4)
    stats.calls=Math.max(stats.calls,render.calls)
    stats.tri=Math.max(stats.tri,render.triangles)
    stats.assets=Math.max(stats.assets,memory.textures)
    stats.scale=scale
    if(gpu?.sample)stats.gpu=gpu.sample
  }
}
const file=bundle(), secret=randomBytes(20).toString('hex')
const address='127.0.0.1', socket=reserve().listen(0,address)
await once(socket,'listening')
const {port}=socket.address(), origin='http://'+address+':'+port
await new Promise(done=>socket.close(done))
const server=createServer({origin,html:file,verifier:await createVerifier(secret)})
const peers=[],pages=[],errors=[]
server.on('upgrade',(_req,ws)=>peers.push(ws))
server.listen(port,address)
await once(server,'listening')
const all=fn=>Promise.all(pages.map(fn))
const click=(page,action)=>page.click('[data-action="'+action+'"]')
let browser
try{
  browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-gpu','--ignore-gpu-blocklist',
    '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--disable-background-timer-throttling']})
  for(let i=0;i<views;i++){
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    pages.push(page)
    page.on('pageerror',e=>errors.push(e.message.slice(0,200)))
    page.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))errors.push(m.text().slice(0,180))})
    await page.addInitScript(observe,{count,fault})
    await page.goto(origin)
    await page.fill('#password',secret)
    await page.click('button')
    await click(page,'online')
    await page.fill('#party-name','Hero'+i)
    await click(page,'name')
    await page.waitForFunction(()=>document.querySelector('[data-action=name]')?.textContent==='Update')
  }
  const host=pages[0]
  await click(host,'lock')
  await click(host,'survival')
  await click(host,'map'+map)
  await all(p=>click(p,'ready'))
  await click(host,'start')
  await all(p=>p.waitForFunction(()=>stats.hashes.length>=5,null,{timeout:90000}))
  const mark=performance.now(), bytes=()=>peers.map(s=>[s.bytesRead,s.bytesWritten])
  const before=bytes()
  await all(p=>p.keyboard.down('z'))
  await all((p,i)=>p.keyboard.press('Digit'+(3+i)))
  await all(p=>p.waitForFunction(n=>stats.hashes.length>=n,ticks,{timeout:ticks*60+30000}))
  const elapsed=(performance.now()-mark)/1000
  const rates=bytes().map((s,i)=>s.map((v,k)=>Math.round((v-before[i][k])/elapsed)))
  const results=await all(p=>p.evaluate(()=>window.stats))
  if(fault){
    const hashes=t=>results.map(r=>r.digests[t])
    assert.equal(new Set(hashes(109)).size,1)
    for(const t of [110,150]){
      assert.equal(new Set(hashes(t).slice(0,3)).size,1)
      assert.notEqual(hashes(t)[3],hashes(t)[0])
    }
    for(const {repairs} of results){
      assert.equal(repairs.length,1)
      const [[when,digest]]=repairs
      assert.ok(when>=150&&when<165,'Expected repair by tick 165, got '+when)
      assert.equal(digest,hashes(150)[0])
    }
    assert.equal(new Set(hashes(165)).size,1)
  }
  for(const [seat,result] of results.entries()){
    const {hashes,draws,...rest}=result
    const times=draws.slice(1).map((v,i)=>v-draws[i]).sort((a,b)=>a-b)
    const fps=(1000*times.length/(draws.at(-1)-draws[0])).toFixed(1)
    console.log(JSON.stringify({seat,views,map,count,ticks,fps:+fps,p95ms:+times[Math.floor(.95*times.length)].toFixed(1),
      upDown:rates[seat],...rest}))
    if(sustain)assert.equal(result.minimum,count)
    assert.equal(result.peak,count)
    assert.equal(result.models,count)
    assert.ok(result.casts>0)
    for(let j=0;j<ticks;j++)assert.equal(hashes[j],results[0].hashes[j],'enemy mismatch at tick '+(j+1))
  }
  assert.deepEqual(errors,[])
  console.log('PASS',ticks,'consecutive ticks,',views,'rendered views')
}finally{
  if(errors.length)console.error(errors.slice(0,3))
  await browser?.close()
  server.close()
}
