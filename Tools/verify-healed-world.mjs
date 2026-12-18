import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'
const js=await build({stdin:{resolveDir:process.cwd(),contents:`
  export {createHealedWorld} from './Web/healedWorld.js'
  export {WebGLRenderer,ACESFilmicToneMapping} from 'three'
`},write:false,bundle:true,format:'iife',globalName:'film'})
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.addScriptTag({content:js.outputFiles[0].text})
  const result=await page.evaluate(([frames,width,height,pace,lite])=>{
    const renderer=new film.WebGLRenderer({antialias:true})
    renderer.toneMapping=film.ACESFilmicToneMapping
    renderer.toneMappingExposure=1.1
    renderer.setSize(width,height)
    const d=new Float32Array(3500)
    d[3413]=5
    const begin=performance.now()
    const scene=film.createHealedWorld(renderer,lite)
    const buildMs=performance.now()-begin
    return scene.prepare().then(async()=>{
      const sample=document.createElement('canvas')
      sample.width=96;sample.height=54
      const analysis=sample.getContext('2d',{willReadFrequently:true})
      function pixels(t,count=1){
        d[3414]=Math.min(1,t/14)
        for(let i=0;i<count;i++)scene.draw(d,.125)
        analysis.drawImage(renderer.domElement,0,0,96,54)
        return analysis.getImageData(0,0,96,54).data
      }
      function change(first,next){
        let amount=0
        for(let i=0;i<first.length;i++)amount+=Math.abs(first[i]-next[i])
        return amount/first.length
      }
      const salt=pixels(0),green=pixels(5),orbit=pixels(14),hold=pixels(14,15)
      const delta=[change(salt,green),change(green,orbit),change(orbit,hold),change(salt,pixels(0))]
      let fps
      if(pace){
        renderer.setSize(1440,900)
        document.body.appendChild(renderer.domElement)
        const next=()=>new Promise(resolve=>requestAnimationFrame(resolve))
        fps=[]
        for(let offset of [3.7,6.8,11.8]){
          const start=await next()
          for(let i=0;i<60;i++){
            d[3414]=(offset+i/60)/14
            scene.draw(d,1/60)
            await next()
          }
          fps.push(Math.round(600000/(performance.now()-start))/10)
        }
        renderer.setSize(width,height)
      }
      let triangles=0,calls=0
      const sheet=document.createElement('canvas')
      const cols=frames.length>5?3:frames.length
      sheet.width=width*cols;sheet.height=Math.ceil(frames.length/cols)*height
      const ctx=sheet.getContext('2d')
      for(const [i,t] of frames.entries()){
        d[3414]=Math.min(1,t/14)
        scene.draw(d,1/60)
        ctx.drawImage(renderer.domElement,i%cols*width,Math.floor(i/cols)*height)
        triangles=Math.max(triangles,renderer.info.render.triangles)
        calls=Math.max(calls,renderer.info.render.calls)
      }
      const gl=renderer.getContext()
      const error=gl.getError()
      scene.dispose()
      const memory=renderer.info.memory
      renderer.dispose()
      return {buildMs,calls,triangles,error,memory,delta,fps,jpeg:sheet.toDataURL('image/jpeg',.92)}
    })
  },[process.argv[2]&&!process.argv[2].startsWith('--')?process.argv[2].split(',').map(Number):[0,1,2.5,3.8,5,6.5,7.4,8.7,10,11.5,13,14],Number(process.argv[3])||512,Number(process.argv[4])||288,process.argv.includes('--pace'),process.argv.includes('--lite')])
  const {jpeg,...stats}=result
  console.log(stats)
  assert.deepEqual(errors,[])
  assert.equal(stats.error,0)
  assert(stats.delta[0]>12&&stats.delta[1]>12,'missing valley or orbital shot')
  assert(stats.delta[2]>.1,'planet failed to rotate on hold')
  assert(stats.delta[3]<.1,'seeking to the opening should restore the salt')
  assert.equal(stats.memory.geometries,0)
  assert.equal(stats.memory.textures,0)
  if(process.argv.includes('--preview'))console.log(jpeg)
}finally{await browser.close()}
