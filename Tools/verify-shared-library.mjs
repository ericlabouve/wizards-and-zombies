// A private launcher with a temporary volume. No access to real browser saves.
import {mkdtempSync,readFileSync,rmSync,statSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {createServer as reserve} from 'node:net'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from '../Server/server.mjs'
import {createVerifier} from '../Server/password.mjs'
import {personalLibrary} from './personalLibrary.mjs'

const dir=mkdtempSync(join(tmpdir(),'nightward-test-')),path=join(dir,'library.json')
const address='127.0.0.1',probe=reserve().listen(0,address)
await once(probe,'listening')
const {port}=probe.address(),origin='http://'+address+':'+port
const password=randomBytes(24).toString('hex'),verifier=await createVerifier(password)
const html=readFileSync(new URL('../Play Nightward.html',import.meta.url))
const server=createServer({origin,verifier,html,personalPlan:async()=>'fixture',spellLibrary:personalLibrary(path)})
await new Promise(resolve=>probe.close(resolve))
server.listen(port,address)
await once(server,'listening')
const design=(name,power)=>({cast:{name,duration:4,palette:['#ffaa00','#ff5500'],parts:[[-1,'star',1,0,0,0,1,1,1]],
  tracks:[[0,[[0,0,0,0,0,0,0,1],[3,0,.2,0,0,0,360,1]]]],program:[['wait',3,0,1],['burst',1,power,6]]}})
const seed={...design('North Star',4),transcript:'North Star',pending:design('North Star',8)}
const errors=[]
let browser
async function workshop(spells){
  const p=await browser.newPage({viewport:{width:1440,height:900}})
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(entries=>{
    if(!localStorage.nightwardSummonsV3)localStorage.nightwardSummonsV3=JSON.stringify(entries)
  },spells)
  await p.goto(origin)
  await p.fill('#password',password)
  await p.click('button')
  await p.waitForSelector('[data-action=guides]')
  await p.goto(origin+'/#god-mode')
  await p.reload()
  p.on('response',res=>{if(res.url().endsWith('/spell-library'))console.log('Library response',res.status())})
  await p.getByText('Shared on this computer',{exact:false}).first().waitFor({timeout:12000}).catch(async err=>{
    console.log((await p.locator('body').innerText()).slice(0,300),errors)
    throw err
  })
  return p
}
const stored=()=>JSON.parse(readFileSync(path,'utf8')).entries
const settled=p=>p.waitForFunction(()=>!Object.keys(localStorage).some(k=>k.includes('.outbox.')))
try{
  assert.equal((await fetch(origin+'/spell-library',{method:'POST',headers:{origin}})).status,403)
  browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--mute-audio']})
  const a=await workshop([seed])
  await settled(a)
  assert.equal(stored()[0].pending.cast.program[1][2],8)
  assert.equal(statSync(path).mode&0o777,0o600)
  const b=await workshop([design('Water Lily',6)])
  await b.locator('.lab-list button').filter({hasText:'North Star'}).click({timeout:10000})
  await b.click('[data-action=lab-accept]')
  await settled(b)
  assert.equal(stored().length,2)
  assert.equal(stored().find(e=>e.cast.name==='North Star').cast.program[1][2],8)
  await a.bringToFront()
  await a.locator('.lab-list button').filter({hasText:'Water Lily'}).click({timeout:10000})
  await a.click('[data-action=lab-delete]')
  await a.click('[data-action=lab-delete]')
  // Removal rechecks ownership asynchronously before writing the outbox.
  await a.waitForFunction(()=>document.querySelectorAll('.lab-list button').length===1)
  await settled(a)
  assert.equal(stored().length,1)
  await b.reload()
  await b.waitForFunction(()=>document.querySelectorAll('.lab-list button').length===1)
  assert.match(await b.locator('.lab-list').innerText(),/North Star/i)
  assert.equal(stored()[0].pending,undefined)
  assert.deepEqual(errors,[])
  console.log('Independent Chrome profiles share imports, pending edits, acceptance and deletion across reloads.')
}finally{
  await browser?.close()
  server.close()
  rmSync(dir,{recursive:true,force:true})
}
