// Export the photographic rigs for Unreal's camera-facing -Z conversion.
// Vertex payload (36 bytes) precedes indices, per-vertex joint bytes, then UVs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { Vector3, Matrix4, Matrix3 } from 'three';
const root=fileURLToPath(new URL('.',import.meta.url));
const bundled=await build({absWorkingDir:root,entryPoints:['Web/actors.js'],bundle:true,format:'esm',platform:'node',
  loader:{'.jpg':'dataurl'},write:false,minify:true});
const { createExportPose }=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].contents).toString('base64'));
const dest=new URL('Content/Data/',import.meta.url);
mkdirSync(dest,{recursive:true});
const groups={'thigh-1':1,'shin-1':1,thigh1:2,shin1:2,'arm-1':3,'fore-1':3,arm1:4,fore1:4,focus:4,cloak:5,'hem-1':5,hem1:5,'wrist-1':3,wrist1:4};

function encode(mesh,independentHead){
  const {position,normal,color,aGlow,skinIndex,skinWeight,uv}=mesh.geometry.attributes;
  const source=mesh.geometry.index.array, skeleton=mesh.skeleton;
  const vertices=[],uvs=[],tags=[],indices=[],mapped=new Map(),boneForVertex=[];
  const poses=skeleton.bones.map((b,i)=>new Matrix4().multiplyMatrices(b.matrixWorld,skeleton.boneInverses[i]));
  const normalMatrices=poses.map(m=>new Matrix3().getNormalMatrix(m));
  for(let i=0;i<position.count;i++){
    const a=skinWeight.getX(i)>=skinWeight.getY(i)?skinIndex.getX(i):skinIndex.getY(i);
    const name=skeleton.bones[a].name;
    boneForVertex[i]=independentHead && (name==='head'||name==='jaw')?6:groups[name]??0;
  }
  function insert(old,group){
    const key=old*7+group;
    if(mapped.has(key))return mapped.get(key);
    const next=tags.length, pos=new Vector3(),norm=new Vector3();
    for(let ch=0;ch<2;ch++){
      const weight=skinWeight.getComponent(old,ch);
      if(weight===0)continue;
      const bone=skinIndex.getComponent(old,ch);
      pos.addScaledVector(new Vector3().fromBufferAttribute(position,old).applyMatrix4(poses[bone]),weight);
      norm.addScaledVector(new Vector3().fromBufferAttribute(normal,old).applyMatrix3(normalMatrices[bone]),weight);
    }
    norm.normalize();
    if(norm.lengthSq()<.5)norm.set(0,1,0);
    const gain=1+aGlow.getX(old)*.6;
    vertices.push(pos.x,pos.y,pos.z,norm.x,norm.y,norm.z,color.getX(old)*gain,color.getY(old)*gain,color.getZ(old)*gain);
    uvs.push(uv.getX(old),uv.getY(old));tags.push(group);mapped.set(key,next);
    return next;
  }
  for(let k=0;k<source.length;k+=3){
    const a=source[k],b=source[k+1],c=source[k+2];
    const group=boneForVertex[b]===boneForVertex[c]?boneForVertex[b]:boneForVertex[a];
    const tri=[insert(a,group),insert(b,group),insert(c,group)];
    const va=new Vector3().fromArray(vertices,tri[0]*9);
    const cross=new Vector3().fromArray(vertices,tri[1]*9).sub(va).cross(new Vector3().fromArray(vertices,tri[2]*9).sub(va));
    if(cross.lengthSq()<1e-20)continue;
    if(cross.dot(new Vector3().fromArray(vertices,tri[0]*9+3))<0)tri.reverse();
    indices.push(...tri);
  }
  // The new hats, hair and mantles live on bones outside the skinned
  // geometry. Bake opaque fittings into the matching native joint group.
  // Animated wisps and sparks are browser effects, not costume surfaces.
  const inverse=new Matrix4().copy(mesh.matrixWorld).invert();
  mesh.traverse(part=>{
    if(part===mesh||!part.isMesh||part.material.transparent)return;
    let parent=part.parent;
    while(parent&&!parent.isBone)parent=parent.parent;
    if(!parent)return;
    const group=groups[parent.name]??0, base=tags.length;
    const transform=new Matrix4().multiplyMatrices(inverse,part.matrixWorld);
    const rotation=new Matrix3().getNormalMatrix(transform);
    const {position:p,normal:n,color:c}=part.geometry.attributes;
    const pos=new Vector3(),norm=new Vector3();
    for(let i=0;i<p.count;i++){
      pos.fromBufferAttribute(p,i).applyMatrix4(transform);
      norm.fromBufferAttribute(n,i).applyMatrix3(rotation).normalize();
      if(norm.lengthSq()<.5)norm.set(0,1,0);
      vertices.push(pos.x,pos.y,pos.z,norm.x,norm.y,norm.z,
        Math.min(c.getX(i),1),Math.min(c.getY(i),1),Math.min(c.getZ(i),1));
      uvs.push(.014,.994); // white atlas patch for vertex-painted fittings
      tags.push(group);
    }
    const index=part.geometry.index;
    for(let i=0;i<(index?.count??p.count);i++)indices.push(base+(index?index.getX(i):i));
  });
  if(!vertices.every(Number.isFinite)||!uvs.every(v=>Number.isFinite(v)&&v>=0&&v<=1))throw Error('Invalid vertex or UV');
  const out=Buffer.alloc(8+45*tags.length+indices.length*4);
  let offset=out.writeUInt32LE(tags.length,0);
  offset=out.writeUInt32LE(indices.length,offset);
  for(const v of vertices)offset=out.writeFloatLE(v,offset);
  for(const i of indices)offset=out.writeUInt32LE(i,offset);
  for(const t of tags)offset=out.writeUInt8(t,offset);
  for(const v of uvs)offset=out.writeFloatLE(v,offset);
  if(offset!==out.length)throw Error('Invalid actor payload size');
  return out;
}
const riders=process.argv.includes('--riders');
const anchors=[];
for(let id=0;id<(riders?4:7);id++){
  const model=createExportPose(id);
  if(riders){
    model.ride(1.49,0,0);
    anchors.push(model.root.position.y);
    model.root.position.y=0;
  }
  model.root.updateMatrixWorld(true);
  const mesh=model.root.children[0];mesh.skeleton.update();
  writeFileSync(new URL((riders?'rider':'actor')+id+'.bin',dest),encode(mesh,!riders && id>=4));
  anchors.push(0,0,0);
  for(const name of ['thigh-1','thigh1','arm-1','arm1','cloak']){
    anchors.push(...mesh.skeleton.getBoneByName(name).getWorldPosition(new Vector3()).toArray());
  }
  anchors.push(...model.tip.getWorldPosition(new Vector3()).toArray());
  if(!riders)anchors.push(...mesh.skeleton.getBoneByName('head').getWorldPosition(new Vector3()).toArray());
  model.dispose();
}
const poseBytes=Buffer.alloc(anchors.length*4);
anchors.forEach((v,i)=>poseBytes.writeFloatLE(v,4*i));
writeFileSync(new URL(riders?'rider-poses.bin':'poses.bin',dest),poseBytes);

// Aster shares Orren's joint layout, with his own portrait and headdress.
if(!riders){
  const aster=createExportPose(1,'aster')
  aster.root.updateMatrixWorld(true)
  const mesh=aster.root.children[0]
  mesh.skeleton.update()
  writeFileSync(new URL('aster.bin',dest),encode(mesh,false))
  aster.dispose()
}
