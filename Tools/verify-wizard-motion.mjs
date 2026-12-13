// Exercise the same bindings as gameplay without requiring a graphics context.
import {build} from 'esbuild'
import {ShaderLib} from 'three'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const heroes=JSON.parse(readFileSync('Web/magic.json','utf8'))
const bundle=await build({entryPoints:['Web/actors.js'],bundle:true,platform:'node',
  format:'esm',write:false,loader:{'.jpg':'empty'}})
const {createWizard,createAster}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))

const poses=new Set()
for(const [id,hero] of heroes.entries()){
  const actor=createWizard(id)
  const skin=actor.root.children.find(o=>o.isSkinnedMesh)
  for(const [name,attr] of Object.entries(skin.geometry.attributes))
    assert(attr.array.every(Number.isFinite),hero.name+' '+name)
  assert(skin.geometry.index.array.every(i=>i<skin.geometry.attributes.position.count),hero.name+' skin index')
  // Check the live bindings through a blink, a change of gaze and a cast.
  // Shader text is compiled separately in the browser spellbook test.
  const shader={...ShaderLib.standard,uniforms:{}}
  skin.material.onBeforeCompile(shader)
  const {faceIndex,faceBlink,expression,gazeOffset}=shader.uniforms
  assert.equal(faceIndex.value,id)
  let lids=0,glance=0,concentration=0
  const parts=[]
  actor.root.traverse(o=>{if(o.isMesh&&o!==skin)parts.push(o)})
  assert(parts.length>0,hero.name+' has no costume')
  const owned=new Set()
  for(const mesh of parts){
    const geometry=mesh.geometry
    for(const a of Object.values(geometry.attributes))assert(a.array.every(Number.isFinite),mesh.name)
    if(geometry.index)assert(geometry.index.array.every(i=>i<geometry.attributes.position.count))
    owned.add(geometry)
    owned.add(mesh.material)
    if(mesh.material.map)owned.add(mesh.material.map)
  }
  for(const item of owned)item.addEventListener('dispose',()=>owned.delete(item))
  const joint=name=>skin.skeleton.getBoneByName(name)
  let frame=0
  for(const [slot,spell] of hero.spells.entries()){
    for(const mode of ['run','jump','ride']){
      for(let k=0;k<60;k++){
        const t=frame++/60
        actor.root.rotation.y=.9*Math.sin(t)
        actor.castPose(spell.kind,k<30?1:2,(k%30)/30,slot)
        actor.update(t,1/60,mode==='run'?1:0,k===30?1:0,3,mode==='jump'?Math.sin(k*Math.PI/60):0)
        lids=Math.max(lids,faceBlink.value)
        glance=Math.max(glance,gazeOffset.value.length())
        concentration=Math.max(concentration,expression.value.x)
        actor.ride(mode==='ride'?1.5:0,.1,.3)
        actor.root.updateMatrixWorld(true)
        actor.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite),hero.name+' '+spell.name+' '+o.name))
        assert(actor.tip.parent===joint('wrist-1'))
        assert(actor.focusAnchor.parent===joint('wrist1'))
      }
    }
  }
  assert(lids>.9&&lids<=1,hero.name+' eyelids')
  assert(glance>.25&&glance<1,hero.name+' gaze')
  assert(concentration>.8&&concentration<=1,hero.name+' casting expression')
  // Compare the lower-body response independently of the random start phase.
  for(let k=0;k<30;k++)actor.update(k/60,1/60,1,0)
  const angles=[]
  for(let k=0;k<120;k++){
    actor.update((k+30)/60,1/60,1,0)
    angles.push(joint('thigh1').rotation.x)
  }
  poses.add((Math.max(...angles)-Math.min(...angles)).toFixed(2))
  actor.dispose()
  assert.equal(owned.size,0,hero.name+' left a costume resource allocated')
  console.log(hero.name,parts.length,'costume meshes,',frame,'cast poses')
}
assert.equal(poses.size,heroes.length,'Each wizard should have a distinct stride')
// Aster and both shadows share sculpt buffers, while each has independent
// facial expressions, costume motion and a jaw driven by his own voice.
const aster=createAster(),shadow=createAster()
const mesh=a=>a.root.children.find(o=>o.isSkinnedMesh)
const joint=(a,name)=>mesh(a).skeleton.getBoneByName(name)
const shader={...ShaderLib.standard,uniforms:{}}
mesh(aster).material.onBeforeCompile(shader)
assert.equal(shader.uniforms.faceIndex.value,4)
assert.equal(mesh(aster).geometry,mesh(shadow).geometry)
const clothing=[]
aster.root.traverse(o=>{
  if(!o.isMesh)return
  if(!o.isSkinnedMesh)clothing.push(o)
  const g=o.geometry
  for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite),o.name)
  if(g.index)assert(g.index.array.every(i=>i<g.attributes.position.count))
})
assert(clothing.length>=5&&clothing.every(o=>o.name.startsWith('Aster')))
aster.speak(.9)
for(let i=0;i<20;i++)aster.update(i/60,1/60,0,0)
assert(joint(aster,'jaw').rotation.x>.08&&shader.uniforms.asterSpeech.value>.84)
assert.equal(joint(shadow,'jaw').rotation.x,0)
aster.speak(0)
for(let i=0;i<180;i++){
  aster.castPose(['pierce','nova','storm'][Math.floor(i/60)],i%60<30?1:2,i%30/30)
  aster.update(i/60,1/60,1,0)
  aster.ride(i<60?1.5:0,.1,.4)
  aster.root.updateMatrixWorld(true)
  for(const obj of clothing)assert(obj.matrixWorld.elements.every(Number.isFinite),obj.name)
}
assert(joint(aster,'jaw').rotation.x<.001)
aster.dispose()
shadow.update(1,1/60,1,1)
shadow.dispose()
console.log('Aster jaw, costume, gesture, riding and independent shadow passed')
