import * as T from 'three'
import {pyreHeight} from './pyreHeight.js'

// The local snapshot supplies landing points and flight times for every
// player. Animation and impact debris can be reconstructed at any frame.
export function volcanicRocks(scene){
  const pose=new T.Object3D()
  function batch(geometry,material,capacity,flat=true){
    material.userData.flat=flat
    const m=new T.InstancedMesh(geometry,material,capacity)
    m.count=0;m.frustumCulled=false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(m)
    return m
  }
  const basalt=new T.IcosahedronGeometry(1,1)
  const vertices=basalt.attributes.position
  const colors=[]
  for(let i=0;i<vertices.count;i+=3){
    const hot=Math.sin(i*71)>.67
    for(let j=i;j<i+3;j++){
      const x=vertices.getX(j),y=vertices.getY(j),z=vertices.getZ(j)
      const r=.94+.14*Math.sin(6*x-8*y+4*z)
      vertices.setXYZ(j,r*x,r*y,r*z)
      colors.push(...(hot?[1,.14,.012]:[.095,.038,.041]))
    }
  }
  basalt.setAttribute('color',new T.Float32BufferAttribute(colors,3));basalt.computeVertexNormals()
  const stone=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,emissive:0x481101})
  const rocks=batch(basalt,stone,12*9+22)
  const flare=batch(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xff810c,transparent:true,opacity:.32,depthWrite:false,blending:T.AdditiveBlending}),12*8)
  const rings=batch(new T.RingGeometry(.9,1,48,2).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0xffaa33,side:T.DoubleSide,depthWrite:false,transparent:true,opacity:.93}),24,false)
  const put=(m,x,y,z,r,t,h=r)=>{
    pose.position.set(x,y,z);pose.scale.set(r,h,r);pose.rotation.set(t,t*1.19,t*.6)
    pose.updateMatrix();m.setMatrixAt(m.count++,pose.matrix)
  }
  return data=>{
    rocks.count=flare.count=rings.count=0
    if(!data[3300])return
    if(data[1850]===12){
      // The crown tears into large slabs before the fire column clears it.
      for(let i=0;i<22;i++){
        const a=i*2.4,s=.5+.5*Math.sin(i*14)
        const t=T.MathUtils.clamp((data[1857]-.025-.07*s)*1.53,0,1)
        if(t>=1)continue
        const r=1.6+2*s+t*(8+13*s)
        put(rocks,r*Math.cos(a),5.8+(9+13*s)*4*t*(1-t),-2+r*Math.sin(a),
          (1.18+s*.74)*(1-T.MathUtils.smoothstep(t,.5,1)),t*6+i,.64*(1-t))
      }
    }
    for(let i=0;i<12;i++){
      const o=3301+5*i,x=data[o],z=data[o+1],age=data[o+2],flight=data[o+3],r=data[o+4]
      if(!flight)continue
      const y=pyreHeight(x,z)
      if(age<flight){
        const t=age/flight
        const arc=f=>6+(y-6)*f+(9+flight*3.2)*4*f*(1-f)
        put(rocks,x*t,arc(t)+.6,-2+(z+2)*t,r*.76,age*3+i)
        for(let j=1;j<=8;j++){
          const f=Math.max(0,t-j*.009)
          put(flare,x*f,arc(f)+.6,-2+(z+2)*f,r*(.88-j*.09),j)
        }
        const radius=r+.41
        put(rings,x,.12,z,radius,0)
        put(rings,x,.14,z,radius*(.1+.9*t*t),0)
      }else{
        const f=(age-flight)/.55
        put(rings,x,.12,z,r*(1+f),0)
        for(let j=0;j<9;j++){
          const a=j*2.4+i,d=r*f*(1+.16*j)
          put(rocks,x+Math.sin(a)*d,y+.1+f*(1-f)*(3+j*.7),z+Math.cos(a)*d,r*(1-f)*.34,f*10+j)
        }
      }
    }
    for(const m of [rocks,rings,flare])if(m.count)m.instanceMatrix.needsUpdate=true
  }
}
