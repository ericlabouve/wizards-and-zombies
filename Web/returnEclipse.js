import * as T from 'three'
import {foundry} from './strandWreck.js'
import {wreckSurface} from './strandWreckLight.js'
import {skyVertex} from './strandSky.js'

const {PI,sin,cos}=Math,tau=2*PI
const S=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)

// Seven scattered sections of the ship's engraved limb wind back onto
// one dial. Each setting holds one of the seven lights from the Strand.
function limb(lite){
  const {rail,rod,bead,grid,cast}=foundry(lite)
  const at=(r,u,z=0)=>[r*cos(u*tau/7),r*sin(u*tau/7),z]
  const n=lite?12:23
  grid(2,n,4,(u,v)=>at(6.35+.58*v,u,.12*sin(v*PI)))
  for(const r of [6.34,6.49,6.91,7.46,8.6]){
    rail(3,n,u=>at(r,u,.17),r===6.91?.094:.038)
  }
  for(let i=0;i<15;i++){
    const u=i/15
    rod(i%5?3:7,at(6.51,u,.16),at(i%5?6.66:6.84,u,.16),i%5?.014:.027)
  }
  for(const s of [-1,1]){
    rail(1,n,u=>at(7.38+1.2*sin(u*PI),.5+.5*u*s,.15),.059)
    rail(3,n,u=>at(7.38+1.2*sin(u*PI),.5+.5*u*s,.22),.023)
    rail(1,n,u=>at(7.1+2.77*u,.5+.12*s*sin(u*PI),.29),.085)
    rail(3,n,u=>at(7.1+2.77*u,.5+.12*s*sin(u*PI),.36),.024)
  }
  for(let i=0;i<8;i++){
    const u=i/8
    bead(1,at(7.46,u,.17),.094,.094,.078)
  }
  bead(6,at(8.3,.5,.27),.533,.533,.25)
  bead(3,at(8.3,.5,.41),.479,.479,.263)
  bead(7,at(8.3,.5,.53),.375,.375,.29)
  return cast()
}

