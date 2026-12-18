import * as T from 'three'
import {strandDeck} from './strandDeck.js'
import {skyVertex,skyFragment} from './strandSky.js'
import {wreckSurface} from './strandWreckLight.js'
import {impactSpray} from './strandSpray.js'

const {sin,cos}=Math
const S=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
const V=(...v)=>new T.Vector3(...v)

// Salt and dark meltwater run under the plate. Keep the simulated ship
// near the origin so the eye can cut from the horizon down to hand level.
function flats(root,flow,time,tick,lite){
  const sky=new T.Mesh(new T.SphereGeometry(1,18,12),new T.ShaderMaterial({
    uniforms:{flow:{value:flow},time},vertexShader:skyVertex,fragmentShader:skyFragment,
    side:T.BackSide,depthWrite:false,defines:lite?{LOW_SKY:1}:{}
  }))
  sky.frustumCulled=false;sky.renderOrder=18
  root.add(sky)
  const plane=new T.PlaneGeometry(2,2,lite?76:152,lite?76:152)
  const material=new T.ShaderMaterial({
    uniforms:{flow:{value:flow},phase:tick},
    vertexShader:`
      uniform float phase;
      uniform sampler2D flow;
      varying vec3 spot;
      varying vec3 ray;
      varying float slope;
      void main(){
        float contact=smoothstep(.131,.535,phase);
        float distanceToSurface=.89+48.*(1.-contact);
        float q=length(position.xy);
        // More samples near the crash. Centre the mesh beneath the deck.
        vec2 p=position.xy*(14.+235.*q*q);
        vec2 uv=vec2(p.x,-p.y)+vec2(.802,-.597)*(phase*368.-phase*phase*137.);
        float rough=texture2D(flow,uv*.009).r;
        float ground=texture2D(flow,uv*.036).r;
        slope=.72*rough+.28*ground;
        float dunes=(slope-.47)*mix(3.4,9.,smoothstep(8.,46.,length(p)));
        spot=vec3(uv,length(p));
        vec3 point=vec3(p.x,dunes-distanceToSurface,-p.y);
        ray=point-cameraPosition;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`
      uniform sampler2D flow;
      uniform float phase;
      varying vec3 spot;
      varying vec3 ray;
      varying float slope;
      void main(){
        vec2 p=spot.xy;
        vec3 fog=texture2D(flow,p*.034).rgb;
        vec3 dust=texture2D(flow,p*vec2(.135,.278)+.138*fog.rg).rgb;
        float d=sin(p.x*.152+sin(p.y*.143)*1.43+.321*fog.r)+.36*sin(p.y*.15);
        float channel=abs(d+.38*(slope-.5)+.14*(fog.g-.5));
        float water=1.-smoothstep(.088,.14,channel);
        float coast=1.-smoothstep(0.,.139,abs(channel-.121));
        float light=smoothstep(.18,.74,slope+.24*(fog.g-.5)+.128*(dust.r-.5));
        vec3 powder=mix(vec3(.18,.227,.309),vec3(.913,.744,.707),light);
        powder*=.89+.176*dust.r;
        vec3 c=mix(powder,vec3(.092,.117,.175)*(.71+.56*fog.r),water);
        c+=vec3(.169,.096,.075)*coast;
        vec2 under=p-vec2(.802,-.597)*(phase*368.-phase*phase*137.);
        float height=1.-smoothstep(.131,.535,phase);
        float keel=length(under+vec2(.17,-.61)*(1.+height*48.));
        c*=.43+.57*smoothstep(6.8,13.4+height*6.,keel);
        c+=vec3(.46,.082,.022)*(1.-smoothstep(.0,16.,length(under+vec2(8.,-4.))))*smoothstep(.2,.42,phase);
        float westward=length(normalize(ray).xz-vec2(-.297,-.948));
        float gloam=exp(-2.962*length(normalize(ray)-vec3(-.297,.11,-.948)));
        vec3 fogLight=mix(vec3(.176,.193,.261),vec3(.358,.247,.262),exp(-1.6*westward))
            +vec3(1.,.317,.153)*(.117*exp(-3.5*westward)+.237*exp(-14.*westward));
        fogLight=mix(fogLight,vec3(.387,.17,.161),.475*gloam);
        c=mix(c,fogLight,smoothstep(32.,153.,spot.z));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const surface=new T.Mesh(plane,material)
  surface.frustumCulled=false;root.add(surface)
}

export function strandFall(world,lite,scene){
  const root=new T.Group(),{surface,time}=wreckSurface(scene,false)
  const flow=scene.getObjectByName('The eclipsed meridian').material.map
  const plate=strandDeck(surface,lite)
  const tick={value:0}
  world.add(root)
  root.add(plate.root)
  const key=new T.DirectionalLight(0xffc299,3.1)
  key.position.set(2,6,-9)
  root.add(key,new T.HemisphereLight(0xd1dcfa,0xc17e71,1.29))
  flats(root,flow,time,tick,lite)
  const spray=impactSpray(root,flow,tick,lite)
  const anchor=V(),up=V(),look=V(),axis=new T.Quaternion()
  const heading=new T.Quaternion(),lean=new T.Euler(0,0,0,'YXZ')
  function move(t,lens,party,dt){
    time.value=t*5.2
    tick.value=t
    plate.animate(t)
    plate.root.updateMatrixWorld()
    const deck=plate.axis
    const pan=S(.425,.94,t),hit=S(.426,.576,t),quiet=S(.788,1,t)
    const recoil=hit*(1-quiet)
    const bob=sin(83*t)*recoil
    const portrait=1-S(.76,1.49,lens.aspect)
    deck.getWorldQuaternion(axis)
    up.set(0,1,0).applyQuaternion(axis)
    for(let i=0;i<party.length;i++){
      const wizard=party[i],body=wizard.root
      const x=[-1.31,1.77,-3.39,3.8][i]+.94*hit
      const z=[2.24,1.4,-.58,-1.82][i]-1.36*pan
      const fall=S(.471,.549,t-.008*i)*(1-S(.653,.741,t))
      body.position.set(x,.094+.33*fall,z)
      deck.localToWorld(body.position)
      heading.setFromEuler(lean.set(.12+.48*fall+.133*bob,Math.PI+.16*sin(i*1.5+t*3),-.18*hit+.058*sin(t*7)))
      body.quaternion.copy(axis).multiply(heading)
      wizard.update(5.2*t+i*.37,dt,.08+.82*recoil,.16+.52*hit,1,.33*fall)
    }
    if(t<.425){
      const q=t/.425
      lens.position.set(14-6*q,9.21+1.7*q,(44-13*q)*(1+.45*portrait))
      look.set(4-5*q,4.6-1.63*q,-1)
      lens.fov=44+4*q
      lens.up.set(0,1,0)
    }else{
      // The second camera is on the deck. Keep the human horizon partly
      // level as the disk first banks, then gouges through the salt.
      anchor.set(-2.28+2.96*pan,2.05-.29*pan+.052*bob,(6.95-2.14*pan)*(1+.18*portrait))
      deck.localToWorld(anchor)
      lens.position.copy(anchor)
      look.set(.46+1.91*pan,1.48+.73*pan,-4.48)
      deck.localToWorld(look)
      lens.up.copy(up).lerp(V(0,1,0),.43).normalize()
      lens.fov=57+6*hit-7*quiet+4*portrait
    }
    lens.lookAt(look)
    lens.updateProjectionMatrix();lens.updateMatrixWorld()
    spray(t,lens)
  }
  root.visible=false
  return {root,move}
}
