import * as T from 'three'

const start=-48,end=10,length=end-start
const heading=x=>-44+.138*x
const {min,max,sin,cos,PI,ceil,floor,atan2,hypot}=Math
const {smoothstep,lerp}=T.MathUtils

// Each apparition stands beyond the shore of its own pearl. Pick a real
// crest once, accounting for the different terrain mesh in reduced mode.
function crests(ground){
  const p=ground.attributes.position
  return [[15,-34],[-35,-4],[34,14],[-26,-33],[35,-14],[7,35],[-6,-34]].map(([u,v])=>{
    let best=-Infinity,k=0
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i)
      const score=p.getY(i)-.18*((x-u)**2+(z-v)**2)
      if(score>best&&max(Math.abs(x),Math.abs(z))>31){best=score;k=i}
    }
    return [p.getX(k),p.getY(k),p.getZ(k)]
  })
}

// Trace the procession's path across the actual salt ridges just once.
// Each edge that crosses this line supplies a knot of the height profile.
function trail(ground){
  const p=ground.attributes.position,ids=ground.index.array
  const knots=[]
  for(let i=0;i<ids.length;i+=3){
    for(let j=0;j<3;j++){
      const a=ids[i+j],b=ids[i+(j+1)%3]
      const u=p.getX(a),v=p.getX(b)
      const da=p.getZ(a)-heading(u),db=p.getZ(b)-heading(v)
      if(da>=0||db<0)continue
      const t=da/(da-db)
      knots.push([u+t*(v-u),T.MathUtils.lerp(p.getY(a),p.getY(b),t)])
    }
  }
  knots.sort((a,b)=>a[0]-b[0])
  const heights=[]
  let k=1
  for(let i=0;i<=length*4;i++){
    const x=start+i*.25
    while(k<knots.length-1&&knots[k][0]<x)k++
    const [a,s]=knots[k-1],[b,t]=knots[k]
    heights.push(T.MathUtils.lerp(s,t,(x-a)/max(.0001,b-a)))
  }
  return x=>{
    const i=min(length*4,max(0,(x-start)*4))
    return T.MathUtils.lerp(heights[floor(i)],heights[ceil(i)],i%1)
  }
}