// Rime from the moon condenses along the seven seams of the dial. Shape
// actual facets along the tangent so the stream catches the copper light
// in intermittent glints, even when postprocessing is turned off.
function grains(root,lite,beat){
  const count=lite?413:1050
  const source=new T.OctahedronGeometry(1)
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',source.attributes.position)
  g.setAttribute('normal',source.attributes.normal)
  let seed=8827
  const data=Float32Array.from({length:count*4},(_,i)=>i%4===0?(i/4%7)/7:
    (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  g.setAttribute('grain',new T.InstancedBufferAttribute(data,4))
  g.instanceCount=count
  const dust=new T.Mesh(g,new T.ShaderMaterial({
    uniforms:{beat},side:T.DoubleSide,
    vertexShader:`
      attribute vec4 grain;
      uniform float beat;
      varying vec3 tint;
      void main(){
        float pull=smoothstep(.42,1.04,beat);
        float loose=1.-smoothstep(.014+grain.z*.28,.58+grain.z*.33,beat);
        float a=grain.x*6.283185-1.03*beat-loose*(2.52+grain.w*1.7)+(.43-grain.z)*.71;
        float r=5.96+grain.y*.27+loose*(.23+grain.w*7.95);
        vec3 outwards=vec3(cos(a),sin(a),0.);
        vec3 tangent=vec3(-sin(a),cos(a),0.);
        vec3 pivot=r*outwards;
        pivot.z=-24.+15.*pow(pull,4.)+22.*loose*grain.y;
        float twirl=29.*grain.z+beat*11.;
        vec3 edge=cos(twirl)*outwards+vec3(0.,0.,sin(twirl));
        mat3 basis=mat3(edge,tangent,cross(edge,tangent));
        float scale=.014+.073*pow(grain.z,3.);
        vec3 q=pivot+scale*basis*(position*vec3(1.,1.43+3.*loose,.41));
        float glint=pow(abs(dot(basis*normal,normalize(vec3(-.7,.66,.38)))),9.);
        vec3 ice=mix(vec3(.37,.65,.87),vec3(1.5,.69,.24),1.-loose);
        tint=ice*(.16+glint*4.8+.426*grain.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        gl_FragColor=vec4(tint,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  dust.frustumCulled=false
  root.add(dust)
}

// The blue globe moves across the sun as the party approaches it.
const skyFragment=`
  uniform sampler2D field;
  uniform float beat;
  varying vec3 direction;
  float ring(float d,float f){return exp(-abs(d)*f);}
  void main(){
    vec3 ray=normalize(direction);
    vec2 p=ray.xy/max(.01,-ray.z);
    float alignment=smoothstep(.025,.696,beat);
    vec2 origin=vec2(.47,.2)*(1.-alignment);
    vec2 q=(p-origin)/.236;
    float radius=length(q);
    float theta=atan(p.y,p.x+.000001);
    vec2 spin=vec2(theta*.31831,length(p)*.46-beat*.237);
    vec3 spray=texture2D(field,spin).rgb;
    vec3 layers=texture2D(field,p*.61+beat*.036).rgb;
    vec3 fine=texture2D(field,p*1.412+.16*layers.gb).rgb;
    float wisp=smoothstep(.36,.784,layers.r*.47+.37*fine.g+.16*layers.b);
    vec3 c=mix(vec3(.003,.006,.016),vec3(.042,.047,.086),wisp);
    float sun=length(p)-.23;
    vec3 fire=vec3(1.,.432,.135);
    float plume=.172+pow(spray.g,3.)*2.36;
    c+=fire*plume*exp(-max(0.,sun)*6.6)*(.46+layers.b);
    c+=fire*ring(sun,30.)*(.45+plume);
    c+=vec3(1.,.79,.55)*ring(sun,213.)*4.;
    c+=vec3(1.8,1.033,.527)*(1.-smoothstep(-.006,.0,sun))*(.5+.83*fine.g);
    float depth=sqrt(max(0.,1.-radius*radius));
    vec2 uv=q*vec2(.261,.484)+vec2(.031*beat,.24*depth);
    vec3 shelf=texture2D(field,uv).rgb;
    vec3 cloud=texture2D(field,uv*2.82+.17*shelf.rg).rgb;
    float ice=smoothstep(.321,.746,shelf.r*.58+cloud.g*.42);
    vec3 globe=mix(vec3(.003,.009,.019),vec3(.034,.074,.092),ice);
    globe*=1.-.83*alignment;
    globe+=vec3(.093,.214,.325)*pow(1.-depth,3.)*(1.-.87*alignment);
    globe+=fire*pow(clamp(dot(vec3(q,depth),normalize(vec3(-.9,-.4,-.36))),0.,1.),7.)*(1.-alignment)*2.8;
    c=mix(globe,c,smoothstep(.997,1.006,radius));
    c+=fire*ring(radius-1.,122.)*(1.91*alignment+.179);
    // Diamond-ring flash at last contact, then a thin amber corona.
    float flash=ring(beat-.626,22.);
    vec2 spark=p+vec2(.209,.096);
    c+=vec3(1.,.821,.54)*flash*(4.*exp(-length(spark)*22.)+
      ring(spark.y,246.)*exp(-abs(spark.x)*3.7));
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

export function returnEclipse(world,lite,scene){
  const root=new T.Group(),beat={value:0}
  const {surface,time,field}=wreckSurface(scene,false)
  const sky=new T.Mesh(new T.SphereGeometry(1,18,12),new T.ShaderMaterial({
    uniforms:{field:{value:field},beat},vertexShader:skyVertex,fragmentShader:skyFragment,
    side:T.BackSide,depthWrite:false
  }))
  sky.frustumCulled=false;sky.renderOrder=18
  const rim=new T.DirectionalLight(0xffc394,4.7)
  rim.position.set(-2.2,3,-10)
  root.add(sky,rim,new T.HemisphereLight(0xc3dbeb,0xb46b3f,.93))
  grains(root,lite,beat)
  const geometry=limb(lite)
  const arcs=Array.from({length:7},()=>{
    const piece=new T.Mesh(geometry,surface)
    root.add(piece)
    return piece
  })
  root.visible=false
  world.add(root)
  const center=new T.Vector3(),tilt=new T.Euler()
  function move(t,lens,party,dt){
    time.value=-t*3.84;beat.value=t
    const pull=S(.42,1.04,t)
    const narrow=1-S(.53,1.36,lens.aspect)
    lens.fov=53+19*narrow+6*sin(t*PI)-13*pull
    lens.position.set(0,0,0)
    lens.rotation.set(.14*(1-t)**3,.076*sin(5*t)*(1-t),.147*sin(t*tau),'YXZ')
    lens.updateProjectionMatrix();lens.updateMatrixWorld()
    for(let i=0;i<7;i++){
      const piece=arcs[i],delay=(i*3%7)*.028
      const loose=1-S(.051+delay,.47+delay,t)
      const angle=(i+.5)*tau/7-1.03*t-1.92*loose
      const radius=loose*(4.8+sin(i*7.3)*3.2)
      piece.rotation.set(.69*loose*sin(i*2),.94*loose*cos(i*5),angle-PI/7,'ZXY')
      piece.position.set(radius*cos(angle),radius*sin(angle),-24+loose*9*sin(i+1)+15*pull**4)
    }
    for(let i=0;i<party.length;i++){
      const wizard=party[i],body=wizard.root
      const lane=[-1,1,-1.75,1.75][i]*(1-.56*narrow)
      const rush=S(.318+.025*i,1,t)
      center.set(lane*(1.5+.54*sin(t*PI))*(1-.73*rush),-.93+.69*rush+.39*sin(i*1.7+t*5),
        -5.94-2.36*i-15*rush**2)
      tilt.set(.57+.81*rush+.16*sin(i+t*6),PI+.24*lane,-.21*lane+.17*sin(i+t*7),'YXZ')
      body.position.set(0,-.94,0).applyEuler(tilt).add(center)
      body.rotation.copy(tilt)
      wizard.update(3.84*t+i*.32,dt,.13,.44+.16*sin(6*t),1,.47)
    }
  }
  return {root,move}
}
