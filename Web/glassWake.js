import * as T from 'three'
import {sight} from './bellDivers.js'
import {glassSplash} from './glassSplash.js'
import {glassNewt} from './glassNewt.js'

// Follow the court displacement with a subdivided, transparent surface.
// The apparition has no collision until the closed ring reaches the centre.
function mirror(clock,size){
  const mat=new T.ShaderMaterial({
    uniforms:{clock,size},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 path;
      void main(){
        path=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform vec4 clock;
      uniform vec3 size;
      varying vec2 path;
      float thread(float d,float w){
        return 1.-smoothstep(w,w+max(.008,fwidth(d)),abs(d));
      }
      void main(){
        float phase=clock.x,t=clock.y,sec=clock.z,bound=clock.w;
        vec2 p=path;
        float r=length(p);
        float a=atan(p.y,p.x);
        vec3 day=vec3(2.1,1.42,.65),ember=vec3(2.1,.24,.075);
        vec3 signet=mix(ember,vec3(.3,1.85,1.21),bound);
        vec3 ink=vec3(.032,.014,.076);
        vec3 gold=vec3(1.44,.57,.24);
        vec4 c=vec4(0.);
        if(phase<2.5){
          // An articulating spine of stars. The ribs fold back in pairs
          // then form the narrow tail vanishing into the reflective skin.
          float z=.5-p.y;
          float s=clamp(z*.123,0.,1.);
          float w=.18+sin(pow(s,.65)*3.14159)*.95;
          float u=(p.x+.74*sin(z*.97-sec*3.6)*smoothstep(.1,4.,z))/w;
          float x=abs(u);
          float rib=fract(z*2.4-.13*x*x+.5)-.5;
          float pin=length(vec2(u,rib));
          float fade=smoothstep(-.49,.1,z)*(1.-smoothstep(6.6,8.,z))*(1.-smoothstep(.63,1.,t)*step(1.5,phase));
          float body=(1.-smoothstep(.65,1.38,x));
          float bones=(thread(rib,.018)*.38+thread(u,.018)*.6)*body;
          float jewels=1.-smoothstep(.0,.15,pin);
          float glow=.58*exp(-pin*5.);
          c=vec4(ink+day*(bones+glow+jewels*2.),fade*max(.92*body,bones+jewels+glow));
        }
        if(phase<1.5){
          float roll=fract(r*.88-sec*1.9);
          float wake=thread(roll-.5,.012)*(1.-smoothstep(.45,2.3,r))*.8;
          c=mix(c,vec4(day,.9),wake);
          c.a*=smoothstep(0.,.1,t);
        }else if(phase<2.5){
          float outer=thread(r-size.x,.036);
          float guide=thread(r-size.x+.18,.015)*step(.12,sin(a*56.));
          float inward=thread(r-size.x*(1.-t),.035);
          float pulse=pow(.5+.5*sin(r*8.+t*17.),4.);
          float inside=1.-smoothstep(size.x-.06,size.x,r);
          float lights=outer+guide+inward;
          vec3 water=mix(ink,signet,.25+.21*pulse);
          c=vec4(mix(water,c.rgb,.79*min(1.,c.a))+lights*signet+day*.6*inward,
                 max(c.a,inside*(.25+t*.35)+lights));
        }else if(phase>4.5&&phase<5.5){
          float arc=p.y/max(.001,r)-size.z;
          float inside=smoothstep(-.02,.005,arc)*(1.-smoothstep(size.y-.03,size.y,r));
          float reach=thread(r-size.y*min(1.,t/.75),.05);
          float shape=thread(r-size.y+.06,.05)+thread(arc,.018);
          c=vec4(ink+ember*(.27+reach+shape),(.46+reach+shape)*inside*(1.-smoothstep(.76,1.,t)));
        }else{
          float bloom=phase<3.5?t:phase>6.5?1.-t:phase>5.5?t:0.;
          float pool=1.-smoothstep(1.62,1.86,r+.11*sin(a*8.+sec*4.));
          float ring=thread(r-2.6*fract(sec*.7),.018)+.45*thread(r-2.6*fract(sec*.7+.5),.017);
          float shock=phase==3.?thread(r-4.2*t,.06)*(1.-t):0.;
          c=vec4(ink+ring*(bound>.5?signet:gold)+shock*day,.56*pool+.85*ring+shock);
          if(phase>6.5){
            // Cracks race ahead of the rupturing mask, then go dark.
            float spoke=abs(fract(1.91*a+.16*sin(5.*a)+.083*sin(9.*r)+.03*sin(37.*r+14.*a))-.5);
            float vein=thread(spoke,.012)*(1.-smoothstep(.08,.41,spoke));
            float reach=8.*smoothstep(.12,.72,t);
            float line=vein*(1.-smoothstep(reach,reach+.22,r))*(1.-smoothstep(5.,7.9,r));
            c.rgb+=day*line*(.56+2.1*thread(r-reach,.24));
            c.a=max(c.a*bloom,line*(1.-smoothstep(.76,1.,t)));
          }
          if(phase>5.5&&phase<6.5)c.a*=1.-smoothstep(.7,1.,bloom);
        }
        gl_FragColor=vec4(c.rgb,min(c.a,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  // Keep the painted warning on the same side of obstacles as the
  // actual impact. Only the two committed attacks need a clipped radius.
  const n=168,rows=26
  const mesh=new T.PlaneGeometry(2,2,rows,n)
  const v=mesh.attributes.position
  const wake=new T.Mesh(mesh,mat)
  let last=-1,px,pz,lastYaw
  wake.shape=(phase,x,z,yaw,d)=>{
    const kind=phase===2||phase===5?phase:0
    if(last===kind&&(!kind||px===x&&pz===z&&yaw===lastYaw))return
    last=kind;px=x;pz=z;lastYaw=yaw
    for(let j=0;j<=n;j++){
      const a=-j/n*2*Math.PI
      const dist=kind?sight(x,z,Math.sin(a+yaw),Math.cos(a+yaw),kind===2?d[3442]+.19:d[3443]+.15,d):8
      const dx=Math.sin(a)*dist,dz=Math.cos(a)*dist
      for(let k=0;k<=rows;k++)v.setXYZ(j*(rows+1)+k,dx*k/rows,0,dz*k/rows)
    }
    v.needsUpdate=true
  }
  wake.frustumCulled=false;wake.renderOrder=2
  return wake
}

export function glassWake(scene,lite){
  const animal=glassNewt(lite),clock={value:new T.Vector4()},size={value:new T.Vector3()}
  const wake=mirror(clock,size)
  const spray=glassSplash(clock,lite)
  scene.add(animal.root,wake,spray)
  animal.root.visible=wake.visible=spray.visible=false
  function update(d){
    const phase=d[3427],t=d[3428],x=d[3429],z=d[3430],slot=d[3436]
    spray.visible=phase===3||phase===6||phase===7
    spray.position.set(phase===3?d[3445]:x,.04,phase===3?d[3446]:z)
    wake.visible=phase!==0
    if(!phase){animal.root.visible=false;return}
    const yaw=Math.atan2(d[3431],d[3432])
    animal.root.position.set(x,0,z)
    animal.root.rotation.y=yaw
    animal.pose(d[10],phase,t,slot?d[96+(slot-1)*16+9]/.14:0,d[3456])
    // The point tracks the intended victim only during the first approach.
    if(phase===1){
      const a=d[3433],b=d[3434],s=1-Math.pow(1-t,1.75)
      wake.position.set(a+(x-a)*s,.056,b+(z-b)*s)
      wake.rotation.y=Math.atan2(x-a,z-b)
    }else{
      wake.position.set(x,.056,z)
      wake.rotation.y=yaw
    }
    wake.shape(phase,x,z,yaw,d)
    size.value.set(d[3442],d[3443],d[3444])
    clock.value.set(phase,t,d[10],d[3435])
  }
  update.dispose=()=>{
    animal.root.removeFromParent();animal.dispose()
    for(const m of [wake,spray]){m.removeFromParent();m.geometry.dispose();m.material.dispose()}
  }
  return update
}
