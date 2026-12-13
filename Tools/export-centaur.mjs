// The procedural Unreal mesh uses the browser model's full smooth weights.
// Sample the author's two-link hoof solver into continuous idle, canter and gallop clips.
import {writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'

const built=await build({
  absWorkingDir:fileURLToPath(new URL('../',import.meta.url)),
  entryPoints:['Web/centaur.js'],bundle:true,platform:'node',format:'esm',write:false,
  loader:{'.jpg':'dataurl'}
})
const {createCentaur}=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'))
const guide=createCentaur(),mesh=guide.root.children.find(o=>o.isSkinnedMesh)
if(!mesh)throw Error('Centaur rig missing')
guide.root.updateMatrixWorld(true)
const {position,normal,uv,skinWeight,skinIndex}=mesh.geometry.attributes
const bones=mesh.skeleton.bones,index=mesh.geometry.index.array,frames=64
const clipStride=4+16*bones.length
const payload=Buffer.alloc(20+position.count*40+index.length*4+bones.length*48+3*frames*clipStride)
let at=0
function f(value){if(!Number.isFinite(value))throw Error('Invalid scalar');at=payload.writeFloatLE(value,at)}
function uint(value){at=payload.writeUInt32LE(value,at)}
payload.write('NCG1',at);at+=4
uint(position.count);uint(index.length);uint(bones.length);uint(frames)
for(let v=0;v<position.count;v++){
  // Native centimetres / Unreal axes. Storing the converted frame here makes
  // the per-frame path just an indexed pair of rotation/translation transforms.
  for(const x of [-position.getZ(v)*100,position.getX(v)*100,position.getY(v)*100])f(x)
  let n=[-normal.getZ(v),normal.getX(v),normal.getY(v)],len=Math.hypot(...n)
  if(len<1e-6){n=[0,0,1];len=1}
  n.forEach(x=>f(x/len));f(uv.getX(v));f(1-uv.getY(v))
  const a=skinIndex.getX(v),b=skinIndex.getY(v)
  if(a>=bones.length||b>=bones.length||skinWeight.getZ(v)||skinWeight.getW(v)||
    Math.abs(skinWeight.getX(v)+skinWeight.getY(v)-1)>1.e-5)throw Error('Invalid weights')
  at=payload.writeUInt16LE(a,at);at=payload.writeUInt16LE(b,at);f(skinWeight.getY(v))
}
for(const id of index){if(id>=position.count)throw Error('Bad triangle');uint(id)}
for(const [i,bone] of bones.entries()){
  const parent=bones.indexOf(bone.parent)
  if((i===0)!==(parent===-1)||parent>=i||!bone.name||bone.name.length>31)throw Error('Invalid bone '+bone.name)
  payload.write(bone.name,at,31,'utf8');at+=32;at=payload.writeInt32LE(parent,at)
  const w=bone.matrixWorld.elements
  f(-100*w[14]);f(100*w[12]);f(100*w[13])
}
for(const speed of [0,5.4,9]){
  const model=createCentaur(),rig=model.root.children[0].skeleton.bones,data=new Float32Array(1977)
  data[1970]=data[1975]=1;data[1971]=+(speed>0);data[32]=100
  model.update(data,0)
  const hz=speed===0?1/6:speed===5.4?1.65:2.17
  // Settle speed and head direction at the beginning of a stride.
  const settle=20/hz
  data[1973]+=speed*settle
  model.update(data,settle)
  for(let i=0;i<frames;i++){
    data[10]=speed?0:1.8*(1-Math.cos(i*2*Math.PI/frames))
    const dt=(i?1:0)/(frames*hz)
    data[1973]+=speed*dt
    model.update(data,dt);f(model.bob*100)
    for(const bone of rig){
      const q=bone.quaternion
      // Unreal's coordinate frame has the opposite handedness.
      f(q.z);f(-q.x);f(-q.y);f(q.w)
    }
  }
  model.dispose()
}
if(at!==payload.length)throw Error('Invalid centaur bundle size')
writeFileSync(new URL('../Content/Data/centaur.bin',import.meta.url),payload)
console.log(position.count,'vertices,',index.length/3,'triangles,',bones.length,'bones,',3*frames,'sampled poses,',payload.length,'bytes')
guide.dispose()
