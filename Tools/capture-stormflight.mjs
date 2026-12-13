// Capture the menu backdrop with the same course, rider and lighting as play.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
const {outputFiles}=await build({bundle:true,write:false,minify:true,
  loader:{'.jpg':'dataurl','.png':'dataurl','.webp':'dataurl','.glb':'base64'},
  stdin:{resolveDir:process.cwd()+'/Web',contents:`
    import * as T from 'three'
    import {skyWorld} from './skyWorld.js'
    import {skyRace} from './skyRace.js'
    import {skyUnicorn,makeRider} from './skyUnicorn.js'
    const render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    render.toneMapping=T.ACESFilmicToneMapping;render.toneMappingExposure=1.1
    render.setSize(2048,1280)
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1.6,.055,1550)
    const world=skyWorld(scene),race=skyRace()
    race.step(4);world.update(race.distance,5,race.path)
    const villain=skyUnicorn(true)
    villain.seat.add(makeRider(4));scene.add(villain.root)
    villain.root.position.set(2,5,-1)
    villain.root.rotation.set(.16,.64,.18)
    villain.update(1.8,1,-.37)
    camera.position.set(-6,6,9)
    camera.lookAt(.4,5,-9)
    window.scenic=()=>{render.render(scene,camera);return render.domElement.toDataURL('image/webp',.94)}
    `}})
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu']})
try{
  const page=await browser.newPage()
  await page.addScriptTag({content:outputFiles[0].text})
  await page.waitForTimeout(750)
  const frame=await page.evaluate(()=>scenic())
  writeFileSync('Web/Art/Selection/stormflight.webp',Buffer.from(frame.split(',')[1],'base64'))
}finally{await browser.close()}
