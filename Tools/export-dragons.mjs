import {writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
const root=fileURLToPath(new URL('../',import.meta.url))
const built=await build({absWorkingDir:root,entryPoints:['Web/dragon.js'],bundle:true,platform:'node',format:'esm',write:false,loader:{'.jpg':'dataurl'}})
const {buildDragonGeometry}=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'))
const data=new URL('../Content/Data/',import.meta.url)
for(let map=0;map<3;map++){
  const {geometry,rig}=buildDragonGeometry(map),attr=geometry.attributes
  const original=geometry.index.array,vertices=[],uv=[],joint=[],triangles=[],lookup=new Map()
  const jointAt=i=>attr.skinWeight.getY(i)>attr.skinWeight.getX(i)?attr.skinIndex.getY(i):attr.skinIndex.getX(i)
  function add(old,group,invert){
    const key=old*64+group*2+Number(invert)
    if(lookup.has(key))return lookup.get(key)
    const i=joint.length,k=invert?-1:1
    const lum=1+.45*attr.aGlow.getX(old)
    const p=attr.position,n=attr.normal,c=attr.color
    let nx=n.getX(old)*k,ny=n.getY(old)*k,nz=n.getZ(old)*k
    const norm=Math.hypot(nx,ny,nz)
    if(norm<.01){nx=0;ny=k;nz=0}else{nx/=norm;ny/=norm;nz/=norm}
    vertices.push(p.getX(old),p.getY(old),p.getZ(old),nx,ny,nz,c.getX(old)*lum,c.getY(old)*lum,c.getZ(old)*lum)
    uv.push(attr.uv.getX(old),attr.uv.getY(old));joint.push(group);lookup.set(key,i);return i
  }
  const pos=attr.position
  for(let n=0;n<original.length;n+=3){
    const a=original[n],b=original[n+1],c=original[n+2]
    const ax=pos.getX(b)-pos.getX(a),ay=pos.getY(b)-pos.getY(a),az=pos.getZ(b)-pos.getZ(a)
    const bx=pos.getX(c)-pos.getX(a),by=pos.getY(c)-pos.getY(a),bz=pos.getZ(c)-pos.getZ(a)
    if(Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)<1e-10)continue
    const group=jointAt(b)===jointAt(c)?jointAt(b):jointAt(a)
    triangles.push(add(a,group,false),add(b,group,false),add(c,group,false))
    if(attr.uv.getX(a)<.5&&attr.uv.getY(a)<.5)triangles.push(add(c,group,true),add(b,group,true),add(a,group,true))
  }
  if(!vertices.every(Number.isFinite)||!uv.every(v=>v>=0&&v<=1)||triangles.some(i=>i>=joint.length))throw Error('Invalid mesh')
  const bytes=Buffer.alloc(8+45*joint.length+4*triangles.length)
  bytes.writeUInt32LE(joint.length,0);bytes.writeUInt32LE(triangles.length,4)
  let off=8
  for(const f of vertices)off=bytes.writeFloatLE(f,off)
  for(const i of triangles)off=bytes.writeUInt32LE(i,off)
  for(const j of joint)off=bytes.writeUInt8(j,off)
  for(const f of uv)off=bytes.writeFloatLE(f,off)
  if(off!==bytes.length)throw Error('Mesh payload length')
  const joints=Buffer.alloc(4+48*rig.length)
  joints.writeUInt32LE(rig.length,0)
  for(let i=0;i<rig.length;i++){
    const r=rig[i],base=4+48*i
    joints.write(r.name,base,31,'utf8');joints.writeInt32LE(rig.findIndex(v=>v.name===r.parent),base+32)
    r.p.forEach((v,j)=>joints.writeFloatLE(v,base+36+4*j))
  }
  writeFileSync(new URL('dragon'+map+'.bin',data),bytes)
  writeFileSync(new URL('dragon'+map+'.rig',data),joints)
  console.log(map,joint.length,'vertices',triangles.length/3,'triangles',rig.length,'joints')
  geometry.dispose()
}
