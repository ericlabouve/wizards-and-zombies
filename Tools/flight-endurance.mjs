import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
// Drive the complete Level 2 through the Gamepad API. No encounter skips or state edits.
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  const errors=[]
  page.on('pageerror',err=>{errors.push(err.message);console.log(err)})
  await page.addInitScript(()=>{
    const pads=[0,1].map(index=>({id:'Flight test '+index,index,connected:true,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))}))
    Object.defineProperty(navigator,'getGamepads',{value:()=>pads})
    window.flyTest=()=>{
      const r=window.observeFlight?.()
      if(!r||r.phase==='won'||!r.clouds)return
      r.players.forEach((p,i)=>{
        const pad=pads[i],cloud=r.clouds.find(c=>c.d>0&&c.d<p.speed*1.5)
        const incoming=r.bolts.find(b=>b.player===i&&(b.fire||b.warning>.35))
        let x=i?2:-2,y=3
        if(r.phase!=='race'){x=r.target.x*.55;y=r.target.y}
        if(cloud&&Math.abs(cloud.x-x)<4&&Math.abs(y+1.5-cloud.y)<4)y=cloud.y<5.5?7.8:0
        // Climb or dive clear of the full three-lane dragon volley.
        if(incoming?.fire)y=incoming.aimY<5.5?8:0
        else if(incoming)x=incoming.aimX<0?4:-4
        pad.axes[0]=Math.abs(x-p.x)>1.1?Math.sign(x-p.x):0
        pad.axes[1]=Math.abs(y-p.y)>.9?Math.sign(p.y-y):0
        pad.buttons[6].pressed=pad.axes[0]*r.turn>.1
        for(const b of [4,7])pad.buttons[b].pressed=true
      })
    }
  })
  await page.goto(pathToFileURL(resolve('.web-build/benchmark.html')).href+'#sky')
  const click=id=>page.click('[data-action="'+id+'"]')
  for(const key of ['players','edit-seat-1','hero1','edit-seat-2','hero2','start'])await click(key)
  await page.waitForFunction(()=>flightProbe().stage==='flight')
  await page.evaluate(()=>{
    window.flightFrames={count:0,phase:[],late:0,caught:null,slowed:false,casts:[],last:performance.now()}
    const pilot=setInterval(window.flyTest,180)
    function tick(t){
      const f=window.flightFrames,r=window.observeFlight()
      if(flightProbe().stage==='plea'){
        f.cleared=flightProbe().cleared
        clearInterval(pilot)
        return
      }
      if(!r){requestAnimationFrame(tick);return}
      if(f.phase.at(-1)!==r.phase)f.phase.push(r.phase)
      if(r.phase==='race'){
        if(r.target.slow>0)f.slowed=true
        for(const s of r.shots)if(s.slot===0)f.casts[s.player]=s.kind
      }else if(r.phase==='aster'&&f.caught===null)f.caught=r.time
      if(t-f.last>33.4)f.late++
      f.count++;f.last=t
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  const start=Date.now()
  for(let n=0;n<40;n++){
    // The plea is brief. Capture its arrival even if a ten-second status
    // interval straddles the entire cutscene.
    await page.waitForFunction(()=>window.flightFrames.cleared!==undefined||flightProbe().stage==='lost',null,{timeout:10000})
      .catch(error=>{if(error.name!=='TimeoutError')throw error})
    const p=await page.evaluate(()=>{
      const r=observeFlight()
      return {state:flightProbe().screen,t:Math.round(r?.time),stage:r?.phase,
        hp:r?.players?.map(p=>Math.round(p.hp)),gap:Math.round(r?.gap),boss:r?.target?.hp,...window.flightFrames}
    })
    console.log(p.t,p.stage,p.hp,p.gap,p.boss,(p.count*1000/(Date.now()-start)).toFixed(1)+' fps',p.late+' late')
    if(n===2||n===7)await page.screenshot({path:'.web-build/sky-long-'+n+'.jpg',quality:92})
    if(p.cleared!==undefined){
      assert.equal(p.cleared,2)
      assert.deepEqual(p.phase,['race','aster','dragon','won'])
      assert.deepEqual(p.casts,['burst','pierce'],'Orren and Ivara must cast their own basic spells')
      assert(p.slowed,'Spell hits must slow Aster during the chase')
      assert(p.caught>0&&p.caught<=150,'Catch Aster within the chase deadline')
      assert.deepEqual(errors,[])
      console.log('Uninterrupted flight passed.')
      break
    }
    assert(['play','loading'].includes(p.state))
  }
  assert.equal(await page.evaluate(()=>window.flightFrames.cleared),2)
}finally{await browser.close()}
