import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const address=pathToFileURL(resolve(process.argv[2]||'Play Nightward.html')).href
const names=['Elara','Orren','Ivara','Sable']
const browser=await chromium.launch({channel:'chrome'})

async function testSeats(keyboard){
  const context=await browser.newContext({viewport:{width:1440,height:900}})
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.addInitScript(({keyboard})=>{
    localStorage.nightwardParty=JSON.stringify({players:2,fill:true,keyboard,partner:1})
    const pads=Array.from({length:keyboard?1:2},(_,index)=>({
      id:'Test Xbox '+index,index,connected:true,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))
    }))
    Object.defineProperty(navigator,'getGamepads',{value:()=>pads})
    window.setTestPad=(index,button,axis,down)=>{
      if(button!==null)pads[index].buttons[button]={pressed:down,value:down?1:0}
      pads[index].axes[0]=down?axis:0
    }
  },{keyboard})
  try{
    await page.goto(address)
    await page.locator('[data-action=choose]').click()
    const tile=i=>page.locator('[data-wizard="'+i+'"]')
    const frame=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
    const pad=(seat,button,axis,down)=>page.evaluate(args=>window.setTestPad(...args),[seat,button,axis,down])
    const p2=keyboard?0:1
    const selection=()=>page.locator('[data-wizard]').evaluateAll(tiles=>({
      picks:[1,2].map(n=>tiles.findIndex(t=>t.dataset.picks===String(n))),
      cursors:[1,2].map(n=>tiles.findIndex(t=>t.dataset.cursors.split(' ').includes(String(n))))
    }))
    async function pair(a,b){
      assert.deepEqual((await selection()).picks,[a,b])
      await page.waitForFunction(([a,b])=>{
        const pic=document.querySelector('#selectionPair')
        return !document.querySelector('#selectionParty').hidden&&pic.complete&&pic.naturalWidth>=700&&
          pic.dataset.ready==='true'&&pic.dataset.painting===String(Math.min(a,b))+Math.max(a,b)&&
          pic.style.transform===(a>b?'scaleX(-1)':'none')&&+pic.dataset.p1===a&&+pic.dataset.p2===b
      },[a,b])
      assert((await page.locator('#selectionP1').textContent()).includes(names[a]))
      assert((await page.locator('#selectionP2').textContent()).includes(names[b]))
    }
    async function tap(seat,button,axis=0){
      await pad(seat,button,axis,true);await frame();await pad(seat,button,axis,false);await frame()
    }
    async function mousePick(seat,id){
      await page.locator('[data-action=edit-seat-'+seat+']').click();await tile(id).click()
    }
    assert.equal(await page.locator('[data-wizard]').count(),4)
    const start=page.locator('[data-action=start]')
    assert.deepEqual((await selection()).picks,[-1,-1]);assert(await start.isDisabled())
    assert(await page.locator('#selectionHero').isHidden());assert(await page.locator('#selectionParty').isHidden())
    // P2 can confirm before P1. Passing through a tile only moves its cursor.
    await tap(p2,15);assert.deepEqual(await selection(),{picks:[-1,-1],cursors:[0,2]})
    await tap(p2,0);assert.deepEqual((await selection()).picks,[-1,2]);assert(await start.isDisabled())
    if(keyboard)await page.keyboard.press('Enter');else await tap(0,0)
    await pair(0,2);assert(await start.isEnabled())
    await tap(p2,14);await tap(p2,14);await tap(p2,0);await pair(0,2)
    assert((await page.locator('.pick-help').textContent()).includes('already chosen'))
    // All twelve ordered pair paintings and either player editing from a mouse.
    for(let a=0;a<4;a++)for(let b=0;b<4;b++)if(a!==b){
      const [oldA,oldB]=(await selection()).picks
      if(a===oldB)await mousePick(2,[0,1,2,3].find(n=>n!==a&&n!==oldA))
      await mousePick(1,a);await mousePick(2,b);await pair(a,b)
    }
    if(!keyboard){
      await mousePick(2,1);await mousePick(1,0);await mousePick(2,3);await pair(0,3)
      await page.locator('[data-action=map0]').click()
      await page.evaluate(()=>document.fonts.ready)
      await page.screenshot({path:'Docs/Local-Party.jpg',quality:92,type:'jpeg'})
      await mousePick(2,1)
    }
    await mousePick(1,3);await mousePick(2,0)
    await page.locator('[data-action=edit-seat-1]').click()
    await page.evaluate(({keyboard,p2})=>{
      if(keyboard)window.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowLeft',key:'ArrowLeft',bubbles:true}))
      else window.setTestPad(0,14,0,true)
      window.setTestPad(p2,15,0,true)
    },{keyboard,p2})
    await frame();if(keyboard)await page.keyboard.up('ArrowLeft');else await pad(0,14,0,false)
    await pad(p2,15,0,false);await frame()
    assert.deepEqual(await selection(),{picks:[3,0],cursors:[2,1]})
    if(keyboard)await page.keyboard.press('Enter');else await tap(0,0)
    await tap(p2,0);await pair(2,1)
    // Starting a different mode always opens an unclaimed roster, including
    // after a stored party setting or direct co-op URL.
    await page.locator('[data-action=back]').click();await page.locator('[data-action=adventure]').click()
    assert.deepEqual((await selection()).picks,[-1,-1])
    await page.locator('[data-action=players]').click()
    assert(await start.isDisabled());await tile(3).click();assert(await start.isEnabled())
    await page.goto(address+'#coop');await page.reload()
    assert.deepEqual((await selection()).picks,[-1,-1]);assert(await start.isDisabled())
    assert.deepEqual(errors,[])
    console.log((keyboard?'Keyboard + Xbox':'Two Xbox controllers')+' passed empty solo/co-op lobbies, independent navigation and confirmation, all 12 paintings, duplicate rejection, mouse seat editing and simultaneous input.')
  }finally{await context.close()}
}
try{await testSeats(false);await testSeats(true)}finally{await browser.close()}
