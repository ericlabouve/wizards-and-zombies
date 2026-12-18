import * as T from 'three'
import {cast,workshop} from './guardianFoundry.js'
import {soundingHammer} from './guardianRelics.js'

// The Prior drops the impression of his actual hammer. The other
// guardians drop the eight-pointed star engraved in the brass dials.
const {PI,sin,cos}=Math
const {brass,ember,edge,iron,ivory}=cast
const up=[PI/2,0,0]
function compass(w,b){
  w.part(b,'gem',iron,[0,.66,0],[.32,.44,.32])
  w.part(b,'gem',ember,[0,.66,0],[.38,.31,.38],null,.86)
  w.part(b,'gem',edge,[0,1.28,0],[.24,.85,.24])
  w.part(b,'gem',ivory,[0,.01,0],[.21,.77,.21],null,.54)
  for(const y of [.38,.92])w.rim(b,brass,[0,y,0],.24,.053,up)
  w.rim(b,edge,[0,.66,0],.73,.032,up)
  for(let i=0;i<8;i++){
    const a=i*PI/4,s=sin(a),c=cos(a),l=i%2?.33:.55
    w.part(b,'gem',i%2?brass:edge,[.57*s,.66,.57*c],[.12,.14,l],[0,a,0])
    w.part(b,'gem',ivory,[.72*s,.78,.72*c],[.065,.114,.065],[0,a,0],.53)
    w.beam(b,brass,[.72*s,.66,.72*c],[0,1.53,0],.018)
  }
}
function impression(scene,lite,forge){
  const w=workshop(scene,'Casting',lite,null)
  forge(w,w.joint('Die'))
  return w.rigid()
}

export function fallingRelics(scene,lite){
  const die=impression(scene,true,soundingHammer)
  die.rotateZ(PI).translate(0,1.46,0)
  const star=impression(scene,lite,compass)
  star.translate(0,.76,0)
  const heat={value:0},fade={value:0}
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{heat,fade},vertexColors:true,
    vertexShader:`
      attribute vec2 finish;
      varying vec3 metal;
      varying float alpha;
      uniform float heat,fade;
      void main(){
        vec4 eye=modelViewMatrix*instanceMatrix*vec4(position,1.);
        vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*normal);
        float rim=1.-abs(dot(n,normalize(-eye.xyz)));
        float light=.41+.69*max(0.,dot(n,vec3(.57,.78,.25)));
        float gloss=pow(max(0.,dot(n,vec3(-.31,.71,.63))),13.);
        vec3 copper=color*light+vec3(1.,.45,.17)*(.14+.6*rim*rim+gloss);
        metal=copper+vec3(1.25,.77,.23)*finish.x+heat*vec3(.093,.44,.72);
        alpha=fade*smoothstep(1.24,4.33,-eye.z)*(.88-.57*heat);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec3 metal;
      varying float alpha;
      void main(){
        gl_FragColor=vec4(metal,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  function batch(geometry,mat,count){
    const o=new T.InstancedMesh(geometry,mat,count)
    o.frustumCulled=false;o.visible=false;o.renderOrder=4
    scene.add(o)
    return o
  }
  const stamp=batch(die,material,1),points=batch(star,material,4)
  const pieces=lite?9:19
  const spray=batch(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xd0fff9,transparent:true,depthWrite:false}),4*pieces)
  const pose=new T.Object3D()
  const put=(mesh,i)=>{pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix)}
  return (d,kind,t,impact)=>{
    const heavy=kind===2
    stamp.visible=points.visible=spray.visible=false
    if(!d||!d[3236])return
    const body=heavy?stamp:points
    body.visible=true;body.count=d[3236]
    spray.visible=impact
    const fall=T.MathUtils.clamp((t-.79)/.21,0,1)
    const height=impact?.18*sin(PI*t):2.54*(1-fall*fall)+1.3*(1-t)
    const size=heavy?1.87:1.08
    fade.value=impact?1-T.MathUtils.smoothstep(t,.04,.78):T.MathUtils.smoothstep(t,.03,.52)
    heat.value=impact?1-t:.11*fall
    for(let i=0;i<body.count;i++){
      const x=d[3242+i*2],z=d[3243+i*2]
      pose.position.set(x,height,z)
      pose.rotation.set(0,i+(impact?1:t)*PI,0)
      pose.scale.setScalar(size*(impact?1-.63*t*t:.64+.36*t))
      put(body,i)
      if(!impact)continue
      for(let j=0;j<pieces;j++){
        const a=j*2.39996+i,r=d[3239]*(.18+.73*t)*(.87+.13*sin(7*a))
        pose.position.set(x+r*cos(a),.09+t*(1-t)*(2.7+1.86*sin(5*a)),z+r*sin(a))
        pose.rotation.set(a+7*t,a*2,t*3)
        pose.scale.set(.048,.123+.087*cos(a),.045)
        put(spray,i*pieces+j)
      }
    }
    body.instanceMatrix.needsUpdate=true
    if(impact){
      spray.material.opacity=1-t*t
      spray.count=body.count*pieces;spray.instanceMatrix.needsUpdate=true
    }
  }
}
