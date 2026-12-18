import * as T from 'three'
import {sight} from './bellDivers.js'

// The impulse travels down a fan of cracks. Its silhouette stops at the
// same banks as the shock. Loose pieces of the salt crust follow that fan.
export function saltBreak(scene,lite){
  const count=lite?64:128,rows=10
  const rays=Array.from({length:count+1},(_,i)=>Math.PI*2*i/count)
  const index=[],coords=[],burst=[]
  for(let i=0;i<=count;i++){
    for(let j=0;j<=rows;j++){
      const a=coords.length/3,b=a+rows+1
      coords.push(0,0,0)
      burst.push(0,0,0)
      if(i<count&&j<rows)index.push(a,b,a+1,b,b+1,a+1)
    }
  }
  const debris=coords.length/3
  for(let i=0;i<count;i++){
    const a=coords.length/3
    const seed=(1+Math.sin(28.29*i))*.5
    for(let j=0;j<4;j++){
      coords.push(0,0,0)
      burst.push(j+1,seed,i*.725)
    }
    index.push(a,a+1,a+2,a,a+2,a+3,a+1,a+2,a+3,a,a+1,a+3)
  }
  const slots=[]
  for(let i=0;i<4;i++){
    const g=new T.BufferGeometry()
    const pos=new T.Float32BufferAttribute(coords,3)
    g.setAttribute('position',pos)
    g.setAttribute('burst',new T.Float32BufferAttribute(burst,3))
    g.setIndex(index)
    const age={value:2},range={value:1}
    const mesh=new T.Mesh(g,new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      uniforms:{age,range},
      vertexShader:`
        attribute vec3 burst;
        uniform float age,range;
        varying vec2 p;
        varying float glint;
        void main(){
          vec3 v=position;
          p=position.xz/range;
          glint=-1.;
          if(burst.x>.5){
            float u=burst.y;
            float t=clamp((age-.014-.061*u)/(.341+.362*u),0.,1.);
            v.xz*=.16+.817*(2.-t)*t;
            v.y+=4.*t*(1.-t)*(.27+1.19*u*u+(u>.82?.62:.0));
            vec3 shard=vec3(.0,.78,.0);
            float a=2.094*burst.x+burst.z;
            if(burst.x<3.5)shard=vec3(.34*cos(a),-.36,.34*sin(a));
            a=t*(6.283+burst.z*.057)+burst.z;
            shard.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*shard.xy;
            v+=shard*(.072+.21*u)*smoothstep(0.,.2,t)*(1.-smoothstep(.54,1.,t));
            glint=.46+.43*sin(a*1.32+burst.x*4.);
          }
          gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
        }`,
      fragmentShader:`
        uniform float age;
        varying vec2 p;
        varying float glint;
        void main(){
          float near=length(p);
          vec3 rgb=vec3(.007,.042,.102);
          float opacity=1.;
          if(glint<0.){
            float a=atan(p.y,p.x);
            float d=near+.006*sin(a*21.)+.012*cos(a*13.);
            float t=clamp(age*3.95,0.,1.),r=1.-(1.-t)*(1.-t);
            float ring=(1.-smoothstep(.008,.047,abs(d-r)))*(1.-smoothstep(.228,.373,age));
            float spoke=fract(2.387324*a+.153*sin(a*4.)+.079*sin(28.*d)+.039*cos(83.*d+a*11.));
            float branch=abs(fract(4.774648*a-.15*cos(a*9.)+1.14*near)-.5);
            float crack=min(abs(spoke-.5),.008+branch+smoothstep(.36,.72,abs(spoke-.5)));
            float size=clamp(.009/max(.12,d),.015,.087);
            float line=1.-smoothstep(size,size*2.,crack);
            float burn=1.-smoothstep(.05,.34,age-.184*d);
            float shock=(1.-smoothstep(.027,.132,abs(d-r+.072)))*burn;
            float wave=1.-smoothstep(.0,.03,d-r);
            opacity=(line*(.78+.22*burn)+.61*shock)*wave*(1.-smoothstep(.68,1.,near));
            opacity+=ring;
            opacity*=1.-smoothstep(.31,.91,age);
            rgb=mix(rgb,vec3(.077,.764,1.24),burn)+vec3(2.,1.52,.72)*(ring+.67*shock);
          }else rgb=mix(vec3(.07,.196,.244),vec3(1.67,1.37,.99),glint);
          gl_FragColor=vec4(rgb,min(1.,opacity));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }))
    mesh.visible=mesh.frustumCulled=false
    mesh.renderOrder=5
    scene.add(mesh)
    slots.push({mesh,age,pos,range})
  }
  function strike(id,x,z,r,d){
    const slot=slots[id]
    if(!slot)return
    const {mesh,age,pos,range}=slot
    mesh.visible=true
    mesh.position.set(x,.049,z)
    age.value=0;range.value=r
    for(let i=0;i<=count;i++){
      const dx=Math.sin(rays[i]),dz=Math.cos(rays[i]),edge=sight(x,z,dx,dz,r,d)
      for(let j=0;j<=rows;j++){
        const rho=edge*j/rows
        pos.setXYZ(i*(rows+1)+j,dx*rho,0,dz*rho)
      }
      if(i<count){
        const reach=edge*(.72+.24*Math.sin(8.14*i))
        for(let j=0;j<4;j++)pos.setXYZ(debris+i*4+j,dx*reach,0,dz*reach)
      }
    }
    pos.needsUpdate=true
  }
  function tick(dt){
    for(const {mesh,age} of slots)if(mesh.visible){
      age.value+=dt
      if(age.value>.91)mesh.visible=false
    }
  }
  return {strike,tick}
}
