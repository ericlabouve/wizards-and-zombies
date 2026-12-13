import * as T from 'three'
import {footfalls} from './footfalls.js'

// One transparent batch darkens the ground immediately under each body and shoe.
// Projected moon shadows supply the long shadow. These soft ellipses represent
// the skylight blocked at contact, where a shadow map lacks texel resolution.
export function createContactShadows(scene,{actors,centaur,dragon,aster,data,arena}) {
  const trace=footfalls(arena.printStrength,arena.disturbWater)
  const capacity=4*3+44*5+10+trace.limit
  const geometry=new T.InstancedBufferGeometry()
  const quad=new T.PlaneGeometry(2,2)
  geometry.setIndex(quad.index)
  geometry.setAttribute('position',quad.attributes.position)
  const footprints=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
  const rotations=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('footprint',footprints)
  geometry.setAttribute('heading',rotations)
  geometry.instanceCount=0
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`
      attribute vec4 footprint;
      attribute vec4 heading;
      varying vec2 uvDisc;
      varying float strength,impression;
      void main(){
        uvDisc=position.xy;
        strength=heading.z;impression=heading.w;
        vec2 local=uvDisc*footprint.zw;
        vec2 ground=footprint.xy+mat2(heading.x,-heading.y,heading.y,heading.x)*local;
        gl_Position=projectionMatrix*viewMatrix*vec4(ground.x,.019,ground.y,1.);
      }`,
    fragmentShader:`
      varying vec2 uvDisc;
      varying float strength,impression;
      void main(){
        float t=max(0.,1.-dot(uvDisc,uvDisc));
        float alpha=t*t;
        if(impression>.5){
          vec2 toe=(uvDisc-vec2(0.,.24))*vec2(1.1,1.48);
          vec2 heel=(uvDisc+vec2(0.,.57))*vec2(1.42,2.8);
          float outline=min(dot(toe,toe),dot(heel,heel));
          if(impression>1.5)outline=dot(uvDisc,uvDisc)*1.12;
          float tread=.82+.18*smoothstep(.20,.7,cos(uvDisc.y*17.+abs(uvDisc.x)*5.));
          alpha=(1.-smoothstep(.53,1.,outline))*tread;
        }
        gl_FragColor=vec4(0.,0.,0.,strength*alpha);
      }`
  })
  const batch=new T.Mesh(geometry,material)
  batch.name='Ground contact under feet and hooves'
  batch.frustumCulled=false;batch.renderOrder=-3
  scene.add(batch)
  const point=new T.Vector3()
  let count=0
  function stamp(x,z,width,length,cos,sin,opacity,style=0){
    footprints.setXYZW(count,x,z,width,length)
    rotations.setXYZW(count,cos,sin,opacity,style)
    count++
  }
  function project(subject,camera,width,length,footWidth,footLength,walking=false,style=1,hiddenPlayer=false){
    if(!subject||(!subject.root.visible&&!hiddenPlayer))return
    const {root,soles}=subject
    const x=root.position.x,z=root.position.z,dx=camera.position.x-x,dz=camera.position.z-z
    const d2=dx*dx+dz*dz
    if(d2>=34*34)return
    const fade=1-T.MathUtils.smoothstep(d2,25*25,34*34)
    const scale=root.scale.x,cos=Math.cos(root.rotation.y),sin=Math.sin(root.rotation.y)
    if(root.visible)stamp(x,z,width*scale,length*scale,cos,sin,.29*fade)
    if(!soles||d2>=19*19)return
    for(const sole of soles){
      point.copy(sole.local).applyMatrix4(sole.bone.matrixWorld)
      const lift=T.MathUtils.clamp(point.y,0,1)
      if(d2<13*13)trace.plant(sole,point,lift/scale,cos,sin,footWidth*scale,footLength*scale,walking,style,data[10])
      if(!root.visible)continue
      const strength=.56*(1-T.MathUtils.smoothstep(lift,.03,.46))*(1-T.MathUtils.smoothstep(d2,14*14,19*19))
      if(strength<.012)continue
      const spread=1+lift*.9
      stamp(point.x,point.z,footWidth*scale*spread,footLength*scale*spread,cos,sin,strength)
    }
  }
  const original=scene.onBeforeRender
  scene.onBeforeRender=function(renderer,world,camera,target){
    original.call(this,renderer,world,camera,target)
    if(!camera.isPerspectiveCamera)return
    const riding=data[1971]
    count=0
    trace.draw(data[10],stamp)
    for(let i=0;i<actors.length;i++){
      const a=actors[i]
      if(!a||(i===data[2451]&&riding))continue
      const hound=i>=4&&a.type===3
      project(a,camera,hound?.43:.49,hound?.81:.46,hound?.14:.15,hound?.22:.25,data[32+i*16+7]>.28&&data[32+i*16+4]>0,hound?2:1,i===0)
    }
    project(centaur,camera,.78,1.62,.13,.19,!!riding&&data[39+data[2451]*16]>.25,2)
    if(dragon && dragon.root.position.y<1.3)project(dragon,camera,1.53,2.12,.31,.48)
    project(aster,camera,.53,.49,.16,.27)
    geometry.instanceCount=count
    if(count){
      footprints.addUpdateRange(0,count*4);rotations.addUpdateRange(0,count*4)
      footprints.needsUpdate=true;rotations.needsUpdate=true
    }
  }
}
