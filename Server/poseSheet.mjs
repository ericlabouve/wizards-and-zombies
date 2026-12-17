import {fileURLToPath} from 'node:url'
import {creation} from './creation.mjs'
import {spellAtLevel} from './power.mjs'

// Only the personal launcher needs the renderer. The hosted server can load
// this module on a machine without esbuild, Playwright, Chrome or the Web tree.
let bundle
async function renderer(){
  const {build}=await import('esbuild')
  const {outputFiles}=await build({
    stdin:{
      contents:"export {createdArt} from './Web/createdArt.js';"+
        "export {operations} from './Server/creation.mjs';"+
        "export {WebGLRenderer,Scene,OrthographicCamera,Vector3,Box3,HemisphereLight,DirectionalLight} from 'three'",
      resolveDir:fileURLToPath(new URL('../',import.meta.url))
    },
    bundle:true,format:'iife',globalName:'Preview',minify:true,write:false
  })
  return outputFiles[0].text
}

// This function runs on a blank, offline page. The separate Playwright
// argument is canonical animation data, never source text from the artist.
function draw(design){
  const {createdArt,operations,WebGLRenderer,Scene,OrthographicCamera,Vector3,Box3,HemisphereLight,DirectionalLight}=globalThis.Preview
  const tile=480,label=30
  const out=document.createElement('canvas')
  out.width=3*tile;out.height=2*(tile+label)
  const ctx=out.getContext('2d')
  const renderer=new WebGLRenderer({antialias:true,alpha:true})
  renderer.setSize(tile,tile)
  const scene=new Scene(),camera=new OrthographicCamera(-1,1,1,-1,.1,4096)
  const key=new DirectionalLight(0xfff8f2,2.15),rim=new DirectionalLight(0xe5f4ff,1.75)
  key.position.set(4,6,5);rim.position.set(-4,3,-5)
  const {root,update}=createdArt(design)
  scene.add(root,key,rim,new HemisphereLight(0xffffff,0xc7cce0,1.45))
  const mesh=root.children.find(o=>o.isSkinnedMesh)
  const span=design.loop||design.tracks?.reduce((end,[,keys])=>Math.max(end,keys.at(-1)[0]),0)||design.duration
  const cycle=design.program.reduce((sum,row)=>sum+row[1],0)
  const back=ctx.createRadialGradient(tile/2,.44*tile,0,tile/2,.44*tile,.72*tile)
  back.addColorStop(0,'#455264');back.addColorStop(1,'#10151f')
  const point=new Vector3(),bounds=new Box3()
  // Fit the projected, deformed vertices on each frame. Rest-pose boxes miss
  // articulated limbs, and a collapsed effect at a distant anchor is invisible.
  function frame(yaw,pitch){
    const a=yaw*Math.PI/180,b=pitch*Math.PI/180
    camera.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(2048)
    camera.lookAt(0,0,0);camera.updateMatrixWorld()
    root.updateMatrixWorld(true)
    const view=camera.matrixWorldInverse.clone().multiply(mesh.matrixWorld)
    const skin=mesh.geometry.getAttribute('skinIndex')
    const visible=mesh.skeleton.bones.map(bone=>bone.matrixWorld.getMaxScaleOnAxis()>.00001)
    bounds.makeEmpty()
    for(let i=0;i<skin.count;i++){
      if(visible[skin.getX(i)])bounds.expandByPoint(mesh.getVertexPosition(i,point).applyMatrix4(view))
    }
    if(bounds.isEmpty())return false
    const size=bounds.getSize(point),r=.56*Math.max(size.x,size.y)
    if(!Number.isFinite(r)||r<.00001)return false
    const {x,y}=bounds.getCenter(point)
    camera.left=x-r;camera.right=x+r;camera.top=y+r;camera.bottom=y-r
    camera.updateProjectionMatrix()
    return true
  }
  const views=[[.08,0,5],[.24,38,15],[.46,180,5],[.55,-25,8],[.73,90,8],[.91,-143,16]]
  for(const [i,[position,yaw,pitch]] of views.entries()){
    // A timed entrance, dissolve or explosion can hide the entire rig.
    // Try adjacent instants instead of forwarding empty panels to the model.
    let age,op,ready=false
    for(const shift of [0,.07,-.07,.17,-.17,.33,-.33,.5]){
      age=((position+shift+1)%1)*span
      let elapsed=age%cycle
      let row=0
      while(row+1<design.program.length&&elapsed>=design.program[row][1])elapsed-=design.program[row++][1]
      const [action,seconds,strength,radius]=design.program[row]
      op=action
      const index=operations.indexOf(op)
      const flash=index>=operations.indexOf('strike')?Math.max(0,.3-elapsed):0
      update(age,design.duration-age,seconds-elapsed,flash,[index,row,0,Math.min(5,radius),strength,radius],0)
      if(frame(yaw,pitch)){ready=true;break}
    }
    if(!ready)throw Error('No visible pose')
    renderer.render(scene,camera)
    ctx.save();ctx.translate((i%3)*tile,Math.floor(i/3)*(tile+label))
    ctx.fillStyle='#090d16';ctx.fillRect(0,0,tile,tile+label)
    ctx.fillStyle=back;ctx.fillRect(1,1,tile-2,tile-2)
    ctx.drawImage(renderer.domElement,0,0)
    ctx.fillStyle='#eceff5';ctx.font='16px monospace';ctx.textAlign='center'
    ctx.fillText(age.toFixed(2)+' s   ·   '+yaw+'°   ·   '+op,tile/2,tile+20)
    ctx.restore()
  }
  renderer.dispose()
  return out.toDataURL('image/jpeg',.9)
}

export async function poseSheet(design,signal){
  const timeout=AbortSignal.timeout(15000)
  const stop=signal?AbortSignal.any([signal,timeout]):timeout
  stop.throwIfAborted()
  const validated=creation(design)
  if(!validated)throw Error('Invalid pose sheet design')
  const [script,{chromium}]=await Promise.all([
    bundle??=renderer().catch(error=>{bundle=undefined;throw error}),
    import('playwright')
  ])
  stop.throwIfAborted()
  const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,timeout:10000,
    args:['--enable-gpu','--mute-audio','--disable-background-networking']})
  const close=()=>browser.close().catch(()=>{})
  stop.addEventListener('abort',close,{once:true})
  try{
    stop.throwIfAborted()
    const page=await browser.newPage({offline:true,serviceWorkers:'block'})
    await page.setContent('<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'"><body></body>')
    await page.addScriptTag({content:script})
    const jpeg=await page.evaluate(draw,spellAtLevel(validated,19))
    stop.throwIfAborted()
    return jpeg
  }catch(error){
    stop.throwIfAborted()
    throw error
  }finally{
    stop.removeEventListener('abort',close)
    await close()
  }
}
