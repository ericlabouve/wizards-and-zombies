import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  await page.goto(pathToFileURL(resolve('Play Nightward.html')).href)
  await page.click('[data-action=choose]')
  const scenes=new Set(),figures=new Set()
  for(let m=0;m<4;m++)for(let h=0;h<4;h++){
    if(m===3&&h===0){await page.click('[data-action=back]');await page.click('[data-action=adventure]')}
    if(m<3)await page.click('[data-action=map'+m+']')
    await page.click('[data-action=hero'+h+']')
    const view=await page.evaluate(async()=>{
      const scene=document.querySelector('#selectionLevel'),figure=document.querySelector('#selectionHero')
      await Promise.all([scene.decode(),figure.decode()])
      const reader=new TextEncoder()
      const hash=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',reader.encode(data)))).slice(0,8).join('-')
      return {scene:await hash(scene.currentSrc),figure:await hash(figure.currentSrc),width:scene.naturalWidth,height:figure.naturalHeight,
        label:document.getElementById('selectionArt').getAttribute('aria-label')}
    })
    assert(view.width>=1200&&view.height>=1000)
    assert(view.label.startsWith(['Elara','Orren','Ivara','Sable'][h]+' in '))
    scenes.add(view.scene);figures.add(view.figure)
    if(h===2&&m===2)await page.screenshot({path:'Docs/Selection.jpg',type:'jpeg',quality:90})
  }
  assert.equal(scenes.size,4);assert.equal(figures.size,4)
  await page.click('[data-action=back]');assert(await page.locator('#selectionArt').isHidden())
  console.log('All sixteen offline character and arena menu combinations decoded and switched successfully.')
}finally{await browser.close()}
