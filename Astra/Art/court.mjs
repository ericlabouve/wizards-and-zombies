// Extract the original court in bind coordinates, preserving both anatomies.
// node --experimental-default-type=module Astra/Art/court.mjs
import {createWhale} from '../../Web/whale.js'
import * as T from 'three'
import {orreryIcons} from '../../Web/orreryIcons.js'
import {lastHour} from '../../Web/lastHour.js'
import {shoreRays} from '../../Web/shoreRays.js'
import {eclipseHart} from '../../Web/eclipseHart.js'
import {inkRegent} from '../../Web/inkRegent.js'
import {glassNewt} from '../../Web/glassNewt.js'
import {writeFileSync,mkdirSync} from 'node:fs'
const dir='.web-build/courtBank/'
mkdirSync(dir,{recursive:true})
// The regent uses a canvas for its shader's glaze, recreated in Blender.
const gradient={addColorStop(){}}
const ctx=new Proxy({},{get:()=>()=>gradient})
globalThis.document={createElement(){return {getContext(){return ctx}}}}
const whale=createWhale(false)
const scene=new T.Scene(),icons=orreryIcons(scene,false),stag=eclipseHart(scene,false),rays=shoreRays(scene,false),hour=lastHour(scene,false),crab=inkRegent(scene,false),newt=glassNewt(false)
scene.add(newt.root)
const party=[,,,,{type:2,root:new T.Group()}]
party[4].root.add(new T.Group())
const d=new Float32Array(4096)
function step(id,risen=0,state=3,p=0,t=0){
  d[3456]=risen;d[1850]=state;d[1857]=p;d[10]=t;d[1990]=id===7?4:id;d[3412]=3
  d[1992]=1;d[1861]=d[1854]=1;d[1866]=state===3?3:0;d[1865]=t*3
  d[3233]=id===1?2:4
  icons(d,.08);stag(d);rays(d);hour(d,.08)
  d[3262]=+(id===8);d[3263]=state===4?1:state===5?2:0;d[3264]=p;d[103]=1
  crab(d,party,.08)
  newt.pose(t,id===9?state===3?4:state:0,p,0,risen)
  scene.updateMatrixWorld(true)
  const list=[]
  scene.traverseVisible(m=>{
    if(m.isSkinnedMesh||m.name==='Sirocco'||m.name.startsWith('The Syzygy'))list.push(m)
  })
  return list
}
const V=T.Vector3,M=T.Matrix4
function group(id,b,returned,x){
 if(id===10){
   if(b<8)return 0
   if(b<20)return Math.floor(b/3)*3
   return b>=30?30:20
 }
 if(id===1){
   if(b>=54)return -1
   if(b<24)return b<=5?b:b===14?14:b>=15?1:0
   const leg=b>=38?38:24,i=b-leg
   return i<=5?b:i===8?leg+5:i===9?leg+9:i===10?leg+4:0
 }
 if(id===3)return b<25&&b>=5?b-(b%5===4?1:0):b<=4?b:b===28?1:3
 if(id===5){
    if(b<36)return b===2||b>=32?2:b>=3&&b<=5?b:b>=6&&b<=11?6:1
    const j=36+12*Math.floor((b-36)/12)
    return j+Math.min(2,(b-j)%12)
 }
 if(id===6){
   if(b>=157)return -1
   if(b>=154)return b
   if(b>=118){
      if(!returned)return -1
      if(b<122)return b
      if(b>=134)return b>=136?118:120
      return 122+Math.floor((b-122)/4)*4
   }
   if(b>=116)return b
   if(b>=113)return b
   if(b>=41){
      const j=b-41
      return returned?(j%6===2?43:41+Math.floor(j/6)*6):41
   }
   return b===7?7:b>=2&&b<=4?2:1
 }
 if(id===8){
   if(b>=41)return -1
   if(b<11)return b===2?2:1
   if(b<29)return 11+3*Math.floor((b-11)/3)
   return b>=37?37:b
 }
 if(id===9){
   if(b<2)return b
   if(b<=26)return 2+Math.floor((b-2)/2)*2
   if(b<43)return 27+Math.floor((b-27)/4)*4
   return b
 }
 return Math.abs(x)<1.27?0:x<0?1:2
}
const color=new T.Color()
function dye(id,a,i){
 const part=a.ink?.getZ(i)
 if(id===9){
   const ink=[0x333344,0x334361,0x273453,0xffe4c6,0xfead52,0x12162c,0x591e2c,0xffffba,0xff7716,0x120723,0xff5749,0xd3a07c,0xf59591,0xff4933,0x051032,0x7ac9dd,0xf5cebf,0x991a35][part]
   return [ink,[8,10].includes(part)?1:0,part]
 }
 if(!a.color){
   const [hide,ivory,metal,glow]=id===2?[0x113545,0xd0fff3,0x96c3c9,0x17ffdf]:id===4?[0x5f2225,0xffde95,0xff9226,0xff4411]:[0x171630,0x849adb,0xbcceff,0x5b9bff]
   const ink=[hide,ivory,ivory,metal,0xffda88,0x151427,glow,glow,0x080915,glow,metal,ivory,hide,glow,metal,ivory,metal,glow,0xe1cdac,0x821839,0x45ffd4,0x671e36,0x86213a][part]
   return [ink,[6,7,13,17,20].includes(part)?1:0,part]
 }
 if(id===10)return [color.fromBufferAttribute(a.color,i).getHex(),a.feature.getX(i)===9?1:0,a.feature.getX(i)]
 const kind=a.finish?.getY(i)??a.coat?.getX(i)
 const glow=(id===3?[4,13]:id===8?[3,4,11]:[4,7,10]).includes(kind)
 return [color.fromBufferAttribute(a.color,i).getHex(),glow?1:0,kind]
}
const clips=[ [3,1], [4,1], [5,1], [6,1], [7,1], [2,1] ]
const stride=15
const meta=[]
for(const id of [1,2,3,4,5,6,7,8,9,10])for(const risen of id===10?[0]:[0,1]){
 whale.root.updateMatrixWorld(true)
 const meshes=id===10?[whale.root]:step(id,risen,3,.1,0).filter(m=>id===7?m.name.includes('Moon'):!m.name.includes('Moon'))
 if(!meshes.length)throw Error('missing guardian '+id)
 const buckets=new Map(),bones=meshes[0].skeleton?.bones
 for(const obj of meshes){
   const geom=obj.geometry,a=geom.attributes,{start,count}=geom.drawRange
   const p=new V()
   for(let j=start;j<Math.min(start+count,geom.index.count);j+=3){
      const ix=geom.index.getX(j),x=a.position.getX(ix)
      if(id===9 && a.ink.getZ(ix)===14)continue // shader-only contact stamp
      const joint=id===9 && a.skinWeight?.getY(ix)>.5?a.skinIndex.getY(ix):a.skinIndex?.getX(ix)
      const b=group(id,joint,risen,x)
      if(b<0)continue
      const lit=dye(id,a,ix)[1] && (b===1||b===2||b===3||b===0||b===6||b===120)
      const name='C'+id+risen+'B'+b+(lit?'L':'')
      if(!buckets.has(name))buckets.set(name,{name,b,lit,coords:[],faces:[],ids:new Map()})
      const {coords,faces,ids}=buckets.get(name)
      for(let k=0;k<3;k++){
         const i=geom.index.getX(j+k),key=i+(obj===meshes[0]?0:1e6)
         if(!ids.has(key)){
            p.fromBufferAttribute(a.position,i)
            if(bones)obj.applyBoneTransform(i,p)
            ids.set(key,coords.length/6)
            coords.push(...p.toArray(),...dye(id,a,i))
         }
         faces.push(ids.get(key))
      }
   }
 }
 const parts=[...buckets.values()]
 const inv=new M().copy(meshes[0].matrixWorld).invert()
 const toLocal=b=>bones?new M().multiplyMatrices(inv,bones[b].matrixWorld):new M()
 // The hammer telescopes along a local axis. Absolute local coordinates
 // preserve that axis when the handle rotates through the downswing.
 if(id===1){
    const q=new T.Quaternion(),p=new V(),s=new V()
    toLocal(5).decompose(p,q,s)
    writeFileSync(dir+'shaft'+risen+'.json',JSON.stringify([p,q.toArray(),s]))
 }
 const ref=parts.map(({b,coords})=>{
    const bind=toLocal(b).invert()
    if(id!==1||b!==5)return bind
    const pt=new V()
    for(let k=0;k<coords.length;k+=6)pt.fromArray(coords,k).applyMatrix4(bind).toArray(coords,k)
    return new M()
 })
 const target=new V(),q=new T.Quaternion(),scale=new V()
 const words=[]
 const pack=(x,m)=>Math.max(-32767,Math.min(32767,Math.round(x*m)))
 for(let c=0;c<clips.length;c++)for(let i=0;i<=stride;i++){
   const [st]=clips[c],phase=i/stride
   const act=id===9?(st===3?4:st===2?3:st===4?4:st):st
   if(id===10){
      const t=17*(c*16+i)/95
      whale.animate(t+3.1,.32+.59*T.MathUtils.smoothstep(t,4.6,8))
      whale.root.updateMatrixWorld(true)
   }else if(id===9){
      if(act!==3)newt.pose(phase*1.9,act,phase,0,risen)
      else newt.pose(phase,3,phase,0,risen)
      scene.updateMatrixWorld(true)
   }else step(id,risen,act,phase,phase*(st===3?1.06:1.6))
   for(let n=0;n<parts.length;n++){
     const {b}=parts[n]
     let transform=toLocal(b).multiply(ref[n])
     if(!bones&&b){
       const sign=b===1?-1:1,pivot=1.24*sign
       const a=st===3?.23*Math.sin(phase*Math.PI*2):st===4?.42*phase:st===5?.42*(1-phase)-.55*Math.sin(phase*Math.PI):0
       transform=new M().makeTranslation(pivot,0,0).multiply(new M().makeRotationZ(sign*a)).multiply(new M().makeTranslation(-pivot,0,0))
     }
     transform.decompose(target,q,scale)
     words.push([target.z,target.x,target.y].map(x=>pack(x,1024)).concat([q.z,q.x,q.y,q.w].map(x=>pack(x,32767)),[scale.z,scale.x,scale.y].map(x=>pack(x,2048))))
   }
 }
 for(const item of parts){
   const {name,b,lit,coords,faces}=item
   if(coords.some(v=>!Number.isFinite(v)))throw Error('bad '+name)
   writeFileSync(dir+name+'.xyz',new Uint8Array(new Float32Array(coords).buffer))
   writeFileSync(dir+name+'.idx',new Uint8Array(new Uint32Array(faces).buffer))
   meta.push([id,risen,name,b,lit])
 }
 if(words.flat().some(x=>!Number.isFinite(x)))throw Error('pose '+id)
 console.log(id,risen,parts.length,parts.reduce((n,o)=>n+o.coords.length/6,0))
 writeFileSync(dir+id+risen+'.inl',words.map(w=>'{'+w.join(',')+'},').join('\n'))
}
writeFileSync(dir+'list.json',JSON.stringify(meta))