// Their profile recalls the hooded pilgrims on the shore. One lantern for
// each pearl, with a little trailing fabric to catch the upper wind.
function figure(){
  const points=[],parts=[],faces=[],seams=[]
  function loft(loops,id,segments=12){
    const base=parts.length
    for(let j=0;j<loops.length;j++){
      const [x,y,z,w,r,flare=0]=loops[j]
      for(let i=0;i<=segments;i++){
        const a=PI*(2*i/segments-1),c=cos(a),s=sin(a)
        const flute=(sin(9*a+j*.37)*.58+.38*cos(13*a))*flare
        const pleat=id===0||id===10||id===6
        const torn=!j&&pleat?.22*sin(17*a)+.14*cos(31*a):0
        const drop=id===10?.53*c**8*(1-j/loops.length):0
        points.push(x+(w+flute)*c+min(0,c)*flare*4,y+flute+torn-drop,z+(r+flute)*s)
        parts.push(id);seams.push(a,j/(loops.length-1))
        if(!j||!i)continue
        const b=base+j*(segments+1)+i,a0=b-segments-1
        faces.push(a0-1,a0,b-1,b-1,a0,b)
      }
    }
  }
  // Strips torn from the cowl, mantle and skirt. Wind pulls at the free
  // ends, leaving the attachment points fixed as the shoulders turn.
  for(let i=0;i<10;i++){
    const y=[4.43,4.39,3.6,3.46,3.12,2.68,2.59,1.67,1.26,.7][i]
    const side=i===6||i===8?1:-1
    const span=1.15+.37*(i%4)
    for(let j=0;j<=12;j++){
      const u=j/12,b=parts.length
      const w=(.043+.076*(i%3))*(1-u*u)
      for(const edge of [-1,1]){
        points.push(-.28-.56*u,y-u*(.31+.13*(i%5))+edge*w,side*(.68+span*u-(i<2?.51:0)))
        parts.push(11);seams.push(u,edge)
      }
      if(j)faces.push(b-2,b-1,b,b,b-1,b+1)
    }
  }
  // Draw the legs behind the skirt so the sweeping hem covers them.
  for(const side of [-1,1]){
    const z=.36*side
    loft([[.49,-.045,z,.4,.23],[.51,.051,z,.484,.255],[.42,.185,z,.37,.243],
      [.34,.29,z,.214,.195],[.28,1.2,z,.35,.211],[0,2,z,.356,.29]],side<0?2:3,9)
  }
  // Cloak, mantle and head
  loft([[-.35,.37,0,1.24,1.28,.18],[-.28,.75,0,1.12,1.12,.16],[-.21,1.57,0,.94,.98,.15],
    [-.13,2.12,0,.82,.88,.14],[.05,3.28,0,.7,.81,.11],[.1,3.7,0,.54,.65],[.1,3.94,0,.1,.06]],0,36)
  loft([[-.09,3.1,0,1.04,1.11,.11],[.03,3.32,0,.92,1,.086],[.1,3.64,0,.69,.86,.06],[.2,3.98,0,.36,.39]],10,36)
  loft([[.13,3.55,0,.59,.62,.088],[.31,4.13,0,.54,.514,.045],[.25,4.58,0,.53,.359,.035],[-.21,4.78,0,.19,.16],[-.58,4.73,0,0,0]],1,22)
  loft([[.41,1.33,.63,.53,.46,.12],[.74,2.32,.68,.49,.43,.072],[.87,2.73,.66,.39,.32,.065],[.07,3.33,.59,.31,.31]],6,22)
  loft([[1.39,-.16,.62,.086,.086],[1.39,.051,.62,.094,.094],[1.38,.23,.62,.039,.039],[1.13,3.88,.62,.054,.054],[1.09,3.98,.62,.13,.13],[1.06,4.08,.62,.042,.042]],4,7)
  loft([[1.17,2.47,.62,.1,.1],[1.19,2.64,.62,.168,.151],[1.17,2.79,.62,.144,.14],[1.16,2.84,.62,.056,.052]],12,8)
  loft([[1.061,4.18,.62,0,0],[1.057,4.46,.62,.153,.153],[1.048,4.73,.62,0,0]],5,9)
  loft([[1.05,4.84,.62,.064,.064],[1.05,4.94,.62,.091,.091],[1.05,5.16,.62,0,0]],4,7)
  // Open brass cage built from narrow strips around the lamp.
  for(let i=0;i<6;i++){
    const a=i*PI/3
    for(let j=0;j<=8;j++){
      const b=parts.length,u=PI*j/8
      for(const r of [.32,.351]){
        points.push(1.057+cos(a)*r*sin(u),4.46-(r+.081)*cos(u),.62+sin(a)*r*sin(u))
        parts.push(4);seams.push(a,j/8)
      }
      if(j)faces.push(b-2,b-1,b,b,b-1,b+1)
    }
  }
  // A black veil, split by a single vertical glint. Keep both attached to
  // the hood as it turns independently of the shoulders.
  loft([[.72,3.61,0,.05,.05],[.771,4.09,0,.123,.344],[.72,4.39,0,.094,.279],[.63,4.57,0,0,0]],7,20)
  loft([[.887,3.99,0,0,0],[.897,4.17,0,.043,.037],[.827,4.26,0,0,0]],8,6)
  // Lantern haze is a soft quad in this same instanced draw.
  const corner=parts.length
  for(const x of [-1,1])for(const y of [-1,1]){
    points.push(x,y,0);parts.push(9);seams.push(0,0)
  }
  faces.push(corner,corner+1,corner+2,corner+1,corner+2,corner+3)
  const mesh=new T.InstancedBufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(points,3))
  mesh.setAttribute('part',new T.Float32BufferAttribute(parts,1))
  mesh.setAttribute('seam',new T.Float32BufferAttribute(seams,2))
  for(const attr of ['walk','pose']){
    mesh.setAttribute(attr,new T.InstancedBufferAttribute(new Float32Array(14*4),4).setUsage(T.DynamicDrawUsage))
  }
  mesh.setIndex(faces)
  mesh.instanceCount=7
  return mesh
}

