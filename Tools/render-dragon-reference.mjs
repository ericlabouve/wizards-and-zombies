// node Tools/render-dragon-reference.mjs
// Rebuild the personal artist's static visual benchmark. No server, live game,
// external images, model calls or saved browser profile are used.
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const {outputFiles}=await build({
  stdin:{
    contents:"export {createDragon} from './Web/dragon.js';"+
      "export {WebGLRenderer,Scene,OrthographicCamera,Vector3,Box3,HemisphereLight,DirectionalLight,DefaultLoadingManager} from 'three'",
    resolveDir:fileURLToPath(new URL('../',import.meta.url))
  },
  loader:{'.jpg':'dataurl'},bundle:true,format:'iife',globalName:'Nightward',minify:true,write:false
})

async function render(){
  const {createDragon,WebGLRenderer,Scene,OrthographicCamera,Vector3,Box3,HemisphereLight,DirectionalLight,DefaultLoadingManager}=globalThis.Nightward
  const width=624,height=506,gap=3,edge=24,top=80,label=46
  const out=document.createElement('canvas')
  out.width=width*3+edge*2+gap*2;out.height=top+2*(height+label)+edge
  const ctx=out.getContext('2d')
  ctx.fillStyle='#070f1e';ctx.fillRect(0,0,out.width,out.height)
  ctx.fillStyle='#e3bf7e';ctx.font='bold 19px sans-serif';ctx.letterSpacing='4px'
  ctx.fillText('NIGHTWARD   ·   GOD MODE',edge,50)
  ctx.letterSpacing='0px';ctx.textAlign='right';ctx.fillStyle='#edf3ff';ctx.font='bold 32px Georgia,serif'
  ctx.fillText('Dragons of Nightward',out.width-edge,52)
  const renderer=new WebGLRenderer({antialias:true,alpha:true})
  renderer.setSize(width,height)
  const scene=new Scene(),camera=new OrthographicCamera(-1,1,1,-1,.1,200)
  const key=new DirectionalLight(0xffead3,2.4),rim=new DirectionalLight(0xb4d6ff,3.7)
  key.position.set(4,6,5);rim.position.set(-4,3,-5)
  scene.add(key,rim,new HemisphereLight(0xffffff,0xb7c2da,1.55))

  // Each column uses the game's actual rig, skeleton, skin and normal map for
  // a different arena. Wait for both atlas images before measuring any pose.
  const rigs=[]
  await new Promise((resolve,reject)=>{
    DefaultLoadingManager.onLoad=resolve
    DefaultLoadingManager.onError=()=>reject(Error('Dragon texture unavailable'))
    for(let i=0;i<3;i++)rigs.push(createDragon(scene,i))
  })
  const background=ctx.createRadialGradient(width*.52,height*.43,0,width*.5,height*.45,width*.7)
  background.addColorStop(0,'#324966');background.addColorStop(1,'#080d1d')
  const poses=[
    ['Awakening',2,.54,19,9],
    ['Pursuit',3,.33,-62,14],
    ['Flight',12,.28,145,19],
    ['Crest and scales',3,.63,44,6],
    ['Roar',2,.6,-56,20],
    ['Drawing breath',4,.86,28,9]
  ]
  for(const [i,[caption,state,phase,yaw,pitch]] of poses.entries()){
    const col=i%3,row=Math.floor(i/3)
    const {mesh,update}=rigs[col]
    const data=new Float32Array(2048)
    data[33]=10;data[1850]=state;data[1854]=1;data[1857]=phase
    data[1861]=1;data[1865]=1.72*phase;data[1866]=state===3?2:0
    data[1990]=1;data[1992]=1;data[1993]=state===12?6:0
    for(const rig of rigs)rig.root.visible=false
    for(let frame=0;frame<18;frame++)update(data,1/30)
    const a=yaw*Math.PI/180,b=pitch*Math.PI/180
    camera.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(100)
    camera.lookAt(0,0,0);camera.updateMatrixWorld()
    // Use the deformed vertices rather than a fixed rest-pose bounding box.
    // Frame the head and neck alone for the detail row without hiding the body.
    scene.updateMatrixWorld(true)
    const view=camera.matrixWorldInverse.clone().multiply(mesh.matrixWorld)
    const point=new Vector3(),bounds=new Box3(),skin=mesh.geometry.getAttribute('skinIndex')
    const visible=mesh.skeleton.bones.map(bone=>!row||['head','jaw','neck2'].includes(bone.name))
    for(let j=0;j<skin.count;j++){
      if(visible[skin.getX(j)])bounds.expandByPoint(mesh.getVertexPosition(j,point).applyMatrix4(view))
    }
    const size=bounds.getSize(point),scale=(row?.63:.54)*Math.max(size.x/width,size.y/height)
    if(!Number.isFinite(scale)||scale<=0)throw Error('Invalid dragon bounds')
    const {x,y}=bounds.getCenter(point)
    camera.left=x-width*scale;camera.right=x+width*scale
    camera.top=y+height*scale;camera.bottom=y-height*scale
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
    ctx.save();ctx.translate(edge+col*(width+gap),top+row*(height+label))
    ctx.fillStyle=background;ctx.fillRect(0,0,width,height)
    ctx.drawImage(renderer.domElement,0,0)
    ctx.fillStyle='#edf3ff';ctx.textAlign='left';ctx.font='bold 22px Georgia,serif'
    ctx.fillText(mesh.name,12,height+30)
    ctx.fillStyle='#89dded';ctx.textAlign='right';ctx.font='bold 15px sans-serif';ctx.letterSpacing='2px'
    ctx.fillText(caption.toUpperCase(),width-12,height+29)
    ctx.restore()
  }
  for(const rig of rigs)rig.dispose()
  renderer.dispose()
  return out.toDataURL('image/jpeg',.92)
}

const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,
  args:['--enable-gpu','--disable-background-networking','--mute-audio']})
try{
  const page=await browser.newPage({offline:true,serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  await page.setContent('<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; script-src \'unsafe-inline\'"><body></body>')
  await page.addScriptTag({content:outputFiles[0].text})
  const image=await page.evaluate(render)
  assert.deepEqual(errors,[])
  assert.match(image,/^data:image\/jpeg;base64,/)
  const bytes=Buffer.from(image.split(',')[1],'base64')
  assert.ok(bytes.length>100000)
  await writeFile(new URL('../Server/dragon-reference.jpg',import.meta.url),bytes)
  console.log('Rendered three Nightward dragons in six poses:',bytes.length,'bytes')
}finally{await browser.close()}
