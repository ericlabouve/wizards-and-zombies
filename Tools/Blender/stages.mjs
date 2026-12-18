// Run after preparing the benchmark build. Collect the active triangle
// meshes, before screen-space effects, for the offline Blender review.
import {mkdirSync} from 'node:fs'
// After preparing the benchmark, capture combat poses with a clean lens.
// The camera runs once after the simulation and never feeds back into it.
import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const lite=process.argv.includes('--lite')
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text().slice(0,400))})
  await page.addInitScript(()=>Object.defineProperty(navigator,'getGamepads',{value:()=>[]}))
  await page.goto(pathToFileURL(resolve('.web-build/benchmark.html')).href+(lite?'#xbox':''))
  for(const action of ['choose','cpu-fill','map4','hero0','start'])await page.click('[data-action="'+action+'"]')
  await page.waitForFunction(()=>window.orreryProbe&&document.querySelector('#loading').hidden&&!document.querySelector('#menu').childElementCount)
  await page.waitForTimeout(400)
  mkdirSync('.web-build/studies',{recursive:true})
  for(let stage=0;stage<4;stage++){
    if(stage){
      await page.evaluate(i=>visitDescent(i,.96),stage)
      await page.waitForFunction(i=>orreryProbe().depth===i&&!orreryProbe().fall,stage)
    }
    await page.waitForTimeout(700)
    const keys=await page.evaluate(()=>{
      const {scene,THREE,courtHeight}=reviewSet()
      const point=new THREE.Vector3(),im=new THREE.Matrix4(),mat=new THREE.Matrix4()
      scene.updateMatrixWorld(true)
      const groups=[]
      scene.traverseVisible(o=>{
        if(!o.isMesh||!o.geometry.attributes.position||!o.material.visible)return
        const m=o.geometry,idx=m.index?.array,attr=m.attributes.position
        const n=Math.min((idx?.length??attr.count)-m.drawRange.start,m.drawRange.count)
        if(n<3||m.drawRange.start<0)return
        const bend=o.material.customProgramCacheKey().endsWith('-orrery')
        const verts=[],faces=[]
        const count=o.isInstancedMesh?o.count:1
        for(let i=0;i<count;i++){
          if(o.isInstancedMesh){o.getMatrixAt(i,im);mat.multiplyMatrices(o.matrixWorld,im)}
          else mat.copy(o.matrixWorld)
          const base=verts.length/3
          for(let j=0;j<attr.count;j++){
            o.getVertexPosition(j,point).applyMatrix4(mat)
            if(bend)point.y+=courtHeight(point.x,point.z)
            for(const x of [point.x,-point.z,point.y]){
              if(!Number.isFinite(x))throw Error(o.name+' geometry')
              verts.push(Math.round(10000*x))
            }
          }
          for(let j=m.drawRange.start;j<m.drawRange.start+n;j++)faces.push(base+(idx?idx[j]:j))
        }
        if(faces.length)groups.push([o.name||o.parent.name||o.material.type,verts,faces])
      })
      window.staging=JSON.stringify(groups)
      return [staging.length,groups.length]
    })
    console.log(stage,keys)
    for(let j=0;j<keys[0];j+=2**21){
      const block=await page.evaluate(j=>staging.slice(j,j+2**21),j)
      writeFileSync('.web-build/studies/zone'+stage+'.json',block,{flag:j?'a':'w'})
    }
    await page.evaluate(()=>delete window.staging)
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
