import * as T from 'three'
import models from './Art/Noon.json'
import {embeddedBytes} from './embeddedBytes.js'
import {courtHeight} from './orreryHeight.js'

// Decode Blender's indexed assemblies once per arena. Palette values in
// the file are sRGB. Each assembly shares one draw call across its alloys.
export function keepsake(name){
  const [p,f,c]=models[name].map(embeddedBytes)
  const geo=new T.BufferGeometry(),position=new Int16Array(p.buffer),colors=new Float32Array(c.length)
  const v=new T.Color()
  for(let i=0;i<c.length;i+=3)v.setRGB(c[i]/255,c[i+1]/255,c[i+2]/255,T.SRGBColorSpace).toArray(colors,i)
  geo.setAttribute('position',new T.BufferAttribute(Float32Array.from(position,n=>n*.0001),3))
  geo.setAttribute('color',new T.BufferAttribute(colors,3))
  geo.setIndex(new T.BufferAttribute(new Uint16Array(f.buffer),1))
  geo.computeVertexNormals()
  const surface=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.39,metalness:.32})
  const mesh=new T.Mesh(geo,surface)
  mesh.name='Keepsake · '+name;mesh.userData.levelOnSlope=true
  return mesh
}

// A bell over the breakwater, a coil under the sea, a running escapement,
// then a broken watch. The family motif leads north without putting any
// new obstruction in the playable area or in front of the eclipse.
export function shorelineRelics(scene,lite){
  const props=['Chime','Ammonite','Escapement','Ruin','Dawn','Briar'].map(keepsake)
  const [bell,shell,wheel,broken,lock,sprout]=props
  const place=(m,x,y,z,r,angle)=>{
    m.position.set(x,y+courtHeight(x,z),z)
    m.scale.setScalar(r);m.rotation.y=angle;scene.add(m)
  }
  place(bell,-7.1,6.65,-27,2.24,.34)
  place(shell,10,6.6,-28.8,4.62,-.49)
  place(wheel,-12.5,6.63,-28,6.35,.41)
  place(broken,9.7,1.35,-25.9,4.77,-.47)
  place(lock,-7.1,7.65,-28.95,5.24,.34)
  place(sprout,9.7,1.05,-25.4,1.35,0)
  const axle=wheel.clone()
  place(axle,-4.45,8.02,-30.47,2.91,.41)
  const fossil=shell.clone()
  place(fossil,-17,4.41,-26.5,3.58,.44)
  return (time,d)=>{
    const depth=d?.[3412]||0,back=d?.[3456]>0
    bell.visible=lock.visible=depth===0
    wheel.visible=depth===2;axle.visible=wheel.visible&&!lite
    shell.visible=depth===1;fossil.visible=shell.visible&&!lite
    broken.visible=depth===3;sprout.visible=broken.visible&&back
    bell.rotation.z=.26*Math.cos(time*1.47)
    shell.rotation.z=.32+.07*Math.sin(time*.24);fossil.rotation.z=2.2-.08*Math.cos(time*.28)
    wheel.rotation.z=time*(back?-.12:.12)
    axle.rotation.z=.1-wheel.rotation.z
    broken.rotation.z=-.48
    sprout.scale.setScalar(1.15+.27*Math.sin(time*.86))
  }
}
