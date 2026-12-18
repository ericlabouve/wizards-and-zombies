// Render registered comparisons and export posed geometry for Blender QA.
// Pass a baseline directory containing Web/ to compare two workspaces.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
if(!process.argv[2])throw Error('Pass the pre-sculpt project directory containing Web/ to compare against.')
const baseline=resolve(process.argv[2])
const destination='.web-build/studies'
mkdirSync(destination,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text().slice(0,400))})
  for(const index of [0,1]){
    const bundle=await build({
      plugins:index?[]:[{name:'baseline',setup(b){
        b.onResolve({filter:/^\.\//},args=>{
          if(args.importer.endsWith('/secondToll.js')&&!args.path.includes('noon.js'))return {path:resolve(baseline,'Web',args.path)}
        })
      }}],
      entryPoints:['Web/secondToll.js'],bundle:true,write:false,format:'iife',globalName:'version'+index,
    })
    await page.addScriptTag({content:bundle.outputFiles[0].text})
  }
  const three=await build({stdin:{contents:"export * from 'three'",resolveDir:process.cwd()},bundle:true,write:false,format:'iife',globalName:'THREE'})
  await page.addScriptTag({content:three.outputFiles[0].text})
  await page.evaluate(()=>{
    const r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    const width=1016,height=830
    r.setSize(width,height)
    const views=[version0.secondToll(false),version1.secondToll(false)]
    const output=document.createElement('canvas'),ctx=output.getContext('2d')
    output.width=width*2+4;output.height=height+88
    window.shoot=(i,k,label)=>{
      ctx.fillStyle='#09111f';ctx.fillRect(0,0,output.width,output.height)
      for(const [j,view] of views.entries()){
        for(let n=1;n<=16;n++)view.pose(i,.63*n/16,width/height,1/30,k)
        const lens=view.lens
        view.hall.visible=false
        view.world.background.setHex(0x101d2d)
        lens.fov=[0,34,41,36,31,30,36,33,33,35][i]
        if(i===6)lens.lookAt(-.88,2.58,0)
        if(i===3)lens.lookAt(0,3.22,0)
        if(i===1)lens.lookAt(0,1.98,0)
        if(i===9)lens.lookAt(-.34,1,0)
        lens.updateProjectionMatrix()
        r.render(view.world,lens)
        const left=j*(width+4)
        ctx.drawImage(r.domElement,left,88)
        ctx.fillStyle=j?'#a7f2df':'#e6cb99';ctx.font='bold 22px system-ui';ctx.letterSpacing='3px'
        ctx.fillText(j?'BLENDER 5.3.1':'BEFORE',left+34,53)
        ctx.font='30px Georgia';ctx.letterSpacing='0px';ctx.fillStyle='#f9eddf';ctx.textAlign='right'
        ctx.fillText(label+(k?'   /   The Returned':''),left+width-31,54);ctx.textAlign='left'
      }
      return output.toDataURL('image/jpeg',.94)
    }
    window.bake=()=>{
      const shapes=[]
      views[1].group.traverseVisible(o=>{
        if(!o.isMesh||o.isInstancedMesh||!o.geometry?.attributes?.position)return
        const p=new THREE.Vector3(),g=o.geometry,verts=[],faces=[]
        for(let i=0;i<g.attributes.position.count;i++){
          o.getVertexPosition(i,p).applyMatrix4(o.matrixWorld)
          for(const x of [p.x,-p.z,p.y]){
            if(!Number.isFinite(x))throw Error(o.name+' has invalid vertices')
            verts.push(Math.round(x*1e4))
          }
        }
        const ix=g.index?.array,cap=Math.min(g.drawRange.count,(ix?.length??verts.length/3)-g.drawRange.start)
        for(let i=g.drawRange.start;i<g.drawRange.start+cap;i++)faces.push(ix?ix[i]:i)
        shapes.push([o.name,verts,faces])
      })
      return JSON.stringify(shapes)
    }
  })
  const names=['','Bell Prior','Sirocco','Asterion','The Syzygy','Last Astronomer','The Last Hour & Rime','Key Bearers','Ink Regent','Glass Newt']
  for(const id of [1,2,3,4,5,6,8,9])for(const k of [0,1]){
    const name=destination+'/'+id+'-'+k
    const url=await page.evaluate(p=>shoot(...p),[id,k,names[id]])
    writeFileSync(name+'.jpg',Buffer.from(url.split(',')[1],'base64'))
    assert.deepEqual(errors,[])
    const snapshot=await page.evaluate(()=>bake())
    assert.ok(snapshot.length>10000,name)
    writeFileSync(name+'.json',snapshot)
    console.log(name,snapshot.length)
  }
}finally{await browser.close()}
