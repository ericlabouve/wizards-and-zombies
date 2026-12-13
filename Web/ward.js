import * as T from 'three'
import {SpellStamps} from './spellStamps.js'
import {wardGeometry} from './wardGeometry.js'

const schools=['#7ce9ff','#ff9256','#73f5ac','#cd9aff'].map(c=>new T.Color(c))
const shockLife=.59

export function makeShield(scene) {
  const geometry=wardGeometry(1.18)
  const impactDir=new T.InstancedBufferAttribute(new Float32Array(12),3)
  const impactAge=new T.InstancedBufferAttribute(new Float32Array(4),1)
  const school=new T.InstancedBufferAttribute(new Float32Array(4),1)
  const shell=new T.InstancedBufferAttribute(new Float32Array(4),1)
  for(const [name,a] of Object.entries({impactDir,impactAge,school,shell}))geometry.setAttribute(name,a.setUsage(T.DynamicDrawUsage))
  const glass=['#344cc8','#a43516','#107452','#7a38cb'].map(c=>new T.Color(c))
  // One pass transmits the scene through the panes and adds light along the
  // edges. An impact brightens its own cell before travelling across the ward.
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    uniforms:{time:{value:0},inks:{value:schools},glass:{value:glass}},
    vertexShader:`attribute vec3 impactDir,facet;attribute float impactAge,school,shell,inset;
      varying vec3 localN,viewP,viewN,dir,pane;
      varying float age,sigil,alive,inside,edgeDistance;
      void main(){
        localN=normal;dir=impactDir;age=impactAge;sigil=school;alive=shell;
        pane=facet;edgeDistance=inset;
        vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
        vec3 center=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
        inside=1.-step(1.18,length((cameraPosition-center)/vec3(1.,1.1,1.)));
        viewN=mat3(viewMatrix)*vec3(normal.x,normal.y/1.1,normal.z);
        vec4 eye=viewMatrix*world;viewP=eye.xyz;gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`uniform float time;uniform vec3 inks[4],glass[4];
      varying vec3 localN,viewP,viewN,dir,pane;
      varying float age,sigil,alive,inside,edgeDistance;
      void main(){
        if((inside>.5&&gl_FrontFacing)||(inside<.5&&!gl_FrontFacing))discard;
        vec3 n=normalize(localN);
        float rim=pow(1.-abs(dot(normalize(viewN),normalize(-viewP))),2.5);
        float width=max(.010,fwidth(edgeDistance));
        float seam=1.-smoothstep(.014,.014+1.15*width,edgeDistance);
        float bevel=1.-smoothstep(.026,.09+width,edgeDistance);
        float variance=.5+.5*sin(dot(pane,vec3(11.7,5.45,16.2)));
        float reveal=smoothstep(.02,.34,alive*1.42-(.5+.5*pane.y)*.96-.05*variance);
        float crest=1.-smoothstep(.025,.15,abs(alive*1.42-(.5+.5*n.y)*.96-.05*variance-.13));
        float t=clamp(age/.59,0.,1.);
        float radius=.05+1.65*(1.-pow(1.-t,1.6));
        float hitDistance=length(n-dir),cellDistance=length(pane-dir);
        float wave=exp(-abs(hitDistance-radius)*25.)*(1.-smoothstep(.26,1.,t));
        float struck=exp(-abs(cellDistance-radius)*13.)*(1.-t);
        float spec=rim*(.25+.25*variance)+seam*(.13+.18*rim)+.07*bevel+.24*crest*bevel;
        float paneAlpha=(.065+.088*variance+.25*rim+.08*bevel)*reveal+.19*struck;
        float light=spec*reveal+.69*wave+.53*struck*(.25+seam);
        float atPeriphery=smoothstep(.16,.76,length(viewP.xy)/max(.001,-viewP.z));
        paneAlpha*=mix(1.,.13*atPeriphery,inside);
        light*=mix(1.,.26*atPeriphery,inside);
        int schoolId=int(sigil+.5);
        vec3 plate=glass[schoolId]*(.49+.35*variance);
        vec3 ink=mix(inks[schoolId],vec3(1.),.28*wave);
        gl_FragColor=vec4(plate*paneAlpha+ink*light,min(.72,paneAlpha));
      }`})
  const mesh=new T.InstancedMesh(geometry,material,4),pose=new T.Object3D()
  mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=7;mesh.visible=false;scene.add(mesh)
  pose.scale.set(1,1.1,1)
  const slots=Array.from({length:4},()=>({last:0,age:9,deploy:0,dir:new T.Vector3(0,0,1)}))
  let lastClock=-1
  function update(dt,data){
    const clock=data[10],fresh=clock!==lastClock
    const reset=clock<lastClock
    lastClock=clock;mesh.count=0;material.uniforms.time.value=clock
    for(let i=0;i<4;i++){
      const p=32+i*16,s=slots[i],ward=data[p+12],x=data[p],z=data[p+1]
      if(reset){s.last=0;s.age=9;s.deploy=0}
      if(ward>0){
        if(s.last<=0)s.deploy=0
        s.deploy=Math.min(1,s.deploy+dt*3.5)
      }
      s.age+=Math.max(0,dt)
      if(fresh&&s.last>ward){
        let dx=0,dz=0,event=false
        for(let j=0;j<data[12];j++){
          const e=800+8*j
          if(data[e]===3&&data[e+1]===i){
            dx=data[e+2]-data[e+4];dz=data[e+3]-data[e+5];event=true
          }
        }
        if(!event&&data[p+9]>0){
          let best=16
          for(let e=96;e<800;e+=16)if(data[e+4]>0){
            const ex=data[e]-x,ez=data[e+1]-z,d=ex*ex+ez*ez
            if(d<best){best=d;dx=ex;dz=ez}
          }
          event=best<16||ward>0
        }
        if(event){
          if(Math.hypot(dx,dz)<.001){dx=-data[p+2];dz=-data[p+3];if(!dx&&!dz)dz=1}
          s.dir.set(dx,0,dz).normalize();s.dir.y=.19;s.dir.normalize();s.age=0
        }
      }
      s.last=ward
      if((ward<=0&&s.age>=shockLife)||data[p+4]<=0)continue
      const k=mesh.count++
      pose.position.set(x,1.04+(i===0?data[7]:i===1&&data[2438]===2?data[2407]:0)+(data[1971]&&data[2451]===i?.66:0),z);pose.updateMatrix();mesh.setMatrixAt(k,pose.matrix)
      school.setX(k,Math.max(0,Math.min(3,data[p+6]|0)));shell.setX(k,ward>0?s.deploy:0)
      impactDir.setXYZ(k,s.dir.x,s.dir.y,s.dir.z);impactAge.setX(k,s.age)
    }
    mesh.visible=mesh.count>0
    if(mesh.visible)for(const attribute of [mesh.instanceMatrix,impactDir,impactAge,school,shell])attribute.needsUpdate=true
  }
  return {mesh,update}
}
export function runeFields(scene,clock) {
  const color=new T.Color()
  const vertex=`
    varying vec2 p;varying vec3 dye;varying float elapsed,fade,school;
    void main(){
      p=position.xy;dye=ink.rgb;elapsed=max(0.,clock-source.w);
      school=form.y;fade=clamp(min(elapsed*9.,(motion.w-elapsed)*3.8),0.,1.);
      vec3 world=source.xyz+vec3(p.x,0.,-p.y)*form.x;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`
  const fragment=`
  varying vec2 p;varying vec3 dye;varying float elapsed,fade,school;
  float stroke(float x,float w){return (1.-smoothstep(w,w+fwidth(x)*1.3,abs(x)));}
  void main(){
    const float pi=3.14159265;
    float r=length(p),a=atan(p.y,p.x);
    if(r>1.)discard;
    float t=elapsed*.19;
    float outer=stroke(r-.94,.0024)+stroke(r-.9,.0017)+stroke(r-.74,.0013);
    float notch=stroke(sin((a+t)*20.),.065)*step(.765,r)*step(r,.849);
    float sector=mod(a+t,pi*.16667)-pi*.08333;
    float stem=stroke(sector,.0024)*smoothstep(.76,.79,r)*(1.-smoothstep(.858,.87,r));
    float rune=stroke(abs(sector)*.52+abs(r-.825)-.03,.003)*step(.77,r)*step(r,.875);
    float polygon=r*cos(mod(a-t+pi/3.,2.*pi/3.)-pi/3.);
    float star=(stroke(polygon-.34,.0015)+stroke(r*cos(mod(a+t+2.*pi/3.,2.*pi/3.)-pi/3.)-.34,.0015))*.57;
    if(school>.5&&school<1.5)star=stroke(r-.41-.085*abs(sin(6.*a)),.004)+stroke(r-.49,.002)*.36;
    if(school>1.5&&school<2.5)star=stroke(r-.17-.31*abs(cos(2.*a)),.0035)+.48*stroke(sin(4.*a),.025)*step(.15,r)*step(r,.45);
    if(school>2.5)star=stroke(length(p-vec2(.09,0.))-.38,.003)+.75*stroke(length(p+vec2(.11,0.))-.36,.002)*step(.34,r);
    float ripple=pow(max(0.,1.-abs(r-fract(elapsed*.44))/.055),2.)*.16;
    float alpha=(min(1.,outer+notch*.56+stem+rune+star+ripple))*.72*fade;
    gl_FragColor=vec4(dye*(1.15+.18*sin(elapsed*3.)),alpha);
  }`
  const batch=new SpellStamps(scene,'Spell inscriptions',12,new T.CircleGeometry(1,32),clock,vertex,fragment,3)
  function add(x,z,r,c,life,schoolId){
    color.set(c)
    let school=schoolId
    if(!Number.isInteger(school)){
      let best=Infinity
      for(let i=0;i<schools.length;i++){
        const sc=schools[i],d=(sc.r-color.r)**2+(sc.g-color.g)**2+(sc.b-color.b)**2
        if(d<best){best=d;school=i}
      }
    }
    batch.write(clock.value,life,x,.035,z,0,0,0,r,T.MathUtils.clamp(school,0,3),0,0,color)
  }
  return {add,update(){batch.update(clock.value)}}
}