export function strandPilgrims(root,ground,time){
  const height=trail(ground),stations=crests(ground)
  const g=figure(),{walk,pose}=g.attributes
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,uniforms:{time},
    vertexShader:`
      attribute float part;
      attribute vec2 seam;
      attribute vec4 walk,pose;
      uniform float time;
      varying vec3 where;
      varying float coverage,flame,bounce;
      flat varying float kind;
      varying vec2 haze,cloth;
      varying vec3 lamp;
      void main(){
        float seed=mod(float(gl_InstanceID),7.);
        bool vigil=gl_InstanceID>=7;
        bool hood=part==1.||part==7.||part==8.;
        bool staff=part==4.||part==5.||part==9.||part==12.;
        float rise=pose.z,lift=pose.w;
        if(vigil?rise<=0.:rise>=1.){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        float size=.84+.104*sin(1.79*seed);
        if(vigil)size*=2.65+.44*rise;
        vec3 p=position;
        cloth=seam;
        float beat=time*2.17+seed*4.;
        float stepX=vigil?0.:sin(beat);
        float hem=1.-smoothstep(.25,2.96,p.y);
        if(part==11.){
          float drift=beat*1.33-8.*seam.x+p.y;
          p.y+=seam.x*(.21*sin(drift)+.048*sin(2.1*drift));
          p.z+=.13*seam.x*cos(drift*.62);
          p.x+=.19*seam.x*sin(drift+seam.y);
        }else if(part<1.){
          p.z+=hem*.21*sin(beat*1.36+2.17*p.x+p.z);
          p.x+=hem*(.24*sin(beat-p.y)+.14*cos(2.*beat+2.*p.z));
        }else if(part>1.5&&part<3.5){
          float side=part<2.5?-1.:1.;
          p.x+=stepX*side*hem*.74;
          if(!vigil)p.y+=max(0.,side*cos(beat))*.36*hem;
        }
        float breath=sin(beat*(vigil?.61:2.));
        haze=vec2(0.);
        vec3 light=vec3(1.057,4.46,.62);
        vec3 shift=vec3(.114*sin(beat)-.17*lift,1.12*lift,.49*lift+(vigil?.23:0.));
        if(part==9.){haze=p.xy;p=light;}
        if(staff||part==6.){
          float hand=staff?1.:1.-smoothstep(2.67,3.32,p.y);
          p+=hand*shift;
        }
        if(!staff)p.y+=.058*breath*smoothstep(0.,2.,p.y);
        if(hood){
          float bow=.13+.082*breath+(vigil?.19+.54*(1.-rise):0.)-.14*lift;
          p.xy-=vec2(.1,3.58);
          p.xy=mat2(cos(bow),-sin(bow),sin(bow),cos(bow))*p.xy;
          p.xy+=vec2(.1,3.58);
        }
        float a=pose.x+(hood?pose.y:0.);
        p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
        light+=shift;
        light.xz=mat2(cos(pose.x),sin(pose.x),-sin(pose.x),cos(pose.x))*light.xz;
        bounce=.062/(.39+dot(light-p,light-p));
        if(vigil)p.y-=4.78*(1.-rise);
        where=p*size+walk.xyz;
        kind=part;
        flame=max(walk.w,lift*.73)*(.92+.08*sin(beat*3.));
        lamp=mix(vec3(.39,1.32,1.56),vec3(3.7,1.95,.416),walk.w);
        coverage=vigil?smoothstep(0.,.54,rise):
          smoothstep(-48.,-39.,walk.x)*(1.-smoothstep(3.,10.,walk.x))*(1.-rise);
        vec4 view=modelViewMatrix*vec4(where,1.);
        view.xy+=haze*size*(1.15+.61*lift);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec3 where;
      varying float coverage,flame,bounce;
      flat varying float kind;
      varying vec2 haze,cloth;
      varying vec3 lamp;
      float thread(float x,float width){
        float pixel=.6*fwidth(x)+.0001;
        return 1.-smoothstep(width-pixel,width+pixel,abs(x));
      }
      void main(){
        vec3 n=normalize(cross(dFdx(where),dFdy(where)));
        float sun=max(0.,dot(n,vec3(-.84,.45,.29)));
        float mist=smoothstep(20.,108.,length(where-cameraPosition));
        float u=cloth.x,v=cloth.y;
        float warp=u+.047*sin(v*7.+3.*u)+.024*sin(u*13.+v*2.);
        float ridges=.5+.31*cos(warp*17.+v*1.8)+.19*cos(warp*39.-v*3.);
        float fold=.23+.77*ridges*ridges;
        float glint=pow(max(0.,dot(n,vec3(-.55,.45,.705))),8.);
        vec3 gold=vec3(.15,.079,.036)+vec3(.88,.53,.215)*(.23+sun*fold+glint);
        vec3 ash=vec3(.011,.009,.021)+vec3(.37,.351,.387)*fold*(.24+.81*sun);
        float border=abs(u)-.28-.049*cos(11.*v);
        vec3 c=ash;
        if(kind==0.||kind==6.){
          // Split front, woven gold bands and narrow scalloped hems.
          if(kind==0.&&border<0.)c*=.23;
          float braid=thread(border,.018)+thread(border-.086,.013);
          float chain=thread(abs(border-.044)-.053*abs(sin(25.*v)),.009);
          float hem=thread(v-.085,.013)+thread(v-.126,.006);
          c=mix(c,gold,min(1.,braid+chain+hem));
        }
        if(kind==10.){
          // Bronze mantle. Catenaries hang between the eight dials.
          float arc=sin(4.*u);
          float dial=length(vec2(arc*.79,(v-.51)*2.25));
          float bands=thread(v-.12,.027)+thread(v-.19,.011)+thread(v-.83,.031);
          float seals=thread(dial-.38,.043)+thread(dial,.115);
          float links=thread(v-.59+.34*arc*arc,.027)+thread(v-.54+.34*arc*arc,.012);
          c=mix(ash*.23,gold,min(1.,bands+seals+links));
        }
        if(kind==1.)c=mix(ash*1.42,gold,thread(abs(u)-.86,.042)+thread(v-.071,.021));
        if(kind==11.)c=mix(ash*.71,gold,thread(abs(v)-.81,.08));
        if(kind==4.)c=gold*(.26+.64*smoothstep(.6,1.,v));
        if(kind==12.)c=mix(ash*.2,gold,thread(fract(v*4.),.14));
        c=mix(c,vec3(.58,.463,.448),.042+.37*mist);
        c+=bounce*lamp*flame;
        float alpha=.91;
        if(kind==5.){c+=.039+flame*lamp;alpha=.99;}
        if(kind==7.){
          float edge=thread(abs(u)-1.28,.077)+thread(v-.96,.021);
          c=mix(vec3(.008,.006,.017)+mist*.043,gold,min(1.,edge));
          alpha=1.;
        }
        if(kind==8.){c=lamp*(.33+.49*flame);alpha=.93;}
        if(kind==9.){
          float r=dot(haze,haze);
          c=lamp;
          alpha=flame*(.34*exp(-9.*r)+.088*exp(-4.*r));
        }
        gl_FragColor=vec4(c,coverage*alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const march=new T.Mesh(g,material)
  march.frustumCulled=false
  march.name='The seven lanterns'
  march.renderOrder=-4
  root.add(march)
  const watch=new Float32Array(7)
  let wave=-1,since=0,lastTime=-1
  return d=>{
    const t=d[10],state=d[1850],phase=d[1857]
    march.visible=!(d[1990]===6&&state===8)
    if(!march.visible)return
    const boss=d[1990]===6&&state>=2&&state<=7
    const stage=boss?2:d[3457]?min(2,max(0,d[0]-d[3457])):0
    if(wave!==stage||t<lastTime){
      since=t
      wave=stage
    }
    const follow=t<lastTime||lastTime<0?1:1-Math.exp(-4*(t-lastTime))
    lastTime=t
    const birth=boss&&state===2?smoothstep(phase,0,.85):Number(boss)
    const fall=boss&&state===7?smoothstep(phase,.04,.94):0
    const focusX=lerp(d[32],d[1851],birth),focusZ=lerp(d[33],d[1852],birth)
    const cast=state===4?phase:state===5?1-phase:0
    const lift=birth*(1-fall)*(state===6?.69-.6*sin(PI*phase):.69+.31*cast)
    g.instanceCount=7
    for(let i=0;i<7;i++){
      const x=start+(t*.943+length*(1-i/7)+2.82+sin(i*1.68))%length
      const y=height(x)*.54+.23*(height(x-.67)+height(x+.67))
      const pearl=(d[3283]>>i)&1
      const [u,h,v]=stations[i],ahead=atan2(-v,-u)
      const turn=atan2(focusZ-v,focusX-u)-ahead
      const gaze=atan2(sin(turn),cos(turn))
      // A missing pearl draws its witness out of the salt as the party
      // approaches. Only the hood clears the ridge until the vigil starts.
      let distance=13
      if(!pearl&&d[3282]&&stage<2){
        for(let j=0;j<d[2438];j++){
          const p=32+16*j
          if(d[p+4]>0)distance=min(distance,hypot(d[p]-d[3285+i*2],d[p+1]-d[3286+i*2]))
        }
      }
      const near=watch[i]=lerp(watch[i],1-smoothstep(distance,4,13),follow)
      const call=i===1||i===2||i===6?1:2
      const gather=boss||stage>call?1:stage<call?0:smoothstep(t-since,.28*i,2.7+.28*i)
      const rise=lerp(.41*near,1,gather)*(1-fall)
      if(rise>.001)g.instanceCount=i+8
      walk.setXYZW(i,x,y,heading(x),pearl)
      pose.setXYZW(i,0,atan2(d[33]-heading(x),d[32]-x)*(.45+.31*sin(.83*t+i)),gather,.24*near)
      walk.setXYZW(i+7,u,h,v,pearl)
      pose.setXYZW(i+7,ahead+.36*gaze+.16*sin(.63*t+i),.64*gaze-.16*sin(.63*t+i),rise,lift)
    }
    walk.needsUpdate=pose.needsUpdate=true
  }
}
