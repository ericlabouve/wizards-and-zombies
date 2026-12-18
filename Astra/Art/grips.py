"""Pose the original modeled grips in Blender and bake the skin atlas per vertex."""
import bpy,sys,subprocess,json
import numpy as np
from pathlib import Path
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'Astra/Art'))
from meshbank import Bank
bank=Bank('grips')
js="""
import {build} from 'esbuild'
const {outputFiles}=await build({entryPoints:['Web/hands.js'],bundle:true,platform:'node',format:'esm',write:false,loader:{'.jpg':'dataurl','.png':'dataurl'}})
const {createHands}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
const data=[]
for(let i=0;i<4;i++){
 const hands=createHands(i)
 hands.root.updateMatrixWorld(true)
 for(const [j,side] of hands.root.children.entries()){
  const body=[{pts:[],tri:[]},{pts:[],tri:[]}]
  side.traverseVisible(mesh=>{
   if(!mesh.isMesh)return
   const mat=mesh.material,g=mesh.geometry,{position:p,color,uv,contactShade:ao}=g.attributes
   const {pts,tri}=body[mat.metalness>.25?1:0],base=pts.length
   const pos=side.position.clone()
   for(let k=0;k<p.count;k++){
    pos.fromBufferAttribute(p,k).applyMatrix4(mesh.matrixWorld).sub(side.position)
    const c=mat.color.clone()
    if(color)c.multiply(mat.color.clone().fromBufferAttribute(color,k))
    if(ao)c.multiplyScalar(.09+.91*ao.getX(k)**2)
    pts.push([pos.x,-pos.z,pos.y,c.r,c.g,c.b,ao&&uv?uv.getX(k):-1,ao&&uv?uv.getY(k):-1])
   }
   const index=k=>base+(g.index?g.index.getX(k):k),flip=mesh.matrixWorld.determinant()<0
   for(let k=0;k<(g.index?.count??p.count);k+=3)tri.push([index(k),index(k+(flip?2:1)),index(k+(flip?1:2))])
  })
  data.push(body)
 }
}
process.stdout.write(JSON.stringify(data))
"""
data=json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=root))
im=bpy.data.images.load(str(root/'Web/Art/grasp-skin.jpg'))
im.pack()
w,h=im.size
pixels=np.array(im.pixels[:],dtype=np.float32).reshape((h,w,4))
for j,pair in enumerate(data):
    for k,mesh in enumerate(pair):
        v=np.array(mesh['pts'])
        if not len(v): raise ValueError('Empty grip')
        sel=v[:,6]>=0
        v[sel,3:6]*=pixels[(v[sel,7]*(h-1)).astype(int), (v[sel,6]*(w-1)).astype(int),:3]
        obj=bank.add(f'Grip{j}{k}',v[:,:3].tolist(),mesh['tri'],v[:,3:6].tolist(),finish='metal' if k else 'matte')
        obj.location=((j%2)*.64,(j//2)*.78,0)
bank.save()
