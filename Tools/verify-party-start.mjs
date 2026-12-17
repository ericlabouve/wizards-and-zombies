// Run after npm run build. Uses the hosted bundle and isolated Chrome profiles.
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {createServer as reserve} from 'node:net'
import {chromium} from 'playwright'
import {createServer} from '../Server/server.mjs'
import {createVerifier} from '../Server/password.mjs'

const password = randomBytes(24).toString('base64url')
const address = '127.0.0.1'
const temporary = reserve().listen(0, address)
await once(temporary, 'listening')
const {port} = temporary.address()
const origin = 'http://' + address + ':' + port
const html = readFileSync(new URL('../Play Nightward.html', import.meta.url))
const server = createServer({origin, verifier: await createVerifier(password), html})
await new Promise(resolve => temporary.close(resolve))
server.listen(port, address)
await once(server, 'listening')
let browser
const errors = []
const button = (page, action) => page.locator('[data-action="'+action+'"]')
const playing = page => page.waitForFunction(() => document.querySelector('#loading').hidden &&
  !document.querySelector('#menu').childElementCount)
async function login() {
  const page = await browser.newPage({viewport: {width: 1200, height: 750}})
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(origin)
  await page.fill('#password', password)
  await page.locator('button').click()
  await button(page, 'online').waitFor()
  return page
}
try {
  browser = await chromium.launch({channel: 'chrome', headless: true,
    args: ['--mute-audio','--enable-gpu','--ignore-gpu-blocklist','--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows','--disable-background-timer-throttling']})
  const [host, guest, partner] = await Promise.all([login(),login(),login()])
  async function join(page,name) {
    await button(page,'online').click()
    await page.fill('#party-name',name)
    await button(page,'name').click()
    await host.locator('.seats b').filter({hasText:name}).waitFor()
  }
  await join(host,'Trill')
  await join(guest,'Moon')
  await join(partner,'Spark')
  assert.equal(await host.locator('.kick').count(),2)
  assert.equal(await guest.locator('.kick').count(),0)
  const capture = (page,name)=>process.argv.includes('--capture') && page.screenshot({path: '.web-build/'+name+'.png'})
  await capture(host,'kick-lobby')
  await host.getByRole('button',{name:'Kick Moon'}).click()
  await host.keyboard.press('Escape')
  const fourth=await login()
  await join(fourth,'Nova')
  await button(host,'lock').click()
  await button(host,'manage-party').click()
  await button(host,'back').click()
  // Hold the guest's chest model across the real loading barrier.
  let release
  const held=new Promise(resolve=>{release=resolve})
  await partner.route('**/models/**',async route=>{await held; await route.continue()})
  await button(host,'survival').click()
  const names=['Trill','Moon','Spark','Nova']
  async function painting(ids,clients=[host,guest,partner]){
    const key=[...ids].sort().join('')
    await Promise.all(clients.map(page=>page.waitForFunction(({key,ids,names})=>{
      const pic=document.querySelector('#selectionPair')
      const labels=[...document.querySelectorAll('.party-caption:not([hidden])')]
      return !document.querySelector('#selectionParty').hidden&&pic.dataset.painting===key&&
        pic.dataset.ready==='true'&&pic.naturalWidth>=700&&labels.length===ids.length&&
        labels.every((label,i)=>label.querySelector('small').textContent===names[ids.indexOf(+pic.dataset['p'+(i+1)])])
    },{key,ids,names})))
    await capture(host,'group-'+key)
  }
  const all=[host,guest,partner,fourth]
  await painting([0,1,2,3],all)
  if(process.argv.includes('--capture')){
    for(const [width,height] of [[1920,1080],[390,844],[1024,768]]){
      await fourth.setViewportSize({width,height})
      await fourth.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
      const controls=await button(fourth,'help').boundingBox()
      const settings=await button(fourth,'settings').boundingBox()
      assert.ok(settings.x>=controls.x+controls.width-1&&Math.abs(settings.y-controls.y)<1)
      const panel=await fourth.locator('.online-setup').boundingBox()
      const titles=await fourth.locator('#partyCaptions').boundingBox()
      assert.ok(titles.x+titles.width<=width+1&&titles.y+titles.height<=height+1)
      assert.ok(titles.y+titles.height<=panel.y+1||titles.x>=panel.x+panel.width-1)
      await capture(fourth,'party-'+width)
    }
  }
  await button(host,'pick3').click()
  await painting([3,1,2,0],all)
  await button(host,'pick0').click()
  await painting([0,1,2,3],all)
  await button(host,'manage-party').click()
  await host.getByRole('button',{name:'Kick Nova'}).click()
  await button(host,'confirm-kick').click()
  await fourth.getByText('The host removed you from the party.').waitFor()
  await button(host,'back').click()
  await painting([0,1,2])
  await button(host,'pick3').click()
  await painting([3,1,2])
  await button(guest,'pick0').click()
  await painting([3,0,2])
  await button(partner,'pick1').click()
  await painting([3,0,1])
  await button(host,'pick0').click()
  await painting([0,3,1])
  await button(guest,'pick1').click()
  await painting([0,1,3])
  await button(partner,'pick2').click()
  await painting([0,1,2])
  for(const page of [guest,partner,host])await button(page,'ready').click()
  await button(host,'start').waitFor()
  await button(host,'manage-party').click()
  await host.getByRole('button',{name:'Kick Moon'}).click()
  await button(host,'confirm-kick').click()
  await guest.getByText('The host removed you from the party.').waitFor()
  await host.locator('.seats b').filter({hasText:'Moon'}).waitFor({state:'detached'})
  await button(host,'back').click()
  await button(host,'start').waitFor()
  await host.getByText('2 / 2 ready').waitFor()
  assert.match(await button(host,'pick2').innerText(),/Spark/i)
  await host.waitForFunction(()=>document.querySelector('#selectionPair').dataset.painting==='02'&&document.querySelectorAll('.party-caption:not([hidden])').length===2)
  await capture(host,'kick-ready')
  // View is local. Both players can edit it after confirming their wizard.
  for(const page of [host,partner]){
    await page.locator('.online-setup [data-action=help] + [data-action=settings]').click()
    assert.match(await button(page,'perspective').innerText(),/third person/i)
  }
  await button(partner,'perspective').click()
  assert.match(await button(partner,'perspective').innerText(),/first person/i)
  assert.match(await button(host,'perspective').innerText(),/third person/i)
  for(const page of [host,partner]){
    await button(page,'back').click()
    await page.getByText('2 / 2 ready').waitFor()
    assert.match(await button(page,'ready').innerText(),/unready/i)
  }
  assert.match(await button(host,'pick2').innerText(),/Spark/i)
  await button(host,'start').click()
  await partner.waitForFunction(()=>{
    const meter=document.querySelector('#loading-progress')
    return meter && !document.querySelector('#loading').hidden && meter.position>0 && meter.position<1
  })
  await host.waitForFunction(()=>document.querySelector('#loading-stage').textContent.includes('1 / 2 ready'))
  await capture(partner,'loading-assets')
  await capture(host,'loading-wait')
  assert.ok(await partner.locator('#loading-progress').evaluate(el=>el.position<1))
  release()
  await Promise.all([playing(host),playing(partner)])
  for(const page of [host,partner])assert.equal(await page.locator('#loading-progress').evaluate(el=>el.position),1)
  await host.keyboard.press('Escape')
  await button(host,'end').click()
  await button(host,'survival').waitFor()
  // Start a second match with neither wizard ready.
  await button(host,'survival').click()
  await button(partner,'ready').waitFor()
  await button(host,'force-start').waitFor()
  assert.equal(await button(partner,'force-start').count(),0)
  assert.equal(await button(host,'start').count(),0)
  await capture(host,'force-start')
  await button(host,'force-start').click()
  await Promise.all([playing(host),playing(partner)])
  await host.keyboard.press('Escape')
  await button(host,'end').click()
  await button(host,'survival').waitFor()
  assert.deepEqual(errors,[])
  console.log('All group portraits, swaps, host-only kick, cancel, roster continuity, held asset, party barrier, normal and forced launches passed.')
} finally {
  await browser?.close()
  server.close()
  server.closeAllConnections()
}
