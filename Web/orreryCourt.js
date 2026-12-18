import * as T from 'three'
import {fallingRelics} from './fallingRelics.js'
import {saltBreak} from './saltBreak.js'
import {starDoor} from './starDoor.js'
import {eclipseHart} from './eclipseHart.js'
import {eclipse} from './eclipse.js'
import {pearlTrail} from './pearlTrail.js'
import {passage} from './nacre.js'
import {sight} from './bellDivers.js'
import {orreryRitual} from './orreryRitual.js'
import {starMantas} from './starMantas.js'
import {orreryIcons} from './orreryIcons.js'

const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

// The warning and the strike share the same clipped fan. Keep the spaces
// behind pillars dark even during a full-screen cast.
function hazard(scene,lite,moon=false){
  const n=lite?160:320
  const geometry=new T.BufferGeometry(),indices=[]
  // Radial subdivisions keep the ink on the ramps, including attacks
  // cast from a low room into the high gallery through an open seal.
  const rows=32
  const verts=new T.BufferAttribute(new Float32Array((n+1)*(rows+1)*3),3)
  for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
    const a=i*(rows+1)+j,b=a+rows+1
    if(j)indices.push(a,b,b+1)
    indices.push(b+1,a+1,a)
  }
  geometry.setAttribute('position',verts);geometry.setIndex(indices)
  const u={
    dials:{value:Array.from({length:7},()=>new T.Vector2())},refuge:{value:0},
    blade:{value:new T.Vector2()},slope:{value:0},twin:{value:moon?-1:1},
    move:{value:0},hand:{value:new T.Vector2()},pulse:{value:new T.Vector4()},
    time:{value:0},sign:{value:1},marks:{value:Array.from({length:4},()=>new T.Vector2())}
  }
  const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
    side:T.DoubleSide,forceSinglePass:true,depthWrite:false,transparent:true,uniforms:u,
    vertexShader:`varying vec2 pos;
      void main(){pos=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 pos;
      uniform vec4 pulse;
      uniform float time,sign,move;
      uniform vec2 hand,marks[4],dials[7];
      uniform float refuge,slope,twin;
      uniform vec2 blade;
      float line(float f,float w){return 1.-smoothstep(w,w+.045,abs(f));}
      void main(){
        float t=pulse.x,r=pulse.y,w=pulse.z;
        float dist=length(pos);
        float along=dot(pos,hand);
        float across=dot(pos,vec2(hand.y,-hand.x));
        float fill=0.,edge=0.,impact=step(.5,pulse.w);
        float radial=atan(pos.x,pos.y);
        if(move==9.){
          // Each jaw is projected from its own caster and clipped to
          // that caster's sight. Trace the approaching cut in advance.
          float a=dot(pos,blade);
          if(a<0.)discard;
          float cut=dot(pos,vec2(blade.y,-blade.x));
          float k=slope*twin;
          float start=across+.12*k*along;
          float stop=across-1.88*k*along;
          float center=across-k*along;
          float contour=abs(cut)-w;
          float seam=line(contour,.042);
          float serration=abs(fract(a*1.25-.81*time)-.5);
          float fin=line(contour+.064+.47*serration,.027);
          float echo=line(start,.026)+line(stop,.026);
          float track=1.-smoothstep(.015,.066,abs(center));
          float sweep=smoothstep(.0,.15,-start*stop);
          float lit=1.-smoothstep(-.05,.04,contour);
          float flicker=.56+.44*sin(2.*time-2.*a);
          float strength=lit*(.25+.20*flicker)+seam+.52*fin;
          if(impact<.5){
            float front=across-k*along*mix(-.12,1.88,t);
            strength+=.12*echo+.085*sweep+.45*line(front,.066);
            strength+=track*.62*step(.36,fract(a*.73-.56*time));
          }else{
            strength+=lit*.4+line(cut,.143);
          }
          vec3 glow=twin>0.?vec3(1.54,.235,.04):vec3(1.12,.055,.255);
          glow=mix(glow,vec3(1.89,1.28,.75),clamp(fin+.77*seam+impact*line(cut,.19),0.,1.));
          gl_FragColor=vec4(glow,clamp(strength,0.,1.));
          ${finish}
          return;
        }
        if(move<1.5){
          // A fixed dial during the windup. The only moving ring is
          // the actual outward strike, with its leading lip at +24 cm.
          float bearing=radial*9.549297;
          float tick=abs(fract(bearing+.5)-.5);
          float crown=pow(max(0.,cos(radial*12.)),5.);
          if(impact<.5){
            float rim=r-dist;
            float ray=1.-smoothstep(.018,.052,tick);
            float etch=line(rim-.08,.038)+.5*line(rim-.65,.013);
            etch+=ray*step(.10,rim)*step(rim,.44+.68*crown);
            float thread=sin(dist*8.+.51*cos(12.*radial));
            fill=.11+.16*t*t+.07*thread*thread;
            edge=etch+.14*ray*crown+.34*line(dist-1.6+.25*crown,.035);
          }else{
            float front=dist-r*t;
            float lace=sin(24.*radial+time*5.)*.08+sin(49.*radial-time*7.)*.055;
            float foam=line(front+.39+lace,.043)+.6*line(front+.64-lace,.015);
            fill=line(front,.235)+.18*line(front+.33,.45);
            edge=line(front-.16,.048)+.74*foam+line(front+.09+lace,.024);
          }
        }else if(move==2.||move==5.){
          for(int i=0;i<4;i++){
            vec2 v=pos-marks[i];float d=length(v);
            float a=atan(v.x,v.y)+time;
            fill=max(fill,step(d,w)*(.32+.44*t));
            edge+=line(d-w,.07)+line(d-w*(1.-t),.079)+
                  line(d-w*.8,.069)*step(.3,sin(12.*a));
            edge+=line(d*(.88+.29*cos(a*6.))-.78,.04);
          }
        }else if(move==3.){
          float lane=abs(across);
          fill=step(lane,w)*(.44+.25*sin(3.*along-13.*time));
          edge=line(lane-w,.057)+line(lane-w+.22,.022);
          edge+=line(fract(along*.52+.28*lane-time)-.5,.045)*step(lane,w);
          if(along<-.25)discard;
        }else if(move==7.||move==8.){
          // Animated chevrons point toward safety. In both eclipses,
          // gold names the boundary and coral marks the danger.
          float dir=move==7.?1.:-1.;
          float safe=(dist-w)*dir;
          float chevron=abs(fract(radial*3.81972)-.5);
          float dash=fract(safe*.65+chevron*.75-time*1.6);
          fill=step(safe,0.)*(.28+.17*t+.18*impact);
          edge=line(safe,.072)+.62*line(safe-.21,.022);
          edge+=step(-2.2,safe)*step(safe,-.2)*line(dash-.5,.08)*step(chevron,.31);
          edge+=step(0.,safe)*line(safe-1.1*(1.-t),.034);
        }else{
          float lane=move==6.?min(abs(across),abs(along)):abs(across);
          // The spinning hands are grounded by any open brass dial.
          float nearest=1.e4;
          for(int i=0;i<7;++i){
            vec2 dp=pos-dials[i];
            nearest=min(nearest,dot(dp,dp));
          }
          if(nearest<=refuge*refuge){
            float ring=line(sqrt(nearest)-refuge+.10,.042);
            gl_FragColor=vec4(.12,1.,.84,.14+.72*ring);
            ${finish}
            return;
          }
          if(move!=6.&&along<0.)discard;
          fill=step(lane,w)*.64;
          edge=line(lane-w,.088)+line(lane,.04);
          if(impact<.5){
            float sector=move==6.?atan(across,along)*4.:atan(across,along);
            float teeth=line(fract(sector*7.-sign*time)-.5,.03);
            float dir=move==6.?1.:step(0.,across*sign);
            fill+=dir*(.12+.3*line(dist-r*.86,.65)*teeth);
          }
        }
        vec3 hot=mix(vec3(1.6,.10,.05),vec3(.41,1.28,2.8),impact);
        // Flash along the boundary only. A solid fill over the whole
        // strike hides the coffer, revive pins and the next safe footing.
        bool eclipse=move==7.||move==8.;
        if(eclipse)hot=mix(hot,move==7.?vec3(1.48,.12,.016):vec3(.71,.035,.05),impact);
        float opacity=clamp(.56*fill+edge+(eclipse?.035:.52)*impact*fill,0.,.98);
        gl_FragColor=vec4(mix(hot,vec3(2.2,1.44,.58),min(edge,1.)),opacity);
        ${finish}
      }`
  }))
  mesh.name='The dial of judgment';mesh.frustumCulled=false;mesh.renderOrder=3
  scene.add(mesh)
  const shafts=moon?null:new T.InstancedMesh(new T.CylinderGeometry(1,.15,1,lite?8:18,1,true),new T.ShaderMaterial({
    depthWrite:false,transparent:true,side:T.DoubleSide,forceSinglePass:true,uniforms:u,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 v;
      uniform vec4 pulse;
      uniform float time;
      void main(){
        float shine=pow(abs(sin(v.x*31.416+v.y*2.-time*4.)),6.);
        vec3 c=mix(vec3(1.6,.26,.06),vec3(.44,1.63,2.7),pulse.w);
        gl_FragColor=vec4(c+shine,(.09+.47*shine)*(1.-v.y)*(.36+.64*pulse.w));
        ${finish}
      }`
  }),4)
  if(shafts){shafts.frustumCulled=false;scene.add(shafts)}
  const relics=moon?null:fallingRelics(scene,lite)
  const matrix=new T.Matrix4()
  let lastSerial=-1,lastMask=-1,lastStage=-1,lastDepth=-1
  return d=>{
    const phase=d[1850],kind=d[3233],t=d[1857],strike=phase===5
    const marked=kind===2||kind===5
    mesh.visible=!!d[3232]&&(phase===4||strike)&&(!moon||kind===9)
    if(shafts)shafts.visible=mesh.visible&&marked
    if(relics)relics(shafts.visible?d:null,kind,t,strike)
    if(!mesh.visible)return
    const origin=moon?3415:1851
    const x=d[origin],z=d[origin+1],s=d[3234],gate=d[24]
    // A mark can be far beyond the nominal reach in co-op. Tightly
    // bound its fan so steep ramps cannot cut through the floor decal.
    let r=marked?0:d[3237]
    if(marked)for(let i=0;i<d[3236];i++){
      const dx=d[3242+i*2]-x,dz=d[3243+i*2]-z
      r=Math.max(r,Math.hypot(dx,dz)+d[3239]+.24)
    }
    if(kind===9){
      const j=moon?3419:3417
      u.blade.value.set(d[j],d[j+1])
      u.slope.value=d[3421]
    }
    if(lastDepth!==d[3412]||lastSerial!==s||gate!==lastMask||lastStage!==d[1990]||mesh.position.x!==x||mesh.position.z!==z){
      if(kind===4||kind===6){
        u.refuge.value=d[2146]
        for(let i=0;i<7;i++){
          const pad=u.dials.value[i],j=2151+3*i
          if(!i||(gate&(1<<(i-1))))pad.set(d[j]-x,d[j+1]-z)
          else pad.set(100,100)
        }
      }
      for(let i=0;i<=n;i++){
        const a=2*Math.PI*i/n,dx=Math.sin(a),dz=Math.cos(a)
        const length=sight(x,z,dx,dz,r,d)
        for(let j=0;j<=rows;j++){
          const rho=Math.min(length,r*j/rows)
          verts.setXYZ(i*(rows+1)+j,dx*rho,0,dz*rho)
        }
      }
      verts.needsUpdate=true
      lastSerial=s;lastMask=gate;lastStage=d[1990];lastDepth=d[3412]
    }
    mesh.position.set(x,.095,z)
    u.move.value=kind;u.hand.value.set(d[3240],d[3241]);u.sign.value=s%2?1:-1
    u.time.value=d[10];u.pulse.value.set(t,r,marked||kind===7||kind===8?d[3239]:d[3238],strike?1:0)
    if(marked){
      shafts.count=d[3236]
      for(let i=0;i<4;i++){
        const v=u.marks.value[i]
        if(i>=shafts.count){v.set(100,100);continue}
        const mx=d[3242+2*i],mz=d[3243+2*i]
        v.set(mx-x,mz-z)
        const height=strike?5*(1-t):2+3*t*t,radius=strike?.51*(1-t):.13
        matrix.makeScale(radius,height,radius).setPosition(mx,height*.5,mz)
        shafts.setMatrixAt(i,matrix)
      }
      shafts.instanceMatrix.needsUpdate=true
    }
  }
}

import {lastHour} from './lastHour.js'

export function orreryCourt(scene,lite){
  const hour=lastHour(scene,lite)
  const door=starDoor(scene,lite),hart=eclipseHart(scene,lite),sun=eclipse(scene,lite)
  const whale=passage(scene,lite),shoal=pearlTrail(scene,lite)
  const icons=orreryIcons(scene,lite),rays=starMantas(scene,lite),cast=hazard(scene,lite),ritual=orreryRitual(scene,lite)
  const secondary=hazard(scene,lite,true)
  const salt=saltBreak(scene,lite)
  const frame=new Float32Array(3457)
  let skipped=0,previous=0
  const update=(d,dt,voice=0)=>{
    // Combat time stops while the guardian speaks. Give the creatures
    // their own visual clock so their breathing and fin strokes continue.
    const s=d[1850]
    const motion=s===2||s===7||s===9||s===11||s===12
    if(motion)skipped+=Math.min(dt,.1)
    if(d[10]<previous)skipped=0
    previous=d[10]
    let pose=d
    if(skipped){
      frame.set(d.subarray(0,frame.length))
      frame[10]+=skipped
      pose=frame
    }
    salt.tick(dt);hour(pose,dt,voice);icons(pose,dt,voice);rays(pose);hart(pose);sun(pose)
    cast(d);secondary(d);ritual(d);whale(d);shoal(d,dt);door(d,dt)
  }
  update.strike=salt.strike
  update.eye=rays.eye
  return update
}
